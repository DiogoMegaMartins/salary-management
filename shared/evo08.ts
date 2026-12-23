/**
 * EVO-08: cálculos puros partilhados (cliente, servidor e testes).
 * Precisão: todos os montantes são tratados em cêntimos inteiros nas somas e comparações.
 */
import { allocationAmount, allocatedTotal, distribute, toCents } from "./calc";
import { tr, localDecimal } from "./i18n/core";

const cents = toCents;
const euros = (c: number) => c / 100;
/** Soma em cêntimos para evitar deriva de vírgula flutuante. */
export const sumEuros = (xs: number[]) => euros(xs.reduce((a, x) => a + toCents(x), 0));
export const round2 = (n: number) => euros(toCents(n));

type Tx = { id: number; monthId: number; date: string; type: string; value: number; parcelId: number | null; targetParcelId: number | null; category: string; note?: string; recurrenceId?: number | null };
type Alloc = { id: number; monthId: number; parcelId: number; mode: string; value: number; included?: number };
type Mon = { id: number; year: number; month: number; status?: string; carryIn?: number };

/* ----------------------------------------------------------------- 3. planeado / alocado / executado */

export type ExecutionView = {
  planeado: number; // distribuição planeada (alocações do mês)
  alocado: number; // alocado a parcelas (alocações + aportes)
  executado: number; // movimentos efetivamente registados (despesas + retiradas)
  transferenciasInternas: number; // não contam como despesa
  porExecutar: number; // planeado de parcelas de gastos ainda sem despesa registada
};

/**
 * Distingue planeado, alocado, executado e por executar de um mês.
 * - Transferências internas e aportes nunca contam como despesa.
 * - "Por executar" só se aplica a parcelas de tipo gastos; nunca é negativo.
 * - Registos antigos não ganham estado retroativo: o que já existe conta como executado (despesas) e alocado (alocações).
 */
export function executionOfMonth(
  available: number,
  allocations: Alloc[],
  txs: Tx[],
  spendingParcelIds: Set<number>,
): ExecutionView {
  const plannedByParcel = new Map<number, number>();
  for (const a of allocations) plannedByParcel.set(a.parcelId, (plannedByParcel.get(a.parcelId) ?? 0) + allocationAmount(a, available));
  const planeado = sumEuros(Array.from(plannedByParcel.values()));
  const aportes = sumEuros(txs.filter((t) => t.type === "contribution").map((t) => t.value));
  const executado = sumEuros(txs.filter((t) => t.type === "expense" || t.type === "withdrawal").map((t) => t.value));
  const transferenciasInternas = sumEuros(txs.filter((t) => t.type === "transfer").map((t) => t.value));
  let porExecutar = 0;
  for (const [pid, planned] of Array.from(plannedByParcel.entries())) {
    if (!spendingParcelIds.has(pid)) continue;
    const spent = sumEuros(txs.filter((t) => (t.type === "expense" || t.type === "withdrawal") && t.parcelId === pid).map((t) => t.value));
    porExecutar += Math.max(0, round2(planned - spent));
  }
  return { planeado, alocado: round2(planeado + aportes), executado, transferenciasInternas, porExecutar: round2(porExecutar) };
}

/* ----------------------------------------------------------------- 2. verificação de consistência */

export type Issue = { severity: "erro" | "aviso"; code: string; message: string; where: string; fix: string };

export type CheckInput = {
  months: Mon[];
  parcels: { id: number; name: string; archived?: boolean | number }[];
  allocations: Alloc[];
  transactions: Tx[];
  allocationPlatforms: { id: number; allocationId: number; platformId: number; mode: string; value: number }[];
  allocationAssets: { id: number; allocationId: number; platformId: number; name: string; percent: number }[];
  platforms: { id: number }[];
  subgoals: { id: number; parcelId: number }[];
  goalEntries: { id: number; parcelId: number; subgoalId: number | null }[];
  categories?: { name: string }[];
  availableByMonth: Record<number, number>;
};

