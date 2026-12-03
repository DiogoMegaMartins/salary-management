import { fmtEur } from "./calc";
import { tr } from "./i18n/core";

/**
 * Os três passos do mês na página Plano do mês: Quanto entra (o salário do mês e o que veio do mês anterior), Para onde vai (a divisão pelas parcelas) e Fechar o mês.
 * O passo em curso é o primeiro que ainda não está feito.
 */
export type StepKey = "salario" | "repartir" | "fechar";
export type StepState = "done" | "now" | "todo";
export type DividirStep = { key: StepKey; label: string; state: StepState; text: string };

const EPS = 0.005;

export function dividirSteps(input: { available: number; remaining: number; closed: boolean; carryIn?: number }): { steps: DividirStep[]; current: StepKey } {
  const hasSalary = input.available > EPS;
  const split = hasSalary && Math.abs(input.remaining) < EPS;
  const raw: { key: StepKey; label: string; done: boolean; text: string }[] = [
    {
      key: "salario", label: tr("dividir.quanto_entra"), done: hasSalary,
      text: !hasSalary ? tr("dividir.falta_salario") : (input.carryIn ?? 0) > EPS ? tr("dividir.com_transporte", { valor: fmtEur(input.available), transporte: fmtEur(input.carryIn!) }) : tr("dividir.definido", { valor: fmtEur(input.available) }),
    },
    {
      key: "repartir", label: tr("dividir.para_onde_vai"), done: split,
      text: !hasSalary ? tr("dividir.depois_salario") : split ? tr("dividir.tudo_repartido") : input.remaining > 0 ? tr("dividir.faltam_distribuir", { valor: fmtEur(input.remaining) }) : tr("dividir.excede", { valor: fmtEur(-input.remaining) }),
    },
    { key: "fechar", label: tr("dividir.fechar_o_mes"), done: input.closed, text: input.closed ? tr("dividir.mes_fechado") : split ? tr("dividir.pronto_fechar") : tr("dividir.quando_acabar") },
  ];
  const firstOpen = raw.findIndex((s) => !s.done);
  const steps = raw.map<DividirStep>((s, i) => ({ key: s.key, label: s.label, text: s.text, state: s.done ? "done" : i === firstOpen ? "now" : "todo" }));
  return { steps, current: firstOpen === -1 ? "fechar" : raw[firstOpen].key };
}
