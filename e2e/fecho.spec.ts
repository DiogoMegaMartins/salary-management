import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { cabecalhosApi, entrar } from "./helpers";

type Estado = { months: { id: number; year: number; month: number; status?: string; carryIn?: number; label: string }[]; parcels: { id: number; archived?: number; sortOrder: number }[] };
const H = () => ({ headers: cabecalhosApi() });
async function estado(request: APIRequestContext) {
  const r = await request.get("/api/state", H());
  expect(r.ok()).toBe(true);
  return (await r.json()) as Estado;
}

/** Cria um mês de teste (base 1000, sem descontos → disponível 1000) e distribui `valores` pelas parcelas (as outras a 0). */
async function mes(request: APIRequestContext, year: number, month: number, label: string, valores: number[]) {
  const r = await request.post("/api/months", { ...H(), data: { year, month, label, base: 1000, taxaSs: 0, taxaIrsBase: 0 } });
  expect(r.ok()).toBe(true);
  const m = await r.json();
  const parcelas = (await estado(request)).parcels.filter((p) => !p.archived).sort((a, b) => a.sortOrder - b.sortOrder);
  for (const [i, p] of parcelas.entries())
    expect((await request.put("/api/allocations", { ...H(), data: { monthId: m.id, parcelId: p.id, mode: "fixo", value: valores[i] ?? 0, included: true } })).ok()).toBe(true);
  return m.id as number;
}
/** Limpa: reabre se estiver fechado (desfaz o transporte) e apaga, do mais recente para o mais antigo. */
async function limpar(request: APIRequestContext, ids: number[]) {
  for (const id of [...ids].reverse()) {
    const m = (await estado(request)).months.find((x) => x.id === id);
    if (m?.status === "fechado") await request.post(`/api/months/${id}/reopen`, { ...H(), data: { note: "limpeza do teste" } });
    await request.delete(`/api/months/${id}`, H());
  }
}
/** Abre o Plano do mês no mês pedido (pela rota) e passa ao passo Fecho. */
const abrirFecho = async (page: Page, id: number) => {
  await page.goto(`/#/divisao/${id}`);
  await page.reload();
  await page.getByTestId("step-fechar").click();
  await expect(page.getByTestId("month-closing")).toBeVisible();
};

/** Fecha pela página; se perguntar pelo que ficou por gastar, não leva nada. */
const fechar = async (page: Page) => {
  await page.getByTestId("button-close-month").click();
  await page.getByTestId("button-close-month-ok").click();
  const janela = page.getByTestId("carry-dialog");
  const fechado = page.getByTestId("closing-status").filter({ hasText: "Fechado" });
  await expect(janela.or(fechado).first()).toBeAttached();
  if (await janela.isVisible()) {
    await page.getByTestId("carry-input").fill("0");
    await page.getByTestId("button-carry-confirm").click();
  }
};

