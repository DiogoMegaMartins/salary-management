// Login por conta (Cloudflare Access): validação do token e comportamento da API, com chaves e tokens inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
process.chdir(mkdtempSync(join(tmpdir(), "sm-cfa-")));
const { accessConfig, accessMisconfigured, setAccessKeyFetcher, verifyAccessToken, accessTokenFrom } = await import("../server/cf-access");

const TEAM = "equipa-teste.cloudflareaccess.com";
const AUD = "aud-de-teste-0123456789";
const EMAIL = "dono@example.com";
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

async function par(kid: string) {
  const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
  return { priv: kp.privateKey, jwk: { ...jwk, kid, alg: "RS256", use: "sig" } };
}
const chave = await par("kid-1");
const outra = await par("kid-1"); // mesmo kid, chave diferente: assinatura tem de falhar
let pedidosDeChaves = 0;
setAccessKeyFetcher(async () => { pedidosDeChaves++; return { keys: [chave.jwk as any] }; });

async function token(over: Record<string, unknown> = {}, k = chave, kid = "kid-1", alg = "RS256") {
  const agora = Math.floor(Date.now() / 1000);
  const payload = { aud: [AUD], email: EMAIL, sub: "user-1", iss: `https://${TEAM}`, iat: agora, nbf: agora - 5, exp: agora + 3600, ...over };
  const h = enc({ alg, kid, typ: "JWT" });
  const p = enc(payload);
  const sig = Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", k.priv, new TextEncoder().encode(`${h}.${p}`))).toString("base64url");
  return `${h}.${p}.${sig}`;
}
const cfg = { teamDomain: TEAM, aud: AUD, emails: [EMAIL], required: false };

test("configuração: lê as variáveis, normaliza o domínio e os emails; sem as três peças está desligado", () => {
  const antes = { ...process.env };
  try {
    for (const k of ["CF_ACCESS_TEAM_DOMAIN", "CF_ACCESS_AUD", "CF_ACCESS_EMAILS", "CF_ACCESS_REQUIRED"]) delete process.env[k];
    assert.equal(accessConfig(), null);
    assert.equal(accessMisconfigured(), false);
    process.env.CF_ACCESS_TEAM_DOMAIN = "https://Equipa-Teste.cloudflareaccess.com/";
    assert.equal(accessConfig(), null);
    assert.equal(accessMisconfigured(), true, "meio configurado é erro");
    process.env.CF_ACCESS_AUD = ` ${AUD} `;
    process.env.CF_ACCESS_EMAILS = " Dono@Example.com , outro@example.com ";
    assert.deepEqual(accessConfig(), { teamDomain: TEAM, aud: AUD, emails: ["dono@example.com", "outro@example.com"], required: false });
    assert.equal(accessMisconfigured(), false);
    process.env.CF_ACCESS_REQUIRED = "1";
    assert.equal(accessConfig()?.required, true);
  } finally {
    for (const k of ["CF_ACCESS_TEAM_DOMAIN", "CF_ACCESS_AUD", "CF_ACCESS_EMAILS", "CF_ACCESS_REQUIRED"]) antes[k] === undefined ? delete process.env[k] : (process.env[k] = antes[k]);
  }
});

test("token válido: aceita e devolve o email", async () => {
  const r = await verifyAccessToken(await token(), cfg);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.identity.email, EMAIL);
});

test("o email compara-se sem maiúsculas; o destino pode vir como texto ou lista", async () => {
  assert.equal((await verifyAccessToken(await token({ email: "DONO@Example.COM" }), cfg)).ok, true);
  assert.equal((await verifyAccessToken(await token({ aud: AUD }), cfg)).ok, true);
});

test("recusa: sem token, mal formado, assinatura de outra chave, algoritmo diferente", async () => {
  for (const t of [undefined, null, "", "a.b", "a.b.c.d", "xxx.yyy.zzz"]) assert.equal((await verifyAccessToken(t as any, cfg)).ok, false, String(t));
  const forjado = await token({}, outra);
  const r = await verifyAccessToken(forjado, cfg);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.reason, /assinatura/);
  const hs = await verifyAccessToken(await token({}, chave, "kid-1", "HS256"), cfg);
  assert.equal(hs.ok, false);
  const none = `${enc({ alg: "none", kid: "kid-1" })}.${enc({ aud: [AUD], email: EMAIL, iss: `https://${TEAM}`, exp: 9999999999 })}.`;
  assert.equal((await verifyAccessToken(none, cfg)).ok, false);
});

