/** Despesas por mês e dia (EVO-05). */
import { toCents } from "./distribution";

/* ------------------------------------------------ despesas por mês e dia (EVO-05) */

export type ExpenseFilter = { categoryKey?: string; parcelId?: number; parcelIds?: number[]; search?: string };
export const UNCLASSIFIED = "__sem_categoria__";

/** Despesas = tipos expense e withdrawal (a mesma regra de despesasExtraOf usada nos Meses). Transferências e aportes ficam de fora. */
const isExpenseLike = (t: { type: string }) => t.type === "expense" || t.type === "withdrawal";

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
    if (f.categoryKey && f.categoryKey !== UNCLASSIFIED && t.category.trim() !== f.categoryKey) return false;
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
      const key = name === "" ? UNCLASSIFIED : name;
      const row = out.get(key) ?? { name, cents: 0, count: 0 };
      row.cents += toCents(t.value);
      row.count += 1;
      out.set(key, row);
    }
  }
  return Array.from(out.entries()).map(([key, r]) => ({ key, name: r.name, total: r.cents / 100, count: r.count })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}
