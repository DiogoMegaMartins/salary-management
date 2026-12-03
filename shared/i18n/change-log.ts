import { tr, type TKey } from "./core";
import { fmtEur } from "../calc/month";

/**
 * Histórico de alterações: o servidor grava sempre em português (é um registo, não muda com o idioma);
 * ao mostrar, a entidade, a ação e o resumo traduzem-se. Reconhece também os registos antigos, que têm o mesmo formato.
 */
export type ChangeRow = { entity: string; action: string; summary: string };

const ENTITY: Record<string, TKey> = {
  "movimento": "log.e.movimento", "alocação": "log.e.alocacao", "distribuição": "log.e.distribuicao", "ativos": "log.e.ativos",
  "mês": "log.e.mes", "month": "log.e.mes", "saldo/ajuste": "log.e.saldo_ajuste", "submeta": "log.e.submeta",
  "recorrência": "log.e.recorrencia", "reserva": "log.e.reserva", "importação": "log.e.importacao",
};
const ACTION: Record<string, TKey> = {
  criar: "log.a.criar", alterar: "log.a.alterar", eliminar: "log.a.eliminar", fechar: "log.a.fechar", reabrir: "log.a.reabrir", importar: "log.a.importar",
};
const TYPE: Record<string, TKey> = { expense: "tt.expense", transfer: "tt.transfer", withdrawal: "tt.withdrawal", contribution: "tt.contribution" };
const DEST: Record<string, TKey> = { transportar: "log.d.transportar", reforcar: "log.d.reforcar", manter: "log.d.manter" };
const KIND: Record<string, TKey> = { inicial: "log.k.inicial", ajuste: "log.k.ajuste" };

const eur = (v: string) => fmtEur(Number(v));

export function describeSummary(entity: string, summary: string): string {
  let m: RegExpExecArray | null;
  if ((m = /^(expense|transfer|withdrawal|contribution) (-?[\d.]+) € em (\d{4}-\d{2}-\d{2})$/.exec(summary))) return tr("log.s.movimento_valor_data", { tipo: tr(TYPE[m[1]]), valor: eur(m[2]), data: m[3] });
  if (summary === "movimento") return tr("log.s.movimento");
  if ((m = /^mês (\d+), parcela (\d+): ([\d.]+) (%|€)$/.exec(summary))) return tr("log.s.mes_parcela_valor", { mes: m[1], parcela: m[2], valor: m[4] === "€" ? eur(m[3]) : `${m[3]} %` });
  if ((m = /^mês (\d+), parcela (\d+)$/.exec(summary))) return tr("log.s.mes_parcela", { mes: m[1], parcela: m[2] });
  if ((m = /^campos: (.*)$/.exec(summary))) return tr("log.s.campos", { campos: m[1] });
  if ((m = /^mês (\d+)$/.exec(summary))) return tr("log.s.mes_id", { id: m[1] });
  if ((m = /^recorrência (\d+)$/.exec(summary))) return tr("log.s.recorrencia_id", { id: m[1] });
  if ((m = /^reserva (\d+)$/.exec(summary))) return tr("log.s.reserva_id", { id: m[1] });
  if ((m = /^restante (-?[\d.]+) € → (\w+)$/.exec(summary))) return tr("log.s.restante", { valor: eur(m[1]), destino: DEST[m[2]] ? tr(DEST[m[2]]) : m[2] });
  if ((m = /^ocorrência (.+) ignorada$/.exec(summary))) return tr("log.s.ocorrencia_ignorada", { chave: m[1] });
  if ((m = /^paga \(([\d.]+) €\)$/.exec(summary))) return tr("log.s.paga", { valor: eur(m[1]) });
  if ((m = /^(\d+) movimentos \((.*)\)$/.exec(summary))) return tr("log.s.importados", { n: m[1], ficheiro: m[2] });
  if (summary.startsWith("{") && summary.endsWith("}")) {
    try {
      const j = JSON.parse(summary) as { kind?: string; amount?: number; name?: string };
      const parts = [j.kind ? (KIND[j.kind] ? tr(KIND[j.kind]) : j.kind) : "", j.amount != null ? fmtEur(Number(j.amount)) : "", j.name ?? ""].filter(Boolean);
      return parts.join(" · ");
    } catch { /* fica como está */ }
  }
  if ((entity === "recorrência" || entity === "reserva") && (m = /^(.+) (-?[\d.]+) €$/.exec(summary))) return `${m[1]} · ${eur(m[2])}`;
  return summary;
}

export function describeChange(l: ChangeRow): ChangeRow {
  return {
    entity: ENTITY[l.entity] ? tr(ENTITY[l.entity]) : l.entity,
    action: ACTION[l.action] ? tr(ACTION[l.action]) : l.action,
    summary: describeSummary(l.entity, l.summary),
  };
}
