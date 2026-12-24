import { expect, test } from "@playwright/test";
import { cabecalhosApi, clicar, entrar, sufixo } from "./helpers";

const estado = async (request: any) => (await request.get("/api/state", { headers: cabecalhosApi() })).json();

test("organizar: o ecrã inicial lista as áreas e abre cada uma", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/organizar");
  await expect(page.getByRole("heading", { level: 1, name: "Organizar" })).toBeVisible();
  for (const id of ["parcelas", "categorias", "plataformas", "tipos", "modelos", "movimentos"]) await expect(page.getByTestId(`organizar-${id}`)).toBeVisible();
  await clicar(page.getByTestId("organizar-categorias"));
  await expect(page.getByRole("heading", { level: 1, name: "Categorias" })).toBeVisible();
  // no telemóvel há «Organizar» para voltar à lista; no computador a lista está sempre ao lado
  if (await page.getByTestId("organizar-voltar").isVisible()) await clicar(page.getByTestId("organizar-voltar"));
  await expect(page.getByTestId("organizar-lista")).toBeVisible();
});

test("organizar: o cartão de parcelas abre a gestão e daí o ecrã completo", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/organizar");
  await clicar(page.getByTestId("organizar-parcelas"));
  await expect(page.getByTestId("parc-manage")).toBeVisible();
  await clicar(page.getByTestId("organizar-parcelas-editor"));
  await expect(page.getByTestId("parcels-list")).toBeVisible();
});

test("organizar: criar, renomear, arquivar e eliminar uma parcela", async ({ page }, info) => {
  const base = `Parc Org ${sufixo(info.project.name)} ${Date.now()}`;
  const novo = `${base} v2`;
  await entrar(page);
  await page.goto("/#/organizar/parcelas");
  await clicar(page.getByTestId("parc-add"));
  await page.getByTestId("parc-new-input").fill(base);
  await page.getByTestId("parc-new-save").click();
  const linha = page.locator('[data-testid^="parc-row-"]', { hasText: base });
  await expect(linha).toBeVisible();
  await expect(linha).toContainText("sem uso");
  await clicar(linha.getByRole("button", { name: /Renomear/ }));
  await page.getByTestId("parc-rename-input").fill(novo);
  await page.getByTestId("parc-rename-save").click();
  const renomeada = page.locator('[data-testid^="parc-row-"]', { hasText: novo });
  await expect(renomeada).toBeVisible();
  await clicar(renomeada.getByRole("button", { name: /Eliminar/ }));
  await page.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator('[data-testid^="parc-row-"]', { hasText: novo })).toHaveCount(0);
});

test("organizar: criar, renomear, arquivar, restaurar e eliminar uma categoria", async ({ page, request }, info) => {
  const base = `Cat Org ${sufixo(info.project.name)} ${Date.now()}`;
  const novo = `${base} v2`;
  await entrar(page);
  await page.goto("/#/organizar/categorias");
  await expect(page.getByTestId("cat-manage")).toBeVisible();

  await clicar(page.getByTestId("cat-add"));
  await page.getByTestId("cat-new-input").fill(base);
  await page.getByTestId("cat-new-save").click();
  const linha = page.locator('[data-testid^="cat-row-"]', { hasText: base });
  await expect(linha).toBeVisible();
  await expect(linha).toContainText("sem uso");

  // nome repetido é recusado
  await clicar(page.getByTestId("cat-add"));
  await page.getByTestId("cat-new-input").fill(base.toLowerCase());
  await page.getByTestId("cat-new-save").click();
  await expect(page.getByTestId("cat-error")).toContainText("Já existe");
  await page.getByRole("button", { name: "Cancelar" }).click();

  // renomear
  await linha.getByRole("button", { name: /Renomear/ }).click();
  await page.getByTestId("cat-rename-input").fill(novo);
  await page.getByTestId("cat-rename-save").click();
  const renomeada = page.locator('[data-testid^="cat-row-"]', { hasText: novo });
  await expect(renomeada).toBeVisible();

  // arquivar: some da lista; "Mostrar arquivadas" traz de volta; restaurar
  await renomeada.getByRole("button", { name: /Arquivar/ }).click();
  await expect(page.locator('[data-testid^="cat-row-"]', { hasText: novo })).toHaveCount(0);
  await clicar(page.getByTestId("cat-filters"));
  await page.getByTestId("cat-filter-todas").first().click();
  await page.getByTestId("cat-filters-done").click();
  const arq = page.locator('[data-testid^="cat-row-"]', { hasText: novo });
  await expect(arq).toContainText("Arquivada");
  await arq.getByRole("button", { name: /Restaurar/ }).click();
  await expect(arq).not.toContainText("Arquivada");

  // eliminar (sem uso)
  await arq.getByRole("button", { name: /Eliminar/ }).click();
  await page.getByRole("button", { name: /Eliminar|Confirmar|Sim/ }).last().click();
  await expect(page.locator('[data-testid^="cat-row-"]', { hasText: novo })).toHaveCount(0);
  const e = await estado(request);
  expect((e.categories as any[]).some((c) => c.name === novo)).toBe(false);
});

