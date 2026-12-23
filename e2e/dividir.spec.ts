import { expect, test, type Page } from "@playwright/test";
import { abrirFerramentas, cabecalhosApi, entrar } from "./helpers";

const modo = (page: Page, uiMode: "basico" | "detalhado") => page.request.patch("/api/settings", { data: { uiMode }, headers: cabecalhosApi() });
test.afterEach(async ({ page }) => { await modo(page, "detalhado"); });

test("dividir: o cartão mostra os 3 passos e um está em curso", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/divisao");
  const passos = page.getByTestId("dividir-steps");
  await expect(passos).toBeVisible();
  for (const k of ["salario", "repartir", "fechar"]) await expect(page.getByTestId(`step-${k}`)).toBeVisible();
  await expect(passos.locator('[data-state="now"]')).toHaveCount(1);
});

test("dividir: no Básico há os passos e só as ferramentas do dia a dia", async ({ page }) => {
  await modo(page, "basico");
  await entrar(page);
  await page.goto("/#/divisao");
  await expect(page.getByTestId("dividir-steps")).toBeVisible();
  await abrirFerramentas(page);
  await expect(page.getByTestId("tool-parcelas")).toBeVisible();
  await expect(page.getByTestId("tool-recorrencias")).toHaveCount(0);
  await expect(page.getByTestId("tool-simulador")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByTestId("step-fechar").click();
  await expect(page.getByTestId("closing-checklist")).toBeVisible();
  await expect(page.getByText("Histórico de abertura e fecho")).toBeVisible();
});

test("dividir: clicar em Rendimento mostra o total, o salário e o que foi transportado do mês anterior", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/divisao");
  await page.getByTestId("step-salario").click();
  const info = page.getByTestId("dividir-salario");
  await expect(info).toBeVisible();
  await expect(info.getByTestId("salary-total")).toContainText("€");
  await expect(info.getByTestId("salary-income")).toContainText("€");
  await expect(info.getByTestId("salary-carry")).toContainText(/transportado do mês anterior/);
  await expect(info.getByTestId("button-edit-salary")).toHaveAttribute("href", "#/meses");
  await info.getByTestId("button-go-distribute").click();
  await expect(page.getByTestId("dividir-view")).toHaveAttribute("data-view", "repartir");
});

test("dividir: no Básico as parcelas e metas abrem a partir das ferramentas", async ({ page }) => {
  await modo(page, "basico");
  await entrar(page);
  await page.goto("/#/divisao");
  await abrirFerramentas(page);
  await page.getByTestId("tool-parcelas").click();
  await expect(page.getByTestId("parcels-list")).toBeVisible();
});

test("dividir: no Detalhado há as ferramentas todas e o fecho tem lista de verificação, sem separadores dentro de separadores", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/divisao");
  await abrirFerramentas(page);
  for (const k of ["gastos", "parcelas", "recorrencias", "simulador", "composicao"]) await expect(page.getByTestId(`tool-${k}`)).toBeVisible();
  await page.getByTestId("tool-parcelas").click();
  await expect(page.getByTestId("parcels-list")).toBeVisible();
  await page.getByTestId("step-fechar").click();
  await expect(page.getByTestId("closing-checklist")).toBeVisible();
  await expect(page.getByTestId("month-closing")).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await abrirFerramentas(page);
  await page.getByTestId("tool-recorrencias").click();
  await expect(page.getByTestId("dividir-view")).toHaveAttribute("data-view", "recorrencias");
});

test("dividir: as ligações antigas /parcelas e /fecho levam à ferramenta certa", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/parcelas");
  await expect(page.getByRole("heading", { level: 1, name: "Plano do mês" })).toBeVisible();
  await expect(page.getByTestId("parcels-list")).toBeVisible();
  await expect(page).toHaveURL(/#\/divisao/);
  await page.goto("/#/fecho");
  await expect(page.getByTestId("month-closing")).toBeVisible();
});

test("dividir: Plano do mês continua no menu mesmo com Divisão e Movimentos desligados", async ({ page }, info) => {
  await page.request.patch("/api/settings", { data: { features: JSON.stringify({ divisao: false, movimentos: false, reconciliacao: false }) }, headers: cabecalhosApi() });
  try {
    await entrar(page);
    if (info.project.name !== "telemovel") await expect(page.locator("aside").getByRole("link", { name: "Plano do mês", exact: true })).toBeVisible();
    await page.goto("/#/divisao");
    await expect(page.getByTestId("step-fechar")).toBeVisible();
  } finally {
    await page.request.patch("/api/settings", { data: { features: "{}" }, headers: cabecalhosApi() });
  }
});

test("dividir: o calendário de pagamentos mostra a despesa fixa do mês, em calendário e em lista", async ({ page }, info) => {
  const nome = `Fixa calendário ${info.project.name}`;
  const criada = await page.request.post("/api/recurring", { headers: cabecalhosApi(), data: { name: nome, value: 42, dayOfMonth: 10, startMonth: "2020-01" } });
  expect(criada.ok()).toBe(true);
  const { id } = await criada.json();
  try {
    await entrar(page);
    await page.goto("/#/divisao");
    await abrirFerramentas(page);
    await page.getByTestId("tool-calendario").click();
    await page.getByTestId("calendario-dia-10").click();
    await expect(page.getByTestId("calendario-detalhe")).toContainText(nome);
    await page.getByTestId("calendario-vista-lista").click();
    await expect(page.getByTestId("calendario")).toContainText(nome);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  } finally {
    await page.request.delete(`/api/recurring/${id}`, { headers: cabecalhosApi() });
  }
});

test("dividir: no simulador, a vista «E se» muda a sobra do mês e repõe", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/divisao");
  await abrirFerramentas(page);
  await page.getByTestId("tool-simulador").click();
  await page.getByTestId("simulador-vista-ese").click();
  const sobra = page.getByTestId("ese-sobra");
  const antes = await sobra.textContent();
  await page.getByTestId("ese-despesa").fill("200");
  await expect(sobra).not.toHaveText(antes!);
  await page.getByTestId("ese-repor").evaluate((b) => b.scrollIntoView({ block: "center" })); // no telemóvel o botão fica junto à barra de baixo
  await page.getByTestId("ese-repor").click();
  await expect(sobra).toHaveText(antes!);
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("definições: os subsídios ligam-se, mostram o total do ano e desligam-se", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/dados");
  await page.getByTestId("settings-tab-calculo").click();
  try {
    await page.getByTestId("subsidio-modo-duodecimos").click();
    await expect(page.getByTestId("subsidios-total")).toBeVisible();
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.getByTestId("subsidio-modo-nenhum").click();
    await expect(page.getByTestId("subsidios-total")).toHaveCount(0);
  } finally {
    await page.request.patch("/api/settings", { data: { subsidyMode: "nenhum" }, headers: cabecalhosApi() });
  }
});