/** Verifica consistência. Nunca altera dados: devolve erros bloqueantes e avisos informativos. */
export function checkConsistency(d: CheckInput): Issue[] {
  const out: Issue[] = [];
  const monthLabel = (id: number) => { const m = d.months.find((x) => x.id === id); return m ? `${String(m.month).padStart(2, "0")}/${m.year}` : `mês ${id}`; };
  const parcelIds = new Set(d.parcels.map((p) => p.id));
  const monthIds = new Set(d.months.map((m) => m.id));
  const allocIds = new Set(d.allocations.map((a) => a.id));
  const pName = (id: number) => d.parcels.find((p) => p.id === id)?.name ?? `parcela ${id}`;

  for (const m of d.months) {
    const avail = d.availableByMonth[m.id] ?? 0;
    const al = d.allocations.filter((a) => a.monthId === m.id);
    const total = allocatedTotal(al, avail);
    const pct = al.filter((a) => a.mode === "percentagem" && a.included !== 0).reduce((s, a) => s + a.value, 0);
    const disponivel = avail + (m.carryIn ?? 0);
    if (cents(total) > cents(disponivel)) out.push({ severity: "erro", code: "dist_excede", where: monthLabel(m.id), message: tr("srv_evo08.a_distribuicao_v1_excede_o_valor_dispo", { v1: total.toFixed(2), v2: disponivel.toFixed(2) }), fix: tr("srv_evo08.reduz_alocacoes_em_meses_ou_ajusta_o_r") });
    else if (disponivel > 0 && cents(disponivel) - cents(total) >= 1) out.push({ severity: "aviso", code: "por_distribuir", where: monthLabel(m.id), message: tr("srv_evo08.por_distribuir_v1", { v1: round2(disponivel - total).toFixed(2) }), fix: tr("srv_evo08.atribui_o_restante_a_uma_parcela_ou_de") });
    if (pct > 100.0001) out.push({ severity: "erro", code: "pct_excede", where: monthLabel(m.id), message: tr("srv_evo08.as_percentagens_somam_v1", { v1: localDecimal(pct.toFixed(2)) }), fix: tr("srv_evo08.reduz_as_percentagens_para_um_maximo_d") });
    for (const a of al) {
      if (a.mode === "percentagem" && (a.value < 0 || a.value > 100)) out.push({ severity: "erro", code: "pct_invalida", where: `${monthLabel(m.id)} / ${pName(a.parcelId)}`, message: tr("srv_evo08.percentagem_invalida_value", { value: a.value }), fix: tr("srv_evo08.usa_um_valor_entre_0_e_100") });
      if (a.value < 0) out.push({ severity: "erro", code: "valor_negativo", where: `${monthLabel(m.id)} / ${pName(a.parcelId)}`, message: tr("srv_evo08.alocacao_negativa"), fix: tr("srv_evo08.corrige_o_valor") });
    }
  }
  // a distribuição por plataformas tem de caber no total da parcela (baixar o rendimento pode deixá-la acima)
  for (const a of d.allocations) {
    if (a.included === 0) continue; // parcela fora do mês: o detalhe fica guardado, não se valida
    const lines = d.allocationPlatforms.filter((p) => p.allocationId === a.id);
    if (!lines.length) continue;
    const r = distribute(allocationAmount(a, d.availableByMonth[a.monthId] ?? 0), lines.map((l) => ({ platformId: l.platformId, mode: l.mode as "fixo" | "percentagem", value: l.value })));
    if (!r.ok) out.push({ severity: "erro", code: "dist_plataformas", where: `${monthLabel(a.monthId)} / ${pName(a.parcelId)}`, message: r.error ?? tr("srv_evo08.distribuicao_por_plataformas_invalida"), fix: tr("srv_evo08.ajusta_a_distribuicao_por_plataformas_") });
  }
  for (const a of d.allocations) {
    if (!monthIds.has(a.monthId) || !parcelIds.has(a.parcelId)) out.push({ severity: "erro", code: "ref_alocacao", where: tr("srv_evo08.alocacao_id", { id: a.id }), message: tr("srv_evo08.alocacao_com_mes_ou_parcela_inexistent"), fix: tr("srv_evo08.elimina_ou_corrige_o_registo") });
  }
  for (const p of d.allocationPlatforms) {
    if (!allocIds.has(p.allocationId)) out.push({ severity: "erro", code: "ref_distribuicao", where: tr("srv_evo08.distribuicao_id", { id: p.id }), message: tr("srv_evo08.distribuicao_por_plataforma_sem_alocac"), fix: tr("srv_evo08.elimina_o_registo") });
    if (!d.platforms.some((x) => x.id === p.platformId)) out.push({ severity: "erro", code: "ref_plataforma", where: tr("srv_evo08.distribuicao_id", { id: p.id }), message: tr("srv_storage_goals.plataforma_inexistente"), fix: tr("srv_evo08.escolhe_outra_plataforma") });
  }
  const assetSum = new Map<string, number>();
  for (const x of d.allocationAssets) {
    if (x.percent <= 0 || x.percent > 100) out.push({ severity: "erro", code: "pct_ativo", where: `ativo ${x.name}`, message: tr("srv_evo08.percentagem_de_ativo_invalida_percent", { percent: x.percent }), fix: tr("srv_evo08.usa_um_valor_entre_0_e_100") });
    const k = `${x.allocationId}:${x.platformId}`;
    assetSum.set(k, (assetSum.get(k) ?? 0) + x.percent);
  }
  for (const [k, v] of Array.from(assetSum.entries())) if (v > 100.0001) out.push({ severity: "erro", code: "pct_ativos_excede", where: tr("srv_evo08.alocacao_plataforma_k", { k: k }), message: tr("srv_evo08.ativos_somam_v1", { v1: v.toFixed(2) }), fix: tr("srv_evo08.reduz_as_percentagens_dos_ativos") });
  for (const t of d.transactions) {
    const w = `movimento ${t.id} (${t.date})`;
    if (!monthIds.has(t.monthId)) out.push({ severity: "erro", code: "ref_mes", where: w, message: tr("srv_storage.mes_inexistente"), fix: tr("srv_evo08.corrige_o_mes") });
    if (t.parcelId != null && !parcelIds.has(t.parcelId)) out.push({ severity: "erro", code: "ref_parcela", where: w, message: tr("srv_evo08.parcela_inexistente"), fix: tr("srv_evo08.corrige_a_parcela") });
    if (t.targetParcelId != null && !parcelIds.has(t.targetParcelId)) out.push({ severity: "erro", code: "ref_destino", where: w, message: tr("srv_storage.parcela_de_destino_inexistente"), fix: tr("srv_evo08.corrige_o_destino") });
    if (t.type === "transfer" && (t.parcelId == null || t.targetParcelId == null || t.parcelId === t.targetParcelId)) out.push({ severity: "erro", code: "transferencia", where: w, message: tr("srv_evo08.transferencia_sem_origem_destino_disti"), fix: tr("srv_evo08.define_origem_e_destino_diferentes") });
    if (!(t.value > 0)) out.push({ severity: "erro", code: "valor_mov", where: w, message: tr("srv_evo08.valor_nao_positivo"), fix: tr("srv_evo08.corrige_o_valor") });
  }
  for (const s of d.subgoals) if (!parcelIds.has(s.parcelId)) out.push({ severity: "erro", code: "ref_submeta", where: `submeta ${s.id}`, message: tr("srv_evo08.submeta_sem_meta"), fix: tr("srv_evo08.elimina_a_submeta") });
  for (const e of d.goalEntries) {
    if (!parcelIds.has(e.parcelId)) out.push({ severity: "erro", code: "ref_ajuste", where: `ajuste ${e.id}`, message: tr("srv_evo08.ajuste_sem_parcela"), fix: tr("srv_evo08.elimina_o_ajuste") });
    if (e.subgoalId != null && !d.subgoals.some((s) => s.id === e.subgoalId)) out.push({ severity: "erro", code: "ref_ajuste_sub", where: `ajuste ${e.id}`, message: tr("srv_evo08.ajuste_com_submeta_inexistente"), fix: tr("srv_evo08.elimina_ou_reatribui_o_ajuste") });
  }
  // duplicados prováveis: mesma data, valor, parcela e categoria (avisos informativos)
  const seen = new Map<string, number>();
  for (const t of d.transactions) {
    const k = [t.date.slice(0, 10), cents(t.value), t.type, t.parcelId, t.targetParcelId, (t.category ?? "").trim().toLowerCase()].join("|");
    if (seen.has(k)) out.push({ severity: "aviso", code: "duplicado", where: `movimentos ${seen.get(k)} e ${t.id}`, message: tr("srv_evo08.possivel_duplicado_mesma_data_valor_ti"), fix: tr("srv_evo08.se_for_repetido_elimina_um_dos_registo") });
    else seen.set(k, t.id);
  }
  return out;
}

