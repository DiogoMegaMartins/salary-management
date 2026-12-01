// Contas com email e palavra-passe: palavras-passe, sessões e rotas, com o limite de tentativas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
process.chdir(mkdtempSync(join(tmpdir(), "sm-contas-")));
process.env.PASSWORD_ITERATIONS = "1000"; // rápido nos testes; o valor real vai dentro de cada impressão digital
const A = await import("../server/accounts");
const express = (await import("express")).default;
const { storage } = await import("../server/storage");
const { registerRoutes } = await import("../server/routes");
const { installBase } = await import("../server/middleware");

test("palavra-passe: a impressão digital não contém a palavra-passe, leva sal e as voltas, e confere", async () => {
  const h = await A.hashPassword("uma-palavra-passe-longa");
  assert.match(h, /^pbkdf2\$sha256\$1000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  assert.ok(!h.includes("palavra"));
  assert.notEqual(h, await A.hashPassword("uma-palavra-passe-longa"), "sal diferente de cada vez");
  assert.equal(await A.verifyPassword("uma-palavra-passe-longa", h), true);
  assert.equal(await A.verifyPassword("outra-palavra-passe-1", h), false);
  for (const lixo of ["", "x", "pbkdf2$sha256$5$a$b", "md5$sha256$1000$a$b", "pbkdf2$sha256$1000$$"]) assert.equal(await A.verifyPassword("x", lixo), false, lixo);
});

test("palavra-passe: regras (comprimento, repetição, não conter o email)", () => {
  assert.match(A.passwordProblem("curta")!, /12 caracteres/);
  assert.match(A.passwordProblem("a".repeat(300))!, /no máximo/);
  assert.match(A.passwordProblem("aaaaaaaaaaaaaaaa")!, /repetido/);
  assert.match(A.passwordProblem("dono-teste-2026-xyz", "dono-teste@example.com")!, /email/);
  assert.equal(A.passwordProblem("uma-boa-palavra-passe", "dono@example.com"), null);
  assert.equal(A.validEmail("dono@example.com"), true);
  for (const e of ["", "semarroba", "a@b", "a b@c.d", "x".repeat(260) + "@a.pt"]) assert.equal(A.validEmail(e), false, e);
});

test("sessões: só guardam a impressão digital do cookie, expiram às 24 horas e deixam de valer se a conta é desativada", async () => {
  const { id } = await A.createAccount("Sessoes@Example.com", "uma-boa-palavra-passe", "owner");
  const s = A.createSession(id, 1_000_000);
  assert.equal(s.maxAgeSeconds, 24 * 3600);
  const { sqlite } = await import("../server/db");
  const guardado = sqlite.prepare("SELECT token_hash FROM account_sessions").all().map((r: any) => r.token_hash);
  assert.ok(guardado.every((h: string) => h !== s.token && h.length === 64), "o cookie não fica guardado");
  assert.equal(A.sessionAccount(s.token, 1_000_000 + 1000)?.email, "sessoes@example.com");
  assert.equal(A.sessionAccount(s.token, 1_000_000 + 24 * 3600 * 1000 + 1), null, "expirou");
  assert.equal(A.sessionAccount("inventado-inventado-inventado"), null);
  const s2 = A.createSession(id, 2_000_000);
  sqlite.prepare("UPDATE accounts SET active = 0 WHERE id = ?").run(id);
  assert.equal(A.sessionAccount(s2.token, 2_000_001), null, "conta desativada");
  sqlite.prepare("UPDATE accounts SET active = 1 WHERE id = ?").run(id);
  A.endSession(s2.token);
  assert.equal(A.sessionAccount(s2.token, 2_000_001), null, "sessão terminada");
  sqlite.prepare("DELETE FROM accounts").run(); sqlite.prepare("DELETE FROM account_sessions").run();
});

test("cookies: HttpOnly, SameSite=Strict e Secure; o token lê-se do cabeçalho", () => {
  const c = A.sessionCookie("abc", 100, true);
  assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Strict/); assert.match(c, /Secure/); assert.match(c, /Max-Age=100/);
  assert.doesNotMatch(A.sessionCookie("abc", 100, false), /Secure/);
  assert.match(A.clearSessionCookie(true), /Max-Age=0/);
  assert.equal(A.sessionTokenFrom({ cookie: "x=1; sm_session=tok123; y=2" }), "tok123");
  assert.equal(A.sessionTokenFrom({ cookie: "outro=1" }), null);
  assert.equal(A.sessionTokenFrom({}), null);
});

