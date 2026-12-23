import { porDistribuir } from "@shared/closing";
import type { MonthClosure } from "@shared/schema";
import type { Category, Month } from "@shared/schema";
import { tr, currentLocale, localDecimal } from "@/i18n/core";
import { markdownToPdf } from "@shared/pdf";
import { buildAnnualReportMarkdown, mdCell } from "@shared/annual-report";
import { goalBaseAt } from "@/components/goal-panel";
import type { Derived } from "@/lib/app";
import {
  budgetVsRealByCategory,
  fmtEur,
  fmtPct,
  monthLabelOf,
  type MonthComputed,
  type ParcelBase,
} from "@shared/calc";

/**
 * SM-010: relatório mensal/periódico arquivável, gerado inteiramente no
 * cliente a partir dos dados já carregados e do período filtrado (SM-008).
 * Não faz nenhuma chamada de escrita ao servidor — a exportação não altera
 * dados da aplicação.
 */
export type ReportOptions = {
  /** Fechos de mês, para não contar duas vezes o dinheiro transportado. */
  closures?: MonthClosure[];
  hideAmounts: boolean;
};

const mask = (s: string, hide: boolean) => (hide ? "•••••" : s);

function buildMonthlyReportMarkdown(
  d: Derived,
  categories: Category[],
  opts: ReportOptions,
): string {
  const { hideAmounts } = opts;
  const eur = (n: number) => mask(fmtEur(n), hideAmounts);
  const now = new Date();
  const generatedAt = now.toLocaleString(currentLocale(), { dateStyle: "long", timeStyle: "short" });

  const c = d.computed;
  const n = c.length || 1;
  const netTotal = c.reduce((a, x) => a + x.net, 0);
  const grossTotal = c.reduce((a, x) => a + x.gross, 0);
  const descontosTotal = c.reduce((a, x) => a + x.descontos, 0);
  const availableTotal = c.reduce((a, x) => a + x.available, 0);
  const remainingTotal = porDistribuir(c, opts.closures ?? []);
  const savedTotal = c.reduce((a, x) => a + x.byKind.poupanca + x.byKind.investimento, 0);
  const spentTotal = c.reduce((a, x) => a + x.byKind.gastos, 0);
  const savingsRate = availableTotal > 0 ? savedTotal / availableTotal : 0;
  const effectiveTax = grossTotal > 0 ? descontosTotal / grossTotal : 0;

  const pc = d.previousComputed;
  const prevNetTotal = pc.reduce((a, x) => a + x.net, 0);
  const prevSavedTotal = pc.reduce((a, x) => a + x.byKind.poupanca + x.byKind.investimento, 0);
  const prevSpentTotal = pc.reduce((a, x) => a + x.byKind.gastos, 0);
  const pct = (curr: number, prev: number) => (prev !== 0 ? localDecimal(((curr / prev - 1) * 100).toFixed(1)) : null);

  const alerts = d.computed
    .map((x, i) => ({ month: d.months[i], remaining: x.remaining }))
    .filter((a) => a.remaining < -0.005);

  const monthIds = new Set(d.months.map((m) => m.id));
  const txsInPeriod = d.allTransactions.filter((t) => monthIds.has(t.monthId));
  const budgetRows = budgetVsRealByCategory(txsInPeriod, categories, 10);

  const md: string[] = [];

  md.push(tr("monthly_report.titulo"));
  md.push("");
  md.push(tr("monthly_report.periodo", { periodLabel: d.periodLabel, meses: tr("unit.meses", { n: d.months.length }) }));
  md.push(tr("monthly_report.gerado_em_generatedat", { generatedAt: generatedAt }));
  if (hideAmounts) md.push(tr("monthly_report.nota_ocultados"));
  md.push("");
  md.push("---");
  md.push("");

  md.push(tr("report.h.indicadores_principais"));
  md.push("");
  md.push(tr("monthly_report.indicador_valor_vs_periodo_anterior"));
  md.push("|---|---|---|");
  md.push(tr("monthly_report.liquido_total_v1_v2", { v1: eur(netTotal), v2: pct(netTotal, prevNetTotal) != null ? `${pct(netTotal, prevNetTotal)}%` : "—" }));
  md.push(tr("monthly_report.media_mensal_liquido_v1", { v1: eur(netTotal / n) }));
  md.push(tr("monthly_report.taxa_de_poupanca_v1", { v1: fmtPct(savingsRate) }));
  md.push(tr("monthly_report.gastos_v1_v2", { v1: eur(spentTotal), v2: pct(spentTotal, prevSpentTotal) != null ? `${pct(spentTotal, prevSpentTotal)}%` : "—" }));
  md.push(tr("monthly_report.poupanca_investimento_v1_v2", { v1: eur(savedTotal), v2: pct(savedTotal, prevSavedTotal) != null ? `${pct(savedTotal, prevSavedTotal)}%` : "—" }));
  md.push(tr("monthly_report.carga_fiscal_efetiva_v1", { v1: fmtPct(effectiveTax) }));
  md.push(tr("monthly_report.por_alocar_restante_v1", { v1: eur(remainingTotal) }));
  md.push("");

  if (alerts.length > 0) {
    md.push(tr("monthly_report.alertas", { n: alerts.length, lista: alerts.map((a) => `${a.month.label ? monthLabelOf(a.month) : `${a.month.month}/${a.month.year}`} (${eur(a.remaining)})`).join(", ") }));
    md.push("");
  } else {
    md.push(tr("monthly_report.sem_alertas"));
    md.push("");
  }

  md.push(tr("report.h.orcamento_vs_real_por_categoria"));
  md.push("");
  if (budgetRows.length === 0) {
    md.push(tr("monthly_report.sem_categorias_ou_despesas_registadas_"));
  } else {
    md.push(tr("monthly_report.categoria_orcamento_real_desvio_essenc"));
    md.push("|---|---|---|---|---|");
    for (const r of budgetRows) {
      const desvioLabel = `${r.desvioEUR >= 0 ? "+" : ""}${eur(r.desvioEUR)}${r.overBudget ? " ⚠️" : ""}`;
      md.push(
        `| ${mdCell(r.categoryName)} | ${r.budget > 0 ? eur(r.budget) : "—"} | ${eur(r.real)} | ${desvioLabel} | ${r.essential ? "Sim" : tr("monthly_report.nao")} |`,
      );
    }
  }
  md.push("");

  md.push(tr("report.h.parcelas_no_periodo"));
  md.push("");
  md.push(tr("monthly_report.parcela_total_peso_meta"));
  md.push("|---|---|---|---|");
  for (const p of d.parcels) {
    const total = d.computed.reduce((a, x) => a + (x.byParcel[p.id] ?? 0), 0);
    const weight = availableTotal > 0 ? total / availableTotal : 0;
    const goalLabel = p.targetAmount
      ? `${eur(p.targetAmount)}${p.targetDate ? tr("monthly_report.ate_data", { data: p.targetDate }) : ""}`
      : "—";
    md.push(`| ${mdCell(p.name)} | ${eur(total)} | ${fmtPct(weight)} | ${goalLabel} |`);
  }
  md.push("");

  md.push(tr("report.h.meses_incluidos"));
  md.push("");
  md.push(tr("monthly_report.mes_bruto_liquido_disponivel_alocado_r"));
  md.push("|---|---|---|---|---|---|");
  for (let i = 0; i < d.months.length; i++) {
    const m = d.months[i];
    const mc: MonthComputed = d.computed[i];
    md.push(
      `| ${monthRowLabel(m)} | ${eur(mc.gross)} | ${eur(mc.net)} | ${eur(mc.available)} | ${eur(mc.allocated)} | ${eur(mc.remaining)} |`,
    );
  }
  md.push("");

  md.push("---");
  md.push("");
  md.push(
    tr("monthly_report.rodape_gerado"),
  );

  return md.join("\n");
}

