import { test, expect, request as pwRequest } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";

/**
 * Dados separados por pessoa, contra o servidor a sério (o Worker, quando E2E_TARGET=worker). Arranca um servidor só
 * para este ficheiro: criar contas muda o login e estragava os outros testes, que entram com o código de acesso.
 */
const PORT = String(Number(process.env.E2E_PORT ?? 5055) + 100);
const BASE = `http://127.0.0.1:${PORT}`;
const CODIGO = "codigo-de-teste-pessoas-1";
const SEGREDO = "segredo-de-emergencia-teste-1234";
const OK = "uma-boa-palavra-passe";
let servidor: ChildProcess;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  const script = process.env.E2E_TARGET === "worker" ? "e2e/serve-worker.mjs" : "e2e/serve.mjs";
  servidor = spawn(process.execPath, [script], {
    stdio: "ignore",
    env: { ...process.env, E2E_PORT: PORT, E2E_ACCESS_CODE: CODIGO, E2E_RESET_CODE: SEGREDO, ACCOUNT_RESET_CODE: SEGREDO },
  });
  const ctx = await pwRequest.newContext();
  for (let i = 0; i < 100; i++) {
    const r = await ctx.get(`${BASE}/api/health`).catch(() => null);
    if (r?.ok()) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("O servidor de teste não arrancou.");
});
test.afterAll(() => { servidor?.kill("SIGTERM"); });

const cookieDe = (r: Response) => (r.headers.get("set-cookie") ?? "").split(";")[0];

test("cada pessoa só vê os seus dados, e o dono gere as pessoas", async ({}, info) => {
  test.skip(info.project.name !== "desktop", "é um teste de API: basta um tamanho de ecrã");
  test.setTimeout(120_000);
  // fetch simples, sem guardar cookies: cada pedido leva só o cookie que se indica
  const chamar = (path: string, o: { body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) =>
    fetch(BASE + path, {
      method: o.body === undefined ? "GET" : "POST",
      headers: { "content-type": "application/json", "x-sm-client": "1", ...(o.cookie ? { cookie: o.cookie } : {}), ...o.headers },
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
    });

  // o dono cria a conta (dentro pelo código de acesso, com o segredo de emergência definido)
  const criar = await chamar("/api/account", { body: { email: "dono@example.com", password: OK }, headers: { "x-codigo-acesso": CODIGO } });
  expect(criar.status).toBe(200);
  const dono = cookieDe(criar);
  expect((await chamar("/api/state", { headers: { "x-codigo-acesso": CODIGO } })).status, "havendo conta, o código deixa de entrar").toBe(401);

  expect((await chamar("/api/users", { body: { email: "ana@example.com", password: OK }, cookie: dono })).status).toBe(200);
  expect((await chamar("/api/users", { body: { email: "rui@example.com", password: OK }, cookie: dono })).status).toBe(200);
  const entrar = async (email: string) => {
    const r = await chamar("/api/auth/login", { body: { email, password: OK } });
    expect(r.status, `entrar como ${email}`).toBe(200);
    return cookieDe(r);
  };
  const ana = await entrar("ana@example.com");
  const rui = await entrar("rui@example.com");

  expect((await chamar("/api/users", { cookie: ana })).status, "uma pessoa não gere pessoas").toBe(403);
  expect((await chamar("/api/users", { cookie: dono })).status).toBe(200);

  const estado = async (c: string) => (await (await chamar("/api/state", { cookie: c })).json()) as { parcels: unknown[] };
  expect((await estado(dono)).parcels.length, "o dono mantém os seus dados").toBeGreaterThan(0);
  expect((await estado(ana)).parcels.length, "uma pessoa nova começa sem dados").toBe(0);

  expect((await chamar("/api/categories", { body: { name: "Só da Ana", monthlyBudget: 50 }, cookie: ana })).status).toBe(200);
  const nomes = async (c: string) => ((await (await chamar("/api/categories", { cookie: c })).json()) as { name: string }[]).map((x) => x.name);
  expect(await nomes(ana)).toContain("Só da Ana");
  expect(await nomes(rui)).not.toContain("Só da Ana");
  expect(await nomes(dono)).not.toContain("Só da Ana");

  // a exportação também é só dela
  expect(JSON.stringify(await (await chamar("/api/export/json", { cookie: ana })).json())).toContain("Só da Ana");

  // o cabeçalho interno de conta não se pode forjar: pedir como outra pessoa sem sessão é recusado
  expect((await chamar("/api/state", { headers: { "x-sm-conta": "2" } })).status).toBe(401);
  expect((await chamar("/api/state", { cookie: dono, headers: { "x-sm-conta": "2" } })).status, "o dono com o cabeçalho forjado continua a ver os dados do dono").toBe(200);
  expect((await estado(dono)).parcels.length).toBeGreaterThan(0);

  // desativada, a sessão deixa de valer; ativada de novo, os dados continuam lá
  const lista = (await (await chamar("/api/users", { cookie: dono })).json()) as { users: { id: number; email: string }[] };
  const anaId = lista.users.find((u) => u.email === "ana@example.com")!.id;
  expect((await chamar(`/api/users/${anaId}/active`, { body: { active: false }, cookie: dono })).status).toBe(200);
  expect((await chamar("/api/state", { cookie: ana })).status).toBe(401);
  expect((await chamar(`/api/users/${anaId}/active`, { body: { active: true }, cookie: dono })).status).toBe(200);
  expect(await nomes(await entrar("ana@example.com"))).toContain("Só da Ana");
});