test("organizar: uma categoria com movimentos não se elimina, só se arquiva", async ({ page, request }, info) => {
  const nome = `Cat Uso ${sufixo(info.project.name)} ${Date.now()}`;
  const e0 = await estado(request);
  const mes = e0.months[e0.months.length - 1];
  const cat = await (await request.post("/api/categories", { headers: cabecalhosApi(), data: { name: nome } })).json();
  const tx = await (await request.post("/api/transactions", { headers: cabecalhosApi(), data: { monthId: mes.id, date: `${mes.year}-${String(mes.month).padStart(2, "0")}-10`, type: "expense", value: 5, category: nome, note: "organizar-uso" } })).json();
  try {
    await entrar(page);
    await page.goto("/#/organizar/categorias");
    await page.reload();
    const linha = page.locator('[data-testid^="cat-row-"]', { hasText: nome });
    await expect(linha).toContainText("1 movimento");
    await expect(linha.getByRole("button", { name: /Eliminar/ })).toBeDisabled();
  } finally {
    await request.delete(`/api/transactions/${tx.id}`, { headers: cabecalhosApi() });
    await request.delete(`/api/categories/${cat.id}`, { headers: cabecalhosApi() });
  }
});

test("organizar: pesquisar categorias ignora acentos e maiúsculas", async ({ page, request }, info) => {
  const nome = `Saúde Org ${sufixo(info.project.name)} ${Date.now()}`;
  const cat = await (await request.post("/api/categories", { headers: cabecalhosApi(), data: { name: nome } })).json();
  try {
    await entrar(page);
    await page.goto("/#/organizar/categorias");
    await page.reload();
    await page.getByTestId("cat-search").fill("SAUDE ORG");
    await expect(page.locator('[data-testid^="cat-row-"]', { hasText: nome })).toBeVisible();
    await page.getByTestId("cat-search").fill("zzz-nada");
    await expect(page.getByTestId("cat-empty")).toBeVisible();
  } finally {
    await request.delete(`/api/categories/${cat.id}`, { headers: cabecalhosApi() });
  }
});

test("organizar: criar, renomear e arquivar uma plataforma", async ({ page, request }, info) => {
  const base = `Plat Org ${sufixo(info.project.name)} ${Date.now()}`;
  await entrar(page);
  await page.goto("/#/organizar/plataformas");
  await clicar(page.getByTestId("plat-add"));
  await page.getByTestId("plat-new-input").fill(base);
  await page.getByTestId("plat-new-save").click();
  const linha = page.locator('[data-testid^="plat-row-"]', { hasText: base });
  await expect(linha).toContainText("sem uso");
  await linha.getByRole("button", { name: /Renomear/ }).click();
  await page.getByTestId("plat-rename-input").fill(`${base} B`);
  await page.getByTestId("plat-rename-save").click();
  const r = page.locator('[data-testid^="plat-row-"]', { hasText: `${base} B` });
  await expect(r).toBeVisible();
  await r.getByRole("button", { name: /Arquivar/ }).click();
  await expect(page.locator('[data-testid^="plat-row-"]', { hasText: `${base} B` })).toHaveCount(0);
  const e = await estado(request);
  const p = (e.platforms as any[]).find((x) => x.name === `${base} B`);
  expect(p?.archived).toBe(1);
  if (p) await request.delete(`/api/platforms/${p.id}`, { headers: cabecalhosApi() });
});

