/**
 * Texto seguro para uma célula de CSV: o Excel e o Calc tratam como fórmula o que começa por `=`, `+`, `-`, `@`,
 * tabulação ou mudança de linha (injeção de fórmulas), por exemplo `=HYPERLINK(...)` escrito numa nota. Prefixa-se com
 * uma plica para ficar como texto. Valores numéricos (por exemplo `-12,50`) e células vazias ficam como estão.
 */
export function csvTexto(value: unknown): string {
  const s = String(value ?? "");
  if (!/^[=+\-@\t\r]/.test(s)) return s;
  if (/^[-+]?\d+([.,]\d+)?$/.test(s)) return s;
  return `'${s}`;
}
