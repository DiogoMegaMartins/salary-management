/** Regras puras do fecho mensal: quando é preciso escolher destino e qual é o destino por defeito. */

export type ClosingDest = "transportar" | "reforcar" | "manter";

/**
 * - Sem restante (0, a menos de 1 cêntimo): fecha-se sem escolher nada (`needsDestination` falso).
 * - Em défice (restante negativo): só se pode manter, por isso também não há nada a escolher.
 * - Com restante positivo: escolhe-se; por defeito transporta-se para o mês seguinte, se ele existir e estiver aberto.
 */
export function closingPlan(remainder: number, nextMonthOpen: boolean): {
  kind: "zero" | "deficit" | "positive";
  needsDestination: boolean;
  defaultDest: ClosingDest;
  canCarry: boolean;
} {
  if (Math.abs(remainder) < 0.005) return { kind: "zero", needsDestination: false, defaultDest: "manter", canCarry: false };
  if (remainder < 0) return { kind: "deficit", needsDestination: false, defaultDest: "manter", canCarry: false };
  return { kind: "positive", needsDestination: true, defaultDest: nextMonthOpen ? "transportar" : "manter", canCarry: nextMonthOpen };
}

/** Total que um fecho leva para o mês seguinte: o restante (se for para transportar) mais o escolhido dos gastos. */
export const carriedBy = (c: { destination: string; remainder: number; spendingCarry?: number | null }) =>
  Math.round(((c.destination === "transportar" ? Math.max(0, c.remainder) : 0) + (c.spendingCarry ?? 0)) * 100) / 100;

/**
 * Restantes transportados que ainda esperam pelo mês seguinte (fechou-se o mês sem o seguinte estar criado).
 * Devolve o total para o mês `year`/`month` e os fechos a que corresponde.
 */
export function transportePendente(
  closures: { id: number; monthId: number; action: string; destination: string; remainder: number; carryToMonthId: number | null; spendingCarry?: number | null }[],
  months: { id: number; year: number; month: number; status?: string }[],
  year: number,
  month: number,
): { total: number; ids: number[] } {
  const anterior = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  let total = 0;
  const ids: number[] = [];
  for (const m of months) {
    if (m.year !== anterior.year || m.month !== anterior.month || m.status !== "fechado") continue;
    // só conta o último fecho do mês: uma reabertura anula o anterior
    const ultimo = closures.filter((c) => c.monthId === m.id && c.action === "fecho").sort((a, b) => a.id - b.id).pop();
    if (ultimo && ultimo.carryToMonthId == null && carriedBy(ultimo) > 0) {
      total += carriedBy(ultimo);
      ids.push(ultimo.id);
    }
  }
  return { total: Math.round(total * 100) / 100, ids };
}

/**
 * O que está por distribuir num conjunto de meses: conta o dinheiro trazido do mês anterior (`remaining` já o inclui)
 * e tira o que um mês passou ao seguinte sem o distribuir, para não contar duas vezes.
 */
export function porDistribuir(
  computed: { month: { id: number }; remaining: number }[],
  closures: { id: number; monthId: number; action: string; destination: string; remainder: number; carryToMonthId: number | null }[],
): number {
  const total = computed.reduce((a, c) => {
    const ultimo = closures.filter((f) => f.monthId === c.month.id).sort((x, y) => x.id - y.id).pop();
    const passou = ultimo?.action === "fecho" && ultimo.destination === "transportar" && ultimo.carryToMonthId != null ? Math.max(0, ultimo.remainder) : 0;
    return a + c.remaining - passou;
  }, 0);
  return Math.round(total * 100) / 100;
}
