import { expect, test } from "@playwright/test";
import { SCREENS, criarDadosDeExemplo, entrar, recolherErros } from "./helpers";

test("todos os ecrãs abrem sem erros", async ({ page }) => {
  const erros = recolherErros(page);
  await entrar(page);
  for (const { route, title } of SCREENS) {
    await page.goto(`/${route}`);
    await expect(page.getByRole("heading", { level: 1, name: title }).first(), `ecrã ${route}`).toBeVisible();
  }
  expect(erros).toEqual([]);
});

test("os ecrãs não têm deslocação horizontal da página, também com dados (categoria com orçamento e uma despesa)", async ({ page }) => {
  test.setTimeout(120_000); // percorre todos os ecrãs e espera que os dados se desenhem em cada um
  await entrar(page);
  const limpar = await criarDadosDeExemplo(page, `Cat nav ${Date.now()}`);
  try {
    for (const { route, title } of SCREENS) {
      await page.goto(`/${route}`);
      await expect(page.getByRole("heading", { level: 1, name: title }).first()).toBeVisible();
      await page.waitForTimeout(400); // as tabelas e os cartões com dados desenham-se logo a seguir ao título
      const excesso = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(excesso, `excesso horizontal em ${route}`).toBeLessThanOrEqual(1);
    }
  } finally {
    await limpar();
  }
});
