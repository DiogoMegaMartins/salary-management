import { expect, type Locator, type Page } from "@playwright/test";

export const ACCESS_CODE = process.env.E2E_ACCESS_CODE ?? "codigo-de-teste-1234";

/** Ecrãs da app: rota (hash) e título principal (h1). */
export const SCREENS = [
  { route: "#/", title: "Início" },
  { route: "#/meses", title: "Meses" },
  { route: "#/divisao", title: "Plano do mês" },
  { route: "#/despesas", title: "Despesas" },
  { route: "#/fecho", title: "Plano do mês" },
  { route: "#/parcelas", title: "Plano do mês" },
  { route: "#/carteira", title: "Carteira" },
  { route: "#/orcamento", title: "Orçamento" },
  { route: "#/dados", title: "Definições" },
  { route: "#/ajuda", title: "Ajuda e documentação" },
] as const;

export async function entrar(page: Page) {
  // Os dados de exemplo acabam em 2026 e a app mostra «Este ano»: o navegador fica em 2026,
  // senão os testes deixam de ter meses quando o ano muda.
  await page.clock.setFixedTime(new Date("2026-09-15T12:00:00"));
  await page.goto("/");
  await page.getByPlaceholder("Código de acesso").fill(ACCESS_CODE);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
}

/** Recolhe erros de consola e exceções da página, para afirmar que não há nenhum. */
export function recolherErros(page: Page) {
  const erros: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") erros.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => erros.push(`excecao: ${e.message}`));
  return erros;
}

/** Cada projeto (computador, telemóvel) usa nomes próprios para não colidir na mesma base de dados. */
export const sufixo = (projeto: string) => (projeto === "telemovel" ? "T" : "D");

/**
 * Centra o elemento antes de clicar. O Playwright encosta o botão à borda do ecrã, por baixo da barra de
 * navegação do telemóvel, mas ainda fora da zona visível do conteúdo (que tem o seu próprio deslocamento):
 * o foco volta a deslocar o conteúdo e o clique cai na barra. Uma pessoa só toca no que vê, por isso
 * isto reproduz o uso real (confirmado: um toque no fim do deslocamento funciona).
 */
export async function clicar(alvo: Locator) {
  await alvo.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await alvo.click();
}

/** Pedido autenticado à API (para preparar ou verificar dados sem passar pela interface). */
export function cabecalhosApi() {
  return { "x-codigo-acesso": ACCESS_CODE, "x-sm-client": "1" };
}

/**
 * Clica até o efeito esperado aparecer. Serve para botões que a aplicação recria logo a seguir a uma
 * gravação (a atualização do estado volta a compor o ecrã): um clique nessa janela perde-se, o seguinte não.
 */
export async function clicarAteAparecer(botao: Locator, efeito: Locator) {
  await expect(async () => {
    await clicar(botao);
    await expect(efeito).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });
}

/**
 * Para testes que criam despesas: guarda as que já existem e devolve a função que apaga todas as novas.
 * Sem isto, as despesas ficam na base e mudam o resto do mês (o fecho, por exemplo, desconta-as).
 */
export async function guardarTransacoes(page: Page) {
  const ler = async () => ((await (await page.request.get("/api/state", { headers: cabecalhosApi() })).json()).transactions as { id: number }[]).map((t) => t.id);
  const antes = new Set(await ler());
  return async () => {
    for (const id of await ler()) if (!antes.has(id)) await page.request.delete(`/api/transactions/${id}`, { headers: cabecalhosApi() });
  };
}

/**
 * Cria uma categoria com orçamento e uma despesa nela, no mês aberto mais recente, para os testes que olham para os ecrãs com dados a sério
 * (a tabela do Orçamento, os dias das Despesas, a tabela por parcela do Fecho). Devolve a limpeza: primeiro a despesa, depois a categoria
 * (com movimentos, o servidor recusa eliminar a categoria).
 */
export async function criarDadosDeExemplo(page: Page, nome: string): Promise<() => Promise<void>> {
  const h = cabecalhosApi();
  const e = await (await page.request.get("/api/state", { headers: h })).json();
  const meses = [...e.months].sort((a: any, b: any) => b.year * 12 + b.month - (a.year * 12 + a.month));
  const mes = meses.find((m: any) => m.status !== "fechado") ?? meses[0];
  const parcela = e.parcels.find((p: any) => !p.archived && p.kind === "gastos") ?? e.parcels.find((p: any) => !p.archived);
  const cat = await (await page.request.post("/api/categories", { headers: h, data: { name: nome, monthlyBudget: 200 } })).json();
  const t = await (await page.request.post("/api/transactions", { headers: h, data: { monthId: mes.id, date: `${mes.year}-${String(mes.month).padStart(2, "0")}-10`, type: "expense", value: 100, parcelId: parcela.id, category: nome, note: `Dados ${nome}` } })).json();
  return async () => {
    await page.request.delete(`/api/transactions/${t.id}`, { headers: h });
    await page.request.delete(`/api/categories/${cat.id}`, { headers: h });
  };
}


/** Abre a janela «Filtros» das Despesas (se ainda não estiver aberta). */
export async function abrirFiltros(page: Page) {
  if (!(await page.getByTestId("expense-filters-dialog").isVisible())) await clicar(page.getByTestId("button-expense-filters"));
  await page.getByTestId("expense-filters-dialog").waitFor();
}

/** Abre a lista «Ferramentas» por baixo dos passos do Plano do mês (se ainda não estiver aberta). */
export async function abrirFerramentas(page: Page) {
  if (!(await page.getByTestId("dividir-tools").isVisible())) await clicar(page.getByTestId("button-tools"));
  await page.getByTestId("dividir-tools").waitFor();
}

/** Escolhe uma área nas Definições; no telemóvel, se outra área estiver aberta, volta primeiro à lista. */
export async function abrirDefinicao(page: Page, id: string) {
  const separador = page.getByTestId(`settings-tab-${id}`);
  await separador.or(page.getByTestId("settings-voltar")).filter({ visible: true }).first().waitFor();
  if (!(await separador.isVisible())) await page.getByTestId("settings-voltar").click();
  await separador.click();
}