/* ----------------------------------------------------------------- 4. fecho mensal */

/** Nota do movimento criado ao reforçar uma meta no fecho: esse dinheiro sai do restante, não do plano. */
export const NOTA_REFORCO = "Reforço do restante no fecho mensal";

/** Quanto foi distribuído a cada parcela num mês. */
export function plannedByParcel(allocations: Alloc[], available: number): Map<number, number> {
  const out = new Map<number, number>();
  for (const a of allocations) out.set(a.parcelId, round2((out.get(a.parcelId) ?? 0) + allocationAmount(a, available)));
  return out;
}

/**
 * Valor restante de um mês: disponível + transporte recebido - distribuído - o que passou além do distribuído.
 * Despesas, retiradas e reforços dentro do valor da parcela já estão contados no distribuído. O transporte NÃO é rendimento.
 */
export function monthRemainder(available: number, carryIn: number, allocated: number, txs: Tx[], planned: Map<number, number> = new Map()): number {
  const feito = new Map<number | null, number[]>();
  const fora: number[] = [];
  for (const t of txs) {
    if (t.type !== "expense" && t.type !== "withdrawal" && t.type !== "contribution") continue;
    if (t.note === NOTA_REFORCO) fora.push(t.value);
    else feito.set(t.parcelId ?? null, [...(feito.get(t.parcelId ?? null) ?? []), t.value]);
  }
  for (const [parcelId, values] of Array.from(feito.entries()))
    fora.push(Math.max(0, round2(sumEuros(values) - (parcelId == null ? 0 : planned.get(parcelId) ?? 0))));
  return round2(available + carryIn - allocated - sumEuros(fora));
}

