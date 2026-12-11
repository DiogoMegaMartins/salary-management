import { tr } from "./i18n/core";
import { monthPatchProblem } from "./month-patch";
/** Only operations with explicit local projection and server validation may be queued. */
/** Os dados de uma operação offline. Chegam de fora (da fila local ou do servidor), por isso só se lê o que for verificado. */
export type OfflineData = Record<string, unknown>;
export type OfflineOp = { method: string; url: string; data: OfflineData; localId: number };
type Linha = { id: number; [campo: string]: unknown };
/** A parte do estado da app que a projeção offline lê e altera. */
export type OfflineState = {
  months: (Linha & { year: number; month: number; status?: string })[];
  parcels: Linha[];
  allocations: (Linha & { monthId: number; parcelId: number })[];
  transactions: Linha[];
  allocationAssets: (Linha & { allocationId: number; platformId: number })[];
  allocationPlatforms: (Linha & { allocationId: number })[];
};
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export function supportsOffline(method: string, url: string) {
  return (method === "PATCH" && /^\/api\/months\/\d+$/.test(url)) ||
    (method === "PUT" && (url === "/api/allocations" || /^\/api\/months\/\d+\/parcels\/\d+\/distribution(?:\/\d+\/assets)?$/.test(url))) ||
    (method === "POST" && url === "/api/transactions");
}
export function projectOffline(state: OfflineState, op: OfflineOp) {
  const d = op.data;
  const parts = op.url.split("/");
  const monthId = op.url === "/api/allocations" || op.url === "/api/transactions" ? Number(d.monthId) : Number(parts[3]);
  const month = state.months.find((m) => m.id === monthId);
  if (!month) throw new Error(tr("srv_offline.mes_nao_encontrado_na_copia_offline"));
  if (month.status === "fechado") throw new Error(tr("srv_offline.mes_fechado_reabre_o_online_antes_de_e"));
  if (op.method === "PATCH") {
    if ("status" in d || "carryIn" in d || "id" in d) throw new Error(tr("srv_offline.estado_e_transporte_exigem_ligacao"));
    // as mesmas regras do servidor: um valor que ele recusaria não pode ficar na fila, porque bloquearia todas as sincronizações
    if (monthPatchProblem(d)) throw new Error(tr("srv_offline.dados_do_mes_invalidos"));
    Object.assign(month, d);
    return month;
  }
  if (op.url === "/api/allocations") {
    if ((d.mode !== "fixo" && d.mode !== "percentagem") || !num(d.value) || d.value < 0 || d.value > 1e12) throw new Error(tr("srv_offline.valor_de_divisao_invalido"));
    if (d.mode === "percentagem" && d.value > 100) throw new Error(tr("srv_routes.a_percentagem_nao_pode_passar_de_100"));
    if (!state.parcels.some((p) => p.id === d.parcelId)) throw new Error(tr("srv_offline.parcela_invalida"));
    let a = state.allocations.find((a) => a.monthId === monthId && a.parcelId === d.parcelId);
    // como o servidor: «entra neste mês» guarda-se como 1 ou 0 (o cálculo só reconhece 0)
    const campos = "included" in d ? { ...d, included: d.included ? 1 : 0 } : d;
    if (!a) { a = { id: op.localId, monthId, parcelId: Number(d.parcelId), ...campos }; state.allocations.push(a); } else Object.assign(a, campos);
    return a;
  }
  if (op.url === "/api/transactions") {
    if (d.type !== "expense" || !num(d.value) || d.value <= 0 || typeof d.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) throw new Error(tr("srv_offline.offline_permite_registar_despesas_vali"));
    // como no servidor: a data decide o mês. Se o mês dessa data não existe ou está fechado, recusa-se já aqui;
    // senão a operação ficava na fila e bloqueava a sincronização (e todas as escritas) para sempre.
    const [y, mo] = d.date.split("-").map(Number);
    if (month.year !== y || month.month !== mo) {
      const target = state.months
        .filter((m) => m.year === y && m.month === mo)
        .sort((a, b) => Number(a.status === "fechado") - Number(b.status === "fechado") || a.id - b.id)[0];
      if (!target) throw new Error(tr("srv_offline.nao_existe_o_mes_v1_y_cria_esse_mes_co", { v1: String(mo).padStart(2, "0"), y: y }));
      if (target.status === "fechado") throw new Error(tr("srv_offline.o_mes_da_data_indicada_esta_fechado_re"));
      d.monthId = target.id;
    }
    const row = { ...d, id: op.localId, createdAt: new Date().toISOString() };
    state.transactions.push(row);
    return row;
  }
  const parcelId = Number(parts[5]);
  const allocation = state.allocations.find((a) => a.monthId === monthId && a.parcelId === parcelId);
  if (!allocation || !Array.isArray(d.lines)) throw new Error(tr("srv_offline.guarda_a_alocacao_antes_de_distribuir"));
  const lines = d.lines as Record<string, unknown>[];
  if (parts[8] === "assets") {
    const platformId = Number(parts[7]);
    state.allocationAssets = state.allocationAssets.filter((a) => a.allocationId !== allocation.id || a.platformId !== platformId);
    const rows = lines.map((line, i: number) => ({ ...line, id: op.localId - i, allocationId: allocation.id, platformId, position: i }));
    state.allocationAssets.push(...rows);
    return rows;
  }
  state.allocationPlatforms = state.allocationPlatforms.filter((a) => a.allocationId !== allocation.id);
  const rows = lines.map((line, i: number) => ({ ...line, id: op.localId - i, allocationId: allocation.id, position: i }));
  state.allocationPlatforms.push(...rows);
  return rows;
}
