import { expect, test, type Page } from "@playwright/test";
import { ACCESS_CODE } from "./helpers";

/**
 * Login por conta (Cloudflare Access). Sem Cloudflare à frente não há token, por isso aqui simula-se o que a API
 * responde (`/api/auth/status` e um pedido recusado) e confirma-se o que a interface mostra.
 */
/** Os pedidos reais à API continuam a levar o código de teste (o Worker de teste não tem o Access à frente). */
const comCodigo = (page: Page) => page.route("**/api/**", (r) => r.continue({ headers: { ...r.request().headers(), "x-codigo-acesso": ACCESS_CODE } }));
const estado = (corpo: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(corpo) });

test("conta: com sessão válida entra sem pedir o código e mostra Terminar sessão sem o email", async ({ page }, info) => {
  await comCodigo(page);
  await page.route("**/api/auth/status", (r) => r.fulfill(estado({ enabled: false, managed: false, access: { signedIn: true, expiresAt: Date.now() + 3_600_000 } })));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
  await expect(page.getByTestId("input-access-code")).toHaveCount(0);
  if (info.project.name === "telemovel") await page.getByTestId("tab-mais").click();
  const sair = page.locator('[data-testid="button-logout"]:visible').first();
  await expect(sair).toBeVisible();
  await expect(sair).not.toHaveAttribute("title", /@/); // o email não aparece no botão
  await sair.click();
  const confirmacao = page.getByTestId("dialog-confirm");
  await expect(confirmacao).toBeVisible();
  await expect(confirmacao).not.toContainText("dono@example.com"); // nem na confirmação
  await page.getByTestId("button-confirm-cancel").click();
});

test("conta: sem sessão (login por conta obrigatório) pede para entrar, sem campo de código", async ({ page }) => {
  await page.route("**/api/auth/status", (r) => r.fulfill(estado({ enabled: true, managed: false, access: { needLogin: true, denied: false } })));
  await page.goto("/");
  await expect(page.getByTestId("access-ended")).toBeVisible();
  await expect(page.getByRole("heading", { name: "A tua sessão terminou" })).toBeVisible();
  await expect(page.getByTestId("input-access-code")).toHaveCount(0);
  await expect(page.getByTestId("button-access-login")).toHaveText("Entrar com a conta");
});

test("conta: conta sem permissão explica e oferece entrar com outra", async ({ page }) => {
  await page.route("**/api/auth/status", (r) => r.fulfill(estado({ enabled: false, managed: false, access: { needLogin: false, denied: true } })));
  await page.goto("/");
  await expect(page.getByTestId("access-denied")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Esta conta não tem acesso" })).toBeVisible();
  await expect(page.getByTestId("button-access-login")).toHaveText("Entrar com outra conta");
});

test("conta: se a sessão acaba a meio, um pedido recusado mostra «A tua sessão terminou»", async ({ page }) => {
  let acabou = false;
  await comCodigo(page);
  await page.route("**/api/auth/status", (r) => r.fulfill(estado({ enabled: false, managed: false, access: { signedIn: true, expiresAt: Date.now() + 3_600_000 } })));
  await page.route("**/api/state", (r) => (acabou ? r.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ ok: false, access: "sessao", message: "Entra com a tua conta para continuar." }) }) : r.continue()));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
  acabou = true;
  await page.goto("/#/meses");
  await page.reload();
  await expect(page.getByTestId("access-ended")).toBeVisible();
});

test("conta: sem o Access ligado nada muda (o ecrã do código continua igual)", async ({ page }) => {
  await page.route("**/api/auth/status", (r) => r.fulfill(estado({ enabled: true, managed: true })));
  await page.goto("/");
  await expect(page.getByTestId("input-access-code")).toBeVisible();
  await expect(page.getByTestId("access-ended")).toHaveCount(0);
});
