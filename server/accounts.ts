/**
 * Contas da app: email e palavra-passe, guardados na base de dados da própria app (no Cloudflare, no Worker).
 * Nunca se guarda a palavra-passe: só uma impressão digital (PBKDF2-SHA256 com sal próprio). As sessões também só
 * guardam a impressão digital do cookie, por isso uma cópia da base de dados não dá sessões nem palavras-passe.
 * Ninguém cria conta sozinho: a primeira (dono) cria-se uma vez, com o código de acesso; as outras criam-se a partir daí.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { tr } from "@shared/i18n/core";
import { mainSqlite as sqlite } from "./db";

/** As contas e as sessões ficam sempre na base principal (a do dono), nunca na de uma pessoa. */
export function initAccounts() {
  sqlite.exec(`
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS account_sessions (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
`);
}
if (process.env.SM_WORKER !== "1") initAccounts();

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 200;
const SESSION_HOURS = 24;
const SESSION_COOKIE = "sm_session";

/** O Worker limita o PBKDF2 a 100 000 voltas; fica guardado em cada impressão digital para se poder subir depois. */
const ITERATIONS = Math.max(1000, Math.min(100_000, Number(process.env.PASSWORD_ITERATIONS) || 100_000));

const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, "base64"));
const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && timingSafeEqual(a, b);

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256));
}

/** `pbkdf2$sha256$<voltas>$<sal>$<impressão digital>` */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$sha256$${ITERATIONS}$${b64(salt)}$${b64(await derive(password, salt, ITERATIONS))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, alg, it, salt, hash] = stored.split("$");
  const iterations = Number(it);
  if (kind !== "pbkdf2" || alg !== "sha256" || !Number.isInteger(iterations) || iterations < 1000 || iterations > 100_000 || !salt || !hash) return false;
  return eq(await derive(password, unb64(salt), iterations), unb64(hash));
}

// para quem não existe: gasta o mesmo tempo, e a resposta não diz se o email existe
let dummy: Promise<string> | null = null;
const dummyHash = () => (dummy ??= hashPassword(b64(randomBytes(18))));

