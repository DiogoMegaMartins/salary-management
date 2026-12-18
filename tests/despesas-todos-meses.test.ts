// Despesas: pesquisa em todos os meses (monthId = null).
import { test } from "node:test";
import assert from "node:assert/strict";
import { UNCLASSIFIED, categoryTotals, expenseView } from "../shared/calc/expenses";

const tx = (id: number, monthId: number, date: string, value: number, category: string, note: string, type = "expense") =>
  ({ id, monthId, date, type, value, parcelId: 1, category, note });
const txs = [
  tx(1, 1, "2026-01-10", 10, "Casa", "renda"),
  tx(2, 2, "2026-02-10", 20, "Casa", "renda"),
  tx(3, 2, "2026-02-11", 5, "Comida", "pão"),
  tx(4, 2, "2026-02-12", 100, "", "transferência", "transfer"),
];

test("com mês, só esse mês; com null, todo o histórico", () => {
  assert.equal(expenseView(txs, 2).monthTotal, 25);
  assert.equal(expenseView(txs, null).monthTotal, 35);
  assert.equal(expenseView(txs, null).count, 3);
});

test("a pesquisa em todos os meses encontra em qualquer mês e agrupa por dia", () => {
  const v = expenseView(txs, null, { search: "renda" });
  assert.equal(v.filteredCount, 2);
  assert.equal(v.filteredTotal, 30);
  assert.deepEqual(v.days.map((d) => d.date), ["2026-02-10", "2026-01-10"]);
});

test("transferências continuam fora do total", () => {
  assert.equal(expenseView(txs, null).excludedTransfers, 1);
});

test("categoryTotals: soma por categoria, junta as sem categoria e ordena do maior para o menor", () => {
  const t = (id: number, value: number, category: string) => ({ id, monthId: 1, date: "2026-01-05", type: "expense", value, parcelId: null, category, note: "" });
  const v = expenseView([t(1, 10.1, "Casa"), t(2, 20.2, "Casa"), t(3, 5, ""), t(4, 40, "Café"), t(5, 1, "  ")], 1);
  const r = categoryTotals(v.days);
  assert.deepEqual(r.map((x) => [x.key, x.total, x.count]), [["café", 40, 1], ["casa", 30.3, 2], [UNCLASSIFIED, 6, 2]]);
});

test("categoryTotals e filtro: a mesma categoria com maiúsculas/espaços diferentes é uma só linha", () => {
  const mk = (id: number, value: number, category: string) => ({ id, monthId: 1, date: "2026-01-05", type: "expense", value, parcelId: null, category, note: "" });
  const txs = [mk(1, 40, "Supermercado"), mk(2, 60, " supermercado ")];
  const rows = categoryTotals(expenseView(txs, 1).days);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].name.trim().toLowerCase(), rows[0].total, rows[0].count], ["supermercado", 100, 2]);
  assert.equal(expenseView(txs, 1, { categoryKey: rows[0].key }).filteredTotal, 100);
});
