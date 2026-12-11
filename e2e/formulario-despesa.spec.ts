import { expect, test, type Page } from "@playwright/test";
import { cabecalhosApi, clicar, entrar, guardarTransacoes, sufixo } from "./helpers";

let limpar: () => Promise<void> = async () => {};
test.beforeEach(async ({ page }) => { limpar = await guardarTransacoes(page); });
test.afterEach(async () => { await limpar(); });

const doMes = async (page: Page) => {
  const e = await (await page.request.get("/api/state", { headers: cabecalhosApi() })).json();
  const meses = [...e.months].sort((a: any, b: any) => b.year * 12 + b.month - (a.year * 12 + a.month));
  return { estado: e, mes: meses.find((m: any) => m.status !== "fechado") ?? meses[0] };
};
const dataDoMes = (mes: any, dia = "10") => `${mes.year}-${String(mes.month).padStart(2, "0")}-${dia}`;
const transacoes = async (page: Page, nota: string) => ((await (await page.request.get("/api/state", { headers: cabecalhosApi() })).json()).transactions as any[]).filter((t) => t.note === nota);

test("formulário de despesa: Ctrl+Enter guarda e adiciona outra, e dá para desfazer", async ({ page }, info) => {
  const sf = sufixo(info.project.name);
  await entrar(page);
  const { mes } = await doMes(page);
  await page.goto("/#/despesas");
  await clicar(page.getByTestId("button-new-expense"));
  const dialogo = page.getByTestId("expense-dialog");
  await expect(dialogo).toBeVisible();
  await page.getByTestId("register-date").fill(dataDoMes(mes));
  await page.getByTestId("register-value").fill("12,50");
  await page.getByTestId("register-note").fill(`Primeira ${sf}`);
  await page.getByTestId("register-note").press("Control+Enter");
  await expect(page.getByTestId("register-saved")).toContainText("12,50");
  await expect(dialogo, "continua aberto para a seguinte").toBeVisible();
  await expect(page.getByTestId("register-value")).toHaveValue("");
  await expect.poll(async () => (await transacoes(page, `Primeira ${sf}`)).length).toBe(1);
  // desfazer a que acabou de guardar
  await clicar(page.getByTestId("button-undo-create"));
  await expect.poll(async () => (await transacoes(page, `Primeira ${sf}`)).length).toBe(0);
  await page.getByTestId("register-value").fill("3");
  await page.getByTestId("register-note").fill(`Segunda ${sf}`);
  await page.getByTestId("register-save").click();
  await expect(dialogo).toHaveCount(0);
  await expect.poll(async () => (await transacoes(page, `Segunda ${sf}`)).length).toBe(1);
});

test("formulário de despesa: sugestões recentes preenchem a descrição e a categoria", async ({ page, request }, info) => {
  const sf = sufixo(info.project.name);
  await entrar(page);
  const { mes, estado } = await doMes(page);
  const parcela = estado.parcels.find((p: any) => !p.archived);
  const criada = await request.post("/api/transactions", { headers: cabecalhosApi(), data: { monthId: mes.id, date: dataDoMes(mes), type: "expense", value: 9, parcelId: parcela.id, category: `Cat ${sf}`, note: `Recente ${sf}` } });
  expect(criada.ok()).toBe(true);
  await page.goto("/#/despesas");
  await page.reload();
  await clicar(page.getByTestId("button-new-expense"));
  const sugestoes = page.getByTestId("register-recents");
  await expect(sugestoes).toContainText(`Recente ${sf}`);
  await sugestoes.getByRole("button", { name: `Recente ${sf}` }).click();
  await expect(page.getByTestId("register-note")).toHaveValue(`Recente ${sf}`);
  await expect(page.getByTestId("register-top-categories").getByRole("button", { name: `Cat ${sf}`, pressed: true })).toBeVisible();
});

test("formulário de despesa: mostra o efeito no orçamento da categoria", async ({ page, request }, info) => {
  const sf = sufixo(info.project.name);
  await entrar(page);
  const { mes, estado } = await doMes(page);
  const parcela = estado.parcels.find((p: any) => !p.archived);
  const nome = `Orç ${sf}`;
  const cat = await (await request.post("/api/categories", { headers: cabecalhosApi(), data: { name: nome, monthlyBudget: 200 } })).json();
  try {
    const t = await request.post("/api/transactions", { headers: cabecalhosApi(), data: { monthId: mes.id, date: dataDoMes(mes), type: "expense", value: 100, parcelId: parcela.id, category: nome, note: `Base ${sf}` } });
    expect(t.ok()).toBe(true);
    await page.goto("/#/despesas");
    await page.reload();
    await clicar(page.getByTestId("button-new-expense"));
    await page.getByTestId("register-date").fill(dataDoMes(mes));
    await page.getByTestId("register-category").click();
    await page.getByRole("option", { name: nome }).click();
    await page.getByTestId("register-value").fill("50");
    const efeito = page.getByTestId("register-impact");
    await expect(efeito).toContainText(`Orçamento de ${nome}`);
    await expect(efeito).toContainText("100,00");
    await expect(efeito).toContainText("150,00");
    await expect(efeito).toContainText("sobram 50,00");
    await page.getByTestId("register-value").fill("150");
    await expect(efeito).toContainText("excede 50,00");
  } finally {
    // primeiro as despesas da categoria: com movimentos, o servidor recusa eliminar a categoria (e ela ficava para os outros testes)
    for (const t of await transacoes(page, `Base ${sf}`)) await request.delete(`/api/transactions/${t.id}`, { headers: cabecalhosApi() });
    await request.delete(`/api/categories/${cat.id}`, { headers: cabecalhosApi() });
  }
});

