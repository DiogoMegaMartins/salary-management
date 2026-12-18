import type { AppState } from "@/lib/app";
import { goalBreakdown, monthKeyOf } from "@shared/calc";
import type { Parcel } from "@shared/schema";

export function goalCtx(state: AppState, parcel: Parcel, monthly: { key: number; amount: number }[]) {
  return {
    monthly,
    entries: state.goalEntries ?? [],
    subgoals: state.subgoals ?? [],
    links: state.contributionLinks ?? [],
    rates: state.fxRates ?? [],
    transactions: state.transactions,
    refCurrency: parcel.currency || "EUR",
  };
}

/** Acumulado de uma meta (histórico + saldo inicial + ajustes + submetas): fonte única para Painel, Parcelas e Orçamento. */
export function goalTotalOf(state: AppState, parcel: Parcel, allComputed: { month: { year: number; month: number }; byParcel: Record<number, number> }[], asOf?: string): number {
  const monthly = allComputed.map((x) => ({ key: monthKeyOf(x.month.year, x.month.month), amount: x.byParcel[parcel.id] ?? 0 }));
  return goalBreakdown(goalCtx(state, parcel, monthly), parcel.id, asOf).total;
}

/** Saldo de partida para o valor de mercado: acumulado à data `asOf` (sem data = hoje) menos as alocações até esse mês. */
export function goalBaseAt(state: AppState, parcel: Parcel, allComputed: { month: { year: number; month: number }; byParcel: Record<number, number> }[], asOf?: string): number {
  const last = asOf ? Number(asOf.slice(0, 4)) * 100 + Number(asOf.slice(5, 7)) : Infinity;
  const hist = allComputed.reduce((a, x) => a + (x.month.year * 100 + x.month.month <= last ? x.byParcel[parcel.id] ?? 0 : 0), 0);
  return goalTotalOf(state, parcel, allComputed, asOf) - hist;
}