function monthRowLabel(m: Month) {
  return m.label ? monthLabelOf(m) : `${m.month}/${m.year}`;
}

/** PDF do relatório, gerado no navegador (sem pedidos ao servidor). */
export function buildMonthlyReportPdf(
  d: Derived,
  categories: Category[],
  opts: ReportOptions,
): Uint8Array {
  return markdownToPdf(buildMonthlyReportMarkdown(d, categories, opts), {
    title: tr("monthly_report.relatorio_mensal_periodlabel", { periodLabel: d.periodLabel }),
    footer: tr("monthly_report.rodape_app"),
  });
}

/** PDF do relatório de um ano completo (independente do período filtrado). */
export function buildAnnualReportPdf(d: Derived, year: number, opts: ReportOptions): Uint8Array {
  // saldo de partida de cada parcela, como na Carteira: acumulado à data da avaliação menos as alocações até lá
  const base: Record<number, ParcelBase> = {};
  for (const p of d.parcels) base[p.id] = (asOf) => goalBaseAt(d.state, p, d.allComputed, asOf);
  const md = buildAnnualReportMarkdown({
    year,
    computed: d.allComputed,
    parcels: d.parcels,
    transactions: d.allTransactions,
    valuations: d.state.valuations ?? [],
    base,
    hideAmounts: opts.hideAmounts,
    generatedAt: new Date().toLocaleString(currentLocale(), { dateStyle: "long", timeStyle: "short" }),
  });
  return markdownToPdf(md, { title: tr("monthly_report.relatorio_anual_year", { year: year }), footer: tr("monthly_report.rodape_app") });
}

export function downloadPdf(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
