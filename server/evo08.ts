/** EVO-08: serviços de fecho mensal, histórico, recorrências, reservas, importação CSV e verificação. */
import { eq, and, desc } from "drizzle-orm";
import type { z } from "zod";
import type { recurringSchema, reserveSchema } from "./route-schemas";
import { tr } from "@shared/i18n/core";
import { db, storage, httpError } from "./storage";
import { sqlite } from "./db";
import { months, transactions, monthClosures, changeLog, recurringExpenses, recurrenceSkips, reserves, importBatches, categories as categoriesTable } from "@shared/schema";
import { sugerirCategoria } from "@shared/category-suggest";
import { availableOf, allocatedTotal } from "@shared/calc";
import { checkConsistency, executionOfMonth, monthRemainder, plannedByParcel, NOTA_REFORCO, nextMonthKey, isClosed, pendingOccurrences, occurrenceDates, occurrenceKeyOf, parseWeekdays, parseCsv, validateCsvRows, fingerprint, round2, type CsvMapping } from "@shared/evo08";
import { carriedBy } from "@shared/closing";

export { APP_VERSION } from "@shared/version";
export const ENV_NAME = process.env.NODE_ENV === "production" ? "produção" : "desenvolvimento";

/** Máximo de entradas guardadas no histórico; as mais antigas saem quando é excedido. */
const CHANGE_LOG_MAX = 20000;
function logChange(entity: string, entityId: number | null, action: string, summary: string) {
  const row = db.insert(changeLog).values({ at: new Date().toISOString(), entity, entityId, action, summary: summary.slice(0, 300) }).returning().get();
  if (row.id % 500 === 0) sqlite.prepare("DELETE FROM change_log WHERE id <= ?").run(row.id - CHANGE_LOG_MAX);
}
export const listChangeLog = (limit = 200) => db.select().from(changeLog).orderBy(desc(changeLog.id)).limit(limit).all();

/* ------------------------------------------------------------- guarda de fecho (aplicada no backend) */

/** Lança 423 se o mês estiver fechado. Todas as escritas financeiras de um mês passam por aqui. */
function assertMonthOpen(monthId: number | null | undefined) {
  if (monthId == null) return;
  const m = db.select().from(months).where(eq(months.id, monthId)).get();
  if (m && isClosed(m)) throw httpError(423, tr("srv_evo08.o_mes_esta_fechado_reabre_o_para_alter"));
}

/** Envolve uma escrita do storage com guarda de fecho e registo no histórico. */
function guarded<A extends unknown[], R>(entity: string, action: string, monthOf: (...a: A) => number | null | undefined, fn: (...a: A) => R, summary: (r: R, ...a: A) => string): (...a: A) => R {
  return (...a: A): R => {
    assertMonthOpen(monthOf(...a));
    const r = fn(...a);
    logChange(entity, (r as { id?: number } | null | undefined)?.id ?? null, action, summary(r, ...a));
    return r;
  };
}

const txMonth = (id: number) => db.select().from(transactions).where(eq(transactions.id, id)).get()?.monthId;