/** Mês seguinte (muda de ano em dezembro). */
export const nextMonthKey = (y: number, m: number) => (m === 12 ? { year: y + 1, month: 1 } : { year: y, month: m + 1 });

/** Um mês fechado só aceita alterações financeiras depois de reaberto (regra aplicada no backend). */
export const isClosed = (m: { status?: string }) => m.status === "fechado";

/* ----------------------------------------------------------------- 6. recorrências e reservas */

export const ymOf = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;
export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export type Frequency = "dia" | "semana" | "mes" | "ano";
export type Rec = {
  id: number; name: string; value: number; category: string; parcelId: number | null; dayOfMonth: number; startMonth: string; endMonth: string | null; active: boolean;
  /** Como se repete. Em falta (bases antigas): todos os meses, no dia `dayOfMonth`. */
  frequency?: string; intervalN?: number; weekdays?: string; startDate?: string; endAfter?: number | null;
};

const pad2 = (n: number) => String(n).padStart(2, "0");
const isoOf = (t: number) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; };
const tOf = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const DAY = 86400000;
/** 0 = segunda … 6 = domingo. */
export const weekdayOf = (iso: string) => (new Date(tOf(iso)).getUTCDay() + 6) % 7;
export const parseWeekdays = (csv: string | undefined) => Array.from(new Set((csv ?? "").split(",").filter((x) => x !== "").map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))).sort((a, b) => a - b);

/** Primeiro dia da recorrência: a data indicada ou, nas antigas, o dia do mês de início. */
export function startDateOf(r: Rec): string {
  if (r.startDate && /^\d{4}-\d{2}-\d{2}$/.test(r.startDate)) return r.startDate;
  const [y, m] = r.startMonth.split("-").map(Number);
  return `${r.startMonth}-${pad2(Math.min(Math.max(1, r.dayOfMonth), daysInMonth(y, m)))}`;
}

/** Chave de uma ocorrência: AAAA-MM nas mensais e anuais (como sempre foi), AAAA-MM-DD nas diárias e semanais. */
export const occurrenceKeyOf = (r: Rec, date: string) => {
  const f = r.frequency ?? "mes";
  return `${r.id}:${f === "dia" || f === "semana" ? date : date.slice(0, 7)}`;
};

/**
 * Datas de uma recorrência desde o início até ao último dia de `untilYm` (AAAA-MM), por ordem.
 * Respeita o intervalo («a cada N»), os dias da semana, o mês de fim e o «após N vezes».
 */
