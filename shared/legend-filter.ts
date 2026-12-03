import { tr } from "./i18n/core";
/**
 * Legendas clicáveis dos gráficos: carregar num item mostra SÓ esse item (os outros ficam de parte, sem se perderem).
 *  - tudo à vista → o clique mostra só o item;
 *  - já há uma escolha → carregar num item de fora junta-o à escolha; carregar num item da escolha tira-o;
 *  - carregar no único item que sobra volta a mostrar tudo (um gráfico vazio não diz nada).
 * `hidden` são os nomes que ficam de fora; devolve a lista nova, sem alterar a recebida.
 */
export function focusSeries(hidden: readonly string[], name: string, all: readonly string[]): string[] {
  if (hidden.length === 0) return all.filter((n) => n !== name);
  if (hidden.includes(name)) return hidden.filter((n) => n !== name);
  const visible = all.filter((n) => !hidden.includes(n));
  return visible.length <= 1 ? [] : [...hidden, name];
}

/**
 * O mesmo comportamento para listas de escolha (filtros de Parcelas e de Tipo): `selected` são os itens à vista
 * (`null` = todos). Devolve a escolha nova, ou `null` quando ficam todos à vista.
 */
export function focusSelection<T extends string | number>(selected: readonly T[] | null, item: T, all: readonly T[]): T[] | null {
  const names = all.map(String);
  const chosen = selected === null ? names : selected.map(String);
  const hidden = names.filter((n) => !chosen.includes(n));
  const nextHidden = focusSeries(hidden, String(item), names);
  return nextHidden.length === 0 ? null : all.filter((v) => !nextHidden.includes(String(v)));
}

/** O que o próximo clique num item faz (para o texto de ajuda e para os leitores de ecrã). */
export type LegendAction = "so" | "juntar" | "tirar" | "tudo";
export function legendAction(hidden: readonly string[], name: string, all: readonly string[]): LegendAction {
  if (hidden.length === 0) return "so";
  if (hidden.includes(name)) return "juntar";
  return all.filter((n) => !hidden.includes(n)).length <= 1 ? "tudo" : "tirar";
}
export const legendActionText = (a: LegendAction, name: string) =>
  a === "so" ? tr("srv_legend_filter.ver_so_name", { name: name }) : a === "juntar" ? `Juntar ${name}` : a === "tirar" ? `Tirar ${name}` : tr("srv_legend_filter.mostrar_tudo");

/**
 * Peso de cada item entre os que estão visíveis (soma 100 %). Os escondidos ficam a `null`.
 * É o que o gráfico circular mostra: depois de esconder uma parcela, as restantes repartem o círculo todo.
 */
export function visibleShares(items: { key: string; value: number }[], isHidden: (key: string) => boolean): Record<string, number | null> {
  const total = items.reduce((a, i) => (isHidden(i.key) ? a : a + Math.max(0, i.value)), 0);
  const out: Record<string, number | null> = {};
  for (const i of items) out[i.key] = isHidden(i.key) || total <= 0 ? null : Math.max(0, i.value) / total;
  return out;
}