/** Instala a guarda e o histórico sobre as escritas financeiras existentes (sem duplicar lógica). */
export function installGuards() {
  const s = storage as typeof storage & { __evo08?: boolean };
  if (s.__evo08) return;
  s.__evo08 = true;
  const origCreateTx = s.createTransaction.bind(s);
  s.createTransaction = guarded("movimento", "criar", (d: { monthId?: number | null } | undefined) => d?.monthId, origCreateTx, (r) => `${r.type} ${r.value} € em ${r.date}`);
  const origUpdTx = s.updateTransaction.bind(s);
  s.updateTransaction = (id: number, patch: Parameters<typeof origUpdTx>[1]) => {
    assertMonthOpen(txMonth(id));
    if (patch?.monthId != null) assertMonthOpen(patch.monthId);
    const r = origUpdTx(id, patch);
    logChange("movimento", id, "alterar", `${r.type} ${r.value} € em ${r.date}`);
    return r;
  };
  const origDelTx = s.deleteTransaction.bind(s);
  s.deleteTransaction = (id: number) => {
    assertMonthOpen(txMonth(id));
    const cur = db.select().from(transactions).where(eq(transactions.id, id)).get();
    const r = origDelTx(id);
    logChange("movimento", id, "eliminar", cur ? `${cur.type} ${cur.value} € em ${cur.date}` : "movimento");
    return r;
  };
  const origAlloc = s.setAllocation.bind(s);
  s.setAllocation = guarded("alocação", "alterar", (...a) => a[0], origAlloc, (_r, m, p, mode, v) => `mês ${m}, parcela ${p}: ${v}${mode === "percentagem" ? " %" : " €"}`);
  const origDist = s.setDistribution.bind(s);
  s.setDistribution = guarded("distribuição", "alterar", (...a) => a[0], origDist, (_r, m, p) => `mês ${m}, parcela ${p}`);
  const origAssets = s.setAssets.bind(s);
  s.setAssets = guarded("ativos", "alterar", (...a) => a[0], origAssets, (_r, m, p) => `mês ${m}, parcela ${p}`);
  const origUpdMonth = s.updateMonth.bind(s);
  s.updateMonth = (id: number, patch: Parameters<typeof origUpdMonth>[1]) => {
    // status/carryIn só mudam pelo fecho/reabertura; o resto exige mês aberto
    const keys = Object.keys(patch ?? {});
    if (keys.some((k) => k !== "notes" && k !== "deficitReason" && k !== "deficitNote")) assertMonthOpen(id);
    if ("status" in (patch ?? {}) || "carryIn" in (patch ?? {})) throw httpError(400, tr("srv_evo08.estado_e_transporte_alteram_se_apenas_"));
    const r = origUpdMonth(id, patch);
    logChange("mês", id, "alterar", `campos: ${keys.join(", ")}`);
    return r;
  };
  const origDelMonth = s.deleteMonth.bind(s);
  s.deleteMonth = (id: number) => { assertMonthOpen(id); const r = origDelMonth(id); logChange("mês", id, "eliminar", `mês ${id}`); return r; };
  const goalSummary = (x: { kind?: string; amount?: number; name?: string } | undefined | null) => (x ? JSON.stringify({ kind: x.kind, amount: x.amount, name: x.name }) : "{}");
  for (const [fn, label] of [["createGoalEntry", "criar"], ["updateGoalEntry", "alterar"], ["deleteGoalEntry", "eliminar"], ["createSubgoal", "criar"], ["updateSubgoal", "alterar"], ["deleteSubgoal", "eliminar"]] as const) {
    const orig = (s[fn] as (...a: unknown[]) => { id?: number } | undefined).bind(s);
    const isEntry = fn.includes("Entry");
    (s as unknown as Record<string, unknown>)[fn] = (...a: unknown[]) => {
      const id = typeof a[0] === "number" ? a[0] : null;
      // ao eliminar, o registo lê-se antes de desaparecer
      const before = label === "eliminar" && id !== null ? (isEntry ? s.getState().goalEntries : s.getState().subgoals).find((x) => x.id === id) : undefined;
      const r = orig(...a);
      const shown = label === "criar" ? a[0] : label === "alterar" ? r : before;
      logChange(isEntry ? "saldo/ajuste" : "submeta", r?.id ?? id, label, goalSummary(shown as Parameters<typeof goalSummary>[0]));
      return r;
    };
  }
}

/* ------------------------------------------------------------- consistência */

export function verifyData() {
  const st = storage.getState();
  const availableByMonth: Record<number, number> = {};
  for (const m of st.months) availableByMonth[m.id] = availableOf(m, st.settings);
  const issues = checkConsistency({ ...st, availableByMonth });
  return { issues, errors: issues.filter((i) => i.severity === "erro").length, warnings: issues.filter((i) => i.severity === "aviso").length, at: new Date().toISOString() };
}

/* ------------------------------------------------------------- fecho mensal */

export function monthSummary(monthId: number) {
  const st = storage.getState();
  const m = st.months.find((x) => x.id === monthId);
  if (!m) throw httpError(404, tr("srv_routes.mes_nao_encontrado"));
  const available = availableOf(m, st.settings);
  const allocs = st.allocations.filter((a) => a.monthId === monthId);
  const allocated = allocatedTotal(allocs, available);
  const txs = st.transactions.filter((t) => t.monthId === monthId);
  const remainder = monthRemainder(available, m.carryIn ?? 0, allocated, txs, plannedByParcel(allocs, available));
  return { month: m, available, carryIn: m.carryIn ?? 0, allocated, remainder, status: m.status, transactions: txs.length };
}