export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const validEmail = (e: string) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** Regras da palavra-passe: comprimento e nada de ser o próprio email. Devolve a mensagem de erro, ou null se está bem. */
export function passwordProblem(password: string, email?: string): string | null {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) return `A palavra-passe precisa de pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (password.length > MAX_PASSWORD_LENGTH) return tr("srv_accounts.a_palavra_passe_pode_ter_no_maximo_max", { MAX_PASSWORD_LENGTH: MAX_PASSWORD_LENGTH });
  if (email && password.toLowerCase().includes(normalizeEmail(email).split("@")[0]) && normalizeEmail(email).split("@")[0].length >= 4) return tr("srv_accounts.a_palavra_passe_nao_pode_conter_o_teu_");
  if (/^(.)\1+$/.test(password)) return tr("srv_accounts.a_palavra_passe_nao_pode_ser_um_so_car");
  return null;
}

type Account = { id: number; email: string; role: string; active: number; password_hash: string };
const byEmail = (email: string) => sqlite.prepare("SELECT id, email, role, active, password_hash FROM accounts WHERE email = ?").get(email) as Account | undefined;

export const accountCount = () => Number(sqlite.prepare("SELECT COUNT(*) AS n FROM accounts").pluck().get() ?? 0);

export async function createAccount(email: string, password: string, role: "owner" | "user" = "owner"): Promise<{ id: number }> {
  const e = normalizeEmail(email);
  if (byEmail(e)) throw Object.assign(new Error(tr("srv_accounts.ja_existe_uma_conta_com_este_email")), { status: 409 });
  const hash = await hashPassword(password);
  const r = sqlite.prepare("INSERT INTO accounts (email, password_hash, role, active, created_at) VALUES (?,?,?,1,?)").run(e, hash, role, new Date().toISOString());
  return { id: Number(r.lastInsertRowid) };
}

/** Define (ou repõe) a palavra-passe de uma conta existente, e fecha todas as sessões dela. */
export async function setPassword(email: string, password: string): Promise<boolean> {
  const acc = byEmail(normalizeEmail(email));
  if (!acc) return false;
  const hash = await hashPassword(password);
  sqlite.prepare("UPDATE accounts SET password_hash = ? WHERE id = ?").run(hash, acc.id);
  sqlite.prepare("DELETE FROM account_sessions WHERE account_id = ?").run(acc.id);
  return true;
}

/** Confere o email e a palavra-passe. O tempo gasto é o mesmo exista ou não a conta, esteja ou não ativa. */
export async function checkLogin(email: string, password: string): Promise<{ id: number; email: string; role: string } | null> {
  const acc = byEmail(normalizeEmail(email));
  const ok = await verifyPassword(password, acc?.password_hash ?? (await dummyHash()));
  if (!acc || !ok || !acc.active) return null;
  sqlite.prepare("UPDATE accounts SET last_login_at = ? WHERE id = ?").run(new Date().toISOString(), acc.id);
  return { id: acc.id, email: acc.email, role: acc.role };
}

/* ------------------------------------------------------------------ sessões */
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export function createSession(accountId: number, now = Date.now()): { token: string; maxAgeSeconds: number } {
  sqlite.prepare("DELETE FROM account_sessions WHERE expires_at < ?").run(now); // limpeza
  const token = randomBytes(32).toString("base64url");
  const expires = now + SESSION_HOURS * 3600 * 1000;
  sqlite.prepare("INSERT INTO account_sessions (token_hash, account_id, created_at, expires_at) VALUES (?,?,?,?)").run(tokenHash(token), accountId, new Date(now).toISOString(), expires);
  return { token, maxAgeSeconds: SESSION_HOURS * 3600 };
}

/** A sessão vale se existe, não expirou e a conta continua ativa. */
export function sessionAccount(token: string | null | undefined, now = Date.now()): { id: number; email: string; role: string; expiresAt: number } | null {
  if (!token || token.length < 20 || token.length > 200) return null;
  const row = sqlite
    .prepare("SELECT a.id AS id, a.email AS email, a.role AS role, s.expires_at AS expires_at FROM account_sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ? AND a.active = 1")
    .get(tokenHash(token), now) as { id: number; email: string; role: string; expires_at: number } | undefined;
  return row ? { id: row.id, email: row.email, role: row.role, expiresAt: row.expires_at } : null;
}

export function endSession(token: string | null | undefined) {
  if (token) sqlite.prepare("DELETE FROM account_sessions WHERE token_hash = ?").run(tokenHash(token));
}

/** O cookie de sessão vem no cabeçalho `Cookie`. */
export function sessionTokenFrom(headers: Record<string, string | string[] | undefined>): string | null {
  const raw = headers["cookie"];
  const c = Array.isArray(raw) ? raw.join(";") : raw ?? "";
  const m = new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`).exec(c);
  return m ? m[1] : null;
}

export function sessionCookie(token: string, maxAgeSeconds: number, secure: boolean): string {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
}
export function clearSessionCookie(secure: boolean): string {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
}

/* ------------------------------------------------------------------ gestão de pessoas (só o dono) */
export type AccountRow = { id: number; email: string; role: string; active: boolean; createdAt: string; lastLoginAt: string };

export function listAccounts(): AccountRow[] {
  const rows = sqlite.prepare("SELECT id, email, role, active, created_at, last_login_at FROM accounts ORDER BY id").all() as { id: number; email: string; role: string; active: number; created_at: string; last_login_at: string }[];
  return rows.map((r) => ({ id: r.id, email: r.email, role: r.role, active: !!r.active, createdAt: r.created_at, lastLoginAt: r.last_login_at }));
}

export const accountById = (id: number) =>
  sqlite.prepare("SELECT id, email, role, active FROM accounts WHERE id = ?").get(id) as { id: number; email: string; role: string; active: number } | undefined;

/** Ativa ou desativa uma conta (que não seja a do dono). Desativar fecha as sessões; os dados ficam guardados. */
export function setActive(id: number, active: boolean) {
  sqlite.prepare("UPDATE accounts SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
  if (!active) sqlite.prepare("DELETE FROM account_sessions WHERE account_id = ?").run(id);
}

/** Contas ativas que não são a do dono (cada uma com a sua base de dados). */
export const otherActiveAccounts = () =>
  (sqlite.prepare("SELECT id FROM accounts WHERE role <> 'owner' AND active = 1 ORDER BY id").all() as { id: number }[]).map((r) => r.id);
