import { expect, test, type APIRequestContext } from "@playwright/test";
import { abrirDefinicao, cabecalhosApi, entrar } from "./helpers";

const CHAVES = ["divisao", "movimentos", "parcelas", "plataformas", "irsJovem", "reconciliacao"];

/** Repõe tudo ligado, para os testes não se afetarem. */
async function ligarTudo(request: APIRequestContext) {
  const r = await request.patch("/api/settings", { headers: cabecalhosApi(), data: { features: "{}" } });
  expect(r.ok()).toBe(true);
}

test.describe("Funcionalidades ligáveis", () => {
  test.beforeEach(async ({ page, request }) => {
    await ligarTudo(request);
    await entrar(page);
  });
  test.afterEach(async ({ request }) => ligarTudo(request));

  test("Definições mostra os interruptores, todos ligados, e guarda a escolha", async ({ page }) => {
    await page.goto("/#/dados");
    await page.getByTestId("settings-tab-funcionalidades").click();
    for (const k of CHAVES) await expect(page.getByTestId(`feature-switch-${k}`)).toBeChecked();

    await page.getByTestId("feature-switch-parcelas").click();
    await expect(page.getByTestId("feature-switch-parcelas")).not.toBeChecked();
    await page.reload();
    await abrirDefinicao(page, "funcionalidades");
    await expect(page.getByTestId("feature-switch-parcelas")).not.toBeChecked();

    await page.getByTestId("feature-switch-parcelas").click();
    await expect(page.getByTestId("feature-switch-parcelas")).toBeChecked();

    await page.getByTestId("select-reminder-days").selectOption("5");
    await expect.poll(async () => (await (await page.request.get("/api/state", { headers: cabecalhosApi() })).json()).settings.reminderDays).toBe(5);
    await page.getByTestId("select-reminder-days").selectOption("3");
    await expect.poll(async () => (await (await page.request.get("/api/state", { headers: cabecalhosApi() })).json()).settings.reminderDays).toBe(3);
  });

  test("a reconciliação fica inativa quando os movimentos estão desligados", async ({ page }) => {
    await page.goto("/#/dados");
    await page.getByTestId("settings-tab-funcionalidades").click();
    await page.getByTestId("feature-switch-movimentos").click();
    await expect(page.getByTestId("feature-switch-reconciliacao")).toBeDisabled();
    await expect(page.getByText("Precisa de Movimentos")).toBeVisible();
  });
});

async function desligar(request: APIRequestContext, ...chaves: string[]) {
  const off = Object.fromEntries(chaves.map((c) => [c, false]));
  const r = await request.patch("/api/settings", { headers: cabecalhosApi(), data: { features: JSON.stringify(off) } });
  expect(r.ok()).toBe(true);
}

test.describe("Menu, rotas e Painel", () => {
  test.beforeEach(async ({ request }) => ligarTudo(request));
  test.afterEach(async ({ request }) => ligarTudo(request));

  test("com parcelas desligadas: sem link, a rota volta ao Painel e o Painel perde as metas", async ({ page, request }) => {
    await desligar(request, "parcelas");
    await entrar(page);
    await expect(page.getByTestId("link-parcelas-e-metas")).toHaveCount(0);
    await page.goto("/#/parcelas");
    await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
    await expect(page.getByText("Parcelas no período", { exact: true })).toHaveCount(0);
  });

  test("com plataformas desligadas: sem Carteira no menu e a rota volta ao Painel", async ({ page, request }) => {
    await desligar(request, "plataformas");
    await entrar(page);
    await expect(page.getByTestId("link-carteira")).toHaveCount(0);
    await page.goto("/#/carteira");
    await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
  });

  test("com divisão desligada: o Painel perde a divisão por parcela", async ({ page, request }) => {
    await desligar(request, "divisao");
    await entrar(page);
    await expect(page.getByText("Divisão por parcela", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Parcelas no período", { exact: true })).toBeVisible();
  });
});

test.describe("Editor do mês", () => {
  test.beforeEach(async ({ request }) => ligarTudo(request));
  test.afterEach(async ({ request }) => ligarTudo(request));

  test("o editor do mês só mostra separadores depois de «Ajustar tudo»; o resumo da divisão só aparece com Divisão ou Movimentos ligados", async ({ page, request }) => {
    await entrar(page);
    await page.goto("/#/meses");
    const abrirPrimeiro = async () => {
      await page.locator('[data-testid^="button-edit-"], [data-testid^="button-mobile-edit-"]').filter({ visible: true }).first().click();
      await expect(page.getByTestId("month-editor")).toBeVisible();
    };
    await abrirPrimeiro();
    await expect(page.locator('[data-testid="month-editor"] input:focus, [data-testid="month-editor"] textarea:focus'), "ao abrir o mês, o cursor não vai logo para nenhum campo").toHaveCount(0);
    await expect(page.getByRole("tab")).toHaveCount(0);
    await page.getByTestId("button-month-adjust").click();
    await expect(page.getByRole("tab")).toHaveCount(3);
    const semDeslocacao = await page.getByRole("tablist").evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(semDeslocacao, "os separadores cabem na largura, sem deslocação").toBe(true);
    await expect(page.getByTestId("division-glance")).toBeVisible();
    await page.getByTestId("button-close-month-editor").click();

    await desligar(request, "movimentos", "divisao");
    await page.reload();
    await abrirPrimeiro();
    await expect(page.getByTestId("division-glance")).toHaveCount(0);
  });

  test("com IRS Jovem desligado o campo não aparece; ligado, aparece", async ({ page, request }) => {
    await desligar(request, "irsJovem");
    await entrar(page);
    await page.goto("/#/meses");
    await page.getByTestId("button-new-month").click();
    await expect(page.getByTestId("month-editor")).toBeVisible();
    await page.getByTestId("button-month-adjust").click();
    await expect(page.getByTestId("select-irs-jovem")).toHaveCount(0);
    await page.getByTestId("button-close-month-editor").click();

    await ligarTudo(request);
    await page.reload();
    await page.getByTestId("button-new-month").click();
    await page.getByTestId("button-month-adjust").click();
    await expect(page.getByTestId("select-irs-jovem")).toBeVisible();
  });
});