export function occurrenceDates(r: Rec, untilYm: string): string[] {
  if (!r.active) return [];
  const f = (r.frequency ?? "mes") as Frequency;
  const n = Math.max(1, Math.floor(r.intervalN ?? 1));
  const start = startDateOf(r);
  const [uy, um] = untilYm.split("-").map(Number);
  const limitIso = `${untilYm}-${pad2(daysInMonth(uy, um))}`;
  const endYm = r.endMonth && r.endMonth < untilYm ? r.endMonth : untilYm;
  const [ey, em] = endYm.split("-").map(Number);
  const last = `${endYm}-${pad2(daysInMonth(ey, em))}`;
  const max = r.endAfter && r.endAfter > 0 ? r.endAfter : Infinity;
  const out: string[] = [];
  if (last < start) return out;
  const [sy, sm] = start.split("-").map(Number);
  const wantDay = Math.min(Math.max(1, r.dayOfMonth), 31);
  if (f === "dia" || f === "semana") {
    const wds = f === "semana" ? (parseWeekdays(r.weekdays).length ? parseWeekdays(r.weekdays) : [weekdayOf(start)]) : [];
    const t0 = tOf(start);
    const weekStart = t0 - weekdayOf(start) * DAY; // segunda-feira da semana de início
    for (let t = t0, guard = 0; t <= tOf(last) && out.length < max && guard < 20000; t += DAY, guard++) {
      const iso = isoOf(t);
      if (f === "dia") { if (Math.round((t - t0) / DAY) % n === 0) out.push(iso); }
      else if (wds.includes(weekdayOf(iso)) && Math.floor((t - weekStart) / (7 * DAY)) % n === 0) out.push(iso);
    }
  } else {
    // mensal e anual: avança de n em n meses (ou anos), ajustando o dia ao último dia do mês
    const stepMonths = f === "ano" ? 12 * n : n;
    for (let i = 0, guard = 0; out.length < max && guard < 5000; i++, guard++) {
      const idx = sy * 12 + (sm - 1) + i * stepMonths;
      const y = Math.floor(idx / 12), m = (idx % 12) + 1;
      const iso = `${y}-${pad2(m)}-${pad2(Math.min(wantDay, daysInMonth(y, m)))}`;
      if (iso > last) break;
      out.push(iso);
    }
  }
  return out.filter((d) => d <= limitIso);
}

/** Ocorrências esperadas de uma recorrência em AAAA-MM (várias nas diárias e semanais). */
export function occurrencesIn(r: Rec, year: number, month: number): { key: string; date: string }[] {
  const ym = ymOf(year, month);
  return occurrenceDates(r, ym).filter((d) => d.startsWith(ym)).map((date) => ({ key: occurrenceKeyOf(r, date), date }));
}

/**
 * Ocorrências pendentes: esperadas, ainda sem movimento com a mesma chave e não ignoradas.
 * As diárias e semanais só contam até `today` (AAAA-MM-DD), para não encher a lista com dias que ainda não chegaram.
 */
export function pendingOccurrences(recs: Rec[], months: { year: number; month: number }[], existingKeys: Set<string>, skipped: Set<string>, today?: string) {
  const out: { key: string; date: string; rec: Rec; year: number; month: number }[] = [];
  if (months.length === 0) return out;
  const wanted = new Set(months.map((m) => ymOf(m.year, m.month)));
  const lastYm = [...wanted].sort().slice(-1)[0];
  for (const r of recs) {
    const f = r.frequency ?? "mes";
    for (const date of occurrenceDates(r, lastYm)) {
      const ym = date.slice(0, 7);
      if (!wanted.has(ym)) continue;
      if (today && (f === "dia" || f === "semana") && date > today) continue;
      const key = occurrenceKeyOf(r, date);
      if (existingKeys.has(key) || skipped.has(key)) continue;
      out.push({ key, date, rec: r, year: Number(ym.slice(0, 4)), month: Number(ym.slice(5, 7)) });
    }
  }
  return out;
}

export type ReserveLike = { target: number; reserved: number; dueMonth: string; status: string };

/** Meses restantes até ao prazo (mínimo 1 no mês do prazo; 0 se já passou). */
export function monthsLeft(dueMonth: string, nowYm: string): number {
  const [dy, dm] = dueMonth.split("-").map(Number);
  const [ny, nm] = nowYm.split("-").map(Number);
  return Math.max(0, (dy - ny) * 12 + (dm - nm) + 1);
}

