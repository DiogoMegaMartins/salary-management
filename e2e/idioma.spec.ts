import { expect, test } from "@playwright/test";
import * as XLSX from "xlsx";
import { abrirFerramentas, cabecalhosApi, clicar, entrar } from "./helpers";

const json = (corpo: unknown, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(corpo) });

test("idioma: no ecrã de entrada muda para inglês e a escolha fica guardada neste aparelho", async ({ page }) => {
  await page.route("**/api/auth/status", (r) => r.fulfill(json({ enabled: true, managed: false, accounts: { login: true, signedIn: false, reset: true } })));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await clicar(page.getByTestId("language-en"));
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByTestId("button-account-switch")).toHaveText("Forgot password");
  await expect(page.getByTestId("input-account-password")).toHaveAttribute("placeholder", "Your password");
  await page.getByTestId("button-account-login").click();
  await expect(page.getByText("Enter your email.")).toBeVisible();
  await expect(page.getByTestId("login-tour-sub")).toContainText("See at a glance");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await clicar(page.getByTestId("language-pt"));
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("entrada: idioma e modo ficam na linha do nome e o botão muda o modo", async ({ page }) => {
  await page.route("**/api/auth/status", (r) => r.fulfill(json({ enabled: true, managed: false, accounts: { login: true, signedIn: false, reset: true } })));
  await page.goto("/");
  const marca = page.locator(".lg-brand");
  await expect(marca.getByTestId("language-picker")).toBeVisible();
  const botao = marca.getByTestId("button-theme-login");
  await expect(botao).toBeVisible();
  const antes = await page.locator("html").evaluate((e) => e.classList.contains("dark"));
  await clicar(botao);
  await expect.poll(() => page.locator("html").evaluate((e) => e.classList.contains("dark"))).toBe(!antes);
});

test("idioma: em Definições › Aparência muda o menu e a conta guarda a escolha", async ({ page, request }) => {
  try {
    await entrar(page);
    await page.goto("/#/dados");
    await clicar(page.getByTestId("settings-tab-aparencia"));
    await clicar(page.getByTestId("language-option-en"));
    await expect(page.getByTestId("link-painel")).toContainText("Home");
    await expect(page.getByTestId("link-divisão")).toContainText("Monthly plan");
    await expect(page.getByTestId("language-settings")).toBeVisible();
    await expect.poll(async () => (await (await request.get("/api/state", { headers: cabecalhosApi() })).json()).settings.language).toBe("en");
    await page.reload();
    await expect(page.getByTestId("link-painel")).toContainText("Home");
  } finally {
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
  }
});

test("idioma: Início, Plano do mês e Meses aparecem em inglês e voltam ao português", async ({ page, request }) => {
  try {
    await entrar(page);
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "en" } });
    await page.goto("/#/");
    await page.reload();
    await expect(page.getByTestId("text-page-title")).toHaveText("Home");
    await expect(page.getByText("Total net", { exact: true })).toBeVisible();
    await expect(page.getByText("Unallocated", { exact: true })).toBeVisible();
    await page.goto("/#/divisao");
    await expect(page.getByTestId("text-page-title")).toHaveText("Monthly plan");
    await expect(page.getByText("Distribution", { exact: true }).first()).toBeVisible();
    await page.goto("/#/meses");
    await expect(page.getByTestId("text-page-title")).toHaveText("Months");
    await expect(page.getByRole("button", { name: /new month/i })).toBeVisible();
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
    await page.reload();
    await expect(page.getByTestId("text-page-title")).toHaveText("Meses");
  } finally {
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
  }
});

test("idioma: Despesas, Organizar, Orçamento, Carteira e Definições aparecem em inglês", async ({ page, request }) => {
  try {
    await entrar(page);
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "en" } });
    for (const [rota, titulo] of [["#/despesas", "Expenses"], ["#/organizar", "Organise"], ["#/orcamento", "Budget"], ["#/carteira", "Portfolio"], ["#/dados", "Settings"]] as const) {
      await page.goto("/" + rota);
      await page.reload();
      await expect(page.getByTestId("text-page-title")).toHaveText(titulo);
    }
    await page.goto("/#/organizar");
    await expect(page.getByTestId("organizar-parcelas")).toContainText("Parcels and goals");
    await page.goto("/#/dados");
    await expect(page.getByTestId("settings-tab-calculo")).toContainText("Calculation");
    await expect(page.getByTestId("settings-tab-seguranca")).toContainText("Security");
  } finally {
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
  }
});

