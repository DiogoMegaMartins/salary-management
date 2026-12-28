import { expect, test, type APIRequestContext } from "@playwright/test";
import { ACCESS_CODE, entrar } from "./helpers";

/** Organizar › Modelos: um sítio para ver e gerir os modelos da app. Tudo o que se mexe volta ao que estava no fim. */
const H = { "x-sm-client": "1", "x-codigo-acesso": ACCESS_CODE };
const estado = async (request: APIRequestContext) => (await (await request.get("/api/state", { headers: H })).json()) as any;

async function abrir(page: import("@playwright/test").Page) {
  await entrar(page);
  await page.goto("/#/organizar");
  await page.getByTestId("organizar-modelos").click();
  await expect(page.getByTestId("model-recibo")).toBeVisible();
}

test.describe.configure({ mode: "serial" });

test("modelos: recibo dos meses novos (criar à mão, editar, guardar de um mês, remover)", async ({ page, request }) => {
  try {
    await abrir(page);
    await expect(page.getByTestId("model-recibo-empty")).toBeVisible();
    await page.getByTestId("model-recibo-menu").click();
    await page.getByTestId("model-recibo-edit").click();
    await page.getByTestId("model-input-base").fill("2000");
    await page.getByTestId("model-recibo-save").click();
    await expect(page.getByTestId("model-recibo-values")).toContainText(/2\s000,00/);
    await expect(page.getByTestId("model-recibo-empty")).toHaveCount(0);

    // um mês novo já vem com o valor do modelo
    await page.goto("/#/meses");
    await page.getByTestId("button-new-month").click();
    await expect(page.getByTestId("input-base")).toHaveValue("2000");
    await page.getByTestId("month-editor").getByRole("button", { name: "Fechar janela" }).click();
    const ok = page.getByTestId("button-confirm-ok");
    if (await ok.waitFor({ state: "visible", timeout: 1500 }).then(() => true, () => false)) await ok.click();

    // guardar a partir de um mês existente substitui o modelo (pede confirmação)
    await page.goto("/#/organizar/modelos");
    await page.getByTestId("model-recibo-month").click();
    await page.getByTestId("month-picker-panel").locator('[data-testid^="month-pick-"]').first().click();
    await page.getByTestId("model-recibo-menu").click();
    await page.getByTestId("model-recibo-from-month").click();
    await page.getByTestId("button-confirm-ok").click();
    await expect(page.getByTestId("model-recibo-values")).not.toContainText(/2\s000,00/);

    await page.getByTestId("model-recibo-menu").click();

    await page.getByTestId("model-recibo-remove").click();
    await page.getByTestId("button-confirm-ok").click();
    await expect(page.getByTestId("model-recibo-empty")).toBeVisible();
  } finally {
    await request.patch("/api/settings", { headers: H, data: { monthTemplate: "" } });
  }
});

test("modelos: parcelas (limpar um modelo) e despesas que se repetem (pausar, eliminar)", async ({ page, request }) => {
  const antes = await estado(request);
  const modelos = (antes.rulePlatforms ?? []) as { parcelId: number }[];
  const comModelo = antes.parcels.filter((p: any) => !p.archived && (p.defaultValue !== 0 || p.defaultIncluded === 0 || modelos.some((r) => r.parcelId === p.id)));
  const criada = await (await request.post("/api/recurring", { headers: H, data: { name: "Ginásio teste", value: 30, dayOfMonth: 5, startMonth: "2026-01" } })).json();
  try {
    await abrir(page);
    await page.getByTestId("models-tab-parcelas").click();
    // parcelas: limpa o modelo da primeira (se houver) e vê-o sair da lista
    if (comModelo.length) {
      const p = comModelo[0];
      await expect(page.getByTestId(`model-parcel-${p.id}`)).toBeVisible();
      await page.getByTestId(`model-parcel-clear-${p.id}`).click();
      await page.getByTestId("button-confirm-ok").click();
      await expect(page.getByTestId(`model-parcel-${p.id}`)).toHaveCount(0);
    }
    // editar ali mesmo, como no recibo
    const alvo = antes.parcels.find((p: any) => !p.archived);
    await page.getByTestId("model-parcels-menu").click();
    await page.getByTestId("model-parcels-edit").click();
    await page.getByTestId(`model-mode-${alvo.id}`).click();
    await page.getByRole("option", { name: "Recebe um valor fixo" }).click();
    await page.getByTestId(`model-value-${alvo.id}`).fill("123,45");
    await expect(page.getByTestId(`model-phrase-${alvo.id}`)).toContainText("123,45 €");
    await page.getByTestId("model-parcels-save").click();
    await expect(page.getByTestId(`model-parcel-${alvo.id}`)).toContainText(/123,45/);
    await request.patch(`/api/parcels/${alvo.id}`, { headers: H, data: { defaultMode: alvo.defaultMode, defaultValue: alvo.defaultValue, defaultIncluded: alvo.defaultIncluded } });
    // recorrentes
    await page.getByTestId("models-tab-despesas").click();
    await page.getByTestId("model-recurring-menu").click();
    await page.getByTestId("model-recurring-edit").click();
    await page.getByTestId(`model-recurring-value-${criada.id}`).fill("42");
    await page.getByTestId("model-recurring-save").click();
    await expect(page.getByTestId(`model-recurring-${criada.id}`)).toContainText(/42,00/);
    const linha = page.getByTestId(`model-recurring-${criada.id}`);
    await expect(linha).toContainText("Ginásio teste");
    await page.getByTestId(`model-recurring-toggle-${criada.id}`).click();
    await expect(linha).toContainText("Pausada");
    await page.getByTestId(`model-recurring-toggle-${criada.id}`).click();
    await expect(linha).toContainText("Ativa");
    await page.getByTestId(`model-recurring-delete-${criada.id}`).click();
    await page.getByTestId("button-confirm-ok").click();
    await expect(linha).toHaveCount(0);
  } finally {
    await request.delete(`/api/recurring/${criada.id}`, { headers: H });
    // repõe o modelo das parcelas como estava (valor, modo e se entra)
    for (const p of comModelo) await request.patch(`/api/parcels/${p.id}`, { headers: H, data: { defaultMode: p.defaultMode, defaultValue: p.defaultValue, defaultIncluded: p.defaultIncluded } });
  }
});

test("modelos: disposição das páginas (repor o original) e valores de partida", async ({ page, request }) => {
  const antes = (await estado(request)).settings.pageLayouts as string;
  try {
    await request.patch("/api/settings", { headers: H, data: { pageLayouts: JSON.stringify({ carteira: { a: { x: 0, y: 0, w: 6, h: 2 } } }) } });
    await abrir(page);
    await page.getByTestId("models-tab-paginas").click();
    await expect(page.getByTestId("model-layout-carteira")).toContainText("Carteira");
    await page.getByTestId("model-layout-reset-carteira").click();
    await expect(page.getByTestId("model-layouts-empty")).toBeVisible();

    await page.getByTestId("models-tab-recibo").click();
    await expect(page.getByTestId("model-defaults")).toContainText("Taxa Segurança Social");
    await page.getByTestId("model-defaults-edit").click();
    await expect(page.getByTestId("settings-tab-calculo")).toHaveAttribute("data-state", "active");
  } finally {
    await request.patch("/api/settings", { headers: H, data: { pageLayouts: antes || "{}" } });
  }
});
