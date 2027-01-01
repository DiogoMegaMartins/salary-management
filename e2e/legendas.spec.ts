import { expect, test } from "@playwright/test";
import { entrar, noAnoDosDados } from "./helpers";

test.beforeEach(({ page }) => noAnoDosDados(page));

test("legendas: carregar numa série mostra só essa; voltar a carregar mostra tudo", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/");
  const botao = page.getByTestId("legend-Subsídio alimentação");
  const liquido = page.getByTestId("legend-Líquido").first();
  await expect(botao).toBeVisible();
  await expect(botao).toHaveAttribute("aria-pressed", "true");
  await botao.scrollIntoViewIfNeeded();
  await botao.click();
  // só a escolhida fica à vista; as outras ficam de parte
  await expect(botao).toHaveAttribute("data-hidden", "false");
  await expect(liquido).toHaveAttribute("data-hidden", "true");
  await expect(botao).toHaveAttribute("title", "Mostrar tudo");
  await botao.click();
  await expect(liquido).toHaveAttribute("data-hidden", "false");
  await expect(botao).toHaveAttribute("data-hidden", "false");
});

test("legendas: carregar noutra série junta-a, e carregar numa da escolha tira-a", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/");
  const subsidio = page.getByTestId("legend-Subsídio alimentação");
  const liquido = page.getByTestId("legend-Líquido").first();
  const taxa = page.getByTestId("legend-Taxa de poupança");
  await subsidio.scrollIntoViewIfNeeded();
  await subsidio.click(); // só o subsídio
  await liquido.click(); // junta o líquido
  await expect(liquido).toHaveAttribute("data-hidden", "false");
  await expect(taxa).toHaveAttribute("data-hidden", "true");
  await liquido.click(); // tira-o outra vez
  await expect(liquido).toHaveAttribute("data-hidden", "true");
  await subsidio.click(); // o único que sobra: mostra tudo
  await expect(taxa).toHaveAttribute("data-hidden", "false");
});

test("legendas: o gráfico de anel também mostra só a parcela escolhida", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/");
  const itens = page.locator('.donut-legend [data-testid^="legend-"][aria-pressed]');
  await expect(itens.first()).toBeVisible();
  expect(await itens.count()).toBeGreaterThan(1);
  await itens.first().scrollIntoViewIfNeeded();
  await itens.first().click();
  await expect(itens.first()).toHaveAttribute("data-hidden", "false");
  await expect(itens.nth(1)).toHaveAttribute("data-hidden", "true");
  await itens.first().click();
  await expect(itens.nth(1)).toHaveAttribute("data-hidden", "false");
});

test("legendas: com uma parcela escolhida, ela fica com 100 % e as outras sem percentagem", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/");
  const pcts = page.locator('.donut-legend [data-testid^="legend-pct-"]');
  const itens = page.locator('.donut-legend [data-testid^="legend-"][aria-pressed]');
  await itens.first().scrollIntoViewIfNeeded();
  await itens.first().click();
  await expect(pcts.first()).toHaveText(/100/);
  await expect(pcts.nth(1)).toHaveText("—");
  // juntar uma segunda parcela: as duas repartem os 100 %
  await itens.nth(1).click();
  const soma = (await pcts.allTextContents()).reduce((a, t) => a + (/\d/.test(t) ? parseFloat(t.replace("%", "").replace(",", ".")) : 0), 0);
  expect(Math.abs(soma - 100)).toBeLessThan(0.6);
  await itens.first().click();
  await itens.nth(1).click();
});

test("legendas: na Carteira também", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/carteira");
  const itens = page.locator('[data-testid^="legend-"][aria-pressed]');
  await expect(itens.first()).toBeVisible();
  await itens.first().scrollIntoViewIfNeeded();
  await itens.first().click();
  await expect(itens.first()).toHaveAttribute("data-hidden", "false");
  if ((await itens.count()) > 1) await expect(itens.nth(1)).toHaveAttribute("data-hidden", "true");
});

test("filtro de Parcelas: carregar numa parcela mostra só essa; carregar nela outra vez volta a mostrar todas", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/");
  await page.getByTestId("button-filters").click();
  const botao = page.getByTestId("button-filter-parcels");
  const n = async () => Number((await botao.getAttribute("data-count")) ?? 0);
  const total = await n();
  expect(total).toBeGreaterThan(1);
  await botao.click(); // abre a lista de parcelas dentro do painel
  const item = page.getByRole("menuitemcheckbox").first();
  await item.click();
  await expect.poll(n).toBe(1);
  await expect(item).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("menuitemcheckbox").nth(1)).toHaveAttribute("aria-checked", "false");
  await item.click(); // o único que sobra: volta a mostrar todas
  await expect.poll(n).toBe(total);
});

test("gráficos: passar o rato numa parcela da legenda destaca-a no centro do anel", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/");
  const itens = page.locator('.donut-legend [data-testid^="legend-"][aria-pressed]');
  await itens.first().scrollIntoViewIfNeeded();
  const nome = (await itens.first().locator("span").nth(1).innerText()).trim();
  const centro = page.getByTestId("donut-center");
  await page.mouse.move(0, 0); // o rato pode ter ficado sobre o anel depois de rolar a página
  await expect(centro).not.toContainText(nome);
  await itens.first().hover();
  await expect(centro).toContainText(nome);
  await page.mouse.move(0, 0);
  await expect(centro).not.toContainText(nome);
});

test("gráficos: carregar numa fatia do anel filtra como a legenda", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/");
  const itens = page.locator('.donut-legend [data-testid^="legend-"][aria-pressed]');
  await itens.first().scrollIntoViewIfNeeded();
  const total = await itens.count();
  test.skip(total < 2, "precisa de pelo menos duas parcelas com valor");
  const fatias = page.locator(".donut-disc path.recharts-sector");
  await expect(fatias.first()).toBeAttached();
  await page.waitForTimeout(1500); // fim da animação do anel
  await fatias.first().dispatchEvent("click");
  await expect.poll(async () => (await itens.evaluateAll((els) => els.filter((e) => e.getAttribute("aria-pressed") === "true").length))).toBe(1);
  await fatias.first().dispatchEvent("click"); // o único que sobra: volta a mostrar todas
  await expect.poll(async () => (await itens.evaluateAll((els) => els.filter((e) => e.getAttribute("aria-pressed") === "true").length))).toBe(total);
});