test("recusa: expirado, ainda não válido, emissor, destino e email errados", async () => {
  const agora = Math.floor(Date.now() / 1000);
  const casos: [string, Record<string, unknown>, RegExp][] = [
    ["expirado", { exp: agora - 3600 }, /expirado/],
    ["ainda não válido", { nbf: agora + 3600 }, /ainda não/],
    ["emissor", { iss: "https://outra.cloudflareaccess.com" }, /emissor/],
    ["destino", { aud: ["outro-aud"] }, /destino/],
    ["email", { email: "intruso@example.com" }, /email não permitido/],
    ["sem email", { email: undefined }, /sem email/],
  ];
  for (const [nome, over, re] of casos) {
    const r = await verifyAccessToken(await token(over), cfg);
    assert.equal(r.ok, false, nome);
    if (!r.ok) assert.match(r.reason, re, nome);
  }
  // tolerância de 60 s para relógios desencontrados
  assert.equal((await verifyAccessToken(await token({ exp: agora - 30 }), cfg)).ok, true);
});

test("chaves: ficam em memória e um kid desconhecido não faz pedidos sem fim", async () => {
  setAccessKeyFetcher(async () => { pedidosDeChaves++; return { keys: [chave.jwk as any] }; });
  pedidosDeChaves = 0;
  await verifyAccessToken(await token(), cfg);
  await verifyAccessToken(await token(), cfg);
  assert.equal(pedidosDeChaves, 1);
  for (let i = 0; i < 5; i++) assert.equal((await verifyAccessToken(await token({}, chave, "kid-desconhecido"), cfg)).ok, false);
  assert.ok(pedidosDeChaves <= 2, `pedidos às chaves: ${pedidosDeChaves}`);
});

test("se o Cloudflare não responde, recusa (não deixa passar)", async () => {
  setAccessKeyFetcher(async () => { throw new Error("sem rede"); });
  const r = await verifyAccessToken(await token(), cfg);
  assert.equal(r.ok, false);
  setAccessKeyFetcher(async () => ({ keys: [chave.jwk as any] }));
});

test("cabeçalho: só se aceita Cf-Access-Jwt-Assertion, não o cookie", () => {
  assert.equal(accessTokenFrom({ "cf-access-jwt-assertion": "abc" }), "abc");
  assert.equal(accessTokenFrom({ cookie: "CF_Authorization=abc" }), null);
  assert.equal(accessTokenFrom(new Headers({ "Cf-Access-Jwt-Assertion": " xyz " })), "xyz");
  assert.equal(accessTokenFrom({}), null);
});

/* ------------------------------------------------------------- API com o Access ligado */
const express = (await import("express")).default;
const { storage } = await import("../server/storage");
const { registerRoutes } = await import("../server/routes");
const { installBase } = await import("../server/middleware");

async function arranque(env: Record<string, string | undefined>) {
  const antes: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) { antes[k] = process.env[k]; v === undefined ? delete process.env[k] : (process.env[k] = v); }
  const app = express();
  installBase(app);
  const server = createServer(app);
  await registerRoutes(server, app);
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const fim = () => { server.close(); for (const [k, v] of Object.entries(antes)) v === undefined ? delete process.env[k] : (process.env[k] = v); };
  return { base, fim };
}
const ACCESS = { CF_ACCESS_TEAM_DOMAIN: TEAM, CF_ACCESS_AUD: AUD, CF_ACCESS_EMAILS: EMAIL };
const get = (base: string, path: string, headers: Record<string, string> = {}) => fetch(base + path, { headers: { "x-sm-client": "1", ...headers } });

