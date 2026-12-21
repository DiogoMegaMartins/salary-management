import { expect, test } from "@playwright/test";
import { abrirFiltros, cabecalhosApi, clicar, entrar, sufixo } from "./helpers";

test.describe("Despesas: seletor de mês", () => {
  test("as setas e o calendário mudam o mês, com o estado ao lado", async ({ page, request }) => {
    const estado = await (await request.get("/api/state", { headers: cabecalhosApi() })).json();
    test.skip(estado.months.length < 2, "precisa de dois meses");
    await entrar(page);
    await page.goto("/#/despesas");
    const seletor = page.getByTestId("select-expense-month");
    await expect(page.getByTestId("month-picker-status")).toBeVisible();
    await expect(page.getByTestId("month-next")).toBeDisabled(); // abre no mês mais recente
    const antes = await seletor.textContent();
    await clicar(page.getByTestId("month-prev"));
    await expect(seletor).not.toHaveText(antes!);
    await expect(page.getByTestId("month-next")).toBeEnabled();
    await seletor.click();
    await page.locator('[data-testid^="month-pick-"][aria-pressed="false"]').first().click();
    await expect(seletor).not.toHaveText(antes!);
    // deixa tudo como estava para os outros testes
    await clicar(page.getByTestId("month-next"));
  });
});

test.describe("Despesas: pesquisa em todos os meses", () => {
  test("o botão 'Todos os meses' muda o total e a escolha fica guardada", async ({ page }) => {
    await entrar(page);
    await page.goto("/#/despesas");
    const total = page.getByTestId("expense-month-total");
    await expect(total).toContainText("do mês");
    await abrirFiltros(page);
    await clicar(page.getByTestId("button-all-months"));
    await expect(page.getByTestId("button-all-months")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(total).toContainText("todos os meses");
    await expect(page.getByTestId("expense-active-filters")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("expense-month-total")).toContainText("todos os meses");
    // deixa tudo como estava para os outros testes
    await abrirFiltros(page);
    await clicar(page.getByTestId("button-all-months"));
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("expense-month-total")).toContainText("do mês");
  });

  test("desfazer a remoção de uma despesa", async ({ page, request }, info) => {
    await entrar(page);
    const estado = await (await request.get("/api/state", { headers: cabecalhosApi() })).json();
    const meses = [...estado.months].sort((a: any, b: any) => b.year * 12 + b.month - (a.year * 12 + a.month));
    const mes = meses[0];
    const nota = `desfazer e2e ${sufixo(info.project.name)}`;
    const criada = await request.post("/api/transactions", {
      headers: cabecalhosApi(),
      data: { monthId: mes.id, date: `${mes.year}-${String(mes.month).padStart(2, "0")}-05`, type: "expense", value: 12.34, category: "", note: nota },
    });
    expect(criada.ok()).toBe(true);
    const idCriada = (await criada.json()).id;
    try {
      await page.goto("/#/despesas");
      await page.reload(); // os dados foram criados pela API
      const linha = page.locator('[data-testid^="row-expense-"]').filter({ hasText: nota });
      await expect(linha).toBeVisible();
      await clicar(linha.getByRole("button", { name: "Remover" }));
      await page.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
      await expect(linha).toHaveCount(0);
      await clicar(page.getByTestId("button-undo-delete"));
      await expect(linha).toBeVisible();
    } finally {
      // apaga a despesa criada pelo teste (a recriada por "desfazer" tem outro id)
      const todas = await (await request.get("/api/state", { headers: cabecalhosApi() })).json();
      for (const t of todas.transactions.filter((x: any) => x.note === nota)) await request.delete(`/api/transactions/${t.id}`, { headers: cabecalhosApi() });
      void idCriada;
    }
  });

  test("«Por categoria»: tocar numa categoria filtra a lista e voltar a tocar tira o filtro", async ({ page, request }, info) => {
    await entrar(page);
    const estado = await (await request.get("/api/state", { headers: cabecalhosApi() })).json();
    const meses = [...estado.months].sort((a: any, b: any) => b.year * 12 + b.month - (a.year * 12 + a.month));
    const mes = meses[0];
    const sf = sufixo(info.project.name);
    const cat = `Cat ${sf}`;
    const criadas: number[] = [];
    try {
      for (const [valor, categoria, nota] of [[11, cat, `a ${sf}`], [22, "Outra categoria e2e", `b ${sf}`]] as const) {
        const r = await request.post("/api/transactions", { headers: cabecalhosApi(), data: { monthId: mes.id, date: `${mes.year}-${String(mes.month).padStart(2, "0")}-06`, type: "expense", value: valor, category: categoria, note: nota } });
        expect(r.ok()).toBe(true);
        criadas.push((await r.json()).id);
      }
      await page.goto("/#/despesas");
      await page.reload();
      const painel = page.locator('[data-testid="expense-categories"], [data-testid="expense-categories-strip"]').filter({ visible: true });
      await expect(painel).toBeVisible();
      const a = page.locator('[data-testid^="row-expense-"]').filter({ hasText: `a ${sf}` });
      const b = page.locator('[data-testid^="row-expense-"]').filter({ hasText: `b ${sf}` });
      await expect(a).toBeVisible();
      await expect(b).toBeVisible();
      await painel.getByRole("button", { name: new RegExp(cat) }).click();
      await expect(a).toBeVisible();
      await expect(b).toHaveCount(0);
      await expect(page.getByTestId("expense-active-filters")).toContainText(cat);
      await painel.getByRole("button", { name: new RegExp(cat) }).click();
      await expect(b).toBeVisible();
    } finally {
      for (const id of criadas) await request.delete(`/api/transactions/${id}`, { headers: cabecalhosApi() });
    }
  });
});
