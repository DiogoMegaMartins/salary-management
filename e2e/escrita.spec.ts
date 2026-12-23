import { expect, test } from "@playwright/test";
import { clicar, entrar, guardarTransacoes, sufixo } from "./helpers";


test.describe("Fluxos de escrita", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page);
  });

  test("criar uma despesa, vê-la na lista e eliminá-la", async ({ page }, info) => {
    // se o teste falhar a meio, a despesa não pode ficar na base e mudar o resto do mês
    const limpar = await guardarTransacoes(page);
    try {
      const nota = `Despesa E2E ${sufixo(info.project.name)}`;
      await page.goto("/#/despesas");
      const total = page.getByTestId("expense-month-total");
      await expect(total).toBeVisible();
      await page.getByTestId("button-new-expense").click();
      await expect(page.getByTestId("expense-dialog")).toBeVisible();
      await page.getByTestId("register-value").fill("12,34");
      await page.getByTestId("register-note").fill(nota);
      await clicar(page.getByTestId("register-save"));
      const linha = page.locator('[data-testid^="row-expense-"]', { hasText: nota });
      await expect(linha).toBeVisible();

      // continua lá depois de recarregar
      await page.reload();
      await expect(linha).toBeVisible();

      await clicar(linha.getByRole("button", { name: "Remover" }));
      await page.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
      await expect(linha).toHaveCount(0);
    } finally {
      await limpar();
    }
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

  test("meses: agrupados por ano, tabela com estado e totais alinhados, e filtros", async ({ page }) => {
    await page.goto("/#/meses");
    const toggle = page.locator('[data-testid^="months-year-toggle-"]').filter({ visible: true }).first();
    await expect(toggle).toBeVisible();
    // o ano mais recente vem aberto: só o título (sem resumo por baixo); a tabela tem Estado e a linha de total
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const tabela = page.locator('[data-testid^="months-table-"]').first();
    if (await tabela.isVisible()) {
      await expect(tabela.getByRole("columnheader", { name: "Estado" })).toBeVisible();
      await expect(tabela.locator("tfoot")).toContainText("Total");
    }
    // recolher o ano mostra os totais por baixo do título
    await clicar(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toContainText("Líquido");
    await clicar(toggle);

    // pesquisa: sugestão de mês vira etiqueta e filtra; limpar repõe tudo
    const total = await page.getByTestId("months-count").innerText();
    const pesquisa = page.getByTestId("months-search");
    await pesquisa.fill("ma");
    await expect(page.getByTestId("months-suggestions")).toBeVisible();
    await pesquisa.press("Enter");
    await expect(page.locator('[data-testid^="months-tag-m-"]')).toHaveCount(1);
    await expect(page.getByTestId("months-count")).not.toHaveText(total);
    await clicar(page.getByTestId("months-clear"));
    await expect(page.getByTestId("months-count")).toHaveText(total);

    // período: só se aplica ao carregar «Aplicar»
    await clicar(page.getByTestId("months-period"));
    await page.getByTestId("period-year-2026").click();
    await expect(page.getByTestId("months-count")).toHaveText(total);
    await page.getByTestId("period-apply").click();
    await expect(page.getByTestId("months-period")).toContainText("2026");
    await clicar(page.getByTestId("months-clear"));

    // ordenação
    await page.getByTestId("months-sort").click();
    await page.getByRole("option", { name: "Mais antigos" }).click();
    await expect(page.getByTestId("months-sort")).toContainText("Mais antigos");
  });

  test("formulário do mês: líquido em destaque, só o essencial à vista e «Ajustar tudo» para o resto", async ({ page }) => {
    await page.goto("/#/meses");
    await page.getByTestId("button-new-month").click();
    await expect(page.getByTestId("month-editor-status")).toContainText("Novo");
    await page.getByTestId("input-base").fill("1000");
    const liquido = await page.getByTestId("month-net").innerText();
    expect(liquido).toMatch(/\d/);
    // quatro separadores e a janela não muda de tamanho ao trocar
    await expect(page.getByRole("tab")).toHaveCount(4);
    // a barra de separadores não mostra barrinha de deslocação
    expect(await page.getByRole("tablist").evaluate((e) => getComputedStyle(e).overflowY)).toBe("hidden");
    expect(await page.getByRole("tablist").evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
    await expect(page.getByTestId("input-label")).toHaveCount(0);
    const altura = () => page.getByTestId("month-editor").evaluate((e) => (e as HTMLElement).offsetHeight); // sem a escala da animação de abrir
    const antes = await altura();
    for (const t of ["rend", "notas", "desc"]) {
      await page.getByTestId(`month-tab-${t}`).click();
      expect(await altura()).toBe(antes);
    }
    await page.getByTestId("month-tab-desc").click();
    await expect(page.getByTestId("select-descontos-mode")).toBeVisible();
    await page.getByTestId("button-edit-identity").click();
    await expect(page.getByTestId("input-label")).toBeVisible();
    await page.getByTestId("button-close-month-editor").click();
    // fechar com alterações por guardar pede confirmação; descarta
    await page.getByRole("alertdialog").getByRole("button").last().click().catch(() => {});
  });
});
