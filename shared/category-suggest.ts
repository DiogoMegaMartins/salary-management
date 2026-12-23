/** Sugere a categoria de uma linha importada de um extrato, sem serviços externos:
 *  primeiro pelo que já registaste (descrições parecidas), depois por palavras conhecidas. */

const limpar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();

/** Palavras genéricas dos extratos: não dizem nada sobre a categoria. */
const RUIDO = new Set(["compra", "pagamento", "pagam", "trf", "transferencia", "debito", "credito", "direto", "multibanco", "mbway", "servicos", "portugal", "lisboa", "porto", "com", "para", "referencia", "entidade", "cartao", "loja"]);
const palavras = (s: string) => limpar(s).split(" ").filter((w) => w.length >= 4 && !RUIDO.has(w));

/** Palavras conhecidas → nomes de categoria a procurar nas tuas categorias. */
const CONHECIDAS: [RegExp, RegExp][] = [
  [/continente|pingo doce|lidl|aldi|auchan|intermarche|mercadona|minipreco|supermercado/, /supermercado|alimenta|mercearia|compras|grocer|food/],
  [/restaurante|mcdonald|burger|pizza|cafe|pastelaria|uber eats|glovo|bolt food/, /restaura|refeic|alimenta|cafe|dining|food/],
  [/uber|bolt|galp|repsol|bp |prio|combustivel|metro|comboios|carris|via verde|estacionamento/, /transport|carro|combust|mobilidade|car|fuel/],
  [/farmacia|clinica|hospital|dentista|medic|optica/, /saude|health|farmac/],
  [/netflix|spotify|hbo|disney|cinema|steam|playstation/, /lazer|subscri|entreten|leisure/],
  [/edp|endesa|agua|meo|nos comunicacoes|vodafone|internet|electricidade|eletricidade/, /casa|conta|utilidade|habita|internet|bills|home/],
  [/renda|condominio|ikea|leroy/, /casa|habita|renda|home|rent/],
];

export type HistoricoCategoria = { note?: string; category: string };

export function sugerirCategoria(nota: string, historico: HistoricoCategoria[], categorias: string[]): string {
  const alvo = limpar(nota);
  if (!alvo) return "";
  const ativas = new Set(categorias);
  const usadas = historico.filter((h) => h.category && ativas.has(h.category) && h.note);
  const procura = new Set(palavras(nota));
  const pontos = new Map<string, number>();
  for (const h of usadas) {
    const igual = limpar(h.note!) === alvo;
    const comuns = palavras(h.note!).filter((w) => procura.has(w)).length;
    if (igual || comuns) pontos.set(h.category, (pontos.get(h.category) ?? 0) + (igual ? 100 : comuns));
  }
  const melhor = [...pontos].sort((a, b) => b[1] - a[1])[0];
  if (melhor) return melhor[0];
  for (const [naNota, naCategoria] of CONHECIDAS) {
    if (!naNota.test(`${alvo} `)) continue;
    const c = categorias.find((x) => naCategoria.test(limpar(x)));
    if (c) return c;
  }
  return "";
}