export function closeMonth(monthId: number, d: { destination?: string; targetParcelId?: number | null; note?: string; spendingCarry?: number }) {
  const sum = monthSummary(monthId);
  if (sum.status === "fechado") throw httpError(409, tr("srv_evo08.o_mes_ja_esta_fechado"));
  const dest = d.destination && ["transportar", "reforcar", "manter"].includes(d.destination) ? d.destination : "manter";
  const rem = sum.remainder;
  // dos gastos só se pode levar o que ficou por gastar (mesmo com o mês todo distribuído)
  const st = storage.getState();
  const spending = new Set(st.parcels.filter((p) => p.kind === "gastos").map((p) => p.id));
  const left = executionOfMonth(sum.available, st.allocations.filter((a) => a.monthId === monthId), st.transactions.filter((t) => t.monthId === monthId), spending).porExecutar;
  const fromSpending = round2(d.spendingCarry ?? 0);
  if (fromSpending > left + 0.004) throw httpError(400, tr("srv_evo08.transporte_maior_que_por_gastar"));
  const carry = carriedBy({ destination: dest, remainder: rem, spendingCarry: fromSpending });
  let carryToMonthId: number | null = null;
  const run = () => {
    if (carry > 0.004) {
      const nk = nextMonthKey(sum.month.year, sum.month.month);
      const next = db.select().from(months).where(and(eq(months.year, nk.year), eq(months.month, nk.month))).get();
      // sem o mês seguinte, o valor fica à espera: entra quando o criarem (ver createMonth)
      if (next?.status === "fechado") throw httpError(409, tr("srv_evo08.o_mes_seguinte_esta_fechado"));
      if (next) {
        carryToMonthId = next.id;
        db.update(months).set({ carryIn: round2((next.carryIn ?? 0) + carry) }).where(eq(months.id, next.id)).run();
      }
    }
    if (rem > 0.004 && dest === "reforcar") {
      if (d.targetParcelId == null) throw httpError(400, tr("srv_evo08.escolhe_a_parcela_meta_a_reforcar"));
      storage.createTransaction({ monthId, date: `${sum.month.year}-${String(sum.month.month).padStart(2, "0")}-${String(new Date(Date.UTC(sum.month.year, sum.month.month, 0)).getUTCDate()).padStart(2, "0")}`, type: "contribution", value: rem, parcelId: Number(d.targetParcelId), category: "", note: NOTA_REFORCO });
    } else if (rem < -0.004 && dest !== "manter") throw httpError(409, tr("srv_evo08.nao_ha_restante_positivo_para_transpor"));
    db.update(months).set({ status: "fechado" }).where(eq(months.id, monthId)).run();
    db.insert(monthClosures).values({ monthId, action: "fecho", remainder: rem, destination: dest, targetParcelId: d.targetParcelId ?? null, carryToMonthId, spendingCarry: fromSpending, note: d.note ?? "", at: new Date().toISOString() }).run();
  };
  // o reforço grava um movimento: tem de acontecer antes de fechar (mês ainda aberto)
  sqlite.transaction(run)();
  logChange("mês", monthId, "fechar", `restante ${rem} € → ${dest}${fromSpending > 0 ? `; dos gastos ${fromSpending} €` : ""}`);
  return monthSummary(monthId);
}

export function reopenMonth(monthId: number, note: string) {
  const m = db.select().from(months).where(eq(months.id, monthId)).get();
  if (!m) throw httpError(404, tr("srv_routes.mes_nao_encontrado"));
  if (m.status !== "fechado") throw httpError(409, tr("srv_evo08.o_mes_ja_esta_aberto"));
  if (!String(note ?? "").trim()) throw httpError(400, tr("srv_evo08.indica_o_motivo_da_reabertura"));
  const last = db.select().from(monthClosures).where(and(eq(monthClosures.monthId, monthId), eq(monthClosures.action, "fecho"))).all().slice(-1)[0];
  sqlite.transaction(() => {
    if (last && last.carryToMonthId != null && carriedBy(last) > 0) {
      const next = db.select().from(months).where(eq(months.id, last.carryToMonthId)).get();
      if (next?.status === "fechado") throw httpError(409, tr("srv_evo08.o_mes_seguinte_esta_fechado_reabre_o_p"));
      if (next) db.update(months).set({ carryIn: round2(Math.max(0, (next.carryIn ?? 0) - carriedBy(last))) }).where(eq(months.id, next.id)).run();
    }
    db.update(months).set({ status: "aberto" }).where(eq(months.id, monthId)).run();
    db.insert(monthClosures).values({ monthId, action: "reabertura", remainder: last?.remainder ?? 0, destination: "manter", note, at: new Date().toISOString() }).run();
  })();
  logChange("mês", monthId, "reabrir", note.slice(0, 200));
  return monthSummary(monthId);
}
export const closureHistory = (monthId?: number) => db.select().from(monthClosures).all().filter((c) => monthId == null || c.monthId === monthId);

