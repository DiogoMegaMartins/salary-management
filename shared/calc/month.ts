/** Cálculo do mês: rendimentos, descontos, disponível, reconciliação, formatação e ordenação. */
import type { Allocation, Month, Parcel, Settings, Transaction } from "../schema";
import { currentLanguage, currentLocale, tr } from "../i18n/core";

export const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const MONTH_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const intlMonth = (n: number, style: "long" | "short") => cap(new Intl.DateTimeFormat(currentLocale(), { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2026, n - 1, 1))).replace(/\.$/, ""));

/** Nome do mês (1 a 12) no idioma atual. Em português são os nomes de sempre. */
export function monthName(n: number): string {
  return currentLanguage() === "pt" ? (MONTH_NAMES[n - 1] ?? "") : intlMonth(n, "long");
}
/** Os 12 nomes no idioma atual, para listas de escolha. */
export const monthNames = (): string[] => MONTH_NAMES.map((_, i) => monthName(i + 1));
/** O nome guardado de um mês é sempre português ("Agosto"); no ecrã segue o idioma. Etiquetas escritas à mão ficam como estão. */
export function monthLabelOf(m: { label: string; month: number }): string {
  if (currentLanguage() === "pt") return m.label;
  const pt = MONTH_NAMES[m.month - 1];
  return pt && m.label.startsWith(pt) ? monthName(m.month) + m.label.slice(pt.length) : m.label;
}

export const KINDS = [
  { value: "gastos", get label() { return tr("kind.gastos"); } },
  { value: "poupanca", get label() { return tr("kind.poupanca"); } },
  { value: "investimento", get label() { return tr("kind.investimento"); } },
] as const;

/** Rendimento bruto do mês (tudo o que entra antes de descontos). */
export function grossOf(m: Month): number {
  return m.base + m.extraordinaria + m.outrosIrsSs + m.outrosIrs + m.isentos;
}

/**
 * Descontos (SS + IRS).
 * Fórmula automática replica a folha de cálculo:
 *   (base × taxaSS) + (outrosIrsSs × taxaSS) + ((base + outrosIrs) × taxaIrsBase) + (outrosIrsSs × taxaIrsExtra)
 */
export function descontosOf(m: Month): number {
  if (m.descontosMode === "manual") return m.descontosManual;
  return ssOf(m) + irsOf(m);
}

function ssOf(m: Month): number {
  if (m.descontosMode === "manual") return 0;
  return (m.base + m.outrosIrsSs) * m.taxaSs;
}

/** IAS de cada ano (Indexante dos Apoios Sociais); para anos sem valor conhecido usa-se o mais próximo. */
const IAS: Record<number, number> = { 2025: 522.5, 2026: 537.13 };

/**
 * IRS Jovem (art. 12.º-B do CIRS): percentagem isenta conforme o ano escolhido e teto mensal de 55 × IAS / 14.
 * `null` quando não há ano escolhido.
 */
export function irsJovemDe(m: Pick<Month, "irsJovem" | "year">): { percent: number; tetoMensal: number } | null {
  const n = Number(/\d+/.exec(m.irsJovem ?? "")?.[0]);
  if (!(n >= 1 && n <= 10)) return null;
  const ano = Math.min(2026, Math.max(2025, m.year || 2026));
  return { percent: n === 1 ? 100 : n <= 4 ? 75 : n <= 7 ? 50 : 25, tetoMensal: Math.round(((55 * IAS[ano]) / 14) * 100) / 100 };
}

function irsOf(m: Month): number {
  if (m.descontosMode === "manual") return 0;
  const irs = (m.base + m.outrosIrs) * m.taxaIrsBase + m.outrosIrsSs * m.taxaIrsExtra;
  const jovem = irsJovemDe(m);
  const sujeito = m.base + m.outrosIrs + m.outrosIrsSs;
  if (!jovem || sujeito <= 0) return irs;
  // a taxa aplica-se só à parte não isenta do rendimento
  return irs * (1 - Math.min(sujeito * (jovem.percent / 100), jovem.tetoMensal) / sujeito);
}

/** Vencimento líquido. */
function netOf(m: Month, s: Settings): number {
  const adj = s.excludeOutrosIrsFromNet ? m.outrosIrs : 0;
  return grossOf(m) - descontosOf(m) - adj;
}

export function mealOf(m: Month): number {
  return m.mealDaily * m.mealDays;
}

/** Valor disponível para dividir em parcelas. */
export function availableOf(m: Month, s: Settings): number {
  return netOf(m, s) + (s.includeMeal ? mealOf(m) : 0) + (m.subsidy ?? 0);
}

/** Subsídios de férias e de Natal previstos para este mês, segundo as definições. */
export function subsidioPrevisto(m: Month, s: Settings): number {
  const valor = s.subsidyValue > 0 ? s.subsidyValue : netOf(m, s);
  const total =
    s.subsidyMode === "duodecimos" ? (valor * 2) / 12
    : s.subsidyMode === "inteiro" ? (m.month === s.subsidyHolidayMonth ? valor : 0) + (m.month === s.subsidyXmasMonth ? valor : 0)
    : 0;
  return Math.round(total * 100) / 100;
}

/** O que se precisa de uma alocação para a converter em euros (as linhas inteiras da base também servem). */
export type AllocLike = Pick<Allocation, "mode" | "value"> & { included?: number };

export function allocationAmount(a: AllocLike, available: number): number {
  if (a.included === 0) return 0; // parcela fora deste mês: o valor fica guardado, mas não conta
  return a.mode === "percentagem" ? (available * a.value) / 100 : a.value;
}