test("idioma: em inglês os meses e os valores seguem o formato inglês, e a Ajuda também", async ({ page, request }) => {
  try {
    await entrar(page);
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "en" } });
    await page.goto("/#/meses");
    await page.reload();
    await expect(page.getByText("August", { exact: false }).locator("visible=true").first()).toBeVisible();
    await expect(page.getByText("€1,255.00").locator("visible=true").first()).toBeVisible();
    await page.goto("/#/ajuda");
    await expect(page.getByText("How can we help?")).toBeVisible();
    await page.getByTestId("help-task-dividir").click();
    await expect(page.getByTestId("help-task-steps")).toContainText("Monthly plan");
    if (test.info().project.name === "telemovel") {
      await page.getByTestId("help-all").locator("summary").click();
      await page.getByTestId("link-help-comecar-rapidamente").click();
    } else {
      await page.getByTestId("side-all").locator("summary").click();
      await page.getByTestId("side-help-comecar-rapidamente").click();
    }
    await expect(page.getByText("Introduction").locator("visible=true").first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Getting started" })).toBeVisible();
    await expect(page.getByText("Open Months", { exact: false }).first()).toBeVisible();
  } finally {
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
  }
});

test("idioma: o servidor responde nas mensagens do idioma pedido (cabeçalho x-sm-lang)", async ({ request }) => {
  const base = cabecalhosApi();
  const em = async (lang: string) => {
    const r = await request.patch("/api/parcels/999999", { headers: { ...base, "x-sm-lang": lang }, data: { name: "x" } });
    return (await r.json()).message as string;
  };
  expect(await em("pt")).toBe("Parcela não encontrada.");
  expect(await em("en")).toBe("Parcel not found.");
  expect(await em("fr")).toBe("Parcela não encontrada."); // idioma desconhecido: português
});

test("idioma: o histórico de alterações traduz-se ao mostrar (e fica gravado em português)", async ({ page, request }) => {
  let id: number | undefined;
  try {
    await entrar(page);
    const estado = await (await request.get("/api/state", { headers: cabecalhosApi() })).json();
    const mes = estado.months.find((m: any) => m.status !== "fechado");
    const parcela = estado.parcels.find((p: any) => !p.archived);
    const criado = await request.post("/api/transactions", {
      headers: { ...cabecalhosApi(), "x-sm-lang": "en" }, // criado num pedido em inglês: o registo grava-se na mesma em português
      data: { monthId: mes.id, date: `${mes.year}-${String(mes.month).padStart(2, "0")}-15`, type: "expense", value: 12.34, parcelId: parcela.id, category: "", note: "Teste do histórico" },
    });
    expect(criado.ok()).toBe(true);
    id = (await criado.json()).id;
    const log = await (await request.get("/api/change-log", { headers: cabecalhosApi() })).json();
    expect(log[0]).toMatchObject({ entity: "movimento", action: "criar" });
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "en" } });
    await page.goto("/#/dados");
    await page.reload();
    await clicar(page.getByTestId("settings-tab-historico"));
    await clicar(page.getByTestId("button-history"));
    const lista = page.getByTestId("history-list");
    await expect(lista).toContainText(/transaction.*create.*Expense €12\.34/);
  } finally {
    if (id) await request.delete(`/api/transactions/${id}`, { headers: cabecalhosApi() });
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
  }
});

test("idioma: o assistente pergunta e confirma em inglês", async ({ page, request }) => {
  try {
    await entrar(page);
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "en" } });
    await page.goto("/#/");
    await page.reload();
    await expect(page.getByTestId("text-page-title")).toHaveText("Home");
    await page.getByTestId("assistant-fab").click();
    await expect(page.getByTestId("assistant-chat")).toContainText("Hi! What do you want to do?");
    await page.getByTestId("assistant-choice-despesa").click();
    await expect(page.getByTestId("assistant-chat")).toContainText("How much was it?");
    await page.getByTestId("assistant-input").fill("abc");
    await page.getByTestId("assistant-send").click();
    await expect(page.getByTestId("assistant-error")).toContainText("I did not understand the amount");
  } finally {
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
  }
});

