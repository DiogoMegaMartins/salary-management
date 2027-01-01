import { expect, test } from "@playwright/test";
import { entrar, noAnoDosDados } from "./helpers";

test.beforeEach(({ page }) => noAnoDosDados(page));

test("telemóvel: período à esquerda, detalhes do gráfico por cima e sem «Referência» na Ajuda", async ({ page }, info) => {
  test.skip(info.project.name !== "telemovel", "só no telemóvel");
  await entrar(page);
  const filtro = await page.getByTestId("header-filters").boundingBox();
  const icones = await page.getByTestId("header-icons").boundingBox();
  expect(filtro!.x).toBeLessThan(30);
  expect(icones!.x).toBeGreaterThan(filtro!.x + filtro!.width);
  const detalhe = page.getByTestId("chart-detail").first();
  const grafico = detalhe.locator("xpath=..").locator(".recharts-wrapper").first();
  await grafico.scrollIntoViewIfNeeded();
  await expect(async () => {
    await grafico.tap();
    await expect(detalhe).toContainText("€", { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByTestId("button-compare")).toHaveCount(0);
  // a caixa fica do lado contrário ao dedo
  const largura = (await grafico.boundingBox())!.width;
  for (const [x, lado] of [[largura * 0.8, "left"], [largura * 0.2, "right"]] as const) {
    await expect(async () => {
      await grafico.tap({ position: { x, y: 250 } });
      await expect(page.getByTestId("chart-detail-box").first()).toHaveAttribute("data-side", lado, { timeout: 1500 });
    }).toPass({ timeout: 15_000 });
  }
  // em Organizar e nas Despesas o «+» fica na linha da pesquisa; as Despesas já não mostram o estado do mês
  for (const [rota, pesquisa, mais] of [["organizar/plataformas", "plat-search", "plat-add"], ["despesas", "input-expense-search", "button-new-expense"]] as const) {
    await page.goto(`/#/${rota}`);
    const a = (await page.getByTestId(pesquisa).boundingBox())!;
    const b = (await page.getByTestId(mais).boundingBox())!;
    expect(Math.abs(a.y + a.height / 2 - (b.y + b.height / 2))).toBeLessThan(4);
    expect(b.width).toBeLessThan(50);
  }
  await expect(page.getByTestId("month-picker-status")).toHaveCount(0);
  await page.goto("/#/ajuda");
  await expect(page.getByTestId("input-help-search")).toBeVisible();
  await expect(page.getByText("Referência", { exact: true })).toHaveCount(0);
});

test("telemóvel: a página nunca é mais alta que o ecrã, para o menu de baixo não ficar a meio", async ({ page }, info) => {
  test.skip(info.project.name !== "telemovel", "só no telemóvel");
  await entrar(page);
  await page.goto("/#/divisao");
  await page.getByTestId("step-repartir").click();
  await expect(page.getByTestId("division-panel")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
});

test("telemóvel: a faixa do topo tem a mesma altura em Organizar e dentro de um menu", async ({ page }, info) => {
  test.skip(info.project.name !== "telemovel", "só no telemóvel");
  await entrar(page);
  await page.goto("/#/organizar");
  const faixa = page.locator(".app-header");
  await expect(page.getByTestId("organizar-lista")).toBeVisible();
  const altura = (await faixa.boundingBox())!.height;
  await page.getByTestId("organizar-modelos").click();
  await expect(page.getByTestId("organizar-voltar")).toBeVisible();
  expect((await faixa.boundingBox())!.height).toBeLessThanOrEqual(altura);
});
