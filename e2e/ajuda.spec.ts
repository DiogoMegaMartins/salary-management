import { expect, test } from "@playwright/test";
import { clicar, entrar } from "./helpers";

test.describe("Ajuda: entrada com tarefas, temas e artigos", () => {
  test("abre na entrada, mostra os passos da tarefa escolhida e liga ao artigo", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/ajuda");
    await expect(page.getByTestId("help-home")).toBeVisible();
    await expect(page.getByTestId("help-task-steps")).toContainText("Plano do mês");
    await clicar(page.getByTestId("help-cat-dados"));
    await clicar(page.getByTestId("help-task-backup"));
    await expect(page.getByTestId("help-task-steps")).toContainText("Exportar JSON");
    await expect(page.getByTestId("help-task-where")).toContainText("Backups e importação");
    await expect(page.getByTestId("help-task-tip")).toBeVisible();
    await clicar(page.getByTestId("help-task-more"));
    await expect(page).toHaveURL(/#\/ajuda\/dados-e-backups$/);
    await expect(page.getByRole("heading", { level: 2 })).toContainText("Definições");
    await clicar(page.getByTestId("button-help-back"));
    await expect(page.getByTestId("help-home")).toBeVisible();
  });

  test("as perguntas frequentes abrem e a lista completa de artigos está escondida até a abrir", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/ajuda");
    await expect(page.getByTestId("link-help-comecar-rapidamente")).toBeHidden();
    await page.getByTestId("help-all").locator("summary").click();
    await expect(page.getByTestId("link-help-comecar-rapidamente")).toBeVisible();
    await page.getByTestId("help-faq").locator("summary").first().click();
    await expect(page.getByTestId("help-faq")).toContainText("Foi gasto ou alocado mais");
  });

  test("a pesquisa mostra resultados e um artigo tem Anterior e Seguinte", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/ajuda");
    await page.getByTestId("input-help-search").fill("backup");
    await expect(page.getByTestId("help-results")).toBeVisible();
    await expect(page.getByTestId("link-help-dados-e-backups")).toBeVisible();
    await page.getByTestId("input-help-search").fill("zzzz-nao-existe");
    await expect(page.getByTestId("help-results")).toContainText("Sem resultados");
    await page.goto("/#/ajuda/visao-geral");
    await expect(page.getByTestId("button-help-prev")).toBeVisible();
    await clicar(page.getByTestId("button-help-next"));
    await expect(page).toHaveURL(/#\/ajuda\/como-funciona$/);
  });

  test("as ligações antigas para um artigo continuam a funcionar", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/ajuda/formulas-e-calculos");
    await expect(page.getByTestId("help-content")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2 })).toHaveText("Fórmulas e cálculos");
  });
});
