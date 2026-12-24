// Relatórios: tabelas, Markdown/PDF e CSV a partir de dados sintéticos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, reportToCsv, reportToMarkdown, REPORT_PARTS, type ReportInput } from "../shared/report";
import { markdownToPdf } from "../shared/pdf";

const mc = (id: number, year: number, month: number, net: number, saved: number, spent: number): any => ({
  month: { id, year, month, label: `M${month}/${year}` },
  gross: net + 100, descontos: 100, net, available: net, allocated: saved + spent, remaining: 0, ss: 0, irs: 0, meal: 0, savingsRate: 0,
  byParcel: { 1: spent, 2: saved },
  byKind: { gastos: spent, poupanca: saved, investimento: 0 },
});
const all = [mc(1, 2025, 12, 1000, 200, 800), mc(2, 2026, 1, 1200, 300, 900), mc(3, 2026, 2, 1200, 400, 800)];
const tx = (id: number, monthId: number, type: string, value: number, category: string, note = ""): any =>
  ({ id, monthId, type, value, category, note, date: "2026-02-01", parcelId: 1, targetParcelId: null });
const input = (over: Partial<ReportInput> = {}): ReportInput => ({
  type: "anual",
  parts: REPORT_PARTS,
  periodLabel: "2026",
  computed: all.slice(1),
  previous: all.slice(0, 1),
  allComputed: all,
  parcels: [{ id: 1, name: "Gastos", kind: "gastos" }, { id: 2, name: "ETF", kind: "investimento" }],
  transactions: [tx(1, 2, "expense", 40, "Supermercado", "=1+1"), tx(2, 3, "expense", 60, "supermercado "), tx(3, 3, "withdrawal", 200, "Seguro"), tx(4, 1, "expense", 777, "Outro ano")],
  categories: [],
  closures: [],
  valuations: [{ id: 1, parcelId: 2, date: "2026-02-28", value: 800 }, { id: 2, parcelId: 2, date: "2027-01-01", value: 5 }],
  base: { 2: 0 },
  generatedAt: "hoje",
  hideAmounts: false,
  ...over,
});
// fmtEur usa espaços não separáveis
const md = (over: Partial<ReportInput> = {}) => reportToMarkdown(buildReport(input(over)), !!over.hideAmounts).replace(/\u00a0/g, " ");

test("indicadores somam o período e comparam com o anterior", () => {
  const out = md();
  assert.match(out, /# Relatório anual/);
  assert.match(out, /\| Líquido \| 2 ?400,00 € \| \+140,0% \|/);
  assert.match(out, /\| Gastos \| 1 ?700,00 € \| \+112,5% \|/);
  assert.doesNotMatch(out, /Outro ano/);
});

test("categorias somam sem olhar a maiúsculas e deixam as retiradas de fora", () => {
  const out = md({ parts: ["cat"] });
  assert.match(out, /\| Supermercado \| 100,00 € \| 100,0% \|/);
  assert.doesNotMatch(out, /Seguro/);
});

test("só entram as partes escolhidas", () => {
  const out = md({ parts: ["mov"] });
  assert.match(out, /## Movimentos um a um/);
  assert.doesNotMatch(out, /## Indicadores/);
});

test("carteira usa o último valor até ao fim do período e o posto até esse mês", () => {
  // posto = 200 + 300 + 400 = 900; valor 800 → perda de 100
  assert.match(md({ parts: ["cart"] }), /\| ETF \| 900,00 € \| 800,00 € \| 2026-02-28 \| -100,00 € \| -11,1% \|/);
});

test("ocultar valores troca os montantes no PDF e no CSV", () => {
  const r = buildReport(input({ hideAmounts: true }));
  for (const out of [reportToMarkdown(r, true), reportToCsv(r, true)]) {
    assert.match(out, /•••••/);
    assert.doesNotMatch(out, /€|-11,1%/);
  }
});

test("CSV leva números sem símbolo e não deixa texto passar por fórmula", () => {
  const out = reportToCsv(buildReport(input({ parts: ["mov"] })), false);
  assert.match(out, /"'=1\+1";"40,00"/);
});

test("período sem meses explica e o PDF gera-se", () => {
  const out = md({ computed: [], previous: [], parts: ["meses"] });
  assert.match(out, /Sem dados neste período/);
  const pdf = markdownToPdf(out, { title: "Relatório", footer: "x" });
  assert.equal(Buffer.from(pdf.subarray(0, 8)).toString("latin1"), "%PDF-1.4");
});
