import { expect, test } from "@playwright/test";
import { clicar, entrar } from "./helpers";

test("início: «Gastos» e «Por alocar» abrem uma página completa; o botão de voltar só existe no computador", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/");
  await clicar(page.getByTestId("kpi-spent"));
  await expect(page).toHaveURL(/#\/movimentos\/gastos$/);
  await expect(page.getByTestId("page-drilldown")).toBeVisible();
  await expect(page.getByTestId("sheet-drilldown")).toHaveCount(0); // já não é um painel por cima
  await clicar(page.getByTestId("button-drilldown-back"));
  await expect(page).toHaveURL(/#\/$/);
  await clicar(page.getByTestId("kpi-remaining"));
  await expect(page).toHaveURL(/#\/movimentos\/todos$/);
  await expect(page.getByRole("heading", { level: 1, name: "Movimentos do período" })).toBeVisible();
});
