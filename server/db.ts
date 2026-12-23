/** Ligação à base de dados SQLite (Drizzle), criação/migração do esquema e erros HTTP partilhados. */
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

/** Pasta dos dados: DATA_DIR (ex.: um volume persistente) ou a pasta de trabalho. */
export const dataDir = process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : process.cwd();
mkdirSync(dataDir, { recursive: true });
const dbPath = process.env.DB_PATH ? resolve(process.env.DB_PATH) : join(dataDir, "data.db");

/**
 * Base principal: a do dono, e onde ficam as contas e as sessões. No Worker é o armazenamento do Durable Object atual.
 * Cada outra pessoa tem a sua base, só dela (ver `withUserData`): os dados de uma conta nunca estão na base de outra.
 */
export const mainSqlite = new Database(dbPath);
mainSqlite.pragma("journal_mode = WAL");
const mainDb = drizzle(mainSqlite);

type Conn = { sqlite: Database.Database; db: ReturnType<typeof drizzle>; dir: string };
const main: Conn = { sqlite: mainSqlite, db: mainDb, dir: dataDir };
const userData = new AsyncLocalStorage<Conn>();
const current = (): Conn => userData.getStore() ?? main;

/** `sqlite` e `db` apontam sempre para a base do pedido em curso: a da pessoa que entrou, ou a principal. */
const via = <T extends object>(pick: (c: Conn) => T): T =>
  new Proxy({} as T, {
    get(_t, prop) {
      const target = pick(current()) as Record<string | symbol, unknown>;
      const v = target[prop];
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
export const sqlite = via((c) => c.sqlite);
export const db = via((c) => c.db) as typeof mainDb;
/** Pasta onde o pedido em curso guarda ficheiros (cópias antes de importar): cada pessoa tem a sua. */
export const currentDataDir = () => current().dir;

const opened = new Map<number, Conn>();
/** Abre (e prepara, na primeira vez) a base de uma conta. Só no servidor Node; no Worker cada conta é um Durable Object. */
function userConn(accountId: number): Conn {
  let c = opened.get(accountId);
  if (c) return c;
  const dir = join(dataDir, "users", `u${accountId}`);
  mkdirSync(dir, { recursive: true });
  const s = new Database(join(dir, "data.db"));
  s.pragma("journal_mode = WAL");
  c = { sqlite: s, db: drizzle(s), dir };
  opened.set(accountId, c);
  userData.run(c, () => initDatabase({ user: true }));
  return c;
}
/** Corre o resto do pedido com os dados desta conta. */
export function withUserData<T>(accountId: number, fn: () => T): T {
  return userData.run(userConn(accountId), fn);
}
/** Fecha as bases abertas (paragem ordenada). */
export function closeUserData() {
  for (const c of opened.values()) { try { c.sqlite.close(); } catch { /* já fechada */ } }
  opened.clear();
}
export const initHooks: Array<(o: { user: boolean }) => void> = [];

/** Cria e migra o esquema da base atual (idempotente). Corre para a principal no arranque e para cada base de pessoa ao abrir. */
export function initDatabase(o: { user: boolean } = { user: false }) {
  initSchema();
  for (const h of initHooks) h(o);
}

function initSchema() {
sqlite.exec(`
CREATE TABLE IF NOT EXISTS parcels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'investimento',
  color TEXT NOT NULL DEFAULT '#2f9e8f',
  platforms TEXT NOT NULL DEFAULT '',
  default_mode TEXT NOT NULL DEFAULT 'fixo',
  default_value REAL NOT NULL DEFAULT 0,
  target_amount REAL,
  target_date TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS months (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  base REAL NOT NULL DEFAULT 0,
  extraordinaria REAL NOT NULL DEFAULT 0,
  outros_irs_ss REAL NOT NULL DEFAULT 0,
  outros_irs REAL NOT NULL DEFAULT 0,
  isentos REAL NOT NULL DEFAULT 0,
  taxa_irs_base REAL NOT NULL DEFAULT 0,
  taxa_irs_extra REAL NOT NULL DEFAULT 0,
  taxa_ss REAL NOT NULL DEFAULT 0.11,
  irs_jovem TEXT NOT NULL DEFAULT '',
  descontos_mode TEXT NOT NULL DEFAULT 'auto',
  descontos_manual REAL NOT NULL DEFAULT 0,
  meal_daily REAL NOT NULL DEFAULT 0,
  meal_days REAL NOT NULL DEFAULT 0,
  subsidy REAL NOT NULL DEFAULT 0,
  deficit_reason TEXT NOT NULL DEFAULT '',
  deficit_note TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS allocations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month_id INTEGER NOT NULL,
  parcel_id INTEGER NOT NULL,
  mode TEXT NOT NULL DEFAULT 'fixo',
  value REAL NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  default_meal_daily REAL NOT NULL DEFAULT 10.2,
  include_meal INTEGER NOT NULL DEFAULT 0,
  exclude_outros_irs_from_net INTEGER NOT NULL DEFAULT 1,
  default_taxa_ss REAL NOT NULL DEFAULT 0.11,
  default_taxa_irs_base REAL NOT NULL DEFAULT 0.0424,
  default_taxa_irs_extra REAL NOT NULL DEFAULT 0,
  last_backup_at TEXT NOT NULL DEFAULT '',
  backup_reminder_days INTEGER NOT NULL DEFAULT 30,
  reminder_days INTEGER NOT NULL DEFAULT 3,
  access_code TEXT NOT NULL DEFAULT '',
  last_restore_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  type TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 0,
  parcel_id INTEGER,
  target_parcel_id INTEGER,
  category TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  monthly_budget REAL NOT NULL DEFAULT 0,
  essential INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);
`);

/**
 * Acrescenta uma coluna a uma base antiga. Só ignora "a coluna já existe"; qualquer outro erro (base ocupada,
 * disco cheio) pára o arranque em vez de deixar a app a falhar mais tarde com «no such column».
 * O `depois` (preenchimento inicial) corre na mesma transação: ou fica tudo feito, ou volta a correr no arranque seguinte.
 */
function addColumn(alter: string, depois?: string) {
  try {
    sqlite.transaction(() => {
      sqlite.exec(alter);
      if (depois) sqlite.exec(depois);
    })();
  } catch (e) {
    if (!/duplicate column name/i.test(String((e as { message?: unknown } | null)?.message))) throw e;
  }
}

/* migracoes leves para bases de dados criadas antes destas colunas */
for (const stmt of [
  "ALTER TABLE settings ADD COLUMN access_code TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE settings ADD COLUMN last_restore_at TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE months ADD COLUMN deficit_reason TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE months ADD COLUMN deficit_note TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE settings ADD COLUMN annual_savings_goal REAL NOT NULL DEFAULT 0",
  "ALTER TABLE settings ADD COLUMN emergency_parcel_ids TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE settings ADD COLUMN runway_months_window INTEGER NOT NULL DEFAULT 3",
  "ALTER TABLE settings ADD COLUMN surplus_suggestion_threshold REAL NOT NULL DEFAULT 50",
  "ALTER TABLE settings ADD COLUMN page_layouts TEXT NOT NULL DEFAULT '{}'",
  "ALTER TABLE settings ADD COLUMN features TEXT NOT NULL DEFAULT '{}'",
  "ALTER TABLE allocations ADD COLUMN included INTEGER NOT NULL DEFAULT 1",
  "ALTER TABLE parcels ADD COLUMN default_included INTEGER NOT NULL DEFAULT 1",
  "ALTER TABLE parcels ADD COLUMN type_id INTEGER",
  "ALTER TABLE transactions ADD COLUMN type_id INTEGER",
  "ALTER TABLE parcels ADD COLUMN currency TEXT NOT NULL DEFAULT 'EUR'",
  "ALTER TABLE months ADD COLUMN status TEXT NOT NULL DEFAULT 'aberto'",
  "ALTER TABLE months ADD COLUMN carry_in REAL NOT NULL DEFAULT 0",
  "ALTER TABLE transactions ADD COLUMN recurrence_id INTEGER",
  "ALTER TABLE transactions ADD COLUMN occurrence_key TEXT",
  "ALTER TABLE transactions ADD COLUMN import_batch_id INTEGER",
  "ALTER TABLE settings ADD COLUMN reminder_days INTEGER NOT NULL DEFAULT 3",
  "ALTER TABLE months ADD COLUMN subsidy REAL NOT NULL DEFAULT 0",
]) {
  addColumn(stmt);
}

/* arranque no primeiro uso: bases que já têm meses contam como "feito", para quem já usa a app não o ver */
addColumn(
  "ALTER TABLE settings ADD COLUMN onboarding_done INTEGER NOT NULL DEFAULT 0",
  "UPDATE settings SET onboarding_done = 1 WHERE (SELECT COUNT(*) FROM months) > 0",
);

/* modo de utilização: instalações novas (arranque por fazer) começam no Básico; quem já usa a app fica no Detalhado */
addColumn(
  "ALTER TABLE settings ADD COLUMN ui_mode TEXT NOT NULL DEFAULT 'detalhado'",
  "UPDATE settings SET ui_mode = 'basico' WHERE onboarding_done = 0",
);

/* assistente com IA: opção desligada por defeito e contagem diária de pedidos */
for (const stmt of [
  "ALTER TABLE settings ADD COLUMN ai_enabled INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE settings ADD COLUMN ai_model TEXT NOT NULL DEFAULT 'haiku'",
]) {
  addColumn(stmt);
}
/* aparência: cor da app e modo claro/escuro (Céu e automático por defeito) */
for (const stmt of [
  "ALTER TABLE settings ADD COLUMN month_template TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE settings ADD COLUMN palette TEXT NOT NULL DEFAULT 'ceu'",
  "ALTER TABLE settings ADD COLUMN color_mode TEXT NOT NULL DEFAULT 'auto'",
]) {
  addColumn(stmt);
}
/* idioma da app: português por defeito (a pessoa escolhe em Definições › Aparência) */
addColumn("ALTER TABLE settings ADD COLUMN language TEXT NOT NULL DEFAULT 'pt'");
/* subsídios de férias e de Natal: desligados por defeito */
for (const stmt of [
  "ALTER TABLE settings ADD COLUMN subsidy_mode TEXT NOT NULL DEFAULT 'nenhum'",
  "ALTER TABLE settings ADD COLUMN subsidy_value REAL NOT NULL DEFAULT 0",
  "ALTER TABLE settings ADD COLUMN subsidy_holiday_month INTEGER NOT NULL DEFAULT 6",
  "ALTER TABLE settings ADD COLUMN subsidy_xmas_month INTEGER NOT NULL DEFAULT 11",
]) {
  addColumn(stmt);
}
sqlite.exec("CREATE TABLE IF NOT EXISTS ai_usage (day TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0)");

/* ---- EVO-02: catálogos (tabelas novas, aditivas; nada existente é alterado ou apagado) ---- */
sqlite.exec(`
CREATE TABLE IF NOT EXISTS platforms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS parcel_platforms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parcel_id INTEGER NOT NULL,
  platform_id INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS parcel_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  base_kind TEXT NOT NULL DEFAULT 'investimento',
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tx_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  nature TEXT NOT NULL DEFAULT 'despesa',
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS allocation_platforms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  allocation_id INTEGER NOT NULL,
  platform_id INTEGER NOT NULL,
  mode TEXT NOT NULL DEFAULT 'fixo',
  value REAL NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rule_platforms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parcel_id INTEGER NOT NULL,
  platform_id INTEGER NOT NULL,
  mode TEXT NOT NULL DEFAULT 'fixo',
  value REAL NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rule_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parcel_id INTEGER NOT NULL,
  platform_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  percent REAL NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS subgoals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parcel_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  platform_id INTEGER,
  currency TEXT NOT NULL DEFAULT 'EUR',
  target REAL,
  deadline TEXT
);
CREATE TABLE IF NOT EXISTS goal_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parcel_id INTEGER NOT NULL,
  subgoal_id INTEGER,
  kind TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EUR',
  date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS contribution_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL,
  subgoal_id INTEGER NOT NULL,
  amount REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS fx_rates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_currency TEXT NOT NULL,
  to_currency TEXT NOT NULL,
  rate REAL NOT NULL,
  date TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual'
);
CREATE TABLE IF NOT EXISTS valuations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parcel_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  value REAL NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS allocation_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  allocation_id INTEGER NOT NULL,
  platform_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  percent REAL NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS month_closures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  remainder REAL NOT NULL DEFAULT 0,
  destination TEXT NOT NULL DEFAULT 'manter',
  target_parcel_id INTEGER,
  carry_to_month_id INTEGER,
  spending_carry REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS change_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id INTEGER,
  action TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS recurring_expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  value REAL NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  parcel_id INTEGER,
  day_of_month INTEGER NOT NULL DEFAULT 1,
  start_month TEXT NOT NULL,
  end_month TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  frequency TEXT NOT NULL DEFAULT 'mes',
  interval_n INTEGER NOT NULL DEFAULT 1,
  weekdays TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '',
  end_after INTEGER
);
CREATE TABLE IF NOT EXISTS recurrence_skips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  occurrence_key TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reserves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  target REAL NOT NULL,
  due_month TEXT NOT NULL,
  reserved REAL NOT NULL DEFAULT 0,
  parcel_id INTEGER,
  status TEXT NOT NULL DEFAULT 'ativa',
  paid_transaction_id INTEGER
);
CREATE TABLE IF NOT EXISTS import_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fingerprint TEXT NOT NULL,
  file_name TEXT NOT NULL DEFAULT '',
  rows INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_failures (
  scope TEXT NOT NULL,
  key TEXT NOT NULL,
  n INTEGER NOT NULL,
  first INTEGER NOT NULL,
  PRIMARY KEY (scope, key)
);
CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);
`);

/* recorrências por dia, semana, mês ou ano: colunas novas para bases criadas antes */
for (const stmt of [
  "ALTER TABLE recurring_expenses ADD COLUMN frequency TEXT NOT NULL DEFAULT 'mes'",
  "ALTER TABLE recurring_expenses ADD COLUMN interval_n INTEGER NOT NULL DEFAULT 1",
  "ALTER TABLE recurring_expenses ADD COLUMN weekdays TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE recurring_expenses ADD COLUMN start_date TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE month_closures ADD COLUMN spending_carry REAL NOT NULL DEFAULT 0",
  "ALTER TABLE recurring_expenses ADD COLUMN end_after INTEGER",
]) {
  addColumn(stmt);
}

}

/** Arredonda a cêntimos, com meios-cêntimos para longe de zero (Math.round(-1234.5) daria -1234). */
export function roundCents(n: number): number {
  return (Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100)) / 100;
}

export function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

// servidor Node: a base principal fica pronta ao carregar. No Worker, cada objeto prepara a sua (worker/index.ts).
if (process.env.SM_WORKER !== "1") initDatabase();
