import { expect, test } from "@playwright/test";
import { cabecalhosApi, clicar, entrar, sufixo } from "./helpers";

test("nova parcela: o cartão mostra como fica e guarda o valor por omissão e a meta", async ({ page, request }, info) => {
  const nome = `Carro E2E ${sufixo(info.project.name)}`;
  let id: number | undefined;
  try {
    await entrar(page);
    await page.goto("/#/parcelas");
    await clicar(page.getByTestId("button-new-parcel"));
    const cartao = page.getByTestId("parcel-preview");
    await expect(cartao).toBeVisible();
    await page.getByTestId("input-new-parcel-name").fill(nome);
    await expect(cartao).toContainText(nome);
    await page.getByTestId("input-new-parcel-value").fill("10");
    await expect(cartao).toContainText("10%");
    await expect(cartao).toContainText("do disponível");
    await clicar(page.getByTestId("button-parcel-mode-fixo"));
    await page.getByTestId("input-new-parcel-value").fill("100");
    await expect(cartao).toContainText("por mês");
    await clicar(page.getByTestId("button-parcel-mode-percentagem"));
    await page.getByTestId("input-new-parcel-value").fill("10");
    // meta com objetivo
    await clicar(page.getByTestId("switch-new-parcel-goal"));
    await page.getByTestId("input-new-parcel-target").fill("4000");
    await clicar(page.getByTestId("button-create-parcel"));
    await expect.poll(async () => {
      const e = await (await request.get("/api/state", { headers: cabecalhosApi() })).json();
      const p = e.parcels.find((x: any) => x.name === nome);
      id = p?.id;
      return p ? [p.defaultMode, p.defaultValue, p.targetAmount] : null;
    }).toEqual(["percentagem", 10, 4000]);
  } finally {
    if (id) await request.delete(`/api/parcels/${id}`, { headers: cabecalhosApi() });
  }
});

test("nova submeta: mostra o contexto da meta e quanto guardar por mês para chegar a tempo", async ({ page, request }, info) => {
  const nome = `Meta E2E ${sufixo(info.project.name)}`;
  const r = await request.post("/api/parcels", { headers: cabecalhosApi(), data: { name: nome, kind: "investimento", color: "#2f9e8f", sortOrder: 99, defaultMode: "fixo", defaultValue: 0, targetAmount: 4000 } });
  expect(r.ok()).toBe(true);
  const id = (await r.json()).id as number;
  try {
    await entrar(page);
    await page.goto("/#/parcelas");
    await clicar(page.getByTestId(`card-parcel-${id}`));
    const painel = page.getByTestId(`parcel-detail-${id}`);
    await clicar(painel.getByTestId("tab-parcel-submetas"));
    await clicar(painel.getByTestId(`button-new-subgoal-${id}`));
    const ctx = page.getByTestId("subgoal-context");
    await expect(ctx).toContainText(nome);
    await expect(ctx).toContainText("4 000,00");
    await page.getByTestId("input-subgoal-name").fill("Seguro");
    await page.getByTestId("input-subgoal-target").fill("1200");
    await clicar(page.getByTestId("subgoal-deadline-12"));
    const ritmo = page.getByTestId("subgoal-pace-month");
    await expect(ritmo).toContainText("100,00 € / mês");
    await expect(page.getByTestId("subgoal-fit")).toContainText("1 200,00 € de 4 000,00 €");
    await clicar(page.getByTestId("subgoal-deadline-3"));
    await expect(ritmo).toContainText("400,00 € / mês");
    await page.getByTestId("input-subgoal-target").fill("9000");
    await expect(page.getByTestId("subgoal-fit")).toContainText("9 000,00 € de 4 000,00 €");
  } finally {
    await request.delete(`/api/parcels/${id}`, { headers: cabecalhosApi() });
  }
});

test("nova submeta: «Mudar» troca a meta onde a submeta entra", async ({ page, request }, info) => {
  const sf = sufixo(info.project.name);
  const H = cabecalhosApi();
  const criar = async (name: string, targetAmount: number) => (await (await request.post("/api/parcels", { headers: H, data: { name, kind: "investimento", color: "#2f9e8f", sortOrder: 98, defaultMode: "fixo", defaultValue: 0, targetAmount } })).json()).id as number;
  const a = await criar(`Meta A E2E ${sf}`, 4000);
  const b = await criar(`Meta B E2E ${sf}`, 2000);
  try {
    await entrar(page);
    await page.goto("/#/parcelas");
    await clicar(page.getByTestId(`card-parcel-${a}`));
    const painel = page.getByTestId(`parcel-detail-${a}`);
    await clicar(painel.getByTestId("tab-parcel-submetas"));
    await clicar(painel.getByTestId(`button-new-subgoal-${a}`));
    await expect(page.getByTestId("subgoal-context")).toContainText(`Meta A E2E ${sf}`);
    await clicar(page.getByTestId("button-subgoal-change"));
    await expect(page.getByTestId("subgoal-meta-list")).toBeVisible();
    await clicar(page.getByTestId(`subgoal-meta-option-${b}`));
    const ctx = page.getByTestId("subgoal-context");
    await expect(ctx).toContainText(`Meta B E2E ${sf}`);
    await expect(ctx).toContainText("2 000,00");
    await page.getByTestId("input-subgoal-name").fill("Troca");
    await clicar(page.getByTestId("button-save-subgoal"));
    await expect.poll(async () => {
      const e = await (await request.get("/api/state", { headers: H })).json();
      return (e.subgoals ?? []).find((s: any) => s.name === "Troca")?.parcelId ?? null;
    }).toBe(b);
  } finally {
    for (const id of [a, b]) await request.delete(`/api/parcels/${id}`, { headers: H });
  }
});
