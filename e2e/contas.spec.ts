import { expect, test, type Page } from "@playwright/test";
import { ACCESS_CODE, entrar } from "./helpers";

/**
 * Contas com email e palavra-passe. Criar uma conta de verdade fecharia a API ao código de teste (e a bateria toda usa-o),
 * por isso o ecrã de entrada testa-se simulando o que a API responde; e o cartão das Definições, sem criar a conta.
 */
const json = (corpo: unknown, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(corpo) });
/** Os pedidos reais continuam a levar o código de teste (o Worker de teste não tem contas). */
const comCodigo = (page: Page) => page.route("**/api/**", (r) => r.continue({ headers: { ...r.request().headers(), "x-codigo-acesso": ACCESS_CODE } }));
const comContas = (page: Page, opts: { reset?: boolean } = {}) =>
  page.route("**/api/auth/status", (r) => r.fulfill(json({ enabled: true, managed: false, accounts: { login: true, signedIn: false, reset: !!opts.reset } })));

test("contas: com contas, o ecrã pede email e palavra-passe (e não o código)", async ({ page }) => {
  await comContas(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(page.getByTestId("input-account-email")).toBeVisible();
  await expect(page.getByTestId("input-account-password")).toHaveAttribute("type", "password");
  await expect(page.getByTestId("input-access-code")).toHaveCount(0);
  await expect(page.getByTestId("button-account-login")).toBeDisabled(); // vazio
  await expect(page.getByTestId("button-account-switch")).toHaveCount(0); // sem código de emergência ativo
});

test("contas: dados errados mostram o erro e limpam a palavra-passe; os certos entram", async ({ page }) => {
  await comCodigo(page);
  let entrou = false;
  await page.route("**/api/auth/status", (r) => r.fulfill(json(entrou
    ? { enabled: false, managed: false, accounts: { login: true, signedIn: true, expiresAt: Date.now() + 3_600_000, reset: false } }
    : { enabled: true, managed: false, accounts: { login: true, signedIn: false, reset: false } })));
  let tentativas = 0;
  await page.route("**/api/auth/login", (r) => {
    tentativas++;
    const body = JSON.parse(r.request().postData() ?? "{}");
    if (body.password === "uma-boa-palavra-passe") { entrou = true; return r.fulfill(json({ ok: true })); }
    return r.fulfill(json({ ok: false, message: "Email ou palavra-passe incorretos." }, 401));
  });
  await page.goto("/");
  await page.getByTestId("input-account-email").fill("dono@example.com");
  await page.getByTestId("input-account-password").fill("errada-errada-errada");
  await page.getByTestId("button-account-login").click();
  await expect(page.getByTestId("text-account-error")).toHaveText("Email ou palavra-passe incorretos.");
  await expect(page.getByTestId("input-account-password")).toHaveValue("");
  await page.getByTestId("input-account-password").fill("uma-boa-palavra-passe");
  await page.getByTestId("button-account-login").click();
  await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
  expect(tentativas).toBe(2);
});

test("contas: demasiadas tentativas explicam que é preciso esperar", async ({ page }) => {
  await comContas(page);
  await page.route("**/api/auth/login", (r) => r.fulfill(json({ ok: false, message: "Demasiadas tentativas." }, 429)));
  await page.goto("/");
  await page.getByTestId("input-account-email").fill("dono@example.com");
  await page.getByTestId("input-account-password").fill("qualquer-coisa-12345");
  await page.getByTestId("button-account-login").click();
  await expect(page.getByTestId("text-account-error")).toContainText("Espera uns minutos");
});

test("contas: com o código de emergência ativo, dá para repor a palavra-passe", async ({ page }) => {
  await comContas(page, { reset: true });
  let corpo: any = null;
  await page.route("**/api/auth/reset", (r) => { corpo = JSON.parse(r.request().postData() ?? "{}"); return r.fulfill(json({ ok: true })); });
  await page.goto("/");
  await page.getByTestId("button-account-switch").click();
  await expect(page.getByRole("heading", { name: "Repor a palavra-passe" })).toBeVisible();
  await page.getByTestId("input-account-email").fill("dono@example.com");
  await page.getByTestId("input-account-password").fill("nova-palavra-passe-1");
  await expect(page.getByTestId("button-account-login")).toBeDisabled(); // falta o código de emergência
  await page.getByTestId("input-account-reset").fill("segredo-de-emergencia-123456");
  await page.getByTestId("button-account-login").click();
  await expect(page.getByTestId("text-account-info")).toContainText("Palavra-passe reposta");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  expect(corpo).toEqual({ email: "dono@example.com", password: "nova-palavra-passe-1", resetCode: "segredo-de-emergencia-123456" });
});

test("contas: se a sessão acaba a meio, volta ao ecrã de entrada", async ({ page }) => {
  await comCodigo(page);
  let acabou = false;
  await page.route("**/api/auth/status", (r) => r.fulfill(json({ enabled: false, managed: false, accounts: { login: true, signedIn: true, expiresAt: Date.now() + 3_600_000, reset: false } })));
  await page.route("**/api/state", (r) => (acabou ? r.fulfill(json({ ok: false, login: "conta", message: "Entra com o teu email e palavra-passe." }, 401)) : r.continue()));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
  acabou = true;
  await page.goto("/#/meses");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("contas: nas Definições, sem conta, explica e só deixa criar com o código de emergência definido", async ({ page }) => {
  await entrar(page);
  await page.goto("/#/dados");
  await page.getByTestId("settings-tab-seguranca").click();
  const cartao = page.getByTestId("account-card");
  await expect(cartao).toBeVisible();
  await expect(page.getByTestId("text-account-state")).toContainText("Ainda não há conta");
  await expect(page.getByTestId("text-account-needs-reset")).toContainText("ACCOUNT_RESET_CODE");
  await expect(page.getByTestId("button-create-account")).toBeDisabled();
});
