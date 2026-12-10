import { expect, test } from "@playwright/test";
import { entrar } from "./helpers";

test("versão nova: se o servidor tem uma versão mais nova do que a da janela, aparece o aviso para atualizar", async ({ page }) => {
  await page.route("**/api/app-info", async (route) => {
    const r = await route.fetch();
    const corpo = await r.json();
    await route.fulfill({ response: r, json: { ...corpo, version: "99.0.0" } });
  });
  await entrar(page);
  const aviso = page.getByTestId("update-notice");
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText("99.0.0");
  await expect(page.getByTestId("button-update-app")).toBeVisible();
});

test("versão igual: não aparece nenhum aviso", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/ajuda"); // a Ajuda também pede a versão ao servidor
  await expect(page.getByTestId("app-info")).toContainText("Versão");
  await expect(page.getByTestId("update-notice")).toHaveCount(0);
});
