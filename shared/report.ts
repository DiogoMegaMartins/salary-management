/**
 * Relatórios: monta as tabelas pedidas a partir dos dados já carregados (função pura, não grava nada)
 * e converte-as em Markdown (para o PDF de `pdf.ts`) ou CSV. O Excel usa as mesmas tabelas.
 */
import { budgetVsRealByCategory, categoryKey, fmtEur, fmtPct, isBudgetExpense, monthLabelOf, type MonthComputed } from "./calc";
import { parcelReturn, type ParcelBase, type ValuationLike } from "./calc";
import { porDistribuir } from "./closing";
import { TRANSACTION_TYPES } from "./constants";
import { csvTexto } from "./csv-safe";
import { tr, localDecimal } from "./i18n/core";
import type { Category, MonthClosure, Transaction } from "./schema";

export const REPORT_PARTS = ["ind", "meses", "cat", "orc", "parc", "cart", "mov"] as const;
export type ReportPart = (typeof REPORT_PARTS)[number];

export const REPORT_TYPES = {
  resumo: ["ind", "meses", "cat", "orc", "parc"],
  anual: ["ind", "meses", "cat", "parc", "cart"],
  despesas: ["cat", "orc", "mov"],
  metas: ["parc", "cart"],
} as const satisfies Record<string, readonly ReportPart[]>;
export type ReportType = keyof typeof REPORT_TYPES;

/** Célula: texto, montante em euros ou fração (0,24 = 24%). `null` fica "—". */
export type Cell = string | { eur: number } | { pct: number; signed?: boolean } | null;
export type ReportSection = { title: string; head: string[]; rows: Cell[][]; empty?: string };
export type Report = { title: string; meta: string[]; sections: ReportSection[] };

type ParcelLike = { id: number; name: string; kind: string; archived?: number; targetAmount?: number | null; targetDate?: string | null };