test("editar uma despesa: mostra o que muda e elimina ali mesmo, com confirmação na janela", async ({ page, request }, info) => {
  const sf = sufixo(info.project.name);
  await entrar(page);
  const { mes, estado } = await doMes(page);
  const parcela = estado.parcels.find((p: any) => !p.archived);
  const nota = `Editar ${sf}`;
  const r = await request.post("/api/transactions", { headers: cabecalhosApi(), data: { monthId: mes.id, date: dataDoMes(mes), type: "expense", value: 20, parcelId: parcela.id, category: "", note: nota } });
  expect(r.ok()).toBe(true);
  const id = (await r.json()).id;
  await page.goto("/#/despesas");
  await page.reload();
  await clicar(page.getByTestId(`button-edit-expense-${id}`));
  await expect(page.getByTestId("register-value")).toHaveValue("20");
  await expect(page.getByTestId("register-changes")).toHaveCount(0);
  await page.getByTestId("register-value").fill("25,5");
  await expect(page.getByTestId("register-previous")).toContainText("20,00");
  await expect(page.getByTestId("register-changes")).toContainText("Valor: 20,00 € → 25,50 €");
  await page.getByTestId("register-save").click();
  await expect.poll(async () => (await transacoes(page, nota))[0]?.value).toBe(25.5);
  // eliminar: primeiro pede confirmação na própria janela
  await clicar(page.getByTestId(`button-edit-expense-${id}`));
  await page.getByTestId("register-delete").click();
  await expect(page.getByTestId("register-confirm-delete")).toBeVisible();
  await page.getByTestId("register-delete-confirm").click();
  await expect.poll(async () => (await transacoes(page, nota)).length).toBe(0);
  await expect(page.getByTestId("button-undo-delete")).toBeVisible();
});

test("formulário de despesa: «Repetir» cria a recorrência e liga a despesa guardada", async ({ page, request }, info) => {
  const sf = sufixo(info.project.name);
  const nota = `Repetir ${sf} ${Date.now()}`;
  await entrar(page);
  const { mes } = await doMes(page);
  await page.goto("/#/despesas");
  await clicar(page.getByTestId("button-new-expense"));
  await page.getByTestId("register-date").fill(dataDoMes(mes, "12"));
  await page.getByTestId("register-value").fill("30");
  await page.getByTestId("register-note").fill(nota);
  // desligado por defeito
  await expect(page.getByTestId("repeat-summary")).toHaveCount(0);
  await page.getByTestId("register-repeat-switch").click();
  await page.getByTestId("repeat-preset-custom").click();
  await page.getByTestId("repeat-unit-semana").click();
  await page.getByTestId("repeat-wd-0").click();
  await expect(page.getByTestId("repeat-summary")).toContainText("Todas as semanas, ");
  await page.getByTestId("repeat-n").locator("..").getByRole("button", { name: /\+/ }).click();
  await expect(page.getByTestId("repeat-summary")).toContainText("A cada 2 semanas");
  await page.getByTestId("repeat-end-n").click();
  await expect(page.getByTestId("repeat-summary")).toContainText("Termina após 12 vezes");
  await page.getByTestId("register-save").click();
  await expect(page.getByTestId("expense-dialog")).toHaveCount(0);
  let rec: any;
  await expect.poll(async () => { rec = ((await (await request.get("/api/recurring", { headers: cabecalhosApi() })).json()) as any[]).find((r) => r.name === nota); return !!rec; }).toBe(true);
  try {
    expect(rec).toMatchObject({ frequency: "semana", intervalN: 2, endAfter: 12, value: 30 });
    const tx = (await transacoes(page, nota))[0];
    expect(tx.occurrenceKey).toBe(`${rec.id}:${dataDoMes(mes, "12")}`);
    expect(tx.recurrenceId).toBe(rec.id);
  } finally {
    await request.delete(`/api/recurring/${rec.id}`, { headers: cabecalhosApi() });
  }
});
