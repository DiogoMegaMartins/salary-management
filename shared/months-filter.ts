/** Filtros e ordenação da lista de Meses (puro, sem interface). A interface escolhe as etiquetas; aqui só se decide o que passa. */

export type SortKey = "recente" | "antigo" | "poup" | "rest" | "liq";
export const SORT_KEYS: SortKey[] = ["recente", "antigo", "poup", "rest", "liq"];

/** m = mês (1 a 12), y = ano, s = situação */
export type Situation = "aberto" | "fechado" | "por";
export type Tag = { k: "m"; v: number } | { k: "y"; v: number } | { k: "s"; v: Situation };

export type MonthFilter = {
  tags: Tag[];
  /** texto ainda não transformado em etiqueta: filtra por nome do mês */
  text: string;
  /** período escolhido (vazio = todos) */
  ys: number[];
  ms: number[];
  sort: SortKey;
};

export const emptyFilter = (): MonthFilter => ({ tags: [], text: "", ys: [], ms: [], sort: "recente" });

export const isFiltered = (f: MonthFilter): boolean => f.tags.length > 0 || f.text.trim() !== "" || f.ys.length > 0 || f.ms.length > 0;

export type FilterRow = { month: { year: number; month: number; status: string }; remaining: number; net: number; savingsRate: number };

/** sem acentos nem maiúsculas, para comparar «março» com «marco» */
export const fold = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const situationOk = (r: FilterRow, s: Situation): boolean =>
  s === "aberto" ? r.month.status !== "fechado" : s === "fechado" ? r.month.status === "fechado" : r.remaining > 0.01;

export function matchesFilter(r: FilterRow, f: MonthFilter, monthName: (n: number) => string): boolean {
  if (f.ys.length && !f.ys.includes(r.month.year)) return false;
  if (f.ms.length && !f.ms.includes(r.month.month)) return false;
  const ms = f.tags.filter((t): t is Extract<Tag, { k: "m" }> => t.k === "m").map((t) => t.v);
  if (ms.length && !ms.includes(r.month.month)) return false;
  const ys = f.tags.filter((t): t is Extract<Tag, { k: "y" }> => t.k === "y").map((t) => t.v);
  if (ys.length && !ys.includes(r.month.year)) return false;
  const ss = f.tags.filter((t): t is Extract<Tag, { k: "s" }> => t.k === "s").map((t) => t.v);
  if (ss.length && !ss.some((s) => situationOk(r, s))) return false;
  const text = fold(f.text.trim());
  if (text && !fold(monthName(r.month.month)).includes(text) && !String(r.month.year).includes(text)) return false;
  return true;
}

const byDate = (a: FilterRow, b: FilterRow) => a.month.year * 12 + a.month.month - (b.month.year * 12 + b.month.month);

/** Ordena as linhas (sem alterar o original). «recente» e «antigo» ordenam por data; os outros por valor, do maior para o menor. */
export function sortRows<T extends FilterRow>(rows: readonly T[], sort: SortKey): T[] {
  const out = [...rows];
  const cmp: Record<SortKey, (a: T, b: T) => number> = {
    recente: (a, b) => byDate(b, a),
    antigo: (a, b) => byDate(a, b),
    poup: (a, b) => b.savingsRate - a.savingsRate || byDate(b, a),
    rest: (a, b) => b.remaining - a.remaining || byDate(b, a),
    liq: (a, b) => b.net - a.net || byDate(b, a),
  };
  return out.sort(cmp[sort]);
}

/** Anos pela ordem em que devem aparecer: do mais antigo ao mais recente só quando se ordena por «antigo». */
export function yearsFor(rows: readonly FilterRow[], sort: SortKey): number[] {
  const ys = [...new Set(rows.map((r) => r.month.year))].sort((a, b) => a - b);
  return sort === "antigo" ? ys : ys.reverse();
}

export type Suggestion = { tag: Tag; text: string };

/** Sugestões enquanto se escreve: meses, anos e situações que combinam com o texto. */
export function suggest(text: string, years: readonly number[], monthName: (n: number) => string, situationLabel: (s: Situation) => string): Suggestion[] {
  const t = fold(text.trim());
  if (!t) return [];
  const out: Suggestion[] = [];
  for (let n = 1; n <= 12; n++) {
    const name = monthName(n);
    if (fold(name).startsWith(t) || (t.length >= 3 && fold(name).includes(t))) out.push({ tag: { k: "m", v: n }, text: name });
  }
  if (/^\d{1,4}$/.test(t)) for (const y of years) if (String(y).startsWith(t)) out.push({ tag: { k: "y", v: y }, text: String(y) });
  for (const s of ["aberto", "fechado", "por"] as Situation[]) {
    const label = situationLabel(s);
    if (fold(label).startsWith(t) || (t.length >= 3 && fold(label).includes(t))) out.push({ tag: { k: "s", v: s }, text: label });
  }
  return out.slice(0, 6);
}

export const sameTag = (a: Tag, b: Tag): boolean => a.k === b.k && a.v === b.v;
