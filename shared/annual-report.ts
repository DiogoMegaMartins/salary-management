/**
 * Relatório anual em Markdown (depois convertido em PDF por `markdownToPdf`). Função pura: recebe os dados
 * já carregados, não lê nem escreve nada. O relatório do período filtrado fica em `client/src/lib/monthly-report.ts`.
 */
import { categoryKey, fmtEur, fmtPct, isBudgetExpense, monthLabelOf } from "./calc/month";
import { tr } from "./i18n/core";
import { parcelReturn, type ParcelBase, type ValuationLike } from "./calc/portfolio";
import type { MonthComputed } from "./calc/month";

type ParcelLike = { id: number; name: string; kind: string; archived?: number };
type TxLike = { monthId: number; type: string; value: number; category: string };

export type AnnualReportInput = {
  year: number;
  /** Todos os meses calculados, de todos os anos. */
  computed: MonthComputed[];
  parcels: ParcelLike[];
  transactions: TxLike[];
  valuations: ValuationLike[];
  /** Saldo de partida de cada parcela (saldo inicial, ajustes e submetas), como na Carteira. */
  base: Record<number, ParcelBase>;
  hideAmounts: boolean;
  generatedAt: string;
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round2 = (n: number) => Math.round(n * 100 + 1e-9) / 100;

/** Texto escrito pela pessoa dentro de uma célula de tabela: `|` e quebras de linha partiam a tabela. */
export function mdCell(s: string): string {
  return String(s ?? "").replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function buildAnnualReportMarkdown(i: AnnualReportInput): string {
  const eur = (n: number) => (i.hideAmounts ? "•••••" : fmtEur(n));
  const year = i.computed.filter((c) => c.month.year === i.year);
  const prev = i.computed.filter((c) => c.month.year === i.year - 1);
  const totals = (list: MonthComputed[]) => {
    const available = sum(list.map((c) => c.available));
    const saved = sum(list.map((c) => c.byKind.poupanca + c.byKind.investimento));
    return {
      gross: sum(list.map((c) => c.gross)),
      descontos: sum(list.map((c) => c.descontos)),
      net: sum(list.map((c) => c.net)),
      available,
      saved,
      spent: sum(list.map((c) => c.byKind.gastos)),
      rate: available > 0 ? saved / available : 0,
    };
  };
  const t = totals(year);
  const p = totals(prev);
  const vs = (cur: number, before: number) => (prev.length && before !== 0 ? `${cur / before - 1 > 0 ? "+" : ""}${((cur / before - 1) * 100).toFixed(1).replace(".", ",")}%` : "—");

  const md: string[] = [];
  md.push(tr("annual_report.titulo", { year: i.year }), "");
  md.push(tr("annual_report.ano", { year: i.year, n: year.length }));
  md.push(tr("monthly_report.gerado_em_generatedat", { generatedAt: i.generatedAt }));
  if (i.hideAmounts) md.push(tr("annual_report.nota_valores_monetarios_ocultados_nest"));
  md.push("", "---", "");

  if (year.length === 0) {
    md.push(tr("annual_report.nao_ha_meses_registados_em_year", { year: i.year }));
    return md.join("\n");
  }

  md.push(tr("report.h.resumo_do_ano"), "");
  md.push(tr("annual_report.indicador_year_vs_v2", { year: i.year, v2: i.year - 1 }), "|---|---|---|");
  md.push(tr("annual_report.rendimento_bruto_v1_v2", { v1: eur(t.gross), v2: vs(t.gross, p.gross) }));
  md.push(tr("annual_report.descontos_irs_e_ss_v1_v2", { v1: eur(t.descontos), v2: vs(t.descontos, p.descontos) }));
  md.push(tr("annual_report.liquido_v1_v2", { v1: eur(t.net), v2: vs(t.net, p.net) }));
  md.push(tr("monthly_report.media_mensal_liquido_v1", { v1: eur(t.net / year.length) }));
  md.push(tr("monthly_report.gastos_v1_v2", { v1: eur(t.spent), v2: vs(t.spent, p.spent) }));
  md.push(tr("annual_report.poupanca_e_investimento_v1_v2", { v1: eur(t.saved), v2: vs(t.saved, p.saved) }));
  md.push(tr("monthly_report.taxa_de_poupanca_v1", { v1: fmtPct(t.rate) }));
  md.push(tr("monthly_report.carga_fiscal_efetiva_v1", { v1: fmtPct(t.gross > 0 ? t.descontos / t.gross : 0) }), "");

  md.push(tr("report.h.mes_a_mes"), "");
  md.push(tr("annual_report.mes_bruto_liquido_disponivel_poupado_g"), "|---|---|---|---|---|---|");
  for (const c of year) {
    md.push(`| ${c.month.label ? mdCell(monthLabelOf(c.month)) : `${c.month.month}/${c.month.year}`} | ${eur(c.gross)} | ${eur(c.net)} | ${eur(c.available)} | ${eur(c.byKind.poupanca + c.byKind.investimento)} | ${eur(c.byKind.gastos)} |`);
  }
  md.push("");

  md.push(tr("report.h.parcelas_no_ano"), "");
  md.push(tr("annual_report.parcela_total_alocado_peso"), "|---|---|---|");
  for (const parcel of i.parcels) {
    const total = round2(sum(year.map((c) => c.byParcel[parcel.id] ?? 0)));
    if (total === 0 && parcel.archived) continue;
    md.push(`| ${mdCell(parcel.name)} | ${eur(total)} | ${fmtPct(t.available > 0 ? total / t.available : 0)} |`);
  }
  md.push("");

  const monthIds = new Set(year.map((c) => c.month.id));
  const byCategory = new Map<string, { name: string; value: number }>();
  for (const tx of i.transactions) {
    if (!monthIds.has(tx.monthId) || !isBudgetExpense(tx)) continue;
    const name = tx.category.trim() || "(sem categoria)";
    const key = categoryKey(name);
    const row = byCategory.get(key) ?? { name, value: 0 }; // o nome mostrado é o da 1ª ocorrência
    row.value += tx.value;
    byCategory.set(key, row);
  }
  md.push(tr("report.h.despesas_por_categoria"), "");
  if (byCategory.size === 0) {
    md.push(tr("annual_report.sem_despesas_registadas_neste_ano"), "");
  } else {
    const rows = Array.from(byCategory.values()).sort((a, b) => b.value - a.value).slice(0, 12);
    const total = sum(Array.from(byCategory.values(), (r) => r.value));
    md.push(tr("annual_report.categoria_total_peso"), "|---|---|---|");
    for (const { name, value } of rows) md.push(`| ${mdCell(name)} | ${eur(round2(value))} | ${fmtPct(total > 0 ? value / total : 0)} |`);
    md.push("");
  }

  // valor atual das parcelas, com o último valor registado até ao fim do ano
  const limit = `${i.year}-12-31`;
  const upTo = i.valuations.filter((v) => v.date <= limit);
  const returns = i.parcels
    .filter((parcel) => parcel.kind !== "gastos")
    .map((parcel) => ({ parcel, ret: parcelReturn(i.base[parcel.id] ?? 0, i.computed, parcel.id, upTo) }))
    .filter((r) => r.ret.latest);
  if (returns.length) {
    md.push(tr("report.h.valor_das_parcelas_no_fim_do_ano"), "");
    md.push(tr("annual_report.parcela_posto_valor_ganho_ou_perda"), "|---|---|---|---|");
    for (const { parcel, ret } of returns) {
      const g = ret.gain ?? 0;
      const gain = Math.abs(g) < 0.005 ? eur(0) : `${g > 0 ? "+" : "-"}${eur(Math.abs(g))}`;
      md.push(`| ${mdCell(parcel.name)} | ${eur(ret.contributed)} | ${eur(ret.latest!.value)} (${ret.latest!.date}) | ${gain}${ret.gainPct != null && !i.hideAmounts ? ` (${(ret.gainPct * 100).toFixed(1).replace(".", ",")}%)` : ""} |`);
    }
    md.push("");
  }

  md.push("---", "", tr("annual_report.relatorio_gerado_automaticamente_pela_"));
  return md.join("\n");
}
