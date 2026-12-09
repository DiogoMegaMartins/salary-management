/** Contas pequenas dos formulários de parcela e de submeta (puras, para testar). */

/** `AAAA-MM` mais `n` meses (n pode ser negativo). */
export function addMonthsYm(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/**
 * Quanto pesa uma parcela no disponível, em % (0 a 100): o valor em % já é a resposta; em euros divide-se pelo disponível.
 * `null` se não há com que comparar (disponível a 0) ou o valor é inválido.
 */
export function sharePct(mode: "fixo" | "percentagem", value: number, available: number): number | null {
  if (!Number.isFinite(value) || value < 0) return null;
  if (mode === "percentagem") return Math.min(100, value);
  if (!(available > 0)) return null;
  return Math.min(100, (value / available) * 100);
}

/** A lista (csv) de parcelas de reserva de emergência com mais esta parcela, sem repetir. */
export function emergencyIdsWith(csv: string, id: number): string {
  const ids = (csv || "").split(",").map((x) => x.trim()).filter(Boolean);
  return Array.from(new Set([...ids, String(id)])).join(",");
}
