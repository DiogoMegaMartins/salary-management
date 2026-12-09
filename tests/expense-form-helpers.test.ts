import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetImpact, recentExpenses, topCategories } from "../shared/calc";

const tx = (id: number, monthId: number, value: number, category: string, note = "", type = "expense", parcelId: number | null = 1) => ({ id, monthId, value, category, note, type, parcelId }) as any;
const cat = (name: string, monthlyBudget: number, active = 1) => ({ id: 1, name, monthlyBudget, essential: 0, active, sortOrder: 0 }) as any;

test("budgetImpact: quanto estava gasto na categoria, quanto fica e se excede; sem orçamento não há efeito", () => {
  const txs = [tx(1, 5, 100, "Supermercado"), tx(2, 5, 10.2, " supermercado "), tx(3, 6, 999, "Supermercado"), tx(4, 5, 50, "Casa"), tx(5, 5, 20, "Supermercado", "", "withdrawal")];
  const r = budgetImpact(txs, [cat("Supermercado", 200)], 5, "Supermercado", 42.3)!;
  assert.deepEqual([r.budget, r.before, r.after, r.left, r.over], [200, 110.2, 152.5, 47.5, false]);
  assert.equal(budgetImpact(txs, [cat("Supermercado", 200)], 5, "Supermercado", 100)!.over, true);
  assert.equal(budgetImpact(txs, [cat("Supermercado", 200)], 5, "Supermercado", 100)!.left, -10.2);
  // ao editar, a própria despesa não conta duas vezes
  assert.equal(budgetImpact(txs, [cat("Supermercado", 200)], 5, "Supermercado", 100, 1)!.before, 10.2);
  assert.equal(budgetImpact(txs, [cat("Casa", 0)], 5, "Casa", 10), null);
  assert.equal(budgetImpact(txs, [cat("Casa", 100, 0)], 5, "Casa", 10), null);
  assert.equal(budgetImpact(txs, [cat("Casa", 100)], 5, "", 10), null);
});

test("recentExpenses: as mais novas, sem repetir e só com descrição", () => {
  const txs = [tx(1, 1, 5, "Café", "Café"), tx(2, 1, 54, "Supermercado", "Pingo Doce"), tx(3, 1, 9, "Café", "café"), tx(4, 1, 7, "", ""), tx(5, 1, 40, "Combustível", "Galp"), tx(6, 1, 100, "X", "Transf", "transfer")];
  const r = recentExpenses(txs, 5);
  assert.deepEqual(r.map((x) => x.note), ["Galp", "café", "Pingo Doce"]);
  assert.equal(recentExpenses(txs, 2).length, 2);
});

test("topCategories: as favoritas primeiro e depois as mais usadas", () => {
  const txs = [tx(1, 1, 1, "A"), tx(2, 1, 1, "B"), tx(3, 1, 1, "B"), tx(4, 1, 1, "C"), tx(5, 1, 1, "C"), tx(6, 1, 1, "C"), tx(7, 1, 1, "")];
  assert.deepEqual(topCategories(txs), ["C", "B", "A"]);
  assert.deepEqual(topCategories(txs, ["A"]), ["A", "C", "B"]);
  assert.deepEqual(topCategories(txs, [], 2), ["C", "B"]);
});