/* ------------------------------------------------------------- rotas */
async function arranque(env: Record<string, string | undefined> = {}) {
  // contadores de tentativas limpos para cada teste (o estado vive em memória e era partilhado)
  const { setLimiterStore } = await import("../server/access");
  const m = new Map<string, any>();
  setLimiterStore({ get: (sc, k) => m.get(`${sc}\0${k}`), set: (sc, k, v) => void m.set(`${sc}\0${k}`, v), delete: (sc, k) => void m.delete(`${sc}\0${k}`) } as any);
  const antes: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) { antes[k] = process.env[k]; v === undefined ? delete process.env[k] : (process.env[k] = v); }
  const app = express();
  installBase(app);
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const fim = () => { server.close(); for (const [k, v] of Object.entries(antes)) v === undefined ? delete process.env[k] : (process.env[k] = v); };
  const { sqlite } = await import("../server/db");
  const limpar = () => { sqlite.prepare("DELETE FROM accounts").run(); sqlite.prepare("DELETE FROM account_sessions").run(); storage.updateSettings({ accessCode: "" } as any); };
  return { base, fim, limpar };
}
const json = (base: string, path: string, body?: unknown, headers: Record<string, string> = {}, method = body === undefined ? "GET" : "POST") =>
  fetch(base + path, { method, headers: { "content-type": "application/json", "x-sm-client": "1", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const cookieDe = (r: Response) => (r.headers.get("set-cookie") ?? "").split(";")[0];
const OK = "uma-boa-palavra-passe";

test("rotas: criar a conta do dono exige já estar dentro, só uma vez, e valida email e palavra-passe", async () => {
  const { base, fim, limpar } = await arranque({ ACCESS_CODE: undefined, CF_ACCESS_TEAM_DOMAIN: undefined, CF_ACCESS_AUD: undefined, CF_ACCESS_EMAILS: undefined, ACCOUNT_RESET_CODE: undefined });
  try {
    storage.updateSettings({ accessCode: "codigo-antigo-123" } as any);
    // sem o segredo de emergência não se cria a conta (ficava-se sem forma de repor a palavra-passe)
    const semSegredo = await json(base, "/api/account", { email: "dono@example.com", password: OK }, { "x-codigo-acesso": "codigo-antigo-123" });
    assert.equal(semSegredo.status, 409);
    assert.match((await semSegredo.json()).message, /ACCOUNT_RESET_CODE/);
    assert.equal((await (await json(base, "/api/auth/status")).json()).setup.reset, false);
  } finally { limpar(); fim(); }
  const r2 = await arranque({ ACCESS_CODE: undefined, CF_ACCESS_TEAM_DOMAIN: undefined, CF_ACCESS_AUD: undefined, CF_ACCESS_EMAILS: undefined, ACCOUNT_RESET_CODE: "segredo-de-emergencia-123456" });
  try {
    const { base, fim, limpar } = { ...r2, fim: () => {}, limpar: () => {} };
    storage.updateSettings({ accessCode: "codigo-antigo-123" } as any);
    assert.equal((await (await json(base, "/api/auth/status")).json()).setup.reset, true);
    // sem estar dentro: recusado
    assert.equal((await json(base, "/api/account", { email: "dono@example.com", password: OK })).status, 401);
    const dentro = { "x-codigo-acesso": "codigo-antigo-123" };
    assert.equal((await json(base, "/api/account", { email: "semarroba", password: OK }, dentro)).status, 400);
    assert.equal((await json(base, "/api/account", { email: "dono@example.com", password: "curta" }, dentro)).status, 400);
    const r = await json(base, "/api/account", { email: "dono@example.com", password: OK }, dentro);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("set-cookie") ?? "", /sm_session=/, "fica com a sessão iniciada");
    // havendo conta, o código deixa de entrar e não se cria outra
    assert.equal((await json(base, "/api/state", undefined, dentro)).status, 401);
    assert.equal((await json(base, "/api/account", { email: "outro@example.com", password: OK }, { cookie: cookieDe(r) })).status, 409);
  } finally { r2.limpar(); r2.fim(); }
});

test("rotas: entrar com email e palavra-passe dá um cookie e abre a API; terminar sessão fecha-a", async () => {
  const { base, fim, limpar } = await arranque({ ACCESS_CODE: undefined, CF_ACCESS_TEAM_DOMAIN: undefined, CF_ACCESS_AUD: undefined, CF_ACCESS_EMAILS: undefined });
  try {
    await A.createAccount("dono@example.com", OK, "owner");
    assert.equal((await json(base, "/api/state")).status, 401);
    const st0 = await (await json(base, "/api/auth/status")).json();
    assert.equal(st0.enabled, true); assert.equal(st0.accounts.login, true); assert.equal(st0.accounts.signedIn, false);
    const login = await json(base, "/api/auth/login", { email: " DONO@example.com ", password: OK }, { "x-sm-client": "" });
    assert.equal(login.status, 200);
    const sc = login.headers.get("set-cookie") ?? "";
    assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/);
    const cookie = cookieDe(login);
    assert.equal((await json(base, "/api/state", undefined, { cookie })).status, 200);
    const st = await (await json(base, "/api/auth/status", undefined, { cookie })).json();
    assert.equal(st.accounts.signedIn, true); assert.equal(st.enabled, false);
    assert.equal(JSON.stringify(st).includes("dono@example.com"), false, "o email não vai para o navegador");
    assert.equal((await json(base, "/api/auth/logout", {}, { cookie })).status, 200);
    assert.equal((await json(base, "/api/state", undefined, { cookie })).status, 401, "a sessão terminada já não vale");
  } finally { limpar(); fim(); }
});

test("rotas: email ou palavra-passe errados dão a mesma resposta; tentativas a mais dão 429, também com a palavra-passe certa", async () => {
  const { base, fim, limpar } = await arranque({ ACCESS_CODE: undefined, CF_ACCESS_TEAM_DOMAIN: undefined, CF_ACCESS_AUD: undefined, CF_ACCESS_EMAILS: undefined });
  try {
    await A.createAccount("dono@example.com", OK, "owner");
    const a = await json(base, "/api/auth/login", { email: "dono@example.com", password: "errada-errada-errada" });
    const b = await json(base, "/api/auth/login", { email: "ninguem@example.com", password: "errada-errada-errada" });
    assert.equal(a.status, 401); assert.equal(b.status, 401);
    assert.equal((await a.json()).message, (await b.json()).message, "não diz se o email existe");
    let bloqueado = false;
    for (let i = 0; i < 10 && !bloqueado; i++) bloqueado = (await json(base, "/api/auth/login", { email: "dono@example.com", password: `errada-${i}-errada-errada` })).status === 429;
    assert.ok(bloqueado, "bloqueia ao fim de poucas tentativas");
    assert.equal((await json(base, "/api/auth/login", { email: "dono@example.com", password: OK })).status, 429, "bloqueado é bloqueado, mesmo com a certa");
  } finally { limpar(); fim(); }
});

test("rotas: conta desativada não entra", async () => {
  const { base, fim, limpar } = await arranque({ ACCESS_CODE: undefined });
  try {
    await A.createAccount("dono@example.com", OK, "owner");
    const { sqlite } = await import("../server/db");
    sqlite.prepare("UPDATE accounts SET active = 0").run();
    assert.equal((await json(base, "/api/auth/login", { email: "dono@example.com", password: OK })).status, 401);
  } finally { limpar(); fim(); }
});

test("rotas: mudar a palavra-passe exige a atual, fecha as outras sessões e mantém esta", async () => {
  const { base, fim, limpar } = await arranque({ ACCESS_CODE: undefined });
  try {
    await A.createAccount("dono@example.com", OK, "owner");
    const l1 = await json(base, "/api/auth/login", { email: "dono@example.com", password: OK });
    const l2 = await json(base, "/api/auth/login", { email: "dono@example.com", password: OK });
    const c1 = cookieDe(l1), c2 = cookieDe(l2);
    assert.equal((await json(base, "/api/account/password", { current: "errada-errada-12", next: "nova-palavra-passe-1" }, { cookie: c1 })).status, 401);
    assert.equal((await json(base, "/api/account/password", { current: OK, next: "curta" }, { cookie: c1 })).status, 400);
    const r = await json(base, "/api/account/password", { current: OK, next: "nova-palavra-passe-1" }, { cookie: c1 });
    assert.equal(r.status, 200);
    assert.equal((await json(base, "/api/state", undefined, { cookie: c2 })).status, 401, "a outra sessão fechou");
    assert.equal((await json(base, "/api/state", undefined, { cookie: cookieDe(r) })).status, 200, "esta continua");
    assert.equal((await json(base, "/api/auth/login", { email: "dono@example.com", password: OK })).status, 401, "a antiga já não serve");
    assert.equal((await json(base, "/api/auth/login", { email: "dono@example.com", password: "nova-palavra-passe-1" })).status, 200);
  } finally { limpar(); fim(); }
});

test("reposição de emergência: só com o segredo certo; repõe a palavra-passe, cria a conta se não há e fecha as sessões", async () => {
  const SEGREDO = "segredo-de-emergencia-123456";
  const { base, fim, limpar } = await arranque({ ACCESS_CODE: undefined, ACCOUNT_RESET_CODE: undefined });
  try {
    assert.equal((await json(base, "/api/auth/reset", { email: "dono@example.com", password: OK, resetCode: "x" })).status, 404, "desligada sem o segredo");
  } finally { fim(); }
  const r2 = await arranque({ ACCESS_CODE: undefined, ACCOUNT_RESET_CODE: SEGREDO });
  try {
    assert.equal((await json(r2.base, "/api/auth/reset", { email: "dono@example.com", password: OK, resetCode: "errado" })).status, 401);
    assert.equal((await json(r2.base, "/api/auth/reset", { email: "dono@example.com", password: "curta", resetCode: SEGREDO })).status, 400);
    assert.equal((await json(r2.base, "/api/auth/reset", { email: "dono@example.com", password: OK, resetCode: SEGREDO })).status, 200, "cria a conta se não há nenhuma");
    const l = await json(r2.base, "/api/auth/login", { email: "dono@example.com", password: OK });
    assert.equal(l.status, 200);
    assert.equal((await json(r2.base, "/api/auth/reset", { email: "outro@example.com", password: OK, resetCode: SEGREDO })).status, 404, "não cria uma segunda conta");
    assert.equal((await json(r2.base, "/api/auth/reset", { email: "dono@example.com", password: "nova-palavra-passe-1", resetCode: SEGREDO })).status, 200);
    assert.equal((await json(r2.base, "/api/state", undefined, { cookie: cookieDe(l) })).status, 401, "a sessão antiga fechou");
    assert.equal((await json(r2.base, "/api/auth/login", { email: "dono@example.com", password: "nova-palavra-passe-1" })).status, 200);
  } finally { r2.limpar(); r2.fim(); }
});

test("rotas: sem contas, tudo como antes (o código serve)", async () => {
  const { base, fim, limpar } = await arranque({ ACCESS_CODE: undefined });
  try {
    storage.updateSettings({ accessCode: "codigo-antigo-123" } as any);
    assert.equal((await json(base, "/api/state", undefined, { "x-codigo-acesso": "codigo-antigo-123" })).status, 200);
    const st = await (await json(base, "/api/auth/status")).json();
    assert.equal(st.enabled, true); assert.equal(st.accounts, undefined);
  } finally { limpar(); fim(); }
});