/* ------------------------------------------------------------- recorrências e reservas */

export const listRecurring = () => db.select().from(recurringExpenses).all();
export function saveRecurring(d: z.infer<typeof recurringSchema>, id?: number) {
  const name = String(d.name ?? "").trim();
  const value = Number(d.value);
  if (!name) throw httpError(400, tr("srv_evo08.o_nome_e_obrigatorio"));
  if (!(value > 0)) throw httpError(400, "O valor tem de ser maior que zero.");
  if (!/^\d{4}-\d{2}$/.test(String(d.startMonth ?? ""))) throw httpError(400, tr("srv_evo08.mes_de_inicio_invalido_aaaa_mm"));
  if (d.endMonth && !/^\d{4}-\d{2}$/.test(String(d.endMonth))) throw httpError(400, tr("srv_evo08.mes_de_fim_invalido_aaaa_mm"));
  const day = Math.round(Number(d.dayOfMonth ?? 1));
  if (!(day >= 1 && day <= 31)) throw httpError(400, tr("srv_evo08.dia_do_mes_invalido"));
  const frequency = d.frequency ?? "mes";
  const intervalN = Math.max(1, Math.min(99, Math.round(Number(d.intervalN ?? 1))));
  if (d.startDate && (!/^\d{4}-\d{2}-\d{2}$/.test(d.startDate) || d.startDate.slice(0, 7) !== d.startMonth)) throw httpError(400, tr("srv_evo08.data_de_inicio_invalida"));
  const weekdays = parseWeekdays(d.weekdays).join(",");
  if (d.weekdays && weekdays !== d.weekdays) throw httpError(400, tr("srv_evo08.dias_da_semana_invalidos"));
  const row = { name, value, category: String(d.category ?? ""), parcelId: d.parcelId != null ? Number(d.parcelId) : null, dayOfMonth: d.startDate ? Number(d.startDate.slice(8, 10)) : day, startMonth: d.startMonth, endMonth: d.endMonth || null, active: d.active !== false, frequency, intervalN, weekdays: frequency === "semana" ? weekdays : "", startDate: d.startDate ?? "", endAfter: d.endAfter ?? null };
  const r = id == null ? db.insert(recurringExpenses).values(row).returning().get() : db.update(recurringExpenses).set(row).where(eq(recurringExpenses.id, id)).returning().get();
  if (!r) throw httpError(404, tr("srv_evo08.recorrencia_nao_encontrada"));
  // despesa que acabou de ser guardada com «Repetir»: fica ligada à primeira ocorrência, para não aparecer também como pendente
  if (id == null && d.linkTransactionId != null) {
    const tx = db.select().from(transactions).where(eq(transactions.id, d.linkTransactionId)).get();
    const first = tx && occurrenceDates(r, r.startMonth)[0];
    if (tx && first && tx.date.slice(0, 10) === first && !tx.occurrenceKey) db.update(transactions).set({ recurrenceId: r.id, occurrenceKey: occurrenceKeyOf(r, first) }).where(eq(transactions.id, tx.id)).run();
  }
  logChange("recorrência", r.id, id == null ? "criar" : "alterar", `${name} ${value} €`);
  return r;
}
export function deleteRecurring(id: number) { db.delete(recurringExpenses).where(eq(recurringExpenses.id, id)).run(); logChange("recorrência", id, "eliminar", `recorrência ${id}`); }

export function pending() {
  const st = storage.getState();
  const recs = listRecurring();
  const keys = new Set(st.transactions.map((t) => t.occurrenceKey).filter((k): k is string => !!k));
  const skipped = new Set(db.select().from(recurrenceSkips).all().map((s) => s.occurrenceKey));
  const open = st.months.filter((m) => !isClosed(m));
  // com meses repetidos (mesmo ano e mês) a ocorrência é uma só, e vai para um mês aberto
  const seen = new Set<string>();
  return pendingOccurrences(recs, open, keys, skipped, new Date().toISOString().slice(0, 10))
    .filter((p) => (seen.has(p.key) ? false : (seen.add(p.key), true)))
    .map((p) => ({ key: p.key, date: p.date, recurrenceId: p.rec.id, name: p.rec.name, value: p.rec.value, category: p.rec.category, parcelId: p.rec.parcelId, monthId: open.find((m) => m.year === p.year && m.month === p.month)!.id }));
}