test("API: com token válido entra sem código; o estado diz quem é", async () => {
  const { base, fim } = await arranque({ ...ACCESS, CF_ACCESS_REQUIRED: undefined, ACCESS_CODE: undefined });
  try {
    storage.updateSettings({ accessCode: "codigo-antigo-123" } as any);
    const t = await token();
    assert.equal((await get(base, "/api/state", { "cf-access-jwt-assertion": t })).status, 200);
    const st = await (await get(base, "/api/auth/status", { "cf-access-jwt-assertion": t })).json();
    assert.equal(st.enabled, false);
    assert.equal(st.access.signedIn, true);
    assert.equal(JSON.stringify(st).includes(EMAIL), false, "o email não vai para o navegador");
    assert.ok(st.access.expiresAt > Date.now());
    assert.equal((await fetch(`${base}/api/auth`, { method: "POST", headers: { "content-type": "application/json", "cf-access-jwt-assertion": t }, body: "{}" })).status, 200);
  } finally { storage.updateSettings({ accessCode: "" } as any); fim(); }
});

test("API: token que não vale dá 401 (não cai para o código); sem token segue o código", async () => {
  const { base, fim } = await arranque({ ...ACCESS, CF_ACCESS_REQUIRED: undefined, ACCESS_CODE: undefined });
  try {
    storage.updateSettings({ accessCode: "codigo-antigo-123" } as any);
    const mau = await token({ email: "intruso@example.com" });
    const r = await get(base, "/api/state", { "cf-access-jwt-assertion": mau, "x-codigo-acesso": "codigo-antigo-123" });
    assert.equal(r.status, 401);
    assert.equal((await r.json()).access, "negado");
    const st = await (await get(base, "/api/auth/status", { "cf-access-jwt-assertion": mau })).json();
    assert.equal(st.access.denied, true);
    // sem token: alternativa de emergência com o código
    assert.equal((await get(base, "/api/state")).status, 401);
    assert.equal((await get(base, "/api/state", { "x-codigo-acesso": "codigo-antigo-123" })).status, 200);
  } finally { storage.updateSettings({ accessCode: "" } as any); fim(); }
});

test("API: com CF_ACCESS_REQUIRED=1 o código deixa de entrar e o estado pede o login por conta", async () => {
  const { base, fim } = await arranque({ ...ACCESS, CF_ACCESS_REQUIRED: "1", ACCESS_CODE: undefined });
  try {
    storage.updateSettings({ accessCode: "codigo-antigo-123" } as any);
    const r = await get(base, "/api/state", { "x-codigo-acesso": "codigo-antigo-123" });
    assert.equal(r.status, 401);
    assert.equal((await r.json()).access, "sessao");
    const st = await (await get(base, "/api/auth/status")).json();
    assert.equal(st.enabled, true);
    assert.equal(st.access.needLogin, true);
    const login = await fetch(`${base}/api/auth`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: "codigo-antigo-123" }) });
    assert.equal(login.status, 401);
    assert.equal((await get(base, "/api/state", { "cf-access-jwt-assertion": await token() })).status, 200);
    assert.equal((await get(base, "/api/health")).status, 200);
  } finally { storage.updateSettings({ accessCode: "" } as any); fim(); }
});

test("API: Access meio configurado recusa tudo com 503", async () => {
  const { base, fim } = await arranque({ CF_ACCESS_TEAM_DOMAIN: TEAM, CF_ACCESS_AUD: undefined, CF_ACCESS_EMAILS: undefined, CF_ACCESS_REQUIRED: undefined, ACCESS_CODE: undefined });
  try {
    const r = await get(base, "/api/state");
    assert.equal(r.status, 503);
    assert.match((await r.json()).message, /mal configurado/);
  } finally { fim(); }
});

test("API: sem Access configurado nada muda (sem código, entra)", async () => {
  const { base, fim } = await arranque({ CF_ACCESS_TEAM_DOMAIN: undefined, CF_ACCESS_AUD: undefined, CF_ACCESS_EMAILS: undefined, CF_ACCESS_REQUIRED: undefined, ACCESS_CODE: undefined });
  try {
    assert.equal((await get(base, "/api/state")).status, 200);
    const st = await (await get(base, "/api/auth/status")).json();
    assert.equal(st.access, undefined);
  } finally { fim(); }
});
