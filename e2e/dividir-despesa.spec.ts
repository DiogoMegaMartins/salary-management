import { expect, test, type Page } from "@playwright/test";
import { cabecalhosApi, clicar, entrar, guardarTransacoes, sufixo } from "./helpers";

let limpar: () => Promise<void> = async () => {};
test.beforeEach(async ({ page }) => { limpar = await guardarTransacoes(page); });
test.afterEach(async () => { await limpar(); });

const preparar = async (page: Page, nota: string, valor = 70) => {
  const e = await (await page.request.get("/api/state", { headers: cabecalhosApi() })).json();
  const meses = [...e.months].sort((a: any, b: any) => b.year * 12 + b.month - (a.year * 12 + a.month));
  const mes = meses.find((m: any) => m.status !== "fechado") ?? meses[0];
  const parcela = e.parcels.find((p: any) => !p.archived);
  const r = await page.request.post("/api/transactions", { headers: cabecalhosApi(), data: { monthId: mes.id, date: `${mes.year}-${String(mes.month).padStart(2, "0")}-12`, type: "expense", value: valor, parcelId: parcela.id, category: "Supermercado", note: nota } });
  expect(r.ok()).toBe(true);
  return (await r.json()).id as number;
};
const doNome = async (page: Page, nota: string) => ((await (await page.request.get("/api/state", { headers: cabecalhosApi() })).json()).transactions as any[]).filter((t) => t.note === nota);

test("dividir uma despesa por categorias: partes que somam o total, 'resto aqui' e guardar", async ({ page }, info) => {
  const sf = sufixo(info.project.name);
  const nota = `Dividir ${sf}`;
  const outra = `Casa ${sf}`;
  const cat = await (await page.request.post("/api/categories", { headers: cabecalhosApi(), data: { name: outra } })).json();
  try {
  const id = await preparar(page, nota);
  await entrar(page);
  await page.goto("/#/despesas");
  await page.reload();
  await clicar(page.getByTestId(`button-edit-expense-${id}`));
  await clicar(page.getByTestId("register-split"));
  await expect(page.getByTestId("split-dialog")).toBeVisible();
  await expect(page.getByTestId("split-value-0")).toHaveValue("70");
  await expect(page.getByTestId("split-save")).toBeDisabled();
  // a segunda parte: outra categoria e o resto
  await page.getByTestId("split-value-0").fill("52,3");
  await expect(page.getByTestId("split-diff")).toContainText("Falta 17,70");
  await clicar(page.getByTestId("split-category-1"));
  await page.getByRole("option", { name: outra, exact: true }).click();
  await clicar(page.getByTestId("split-rest"));
  await expect(page.getByTestId("split-value-1")).toHaveValue("17,7");
  await expect(page.getByTestId("split-diff")).toContainText("Soma certa");
  await expect(page.getByTestId("split-rest")).toHaveCount(0);
  await clicar(page.getByTestId("split-save"));
  await expect(page.getByTestId("split-dialog")).toHaveCount(0);
  await expect.poll(async () => (await doNome(page, nota)).length).toBe(2);
  const partes = await doNome(page, nota);
  expect(partes.map((t: any) => t.category).sort()).toEqual([outra, "Supermercado"].sort());
  expect(Math.round(partes.reduce((a: number, t: any) => a + t.value, 0) * 100)).toBe(7000);
  expect(new Set(partes.map((t: any) => t.date)).size).toBe(1);
  } finally {
    // as partes da despesa usam a categoria: sem elas, o servidor deixa eliminá-la
    for (const t of await doNome(page, nota)) await page.request.delete(`/api/transactions/${t.id}`, { headers: cabecalhosApi() });
    await page.request.delete(`/api/categories/${cat.id}`, { headers: cabecalhosApi() });
  }
});

test("dividir: repartir igualmente e três partes", async ({ page }, info) => {
  const nota = `Dividir3 ${sufixo(info.project.name)}`;
  const id = await preparar(page, nota, 10);
  await entrar(page);
  await page.goto("/#/despesas");
  await page.reload();
  await clicar(page.getByTestId(`button-edit-expense-${id}`));
  await clicar(page.getByTestId("register-split"));
  await clicar(page.getByTestId("split-add"));
  await clicar(page.getByTestId("split-equal"));
  await expect(page.getByTestId("split-value-0")).toHaveValue("3,34");
  await expect(page.getByTestId("split-value-1")).toHaveValue("3,33");
  await expect(page.getByTestId("split-value-2")).toHaveValue("3,33");
  await expect(page.getByTestId("split-save")).toBeEnabled();
});

test("dividir (servidor): soma errada e movimentos que não são despesas são recusados, e nada muda", async ({ page, request }, info) => {
  const nota = `DividirAPI ${sufixo(info.project.name)}`;
  const id = await preparar(page, nota);
  const h = cabecalhosApi();
  const mal = await request.post(`/api/transactions/${id}/split`, { headers: h, data: { parts: [{ value: 30, category: "A" }, { value: 30, category: "B" }] } });
  expect(mal.status()).toBe(400);
  const uma = await request.post(`/api/transactions/${id}/split`, { headers: h, data: { parts: [{ value: 70, category: "A" }] } });
  expect(uma.status()).toBe(400);
  const t = (await doNome(page, nota)) as any[];
  expect(t.length).toBe(1);
  expect(t[0].value).toBe(70);
  expect(t[0].category).toBe("Supermercado");
  const ok = await request.post(`/api/transactions/${id}/split`, { headers: h, data: { parts: [{ value: 20, category: "A" }, { value: 50, category: "B" }] } });
  expect(ok.ok()).toBe(true);
  expect((await doNome(page, nota)).length).toBe(2);
  // desfazer: com valor errado é recusado e não muda nada; com o valor certo tudo volta ao que era
  const nascida = (await ok.json()).transactions[1].id as number;
  const mal2 = await request.post(`/api/transactions/${id}/unsplit`, { headers: h, data: { ids: [nascida], value: 60, category: "Supermercado" } });
  expect(mal2.status()).toBe(400);
  expect((await doNome(page, nota)).length).toBe(2);
  const volta = await request.post(`/api/transactions/${id}/unsplit`, { headers: h, data: { ids: [nascida], value: 70, category: "Supermercado" } });
  expect(volta.ok()).toBe(true);
  const depois = await doNome(page, nota);
  expect(depois.length).toBe(1);
  expect([depois[0].value, depois[0].category]).toEqual([70, "Supermercado"]);
});

test("dividir: «Desfazer» logo a seguir devolve a despesa inteira", async ({ page }, info) => {
  const nota = `DividirUndo ${sufixo(info.project.name)}`;
  const id = await preparar(page, nota);
  await entrar(page);
  await page.goto("/#/despesas");
  await page.reload();
  await clicar(page.getByTestId(`button-edit-expense-${id}`));
  await clicar(page.getByTestId("register-split"));
  await clicar(page.getByTestId("split-equal"));
  await clicar(page.getByTestId("split-save"));
  await expect.poll(async () => (await doNome(page, nota)).length).toBe(2);
  await clicar(page.getByTestId("button-undo-split"));
  await expect.poll(async () => (await doNome(page, nota)).length).toBe(1);
  const t = (await doNome(page, nota))[0];
  expect([t.value, t.category]).toEqual([70, "Supermercado"]);
});
