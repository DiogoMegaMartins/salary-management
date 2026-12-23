import type { Month } from "./schema";

/** Send editable fields only; status/carryIn belong exclusively to monthly closing. */
export function editableMonthPatch(form: Partial<Month>, original?: Partial<Month>) {
  const { id: _id, status: _status, carryIn: _carryIn, ...fields } = form;
  return Object.fromEntries(Object.entries(fields).filter(([key, value]) =>
    !original || value !== original[key as keyof Month],
  )) as Partial<Month>;
}

/**
 * As mesmas regras do servidor para os campos do mês (server/validation.ts, monthFields), em versão leve para o cliente.
 * A projeção offline usa-a para recusar já uma alteração que o servidor recusaria, em vez de a deixar na fila.
 * Devolve o nome do primeiro campo inválido, ou "" se estiver tudo bem.
 */
export function monthPatchProblem(d: Record<string, unknown>): string {
  const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
  const nr = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  const txt = (v: unknown, max: number, min = 0) => typeof v === "string" && v.trim().length >= min && v.length <= max;
  const rules: Record<string, (v: unknown) => boolean> = {
    year: (v) => int(v, 1900, 2200), month: (v) => int(v, 1, 12),
    label: (v) => txt(v, 100, 1), sortOrder: (v) => int(v, -1e6, 1e6),
    base: (v) => nr(v, 0, 1e9), extraordinaria: (v) => nr(v, 0, 1e9), outrosIrsSs: (v) => nr(v, 0, 1e9),
    outrosIrs: (v) => nr(v, 0, 1e9), isentos: (v) => nr(v, 0, 1e9), descontosManual: (v) => nr(v, 0, 1e9),
    taxaIrsBase: (v) => nr(v, 0, 1), taxaIrsExtra: (v) => nr(v, 0, 1), taxaSs: (v) => nr(v, 0, 1),
    irsJovem: (v) => txt(v, 50), descontosMode: (v) => v === "auto" || v === "manual",
    mealDaily: (v) => nr(v, 0, 1000), mealDays: (v) => nr(v, 0, 31), subsidy: (v) => nr(v, 0, 1e9),
    deficitReason: (v) => txt(v, 100), deficitNote: (v) => txt(v, 2000), notes: (v) => txt(v, 5000),
  };
  for (const [k, v] of Object.entries(d)) {
    const rule = rules[k];
    if (rule && !rule(v)) return k;
  }
  return "";
}
