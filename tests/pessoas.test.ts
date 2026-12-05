// Dados separados por pessoa: cada conta tem a sua base de dados, e só o dono gere as pessoas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
const pasta = mkdtempSync(join(tmpdir(), "sm-pessoas-"));
process.chdir(pasta);
process.env.PASSWORD_ITERATIONS = "1000";
delete process.env.ACCESS_CODE;
delete process.env.CF_ACCESS_TEAM_DOMAIN;
delete process.env.SM_WORKER;
const A = await import("../server/accounts");
const express = (await import("express")).default;
const { registerRoutes } = await import("../server/routes");
const { installBase } = await import("../server/middleware");
const { setLimiterStore } = await import("../server/access");

const mapa = new Map<string, any>();
setLimiterStore({ get: (sc, k) => mapa.get(`${sc}\0${k}`), set: (sc, k, v) => void mapa.set(`${sc}\0${k}`, v), delete: (sc, k) => void mapa.delete(`${sc}\0${k}`) } as any);

const app = express();
installBase(app);
const server = createServer(app);
await registerRoutes(server, app);
await new Promise<void>((r) => server.listen(0, r));
const base = `http://127.0.0.1:${(server.address() as any).port}`;

const chamar = (path: string, body?: unknown, cookie = "", method = body === undefined ? "GET" : "POST") =>
  fetch(base + path, { method, headers: { "content-type": "application/json", "x-sm-client": "1", ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
const cookieDe = (r: Response) => (r.headers.get("set-cookie") ?? "").split(";")[0];
const OK = "uma-boa-palavra-passe";
async function entrar(email: string, password = OK) {
  const r = await chamar("/api/auth/login", { email, password });
  assert.equal(r.status, 200, `entrar como ${email}`);
  return cookieDe(r);
}

await A.createAccount("dono@example.com", OK, "owner");
const dono = await entrar("dono@example.com");

test("só o dono vê e cria pessoas, e valida o email e a palavra-passe", async () => {
  assert.equal((await chamar("/api/users")).status, 401, "sem sessão");
  assert.equal((await chamar("/api/users", undefined, dono)).status, 200);
  assert.equal((await chamar("/api/users", { email: "semarroba", password: OK }, dono)).status, 400);
  assert.equal((await chamar("/api/users", { email: "ana@example.com", password: "curta" }, dono)).status, 400);
  assert.equal((await chamar("/api/users", { email: "ana@example.com", password: OK }, dono)).status, 200);
  assert.equal((await chamar("/api/users", { email: "ANA@example.com", password: OK }, dono)).status, 409, "o email já existe");
  const lista = await (await chamar("/api/users", undefined, dono)).json();
  assert.deepEqual(lista.users.map((u: any) => [u.email, u.role, u.active]), [["dono@example.com", "owner", true], ["ana@example.com", "user", true]]);
  assert.ok(!JSON.stringify(lista).includes("pbkdf2"), "nunca se devolve a impressão digital");

  const ana = await entrar("ana@example.com");
  assert.equal((await chamar("/api/users", undefined, ana)).status, 403, "uma pessoa não gere pessoas");
  assert.equal((await chamar("/api/users", { email: "rui@example.com", password: OK }, ana)).status, 403);
  assert.equal((await chamar("/api/users/1/active", { active: false }, ana)).status, 403);
  assert.equal((await chamar("/api/users/1/password", { password: OK + "x" }, ana)).status, 403);
});

test("cada pessoa tem os seus dados: nada do que uma cria aparece à outra, nem ao dono", async () => {
  await chamar("/api/users", { email: "rui@example.com", password: OK }, dono);
  const ana = await entrar("ana@example.com");
  const rui = await entrar("rui@example.com");

  // o dono mantém os dados de exemplo; as pessoas novas começam vazias
  const estadoDono = await (await chamar("/api/state", undefined, dono)).json();
  assert.ok(estadoDono.parcels.length > 0, "o dono tem os seus dados");
  for (const c of [ana, rui]) {
    const e = await (await chamar("/api/state", undefined, c)).json();
    assert.equal(e.parcels.length, 0, "uma pessoa nova começa sem dados");
    assert.equal(e.months.length, 0);
  }

  const criada = await chamar("/api/categories", { name: "Só da Ana", monthlyBudget: 50 }, ana);
  assert.equal(criada.status, 200);
  const nomes = async (c: string) => (await (await chamar("/api/categories", undefined, c)).json()).map((x: any) => x.name);
  assert.ok((await nomes(ana)).includes("Só da Ana"));
  assert.ok(!(await nomes(rui)).includes("Só da Ana"), "o Rui não vê o da Ana");
  assert.ok(!(await nomes(dono)).includes("Só da Ana"), "o dono não vê o da Ana");

  await chamar("/api/categories", { name: "Só do dono", monthlyBudget: 10 }, dono);
  assert.ok(!(await nomes(ana)).includes("Só do dono"), "a Ana não vê o do dono");

  // a exportação de cada uma só leva os dados dela
  const exp = JSON.stringify(await (await chamar("/api/export/json", undefined, ana)).json());
  assert.ok(exp.includes("Só da Ana") && !exp.includes("Só do dono"));

  // cada pessoa tem o seu ficheiro, e as contas ficam só na base principal
  assert.ok(existsSync(join(pasta, "users", `u${A.listAccounts().find((u) => u.email === "ana@example.com")!.id}`, "data.db")));
  const { mainSqlite } = await import("../server/db");
  assert.equal(Number((mainSqlite.prepare("SELECT COUNT(*) AS n FROM categories WHERE name = 'Só da Ana'").get() as any).n), 0, "nada da Ana na base do dono");
});

test("as rotas de contas usam a base principal, mesmo com a sessão de uma pessoa (mudar a palavra-passe)", async () => {
  const ana = await entrar("ana@example.com");
  const st = await (await chamar("/api/auth/status", undefined, ana)).json();
  assert.equal(st.accounts.signedIn, true);
  assert.equal(st.accounts.role, "user");
  const mudar = await chamar("/api/account/password", { current: OK, next: "outra-palavra-passe-123" }, ana);
  assert.equal(mudar.status, 200);
  await entrar("ana@example.com", "outra-palavra-passe-123");
  assert.equal((await chamar("/api/auth/login", { email: "ana@example.com", password: OK })).status, 401);
});

test("o dono desativa uma pessoa (a sessão cai, os dados ficam) e define-lhe uma palavra-passe nova", async () => {
  const ana = await entrar("ana@example.com", "outra-palavra-passe-123");
  const id = A.listAccounts().find((u) => u.email === "ana@example.com")!.id;
  assert.equal((await chamar(`/api/users/${id}/active`, { active: false }, dono)).status, 200);
  assert.equal((await chamar("/api/state", undefined, ana)).status, 401, "a sessão deixou de valer");
  assert.equal((await chamar("/api/auth/login", { email: "ana@example.com", password: "outra-palavra-passe-123" })).status, 401);

  assert.equal((await chamar(`/api/users/${id}/active`, { active: true }, dono)).status, 200);
  assert.equal((await chamar(`/api/users/${id}/password`, { password: "curta" }, dono)).status, 400);
  assert.equal((await chamar(`/api/users/${id}/password`, { password: "palavra-passe-nova-do-dono" }, dono)).status, 200);
  const nova = await entrar("ana@example.com", "palavra-passe-nova-do-dono");
  const nomes = (await (await chamar("/api/categories", undefined, nova)).json()).map((x: any) => x.name);
  assert.ok(nomes.includes("Só da Ana"), "os dados da Ana continuam lá");

  const donoId = A.listAccounts().find((u) => u.role === "owner")!.id;
  assert.equal((await chamar(`/api/users/${donoId}/active`, { active: false }, dono)).status, 400, "o dono não se desativa");
  assert.equal((await chamar(`/api/users/${donoId}/password`, { password: OK }, dono)).status, 400);
  assert.equal((await chamar("/api/users/9999/active", { active: false }, dono)).status, 404);
});

test("o cabeçalho x-sm-conta não vale nada no servidor Node (só o Worker o pode pôr)", async () => {
  const r = await fetch(base + "/api/state", { headers: { "x-sm-conta": "1", "x-sm-client": "1" } });
  assert.equal(r.status, 401);
  const { delegatedAccount } = await import("../server/middleware");
  assert.equal(delegatedAccount({ "x-sm-conta": "5" }), null);
  process.env.SM_WORKER = "1";
  try {
    assert.equal(delegatedAccount({ "x-sm-conta": "5" })?.id, 5);
    assert.equal(delegatedAccount({ "x-sm-conta": "5; DROP" }), null);
    assert.equal(delegatedAccount({}), null);
  } finally { delete process.env.SM_WORKER; }
});

test("a IA usa a chave do servidor: só o dono a liga e a usa", async () => {
  assert.equal((await chamar("/api/users", { email: "bia@example.com", password: OK }, dono)).status, 200);
  const ana = await entrar("bia@example.com");
  const bloqueado = await chamar("/api/settings", { aiEnabled: 1 }, ana, "PATCH");
  assert.equal(bloqueado.status, 403, "uma pessoa não liga a IA");
  assert.equal((await chamar("/api/settings", { aiModel: "sonnet" }, ana, "PATCH")).status, 403, "nem escolhe o modelo");
  assert.equal((await chamar("/api/settings", { language: "en" }, ana, "PATCH")).status, 200, "as outras definições continuam livres");
  assert.equal((await (await chamar("/api/assistant/ai-status", undefined, ana)).json()).enabled, false);
  assert.equal((await chamar("/api/assistant/parse", { sentence: "gastei 5" }, ana)).status, 403);
  assert.equal((await chamar("/api/settings", { aiEnabled: 1 }, dono, "PATCH")).status, 200, "o dono pode");
  await chamar("/api/settings", { aiEnabled: 0 }, dono, "PATCH");
});

test("fim", () => { server.close(); });
