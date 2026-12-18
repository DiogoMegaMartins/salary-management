/** Despesas por mês e dia (EVO-05). */
import { toCents } from "./distribution";
import { categoryKey, isSpendingTx } from "./month";

/* ------------------------------------------------ despesas por mês e dia (EVO-05) */

export type ExpenseFilter = { categoryKey?: string; parcelId?: number; parcelIds?: number[]; search?: string };
export const UNCLASSIFIED = "__sem_categoria__";

/** Despesas = tipos expense e withdrawal (a mesma regra de despesasExtraOf usada nos Meses). Transferências e aportes ficam de fora. */
const isExpenseLike = isSpendingTx;

export function expenseView<T extends { monthId: number; date: string; type: string; value: number; parcelId: number | null; category: string; note: string; id: number }>(
  txs: T[],
  /** `null` = todos os meses (pesquisa em todo o histórico). */
  monthId: number | null,
  f: ExpenseFilter = {},
) {
  const inMonth = monthId == null ? txs : txs.filter((t) => t.monthId === monthId);
  const expenses = inMonth.filter(isExpenseLike);
  const q = (f.search ?? "").trim().toLowerCase();
  const filtered = expenses.filter((t) => {
    if (f.categoryKey === UNCLASSIFIED && t.category.trim() !== "") return false;
    if (f.categoryKey && f.categoryKey !== UNCLASSIFIED && categoryKey(t.category) !== categoryKey(f.categoryKey)) return false;
    if (f.parcelId != null && t.parcelId !== f.parcelId) return false;
    if (f.parcelIds && (t.parcelId == null || !f.parcelIds.includes(t.parcelId))) return false;
    if (q && !`${t.note} ${t.category}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const sum = (a: T[]) => a.reduce((s, t) => s + toCents(t.value), 0) / 100;
  const byDay = new Map<string, T[]>();
  for (const t of filtered) {
    const k = t.date.slice(0, 10);
    byDay.set(k, [...(byDay.get(k) ?? []), t]);
  }
  const days = Array.from(byDay.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => ({ date, items: items.sort((a, b) => b.id - a.id), total: sum(items) }));
  const unclassified = expenses.filter((t) => t.category.trim() === "");
  const others = inMonth.filter((t) => !isExpenseLike(t));
  return {
    monthTotal: sum(expenses),
    filteredTotal: sum(filtered),
    count: expenses.length,
    filteredCount: filtered.length,
    days,
    unclassifiedCount: unclassified.length,
    unclassifiedTotal: sum(unclassified),
    excludedTransfers: inMonth.filter((t) => t.type === "transfer").length,
    excludedOthers: others.length,
  };
}

export type CategoryTotal = { key: string; name: string; total: number; count: number };

/** Total por categoria das despesas de uma lista por dia (a chave `UNCLASSIFIED` junta as sem categoria), da maior para a menor. */
export function categoryTotals(days: { items: { value: number; category: string }[] }[]): CategoryTotal[] {
  const out = new Map<string, { name: string; cents: number; count: number }>();
  for (const d of days) {
    for (const t of d.items) {
      const name = t.category.trim();
      const key = name === "" ? UNCLASSIFIED : categoryKey(name); // o nome mostrado é o da 1ª ocorrência
      const row = out.get(key) ?? { name, cents: 0, count: 0 };
      row.cents += toCents(t.value);
      row.count += 1;
      out.set(key, row);
    }
  }
  return Array.from(out.entries()).map(([key, r]) => ({ key, name: r.name, total: r.cents / 100, count: r.count })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export type RecentExpense = { note: string; category: string; parcelId: number | null };

/**
 * As despesas mais recentes que valem como sugestão: a mais nova primeiro, sem repetir a mesma descrição, categoria e parcela,
 * e só as que têm descrição (é o que se vê na etiqueta).
 */
export function recentExpenses(txs: { id: number; type: string; note: string; category: string; parcelId: number | null }[], max = 5): RecentExpense[] {
  const out: RecentExpense[] = [];
  const seen = new Set<string>();
  for (const t of [...txs].sort((a, b) => b.id - a.id)) {
    if (t.type !== "expense") continue;
    const note = t.note.trim();
    if (!note) continue;
    const k = `${note.toLowerCase()}|${t.category.trim().toLowerCase()}|${t.parcelId ?? ""}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ note, category: t.category.trim(), parcelId: t.parcelId });
    if (out.length >= max) break;
  }
  return out;
}

/** As categorias mais usadas nas despesas recentes (as favoritas primeiro), para os atalhos do formulário. */
export function topCategories(txs: { id: number; type: string; category: string }[], favs: string[] = [], max = 3): string[] {
  const count = new Map<string, number>();
  for (const t of [...txs].sort((a, b) => b.id - a.id).slice(0, 200)) {
    const c = t.category.trim();
    if (t.type === "expense" && c) count.set(c, (count.get(c) ?? 0) + 1);
  }
  const ranked = Array.from(count.entries()).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return Array.from(new Set([...favs.filter((f) => f.trim()), ...ranked])).slice(0, max);
}