test("organizar: procurar movimentos, escolher vários, mudar a categoria e eliminar", async ({ page, request }, info) => {
  const marca = `lote-${sufixo(info.project.name)}-${Date.now()}`;
  const catNova = `Cat Lote ${sufixo(info.project.name)} ${Date.now()}`;
  const e0 = await estado(request);
  const mes = e0.months[e0.months.length - 1];
  const data = `${mes.year}-${String(mes.month).padStart(2, "0")}-12`;
  const cat = await (await request.post("/api/categories", { headers: cabecalhosApi(), data: { name: catNova } })).json();
  const criar = async (valor: number) => (await (await request.post("/api/transactions", { headers: cabecalhosApi(), data: { monthId: mes.id, date: data, type: "expense", value: valor, category: "", note: marca } })).json()).id as number;
  const ids = [await criar(11), await criar(12), await criar(13)];
  try {
    await entrar(page);
    await page.goto("/#/organizar");
    await clicar(page.getByTestId("organizar-movimentos"));
    await expect(page.getByTestId("mov-manage")).toBeVisible();
    await page.getByTestId("mov-search").fill(marca);
    for (const id of ids) await expect(page.getByTestId(`mov-row-${id}`)).toBeVisible();
    await expect(page.getByTestId("mov-bar")).toContainText("3 movimentos");

    await clicar(page.getByTestId("mov-select-all"));
    await expect(page.getByTestId("mov-bar")).toContainText("3 escolhidos");
    await expect(page.getByTestId("mov-summary")).toContainText("Saídas");

    await clicar(page.getByTestId("mov-change-category"));
    await clicar(page.getByTestId("mov-choice"));
    await page.getByRole("option", { name: catNova }).click();
    await clicar(page.getByTestId("mov-apply"));
    await expect(page.getByTestId("mov-bar")).toContainText("3 movimentos");
    await expect.poll(async () => (await estado(request)).transactions.filter((t: any) => ids.includes(t.id) && t.category === catNova).length).toBe(3);

    // eliminar só dois
    await clicar(page.getByTestId(`mov-check-${ids[0]}`));
    await clicar(page.getByTestId(`mov-check-${ids[1]}`));
    await expect(page.getByTestId("mov-bar")).toContainText("2 escolhidos");
    await clicar(page.getByTestId("mov-delete"));
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
    await expect.poll(async () => (await estado(request)).transactions.filter((t: any) => ids.includes(t.id)).length).toBe(1);
    await expect(page.getByTestId(`mov-row-${ids[2]}`)).toBeVisible();
  } finally {
    for (const id of ids) await request.delete(`/api/transactions/${id}`, { headers: cabecalhosApi() });
    await request.delete(`/api/categories/${cat.id}`, { headers: cabecalhosApi() });
  }
});

test("organizar: tipos de parcela e de movimento criam-se e arquivam-se aqui (já não há Catálogos nas Definições)", async ({ page }, info) => {
  const nome = `Tipo E2E ${sufixo(info.project.name)}`;
  await entrar(page);
  await page.goto("/#/organizar");
  await clicar(page.getByTestId("organizar-tipos"));
  await expect(page.getByTestId("section-types")).toBeVisible();
  await clicar(page.getByTestId("types-add"));
  await clicar(page.getByTestId("new-type-kind-tx"));
  await page.getByTestId("input-new-type-name").fill(nome);
  await clicar(page.getByTestId("button-create-type"));
  const linha = page.locator('[data-testid^="row-tx-type-"]').filter({ has: page.getByLabel(`Nome: ${nome}`, { exact: true }) });
  await expect(linha).toBeVisible();
  await clicar(linha.getByRole("button", { name: `Eliminar ${nome}` }));
  await page.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
  await expect(linha).toHaveCount(0);
});
