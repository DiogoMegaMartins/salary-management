import { tr, type TKey } from "./core";

/**
 * Textos que a app grava nos dados (categoria e nota de movimentos criados por ela) ficam sempre em português:
 * são dados, e mudar de idioma não pode mexer neles nem misturar idiomas dentro da base. Ao mostrar, traduzem-se.
 * O que a pessoa escreveu (notas, nomes) nunca se traduz: não consta desta lista.
 */
const FIXED: Record<string, TKey> = {
  "Distribuição de excedente": "stored.distribuicao_excedente",
  "Reserva de emergência (sugestão SM-007)": "stored.reserva_emergencia",
  "Meta próxima (sugestão SM-007)": "stored.meta_proxima",
  "Sugestão de distribuição (SM-007)": "stored.sugestao_distribuicao",
};

export function storedText(text: string): string {
  if (!text) return text;
  // Object.hasOwn: um texto como "constructor" ou "__proto__" não pode ser tomado por uma chave da lista
  if (Object.hasOwn(FIXED, text)) return tr(FIXED[text]);
  const pay = /^Pagamento de reserva: (.+)$/.exec(text);
  if (pay) return tr("stored.pagamento_reserva", { nome: pay[1] });
  const fix = /^Correção do total para (.+)$/.exec(text);
  if (fix) return tr("stored.correcao_total", { valor: fix[1] });
  const mv = /^Transferência de (.+) para (.+)$/.exec(text);
  return mv ? tr("stored.transferencia", { de: mv[1], para: mv[2] }) : text;
}