/** Contribuição mensal sugerida = (alvo - já reservado) / meses restantes, em cêntimos. */
export function suggestedContribution(r: ReserveLike, nowYm: string): { missing: number; monthsLeft: number; perMonth: number; overdue: boolean } {
  const missing = Math.max(0, round2(r.target - r.reserved));
  const left = monthsLeft(r.dueMonth, nowYm);
  if (left === 0) return { missing, monthsLeft: 0, perMonth: missing, overdue: missing > 0 };
  return { missing, monthsLeft: left, perMonth: euros(Math.ceil(cents(missing) / left)), overdue: false };
}

/* ----------------------------------------------------------------- 7. simulador de metas */

export type SimInput = {
  current: number; // acumulado atual
  target: number;
  monthlyContribution: number;
  extra?: { atMonth: number; amount: number }[]; // reforços pontuais (mês relativo 1..N)
  pause?: { from: number; months: number }; // pausa de contribuições
  deadlineMonths?: number | null; // prazo em meses a contar de agora
  horizon?: number; // limite da simulação (por omissão 600)
};
export type SimResult = { reachable: boolean; monthsToReach: number | null; finalAtDeadline: number | null; shortfallAtDeadline: number | null; requiredMonthly: number | null; assumptions: string[]; reason?: string };

/** Simulação linear: sem rentabilidade, sem inflação. Não altera dados. */
export function simulateGoal(i: SimInput): SimResult {
  const assumptions = [tr("srv_evo08.sem_rentabilidade_financeira_nem_infla"), tr("srv_evo08.contribuicao_mensal_constante_salvo_pa"), tr("srv_evo08.valores_em_euros_nao_altera_dados_reai")];
  const H = i.horizon ?? 600;
  let acc = cents(i.current);
  const target = cents(i.target);
  let reach: number | null = acc >= target ? 0 : null;
  let atDeadline: number | null = i.deadlineMonths === 0 ? acc : null;
  const extras = i.extra ?? [];
  for (let m = 1; m <= H; m++) {
    const paused = i.pause && m >= i.pause.from && m < i.pause.from + i.pause.months;
    if (!paused) acc += cents(i.monthlyContribution);
    for (const e of extras) if (e.atMonth === m) acc += cents(e.amount);
    if (reach === null && acc >= target) reach = m;
    if (i.deadlineMonths != null && m === i.deadlineMonths) atDeadline = acc;
    if (reach !== null && (i.deadlineMonths == null || m >= i.deadlineMonths)) break;
  }
  const dl = i.deadlineMonths;
  const shortfall = dl != null && atDeadline != null ? Math.max(0, euros(target - atDeadline)) : null;
  let required: number | null = null;
  if (dl != null && dl > 0) {
    const fixed = cents(i.current) + extras.filter((e) => e.atMonth <= dl).reduce((s, e) => s + cents(e.amount), 0);
    const activeMonths = dl - (i.pause ? Math.max(0, Math.min(i.pause.months, dl - i.pause.from + 1)) : 0);
    required = activeMonths > 0 ? euros(Math.max(0, Math.ceil((target - fixed) / activeMonths))) : null;
  }
  const result: SimResult = { reachable: reach !== null, monthsToReach: reach, finalAtDeadline: atDeadline != null ? euros(atDeadline) : null, shortfallAtDeadline: shortfall, requiredMonthly: required, assumptions };
  if (reach === null) result.reason = i.monthlyContribution <= 0 ? tr("srv_evo08.sem_contribuicao_mensal_positiva_a_met") : tr("srv_evo08.nao_e_atingida_em_h_meses_com_os_press", { H: H });
  else if (dl != null && reach > dl) result.reason = tr("srv_evo08.atingida_em_reach_meses_depois_do_praz", { reach: reach, dl: dl });
  return result;
}

/* ----------------------------------------------------------------- 8. importação CSV */