/** Confirma uma ocorrência: cria o movimento uma única vez (chave única por recorrência+mês). */
export function confirmOccurrence(key: string) {
  const p = pending().find((x) => x.key === key);
  if (!p) throw httpError(409, tr("srv_evo08.ocorrencia_inexistente_ja_confirmada_o"));
  return sqlite.transaction(() => {
    const dup = db.select().from(transactions).where(eq(transactions.occurrenceKey, key)).get();
    if (dup) throw httpError(409, tr("srv_evo08.ocorrencia_ja_confirmada"));
    const tx = storage.createTransaction({ monthId: p.monthId, date: p.date, type: "expense", value: p.value, parcelId: p.parcelId, category: p.category, note: p.name });
    db.update(transactions).set({ recurrenceId: p.recurrenceId, occurrenceKey: key }).where(eq(transactions.id, tx.id)).run();
    return { ...tx, recurrenceId: p.recurrenceId, occurrenceKey: key };
  })();
}
export function skipOccurrence(key: string) {
  if (!pending().some((x) => x.key === key)) throw httpError(409, tr("srv_evo08.ocorrencia_inexistente_ja_confirmada_o"));
  db.insert(recurrenceSkips).values({ occurrenceKey: key }).run();
  logChange("recorrência", null, "alterar", `ocorrência ${key} ignorada`);
}

export const listReserves = () => db.select().from(reserves).all();
export function saveReserve(d: z.infer<typeof reserveSchema>, id?: number) {
  const name = String(d.name ?? "").trim();
  if (!name) throw httpError(400, tr("srv_evo08.o_nome_e_obrigatorio"));
  if (!(Number(d.target) > 0)) throw httpError(400, "O valor-alvo tem de ser maior que zero.");
  if (!/^\d{4}-\d{2}$/.test(String(d.dueMonth ?? ""))) throw httpError(400, tr("srv_evo08.prazo_invalido_aaaa_mm"));
  const reserved = Number(d.reserved ?? 0);
  if (!(reserved >= 0)) throw httpError(400, tr("srv_evo08.o_valor_reservado_nao_pode_ser_negativ"));
  const row = { name, target: Number(d.target), dueMonth: d.dueMonth, reserved, parcelId: d.parcelId != null ? Number(d.parcelId) : null };
  const r = id == null ? db.insert(reserves).values(row).returning().get() : db.update(reserves).set(row).where(eq(reserves.id, id)).returning().get();
  if (!r) throw httpError(404, tr("srv_evo08.reserva_nao_encontrada"));
  logChange("reserva", r.id, id == null ? "criar" : "alterar", `${name} ${row.target} €`);
  return r;
}
export function deleteReserve(id: number) { db.delete(reserves).where(eq(reserves.id, id)).run(); logChange("reserva", id, "eliminar", `reserva ${id}`); }
/** Marca a reserva como paga: só então cria a despesa efetiva (reservas não são despesas pagas). */
export function payReserve(id: number, d: { monthId: number; date: string; category?: string }) {
  const r = db.select().from(reserves).where(eq(reserves.id, id)).get();
  if (!r) throw httpError(404, tr("srv_evo08.reserva_nao_encontrada"));
  if (r.status !== "ativa") throw httpError(409, tr("srv_evo08.a_reserva_nao_esta_ativa"));
  return sqlite.transaction(() => {
    const tx = storage.createTransaction({ monthId: d.monthId, date: d.date, type: "expense", value: r.target, parcelId: r.parcelId, category: d.category ?? "", note: `Pagamento de reserva: ${r.name}` });
    db.update(reserves).set({ status: "paga", paidTransactionId: tx.id, reserved: r.target }).where(eq(reserves.id, id)).run();
    logChange("reserva", id, "alterar", `paga (${r.target} €)`);
    return tx;
  })();
}

/* ------------------------------------------------------------- importação CSV */

