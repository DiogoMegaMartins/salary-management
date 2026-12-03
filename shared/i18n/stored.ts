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
  const k = FIXED[text];
  if (k) return tr(k);
  const pay = /^Pagamento de reserva: (.+)$/.exec(text);
  return pay ? tr("stored.pagamento_reserva", { nome: pay[1] }) : text;
}