/** Interpreta um número em formato PT (1.234,56) ou ponto decimal (1234.56). Devolve null se inválido. */
export function parseAmount(raw: string): number | null {
  let s = String(raw ?? "").trim().replace(/\s|€|EUR/gi, "");
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.startsWith("-")) { neg = !neg; s = s.slice(1); } else if (s.startsWith("+")) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s)) return null;
  const lastComma = s.lastIndexOf(","), lastDot = s.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    const dec = lastComma > lastDot ? "," : ".";
    const thou = dec === "," ? "." : ",";
    s = s.split(thou).join("").replace(dec, ".");
  } else if (lastComma >= 0) {
    if ((s.match(/,/g) ?? []).length > 1) s = s.split(",").join("");
    else s = /^\d{1,3},\d{3}$/.test(s) && false ? s.replace(",", "") : s.replace(",", ".");
  } else if (lastDot >= 0) {
    const parts = s.split(".");
    if (parts.length > 2) s = parts.join("");
    else if (/^\d{1,3}\.\d{3}$/.test(s)) s = parts.join(""); // 1.234 = milhar em PT
  }
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

/** Interpreta datas AAAA-MM-DD ou DD/MM/AAAA (também com - ou .). Devolve ISO ou null. */
export function parseDatePT(raw: string): string | null {
  const s = String(raw ?? "").trim();
  let y: number, m: number, d: number;
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (r) { y = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(s))) { d = +r[1]; m = +r[2]; y = +r[3]; }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Divide CSV com aspas, deteta separador (; , tab) e remove BOM. */
export function parseCsv(text: string): { delimiter: string; rows: string[][] } {
  const t = text.replace(/^\uFEFF/, "");
  const first = t.split(/\r?\n/)[0] ?? "";
  const counts: Record<string, number> = { ";": 0, ",": 0, "\t": 0 };
  let q = false;
  for (const ch of first) { if (ch === '"') q = !q; else if (!q && ch in counts) counts[ch]++; }
  const delimiter = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] : ";";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", inQ = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inQ) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else inQ = false; } else cell += ch; }
    else if (ch === '"') inQ = true;
    else if (ch === delimiter) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((c) => c.trim() !== "")) rows.push(row); row = []; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); if (row.some((c) => c.trim() !== "")) rows.push(row); }
  return { delimiter, rows };
}

export type CsvMapping = { date: number; amount: number; category?: number; note?: number; parcel?: number };
export type CsvRowResult = { line: number; ok: boolean; errors: string[]; date?: string; value?: number; category?: string; note?: string; parcelName?: string; duplicate?: "existente" | "ficheiro" };

/** Valida linhas segundo o mapeamento. Importa despesas: valores negativos viram positivos; positivos são rejeitados salvo `allowPositive`. */
export function validateCsvRows(rows: string[][], map: CsvMapping, existing: { date: string; value: number; category: string; note?: string }[], opts: { hasHeader: boolean; allowPositive?: boolean }): CsvRowResult[] {
  const start = opts.hasHeader ? 1 : 0;
  // a nota entra na chave: duas compras iguais no mesmo dia com descrições diferentes não são duplicados
  const exist = new Set(existing.map((e) => `${e.date.slice(0, 10)}|${cents(e.value)}|${(e.category ?? "").trim().toLowerCase()}|${(e.note ?? "").trim().toLowerCase()}`));
  // sem categoria no ficheiro, compara-se sem ela (a app pode ter guardado uma sugerida)
  const semCategoria = new Set(existing.map((e) => `${e.date.slice(0, 10)}|${cents(e.value)}|${(e.note ?? "").trim().toLowerCase()}`));
  const inFile = new Set<string>();
  const out: CsvRowResult[] = [];
  for (let i = start; i < rows.length; i++) {
    const r = rows[i];
    const errors: string[] = [];
    const date = parseDatePT(r[map.date] ?? "");
    if (!date) errors.push(tr("srv_evo08.data_invalida_v1", { v1: r[map.date] ?? "" }));
    let amt = parseAmount(r[map.amount] ?? "");
    if (amt === null) errors.push(tr("srv_evo08.montante_invalido_v1", { v1: r[map.amount] ?? "" }));
    else {
      if (amt > 0 && !opts.allowPositive) errors.push(tr("srv_evo08.montante_positivo_esperada_despesa_com"));
      amt = Math.abs(amt);
      if (amt === 0) errors.push(tr("srv_evo08.montante_zero"));
    }
    const category = (map.category != null ? r[map.category] ?? "" : "").trim();
    const res: CsvRowResult = { line: i + 1, ok: errors.length === 0, errors, date: date ?? undefined, value: amt ?? undefined, category, note: map.note != null ? (r[map.note] ?? "").trim() : "", parcelName: map.parcel != null ? (r[map.parcel] ?? "").trim() : "" };
    if (res.ok) {
      const k = `${date}|${cents(amt!)}|${category.toLowerCase()}|${(res.note ?? "").trim().toLowerCase()}`;
      if (inFile.has(k)) res.duplicate = "ficheiro"; else if (exist.has(k) || (!category && res.note && semCategoria.has(`${date}|${cents(amt!)}|${res.note.trim().toLowerCase()}`))) res.duplicate = "existente";
      inFile.add(k);
    }
    out.push(res);
  }
  return out;
}

