import { expect, test } from "@playwright/test";
import { clicar, entrar, sufixo } from "./helpers";


test.describe("Fluxos de escrita", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page);
  });

  test("criar uma despesa, vê-la na lista e eliminá-la", async ({ page }, info) => {
    const nota = `Despesa E2E ${sufixo(info.project.name)}`;
    await page.goto("/#/despesas");
    const total = page.getByTestId("expense-month-total");
    await expect(total).toBeVisible();
    await page.getByTestId("button-new-expense").click();
    await expect(page.getByTestId("expense-form")).toBeVisible();
    await page.getByTestId("input-expense-value").fill("12,34");
    await page.getByTestId("input-expense-note").fill(nota);
    await clicar(page.getByTestId("button-save-expense"));
    const linha = page.locator('[data-testid^="row-expense-"]', { hasText: nota });
    await expect(linha).toBeVisible();

    // continua lá depois de recarregar
    await page.reload();
    await expect(linha).toBeVisible();

    await clicar(linha.getByRole("button", { name: "Remover" }));
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
    await expect(linha).toHaveCount(0);
  });

  test("criar um mês, vê-lo na lista e eliminá-lo", async ({ page }) => {
    // o mês seguinte ao último do conjunto inicial (Setembro 2026) vem preenchido por omissão
    // as ações de cada mês estão no menu ⋯ («Mais ações de Setembro»), igual no computador e no telemóvel
    const menuSetembro = () => page.getByRole("button", { name: "Mais ações de Setembro" }).filter({ visible: true });

    await page.goto("/#/meses");
    await page.getByTestId("button-new-month").click();
    await page.getByTestId("input-base").fill("1000");
    await clicar(page.getByTestId("button-save-month"));
    // depois de guardar, a janela fica aberta (para editar a divisão); fecha-se para ver a lista
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(menuSetembro()).toHaveCount(1);

    await page.reload();
    await expect(menuSetembro()).toHaveCount(1);
    await clicar(menuSetembro());
    await page.getByRole("menuitem", { name: "Eliminar" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Confirmar|Eliminar/ }).click();
    await expect(menuSetembro()).toHaveCount(0);
  });

  test("meses: agrupados por ano, filtro por estado e totais do ano", async ({ page }) => {
    await page.goto("/#/meses");
    const ano = page.locator('[data-testid^="months-year-"]:not([data-testid*="toggle"])').first();
    await expect(ano).toBeVisible();
    // o ano mais recente vem aberto, com o resumo discreto no cabeçalho
    const toggle = page.locator('[data-testid^="months-year-toggle-"]').first();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toContainText("Alocado");
    // a tabela (computador) traz a coluna Estado e a linha de total do ano
    if (await page.locator("table").first().isVisible()) {
      await expect(page.locator("table").first().getByRole("columnheader", { name: "Estado" })).toBeVisible();
      await expect(page.locator("table").first().locator("tfoot")).toContainText("Total");
    }
    // filtro por estado: nos dados de teste há meses fechados? o filtro nunca deixa a página vazia nem rebenta
    await clicar(page.getByTestId("months-status-fechado"));
    await expect(page.getByTestId("months-status-fechado")).toHaveAttribute("aria-pressed", "true");
    await clicar(page.getByTestId("months-status-todos"));
    await expect(page.getByTestId("months-status-todos")).toHaveAttribute("aria-pressed", "true");
    // recolher o ano
    await clicar(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