test("idioma: a página de uma parcela (meta, submetas, histórico, definições) aparece em inglês", async ({ page, request }, info) => {
  const r = await request.post("/api/parcels", { headers: cabecalhosApi(), data: { name: `Idioma ${info.project.name}`, kind: "investimento", color: "#2f9e8f", sortOrder: 98, defaultMode: "fixo", defaultValue: 0 } });
  expect(r.ok()).toBe(true);
  const id = (await r.json()).id as number;
  try {
    await entrar(page);
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "en" } });
    await page.goto("/#/parcelas");
    await page.reload();
    await clicar(page.getByTestId(`card-parcel-${id}`));
    const painel = page.getByTestId(`parcel-detail-${id}`);
    await expect(painel.getByTestId("tab-parcel-meta")).toHaveText("Goal");
    await expect(painel.getByTestId("tab-parcel-historico")).toHaveText("History");
    await expect(painel.getByTestId("tab-parcel-definicoes")).toHaveText("Settings");
  } finally {
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
    await request.delete(`/api/parcels/${id}`, { headers: cabecalhosApi() });
  }
});

test("idioma: o inglês só se descarrega quando é preciso (em português não vem)", async ({ page, request }) => {
  const pedidos: string[] = [];
  page.on("request", (r) => { if (/\/assets\/en-[\w-]+\.js/.test(r.url())) pedidos.push(r.url()); });
  try {
    await entrar(page);
    await page.goto("/#/meses");
    await expect(page.getByTestId("text-page-title")).toHaveText("Meses");
    expect(pedidos, "em português não se pede o inglês").toEqual([]);
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "en" } });
    await page.reload();
    await expect(page.getByTestId("text-page-title")).toHaveText("Months");
    expect(pedidos.length, "em inglês pede-se uma vez").toBe(1);
  } finally {
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
  }
});

test("idioma: textos de Organizar, Despesas e Fecho em inglês (filtros, avisos e simulador)", async ({ page, request }) => {
  try {
    await entrar(page);
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "en" } });
    await page.goto("/#/organizar/movimentos");
    await page.reload();
    await clicar(page.getByTestId("mov-filters"));
    await expect(page.getByTestId("mov-month")).toHaveAttribute("aria-label", "Month");
    await expect(page.getByTestId("mov-parcel")).toHaveAttribute("aria-label", "Parcel");
    await page.getByTestId("mov-filters-done").click();
    await page.goto("/#/organizar/parcelas");
    await clicar(page.getByTestId("parc-add"));
    await expect(page.locator("#parc-new-name")).toHaveAttribute("placeholder", "For example: Holidays");
    await page.goto("/#/divisao");
    await abrirFerramentas(page);
    await clicar(page.getByTestId("dividir-tools").getByText("Goal simulator"));
    await expect(page.getByText("Monthly contribution (€)")).toBeVisible();
    await clicar(page.getByTestId("sim-more"));
    await expect(page.getByText("Pause from month no.")).toBeVisible();
    await page.keyboard.press("Escape");
  } finally {
    await request.patch("/api/settings", { headers: cabecalhosApi(), data: { language: "pt" } });
  }
});

test("idioma: o Excel exportado sai em inglês ou português conforme o idioma do pedido", async ({ page, request }) => {
  const nomes = async (lang: string) => {
    const r = await request.get("/api/export/xlsx", { headers: { ...cabecalhosApi(), "x-sm-lang": lang } });
    expect(r.ok()).toBeTruthy();
    const wb = XLSX.read(await r.body(), { type: "buffer" });
    const linha = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]])[0] ?? {};
    return { folhas: wb.SheetNames, colunas: Object.keys(linha) };
  };
  {
    await entrar(page);
    const en = await nomes("en");
    expect(en.folhas).toContain("Parcels");
    expect(en.colunas).toContain("Base salary");
    const pt = await nomes("pt");
    expect(pt.folhas).toContain("Parcelas");
    expect(pt.colunas).toContain("Vencimento Base");
  }
});