export type ReportInput = {
  type: ReportType;
  parts: readonly ReportPart[];
  periodLabel: string;
  /** Meses do período e do período anterior com que se compara. */
  computed: MonthComputed[];
  previous: MonthComputed[];
  /** Todos os meses, para saber o que já se tinha posto em cada parcela. */
  allComputed: MonthComputed[];
  parcels: ParcelLike[];
  transactions: Transaction[];
  categories: Category[];
  closures: MonthClosure[];
  valuations: ValuationLike[];
  /** Saldo de partida de cada parcela, como na Carteira. */
  base: Record<number, ParcelBase>;
  generatedAt: string;
  hideAmounts: boolean;
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round2 = (n: number) => Math.round(n * 100 + 1e-9) / 100;
const eur = (n: number): Cell => ({ eur: round2(n) });
const pct = (n: number, signed = false): Cell => ({ pct: n, signed });
const monthName = (c: MonthComputed) => (c.month.label ? monthLabelOf(c.month) : `${c.month.month}/${c.month.year}`);

function totals(list: MonthComputed[]) {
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
}

export function buildReport(i: ReportInput): Report {
  const t = totals(i.computed);
  const p = totals(i.previous);
  const vs = (now: number, before: number): Cell => (i.previous.length && before !== 0 ? pct(now / before - 1, true) : null);
  const monthIds = new Set(i.computed.map((c) => c.month.id));
  const txs = i.transactions.filter((x) => monthIds.has(x.monthId));
  const parcelName = (id: number | null) => i.parcels.find((x) => x.id === id)?.name ?? "";

  const builders: Record<ReportPart, () => ReportSection> = {
    ind: () => ({
      title: tr("reports.parte_ind"),
      head: [tr("reports.col_indicador"), tr("reports.col_valor"), tr("reports.col_anterior")],
      rows: [
        [tr("reports.bruto"), eur(t.gross), vs(t.gross, p.gross)],
        [tr("reports.descontos"), eur(t.descontos), vs(t.descontos, p.descontos)],
        [tr("reports.liquido"), eur(t.net), vs(t.net, p.net)],
        [tr("reports.media_liquido"), eur(t.net / (i.computed.length || 1)), null],
        [tr("reports.gastos"), eur(t.spent), vs(t.spent, p.spent)],
        [tr("reports.poupado"), eur(t.saved), vs(t.saved, p.saved)],
        [tr("reports.taxa_poupanca"), pct(t.rate), null],
        [tr("reports.carga_fiscal"), pct(t.gross > 0 ? t.descontos / t.gross : 0), null],
        [tr("reports.por_distribuir"), eur(porDistribuir(i.computed, i.closures)), null],
      ],
    }),
    meses: () => ({
      title: tr("reports.parte_meses"),
      head: [tr("reports.col_mes"), tr("reports.col_bruto"), tr("reports.liquido"), tr("reports.col_disponivel"), tr("reports.poupado"), tr("reports.gastos")],
      rows: i.computed.map((c) => [monthName(c), eur(c.gross), eur(c.net), eur(c.available), eur(c.byKind.poupanca + c.byKind.investimento), eur(c.byKind.gastos)]),
    }),
    cat: () => {
      // o nome mostrado é o da primeira ocorrência; as retiradas e transferências não contam
      const by = new Map<string, { name: string; value: number }>();
      for (const tx of txs) {
        if (!isBudgetExpense(tx)) continue;
        const name = tx.category.trim() || tr("reports.sem_categoria");
        const row = by.get(categoryKey(name)) ?? { name, value: 0 };
        row.value += tx.value;
        by.set(categoryKey(name), row);
      }
      const rows = Array.from(by.values()).sort((a, b) => b.value - a.value);
      const total = sum(rows.map((r) => r.value));
      return {
        title: tr("reports.parte_cat"),
        head: [tr("reports.col_categoria"), tr("reports.col_total"), tr("reports.col_peso")],
        rows: rows.map((r) => [r.name, eur(r.value), pct(total > 0 ? r.value / total : 0)]),
      };
    },
    orc: () => ({
      title: tr("reports.parte_orc"),
      head: [tr("reports.col_categoria"), tr("reports.col_orcamento"), tr("reports.col_real"), tr("reports.col_desvio"), tr("reports.col_essencial")],
      rows: budgetVsRealByCategory(txs, i.categories, 10).map((r) => [
        r.categoryName,
        r.budget > 0 ? eur(r.budget) : null,
        eur(r.real),
        eur(r.desvioEUR),
        r.essential ? tr("reports.sim") : tr("reports.nao"),
      ]),
    }),
    parc: () => ({
      title: tr("reports.parte_parc"),
      head: [tr("reports.col_parcela"), tr("reports.col_total"), tr("reports.col_peso"), tr("reports.col_meta"), tr("reports.col_ate")],
      rows: i.parcels
        .map((x) => ({ x, total: round2(sum(i.computed.map((c) => c.byParcel[x.id] ?? 0))) }))
        .filter(({ x, total }) => total !== 0 || !x.archived)
        .map(({ x, total }) => [x.name, eur(total), pct(t.available > 0 ? total / t.available : 0), x.targetAmount ? eur(x.targetAmount) : null, x.targetDate || null]),
    }),
    cart: () => {
      // valor de cada parcela com o último registo até ao fim do período
      const last = Math.max(0, ...i.computed.map((c) => c.month.year * 100 + c.month.month));
      const limit = `${Math.floor(last / 100)}-${String(last % 100).padStart(2, "0")}-31`;
      const upTo = i.valuations.filter((v) => v.date <= limit);
      const rows: Cell[][] = [];
      for (const x of i.parcels) {
        if (x.kind === "gastos") continue;
        const ret = parcelReturn(i.base[x.id] ?? 0, i.allComputed, x.id, upTo);
        if (!ret.latest) continue;
        rows.push([x.name, eur(ret.contributed), eur(ret.latest.value), ret.latest.date, eur(ret.gain ?? 0), ret.gainPct != null && !i.hideAmounts ? pct(ret.gainPct, true) : null]);
      }
      return {
        title: tr("reports.parte_cart"),
        head: [tr("reports.col_parcela"), tr("reports.col_posto"), tr("reports.col_valor"), tr("reports.col_data"), tr("reports.col_ganho"), "%"],
        rows,
      };
    },
    mov: () => ({
      title: tr("reports.parte_mov"),
      head: [tr("reports.col_data"), tr("reports.col_tipo"), tr("reports.col_categoria"), tr("reports.col_parcela"), tr("reports.col_descricao"), tr("reports.col_valor")],
      rows: [...txs]
        .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
        .map((x) => [
          x.date.slice(0, 10),
          TRANSACTION_TYPES.find((y) => y.value === x.type)?.label ?? x.type,
          x.category,
          x.type === "transfer" ? `${parcelName(x.parcelId)} > ${parcelName(x.targetParcelId)}` : parcelName(x.parcelId),
          x.note,
          eur(x.value),
        ]),
    }),
  };

  const meta = [
    tr("reports.periodo", { periodo: i.periodLabel, meses: tr("unit.meses", { n: i.computed.length }) }),
    tr("reports.gerado_em", { data: i.generatedAt }),
  ];
  if (i.hideAmounts) meta.push(tr("reports.nota_ocultados"));
  return {
    title: tr(`reports.tipo_${i.type}`),
    meta,
    sections: REPORT_PARTS.filter((k) => i.parts.includes(k)).map((k) => ({ ...builders[k](), empty: tr("reports.sem_dados") })),
  };
}

const HIDDEN = "•••••";

export function cellText(c: Cell, hideAmounts: boolean): string {
  if (c === null) return "—";
  if (typeof c === "string") return c;
  if ("eur" in c) return hideAmounts ? HIDDEN : fmtEur(c.eur);
  return c.signed ? `${c.pct > 0 ? "+" : ""}${localDecimal((c.pct * 100).toFixed(1))}%` : fmtPct(c.pct);
}

/** Texto escrito pela pessoa dentro de uma célula de tabela: `|` e quebras de linha partiam a tabela. */
export function mdCell(s: string): string {
  return String(s ?? "").replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function reportToMarkdown(r: Report, hideAmounts: boolean): string {
  const md = [`# ${r.title}`, "", ...r.meta, "", "---", ""];
  for (const s of r.sections) {
    md.push(`## ${s.title}`, "");
    if (!s.rows.length) md.push(`_${s.empty}_`);
    else {
      md.push(`| ${s.head.join(" | ")} |`, `|${s.head.map(() => "---").join("|")}|`);
      for (const row of s.rows) md.push(`| ${row.map((c) => mdCell(cellText(c, hideAmounts))).join(" | ")} |`);
    }
    md.push("");
  }
  md.push("---", "", `_${tr("reports.rodape")}_`);
  return md.join("\n");
}

/** CSV com `;` (abre no Excel em português). Os montantes vão como número, sem símbolo. */
export function reportToCsv(r: Report, hideAmounts: boolean): string {
  const value = (c: Cell) => (c && typeof c === "object" && "eur" in c && !hideAmounts ? localDecimal(c.eur.toFixed(2)) : cellText(c, hideAmounts));
  const q = (s: string) => `"${csvTexto(s).replace(/"/g, '""')}"`;
  const lines = [q(r.title)];
  for (const s of r.sections) {
    lines.push("", q(s.title), s.head.map(q).join(";"));
    for (const row of s.rows) lines.push(row.map((c) => q(value(c))).join(";"));
  }
  return lines.join("\r\n");
}
