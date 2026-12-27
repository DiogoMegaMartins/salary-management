import { expect, test } from "@playwright/test";
import { entrar } from "./helpers";

test("telemóvel: período à esquerda, detalhes do gráfico por cima e sem «Referência» na Ajuda", async ({ page }, info) => {
  test.skip(info.project.name !== "telemovel", "só no telemóvel");
  await entrar(page);
  const filtro = await page.getByTestId("header-filters").boundingBox();
  const icones = await page.getByTestId("header-icons").boundingBox();
  expect(filtro!.x).toBeLessThan(30);
  expect(icones!.x).toBeGreaterThan(filtro!.x + filtro!.width);
  const detalhe = page.getByTestId("chart-detail").first();
  await detalhe.scrollIntoViewIfNeeded();
  const grafico = detalhe.locator("xpath=..").locator(".recharts-wrapper").first();
  await grafico.scrollIntoViewIfNeeded();
  await expect(async () => {
    await grafico.tap();
    await expect(detalhe).toContainText("€", { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await page.goto("/#/ajuda");
  await expect(page.getByTestId("input-help-search")).toBeVisible();
  await expect(page.getByText("Referência", { exact: true })).toHaveCount(0);
});
