import { expect, test, type Page } from "@playwright/test";
import { cabecalhosApi, entrar } from "./helpers";

test.describe("Cursor e barras de separadores", () => {
  test.beforeEach(async ({ page }) => entrar(page));
  test.afterEach(async ({ request }) => { await request.patch("/api/settings", { headers: cabecalhosApi(), data: { features: "{}" } }); });

  test("botões, separadores e interruptores mostram a mãozinha; o que está desativado não", async ({ page }) => {
    await page.goto("/#/dados");
    await page.getByTestId("settings-tab-funcionalidades").click();
    const cursor = (loc: ReturnType<Page["getByTestId"]>) => loc.evaluate((e) => getComputedStyle(e).cursor);
    expect(await cursor(page.getByTestId("settings-tab-calculo"))).toBe("pointer"); // separador
    expect(await cursor(page.getByTestId("feature-switch-parcelas"))).toBe("pointer"); // interruptor
    expect(await cursor(page.getByTestId("assistant-fab"))).toBe("pointer"); // botão
    await page.getByTestId("feature-switch-movimentos").click(); // a reconciliação fica desativada
    await expect(page.getByTestId("feature-switch-reconciliacao")).toBeDisabled();
    expect(await cursor(page.getByTestId("feature-switch-reconciliacao"))).toBe("not-allowed");
  });

  test("a lista das Definições cabe na largura: não desloca nem mexe a página ao escolher uma área", async ({ page }) => {
    await page.goto("/#/dados");
    const lista = page.getByTestId("settings-tablist");
    const medidas = await lista.evaluate((e) => ({ cabe: e.scrollWidth <= e.clientWidth + 1 }));
    expect(medidas.cabe).toBe(true);
    // escolher um separador não mexe na página nem desloca a barra
    await page.getByTestId("settings-tab-historico").click();
    expect(await lista.evaluate((e) => e.scrollTop)).toBe(0);
    expect(await lista.evaluate((e) => e.scrollLeft)).toBe(0);
    expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0);
  });
});