export function csvPreview(d: { text: string; mapping: CsvMapping; hasHeader?: boolean; allowPositive?: boolean }) {
  const { delimiter, rows } = parseCsv(String(d.text ?? ""));
  if (rows.length === 0) throw httpError(400, tr("srv_evo08.o_ficheiro_esta_vazio"));
  if (rows.length > 20000) throw httpError(400, tr("srv_evo08.ficheiro_demasiado_grande_maximo_20_00"));
  const existing = db.select().from(transactions).all().map((t) => ({ date: t.date, value: t.value, category: t.category, note: t.note }));
  const hasHeader = d.hasHeader !== false;
  const fp = fingerprint(d.text);
  const already = db.select().from(importBatches).where(eq(importBatches.fingerprint, fp)).get();
  const results = validateCsvRows(rows, d.mapping, existing, { hasHeader, allowPositive: !!d.allowPositive });
  const summary = { total: results.length, validas: results.filter((r) => r.ok && !r.duplicate).length, erros: results.filter((r) => !r.ok).length, duplicadas: results.filter((r) => r.duplicate).length };
  // linhas sem categoria no ficheiro: sugere uma a partir do que já foi registado
  const categories = db.select().from(categoriesTable).all().filter((c) => c.active).map((c) => c.name);
  const suggestions: Record<number, string> = {};
  for (const r of results) {
    if (!r.ok || r.category) continue;
    const s = sugerirCategoria(r.note ?? "", existing, categories);
    if (s) suggestions[r.line] = s;
  }
  return { suggestions, categories, delimiter, header: hasHeader ? rows[0] : rows[0].map((_, i) => `Coluna ${i + 1}`), sample: rows.slice(hasHeader ? 1 : 0, 6), results, summary, fingerprint: fp, alreadyImported: !!already };
}

/** A categoria escolhida no ecrã para uma linha; sem escolha, a do ficheiro. */
const categoriaDaLinha = (escolhas: Record<string, unknown> | undefined, line: number, doFicheiro?: string) => {
  const v = escolhas?.[String(line)];
  return typeof v === "string" ? v.trim().slice(0, 100) : doFicheiro ?? "";
};

/** Importa só as linhas válidas e não duplicadas, numa única transação; recusa reimportação do mesmo ficheiro. */
export function csvImport(d: { text: string; mapping: CsvMapping; hasHeader?: boolean; allowPositive?: boolean; parcelId: number; includeDuplicates?: boolean; force?: boolean; fileName?: string; categories?: Record<string, unknown> }) {
  const pv = csvPreview(d);
  if (pv.alreadyImported && !d.force) throw httpError(409, tr("srv_evo08.este_ficheiro_ja_foi_importado_confirm"));
  if (pv.summary.erros > 0) throw httpError(400, tr("srv_evo08.corrige_primeiro_as_erros_linhas_com_e", { erros: pv.summary.erros }));
  const st = storage.getState();
  if (!st.parcels.some((p) => p.id === Number(d.parcelId))) throw httpError(400, tr("srv_evo08.parcela_inexistente"));
  const rows = pv.results.filter((r) => r.ok && (d.includeDuplicates || !r.duplicate));
  if (rows.length === 0) throw httpError(400, tr("srv_evo08.nao_ha_linhas_novas_para_importar"));
  const monthFor = (date: string) => st.months.find((m) => m.year === +date.slice(0, 4) && m.month === +date.slice(5, 7));
  for (const r of rows) {
    const m = monthFor(r.date!);
    if (!m) throw httpError(400, tr("srv_evo08.linha_line_nao_existe_o_mes_v2_cria_o_", { line: r.line, v2: r.date!.slice(0, 7) }));
    if (isClosed(m)) throw httpError(423, tr("srv_evo08.linha_line_o_mes_v2_esta_fechado", { line: r.line, v2: r.date!.slice(0, 7) }));
  }
  return sqlite.transaction(() => {
    const batch = db.insert(importBatches).values({ fingerprint: pv.fingerprint, fileName: d.fileName ?? "", rows: rows.length, at: new Date().toISOString() }).returning().get();
    for (const r of rows) {
      const m = monthFor(r.date!)!;
      const tx = storage.createTransaction({ monthId: m.id, date: r.date, type: "expense", value: r.value, parcelId: Number(d.parcelId), category: categoriaDaLinha(d.categories, r.line, r.category), note: r.note ?? "" });
      db.update(transactions).set({ importBatchId: batch.id }).where(eq(transactions.id, tx.id)).run();
    }
    logChange("importação", batch.id, "importar", `${rows.length} movimentos (${d.fileName ?? "CSV"})`);
    return { imported: rows.length, batchId: batch.id, skipped: pv.results.length - rows.length };
  })();
}
