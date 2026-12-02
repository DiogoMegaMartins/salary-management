import type { Month } from "./schema";

/** Valores do recibo que o modelo guarda. Não leva o nome, o ano, o mês, as notas nem o motivo de défice: esses são de cada mês. */
export const TEMPLATE_NUMBERS = [
  "base", "extraordinaria", "outrosIrsSs", "outrosIrs", "isentos", "taxaIrsBase", "taxaIrsExtra", "taxaSs", "descontosManual", "mealDaily", "mealDays",
] as const;
export const TEMPLATE_TEXTS = ["irsJovem", "descontosMode"] as const;

export type MonthTemplate = Partial<Pick<Month, (typeof TEMPLATE_NUMBERS)[number] | (typeof TEMPLATE_TEXTS)[number]>>;

/** Lê o modelo guardado nas definições; devolve só campos conhecidos e válidos (o resto ignora-se). */
export function parseMonthTemplate(raw: string | null | undefined): MonthTemplate | null {
  if (!raw) return null;
  let o: unknown;
  try { o = JSON.parse(raw); } catch { return null; }
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const src = o as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of TEMPLATE_NUMBERS) if (typeof src[k] === "number" && Number.isFinite(src[k])) out[k] = src[k];
  for (const k of TEMPLATE_TEXTS) if (typeof src[k] === "string" && (src[k] as string).length <= 40) out[k] = src[k];
  return Object.keys(out).length ? (out as MonthTemplate) : null;
}

/** O que se guarda como modelo a partir dos valores de um mês. */
export function monthTemplateJson(m: Partial<Month>): string {
  const out: Record<string, unknown> = {};
  for (const k of TEMPLATE_NUMBERS) out[k] = Number(m[k] ?? 0);
  for (const k of TEMPLATE_TEXTS) out[k] = String(m[k] ?? "");
  return JSON.stringify(out);
}