/** Impressão digital estável do conteúdo (FNV-1a 32 bits, sem dependências). */
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  const s = text.replace(/\r\n/g, "\n").trim();
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${s.length}-${h.toString(16)}`;
}

/* ----------------------------------------------------------------- 1. composição dos totais */

type CompositionLine = { label: string; amount: number; kind: "historico" | "inicial" | "movimentos" | "ajustes" | "submetas"; sources: { label: string; amount: number; date?: string }[] };
export type Composition = { parcelId: number; periodFlow: number; accumulated: number; lines: CompositionLine[]; check: number };

/**
 * Explica o acumulado de uma parcela e separa-o do fluxo do período.
 * Reutiliza goalBreakdown (fonte única) e lista os registos de origem. `check` deve ser 0.
 */
export function composeTotal(
  b: { hasOpening: boolean; opening: number; flows: number; txNet: number; adjustments: number; unallocated: number; subs: { sub: { name: string }; balance: number; converted: number | null }[]; total: number; movements: { tx: { type: string; date: string; note?: string }; amount: number }[] },
  monthly: { label: string; amount: number }[],
  periodKeys: Set<string>,
  entries: { kind: string; amount: number; date: string; subgoalId: number | null; note?: string }[],
): Composition {
  const lines: CompositionLine[] = [];
  const flowSources = monthly.filter((m) => toCents(m.amount) !== 0).map((m) => ({ label: tr("srv_evo08.alocacao_label", { label: m.label }), amount: round2(m.amount) }));
  lines.push({ label: b.hasOpening ? tr("srv_evo08.alocacoes_desde_a_data_do_saldo_inicia") : tr("srv_evo08.historico_de_alocacoes"), amount: round2(b.flows), kind: "historico", sources: flowSources });
  if (b.hasOpening) lines.unshift({ label: tr("srv_evo08.saldo_inicial"), amount: round2(b.opening), kind: "inicial", sources: entries.filter((e) => e.kind === "inicial" && e.subgoalId == null).map((e) => ({ label: e.note || tr("srv_evo08.saldo_inicial"), amount: round2(e.amount), date: e.date })) });
  if (toCents(b.txNet) !== 0) lines.push({ label: tr("srv_evo08.aportes_e_retiradas"), amount: round2(b.txNet), kind: "movimentos", sources: b.movements.map(({ tx: t, amount }) => ({ label: `${t.type === "withdrawal" ? "Retirada" : "Aporte"}${t.note ? ` ${t.note}` : ""}`, amount: round2(amount), date: t.date })) }); // só os movimentos que goalBreakdown somou
  if (toCents(b.adjustments) !== 0) lines.push({ label: tr("srv_evo08.ajustes_da_meta"), amount: round2(b.adjustments), kind: "ajustes", sources: entries.filter((e) => e.kind === "ajuste" && e.subgoalId == null).map((e) => ({ label: e.note || "Ajuste", amount: round2(e.amount), date: e.date })) });
  for (const s of b.subs) if (s.converted != null && toCents(s.converted) !== 0) lines.push({ label: `Submeta: ${s.sub.name}`, amount: round2(s.converted), kind: "submetas", sources: [] });
  const sum = sumEuros(lines.map((l) => l.amount));
  const periodFlow = sumEuros(monthly.filter((m) => periodKeys.has(m.label)).map((m) => m.amount));
  return { parcelId: 0, periodFlow, accumulated: round2(b.total), lines, check: round2(sum - b.total) };
}
