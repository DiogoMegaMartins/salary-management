import type { Month, Settings } from "@shared/schema";
import { MONTH_NAMES, subsidioPrevisto } from "@shared/calc";
import { parseMonthTemplate } from "@shared/month-template";

/** Mês novo (ainda não guardado, `id` -1): parte das taxas e do valor diário das definições e, se houver, do modelo guardado. */
export function blankMonth(settings: Settings, year: number, month: number, base = 0): Month {
  const modelo = parseMonthTemplate(settings.monthTemplate);
  const novo = {
    id: -1,
    year,
    month,
    label: MONTH_NAMES[month - 1],
    sortOrder: 0,
    base,
    extraordinaria: 0,
    outrosIrsSs: 0,
    outrosIrs: 0,
    isentos: 0,
    taxaIrsBase: settings.defaultTaxaIrsBase,
    taxaIrsExtra: settings.defaultTaxaIrsExtra,
    taxaSs: settings.defaultTaxaSs,
    irsJovem: "",
    descontosMode: "auto",
    descontosManual: 0,
    mealDaily: settings.defaultMealDaily,
    mealDays: 0,
    subsidy: 0,
    deficitReason: "",
    deficitNote: "",
    notes: "",
    ...modelo,
    // o valor pedido por quem chama (ex.: o assistente) sobrepõe-se ao do modelo
    ...(base ? { base } : {}),
  } as unknown as Month;
  return { ...novo, subsidy: subsidioPrevisto(novo, settings) };
}