test.describe("Fecho do mês: restante e transporte", () => {
  let ids: number[] = [];
  test.beforeEach(async ({ page }) => entrar(page));
  test.afterEach(async ({ request }) => { await limpar(request, ids); ids = []; });

  test("sem restante: fecha-se sem escolher destino", async ({ page, request }, info) => {
    const y = info.project.name === "telemovel" ? 2081 : 2080;
    const zero = await mes(request, y, 5, "Teste fecho zero", [700, 300]);
    ids.push(zero);
    await abrirFecho(page, zero);
    await expect(page.getByTestId("closing-no-destination")).toContainText("sem escolher destino");
    await expect(page.getByTestId("closing-dest")).toHaveCount(0);
    // a mensagem de confirmação dá para desistir
    await page.getByTestId("button-close-month").click();
    await expect(page.getByTestId("dialog-close-month")).toContainText("Fechar Teste fecho zero");
    await page.getByTestId("button-close-month-cancel").click();
    await expect(page.getByTestId("closing-status")).toHaveText("Aberto");
    await fechar(page);
    await expect(page.getByTestId("closing-status")).toHaveText("Fechado");
  });

  test("com restante e mês seguinte aberto: transporta por defeito e o mês seguinte recebe o valor", async ({ page, request }, info) => {
    const y = info.project.name === "telemovel" ? 2083 : 2082;
    const a = await mes(request, y, 5, "Teste fecho A", [700]); // restante 300
    const b = await mes(request, y, 6, "Teste fecho B", [500]);
    ids.push(a, b);
    await abrirFecho(page, a);
    await expect(page.getByTestId("closing-dest-transportar")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("closing-happens")).toContainText("transportado para o mês seguinte");
    await fechar(page);
    await expect(page.getByTestId("closing-status")).toHaveText("Fechado");
    expect((await estado(request)).months.find((m) => m.id === b)!.carryIn).toBe(300);
    // a Divisão do mês seguinte conta o transporte: 1000 + 300 - 500 = 800 por distribuir
    await page.goto(`/#/divisao/${b}`);
    await page.reload();
    await expect(page.getByTestId("division-carry")).toContainText("300,00");
    await expect(page.getByTestId("division-available")).toContainText("1 300,00");
    await expect(page.getByTestId("division-status")).toContainText("800,00");
  });

  test("sem mês seguinte: o restante fica guardado e entra quando se cria o mês", async ({ page, request }, info) => {
    const y = info.project.name === "telemovel" ? 2085 : 2084;
    const c = await mes(request, y, 5, "Teste fecho C", [700]);
    ids.push(c);
    await abrirFecho(page, c);
    await expect(page.getByTestId("closing-dest-transportar")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("closing-happens")).toContainText("quando o criares");
    const fecho = await request.post(`/api/months/${c}/close`, { headers: cabecalhosApi(), data: { destination: "transportar" } });
    expect(fecho.ok()).toBe(true);
    const seguinte = await mes(request, y, 6, "Teste fecho D", []);
    ids.push(seguinte);
    expect((await estado(request)).months.find((m) => m.id === seguinte)!.carryIn).toBe(300);
  });

  test("tudo distribuído: escolhe-se quanto levar do que ficou por gastar", async ({ page, request }, info) => {
    const y = info.project.name === "telemovel" ? 2087 : 2086;
    const parcelas = ((await (await request.get("/api/state", H())).json()) as { parcels: { id: number; kind: string; archived?: number; sortOrder: number }[] }).parcels
      .filter((p) => !p.archived).sort((a, b) => a.sortOrder - b.sortOrder);
    const i = parcelas.findIndex((p) => p.kind === "gastos");
    const a = await mes(request, y, 5, "Teste gastos A", parcelas.map((_, k) => (k === i ? 1000 : 0)));
    const b = await mes(request, y, 6, "Teste gastos B", []);
    ids.push(a, b);
    await abrirFecho(page, a);
    await page.getByTestId("button-close-month").click();
    await page.getByTestId("button-close-month-ok").click();
    await expect(page.getByTestId("carry-dialog")).toContainText("1 000,00");
    await page.getByTestId("carry-input").fill("499,50");
    await expect(page.getByTestId("carry-stays")).toContainText("500,50");
    await page.getByTestId("button-carry-confirm").click();
    await expect(page.getByTestId("closing-status")).toHaveText("Fechado");
    expect((await estado(request)).months.find((m) => m.id === b)!.carryIn).toBe(499.5);
    // reabrir desfaz o transporte
    expect((await request.post(`/api/months/${a}/reopen`, { ...H(), data: { note: "teste" } })).ok()).toBe(true);
    expect((await estado(request)).months.find((m) => m.id === b)!.carryIn).toBe(0);
    // não deixa levar mais do que o que ficou por gastar
    expect((await request.post(`/api/months/${a}/close`, { ...H(), data: { spendingCarry: 1000.01 } })).status()).toBe(400);
  });

  /** Responde «0» à pergunta sobre o que ficou por gastar. */
  const semGastos = async (page: Page) => {
    await page.getByTestId("assistant-input").fill("0");
    await page.getByTestId("assistant-input").press("Enter");
  };

  test("assistente: fechar um mês sem restante não pergunta o destino", async ({ page, request }, info) => {
    const y = info.project.name === "telemovel" ? 2001 : 2000; // o mais antigo: aparece primeiro na lista do assistente
    const id = await mes(request, y, 5, "Teste assistente fecho", [700, 300]);
    ids.push(id);
    await page.reload();
    await page.getByTestId("assistant-fab").click();
    await page.getByTestId("assistant-choice-fechar").click();
    await page.getByTestId(`assistant-choice-${id}`).click();
    await semGastos(page); // há dinheiro de gastos por usar: pergunta quanto levar
    await expect(page.getByTestId("assistant-chat")).toContainText("Sem restante");
    await page.getByTestId("assistant-confirm").click();
    await expect(page.getByTestId("assistant-chat")).toContainText("fechado");
    expect((await estado(request)).months.find((m) => m.id === id)!.status).toBe("fechado");
  });

  test("assistente: com restante e mês seguinte, oferece transportar", async ({ page, request }, info) => {
    const y = info.project.name === "telemovel" ? 2003 : 2002;
    const a = await mes(request, y, 5, "Teste assistente fecho A", [700]);
    const b = await mes(request, y, 6, "Teste assistente fecho B", [0]);
    ids.push(a, b);
    await page.reload();
    await page.getByTestId("assistant-fab").click();
    await page.getByTestId("assistant-choice-fechar").click();
    await page.getByTestId(`assistant-choice-${a}`).click();
    await expect(page.getByTestId("assistant-chat")).toContainText("restam 300,00");
    await page.getByTestId("assistant-choice-transportar").click();
    await semGastos(page);
    await page.getByTestId("assistant-confirm").click();
    await expect(page.getByTestId("assistant-chat")).toContainText("fechado");
    expect((await estado(request)).months.find((m) => m.id === b)!.carryIn).toBe(300);
  });
});