/**
 * Total alocado de um mês em euros: soma os valores exatos de cada parcela e arredonda uma só vez ao cêntimo.
 * Arredondar cada parcela antes de somar dava 1 cêntimo a mais (ex.: 2 × 50 % de 1000,01 € = 500,005 € cada),
 * e o fecho do mês mostrava um défice que não existia.
 */
export function allocatedTotal(allocs: AllocLike[], available: number): number {
  const sum = allocs.reduce((acc, a) => acc + allocationAmount(a, available), 0);
  return Math.round(sum * 100 + 1e-9) / 100;
}

/**
 * Reconciliacao do mes (SM-001/SM-002). As `transactions` sao lancamentos
 * individuais a partir de agora; nao substituem `allocations`, somam-se a elas.
 *   despesasTotais = despesas (expense) + retiradas (withdrawal)
 *   alocacoesTotais = allocations (fixo/percentagem) + aportes (contribution)
 *   transferencias entre parcelas nao contam para nenhum dos dois totais
 */
/** Chave única de "mesma categoria": sem espaços nas pontas nem repetidos, sem maiúsculas ("Super  mercado " = "super mercado"). */
export const categoryKey = (s: string | null | undefined): string => (s ?? "").trim().replace(/\s+/g, " ").toLowerCase();

/** Gasto do mês (reconciliação, lista de Despesas): `expense` e `withdrawal`. Transferências e aportes ficam de fora. */
export const isSpendingTx = (t: { type: string }): boolean => t.type === "expense" || t.type === "withdrawal";

/** Despesa de categoria (orçamento, Indicadores, relatório anual por categoria): só `expense`; as retiradas não têm categoria de despesa. */
export const isBudgetExpense = (t: { type: string }): boolean => t.type === "expense";

export function despesasExtraOf(txs: Transaction[]): number {
  return txs
    .filter(isSpendingTx)
    .reduce((a, t) => a + t.value, 0);
}

function aportesExtraOf(txs: Transaction[]): number {
  return txs.filter((t) => t.type === "contribution").reduce((a, t) => a + t.value, 0);
}

export type Reconciliation = {
  available: number;
  despesas: number;
  alocacoes: number;
  porAlocar: number;
  estado: "zero" | "excedente" | "defice";
};

export function reconcileMonth(
  available: number,
  allocated: number,
  txs: Transaction[],
): Reconciliation {
  const despesas = despesasExtraOf(txs);
  const alocacoes = allocated + aportesExtraOf(txs);
  const porAlocar = available - despesas - alocacoes;
  const estado = Math.abs(porAlocar) < 0.005 ? "zero" : porAlocar > 0 ? "excedente" : "defice";
  return { available, despesas, alocacoes, porAlocar, estado };
}

export type MonthComputed = {
  month: Month;
  gross: number;
  ss: number;
  irs: number;
  descontos: number;
  net: number;
  meal: number;
  available: number;
  allocated: number;
  remaining: number;
  savingsRate: number;
  byParcel: Record<number, number>;
  byKind: Record<string, number>;
};

export function computeMonth(
  m: Month,
  allocations: Allocation[],
  parcels: Parcel[],
  s: Settings,
): MonthComputed {
  const available = availableOf(m, s);
  const byParcel: Record<number, number> = {};
  const byKind: Record<string, number> = { gastos: 0, poupanca: 0, investimento: 0 };
  const monthAllocs = allocations.filter((x) => x.monthId === m.id);
  for (const a of monthAllocs) {
    const amount = allocationAmount(a, available);
    byParcel[a.parcelId] = (byParcel[a.parcelId] ?? 0) + amount;
    const p = parcels.find((x) => x.id === a.parcelId);
    if (p) byKind[p.kind] = (byKind[p.kind] ?? 0) + amount;
  }
  // o mesmo total que o servidor usa no fecho do mês (arredondado uma só vez ao cêntimo)
  const allocated = allocatedTotal(monthAllocs, available);
  const saved = (byKind.poupanca ?? 0) + (byKind.investimento ?? 0);
  return {
    month: m,
    gross: grossOf(m),
    ss: ssOf(m),
    irs: irsOf(m),
    descontos: descontosOf(m),
    net: netOf(m, s),
    meal: mealOf(m),
    available,
    allocated,
    // o restante trazido de outro mês também está por distribuir (as percentagens continuam a contar só o rendimento)
    remaining: available + (m.carryIn ?? 0) - allocated,
    savingsRate: available > 0 ? saved / available : 0,
    byParcel,
    byKind,
  };
}

/** Evita "-0,00" no ecrã: valores negativos que arredondam para zero ficam positivos. */
function stripNegativeZero(n: number, digits: number): number {
  if (!Number.isFinite(n)) return 0;
  const factor = 10 ** digits;
  const rounded = Math.round(n * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

export function fmtEur(n: number, digits = 2): string {
  return new Intl.NumberFormat(currentLocale(), {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: "always", // pt-PT só agrupa a partir de 5 dígitos: sem isto 4850,00 € e 10 375,00 € ficam inconsistentes
  }).format(stripNegativeZero(n, digits));
}

export function fmtPct(n: number, digits = 1): string {
  return new Intl.NumberFormat(currentLocale(), {
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(stripNegativeZero(n, digits + 2));
}

export function monthLabelShort(m: Month): string {
  const extra = m.label.match(/\(([^)]+)\)/);
  return `${currentLanguage() === "pt" ? MONTH_SHORT[m.month - 1] : intlMonth(m.month, "short")}${extra ? " " + extra[1] : ""}`;
}

export function sortMonths<T extends Month>(list: T[]): T[] {
  return [...list].sort(
    (a, b) => a.year - b.year || a.month - b.month || a.sortOrder - b.sortOrder || a.id - b.id,
  );
}
