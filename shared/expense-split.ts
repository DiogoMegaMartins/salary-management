/** Dividir uma despesa por categorias (contas puras, em cêntimos para não perder nada nos arredondamentos). */

const toCents = (n: number) => Math.round(n * 100 + 1e-9);

/** Divide `total` (euros) em `n` partes iguais ao cêntimo: os cêntimos que sobram vão para as primeiras partes. */
export function splitEqually(total: number, n: number): number[] {
  if (n < 1) return [];
  const cents = toCents(total);
  const base = Math.floor(cents / n);
  const extra = cents - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i < extra ? 1 : 0)) / 100);
}

/** O que falta (ou sobra, se negativo) para as partes somarem o total, em euros. */
export function splitDifference(total: number, parts: number[]): number {
  return (toCents(total) - parts.reduce((a, p) => a + toCents(p), 0)) / 100;
}

/** O valor que a parte `index` deve ter para as partes somarem o total (nunca negativo). */
export function splitRest(total: number, parts: number[], index: number): number {
  const others = parts.reduce((a, p, i) => (i === index ? a : a + toCents(p)), 0);
  return Math.max(0, toCents(total) - others) / 100;
}

/** As partes são válidas se há pelo menos duas, todas com valor positivo, e somam o total ao cêntimo. */
export function validSplit(total: number, parts: number[]): boolean {
  return parts.length >= 2 && parts.every((p) => Number.isFinite(p) && toCents(p) > 0) && splitDifference(total, parts) === 0;
}
