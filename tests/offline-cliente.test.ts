// Cofre offline do cliente: reenvio do mesmo lote quando a resposta se perde, conflito reconhecido pelo código e cópia com outro código.
import { test } from "node:test";
import assert from "node:assert/strict";

// o cofre usa APIs do navegador: aqui ficam em versões mínimas
const cache = new Map<string, Response>();
const listeners: Record<string, (() => void)[]> = {};
const g = globalThis as Record<string, unknown>;
g.window = { addEventListener: (n: string, f: () => void) => { (listeners[n] ??= []).push(f); }, dispatchEvent: () => true, isSecureContext: true };
g.document = { baseURI: "http://localhost/" };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: {
  onLine: true, serviceWorker: { register: async () => ({ active: true }), ready: Promise.resolve({}) }, locks: undefined, storage: undefined } });
g.caches = { open: async () => ({ match: async (u: string) => cache.get(u)?.clone(), put: async (u: string, r: Response) => { cache.set(u, r); } }), delete: async () => { cache.clear(); return true; } };
g.Event = class { constructor(public type: string) {} };

const CODIGO = "codigo-de-teste";
const estadoInicial = () => ({ months: [{ id: 1, year: 2031, month: 4, status: "aberto" }], parcels: [], allocations: [], allocationPlatforms: [], allocationAssets: [], transactions: [], settings: { accessCode: "x" } });
type Pedido = { method: string; url: string; body?: { id: string; version: string; operations: { data: { note: string } }[] } };
const pedidos: Pedido[] = [];
let sincronizar: (p: Pedido) => Response | Promise<Response> = () => Response.json({});
const resposta = (corpo: unknown, version: string, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json", "X-State-Version": version } });
const despesa = (note: string) => ({ monthId: 1, type: "expense", value: 10, date: "2031-04-10", note });

test("cofre offline: se a resposta se perde, reenvia-se o mesmo lote e a despesa nova segue noutro", async () => {
  const off = await import("../client/src/lib/offline");
  off.configureOffline(async (method, url, body) => {
    const p: Pedido = { method, url, body: body as Pedido["body"] };
    if (method === "GET") return resposta(estadoInicial(), "v1");
    pedidos.push(p);
    return sincronizar(p);
  }, () => {});
  await off.enableOffline(CODIGO);
  (navigator as { onLine: boolean }).onLine = false;
  await off.offlineRequest("POST", "/api/transactions", despesa("a"));
  await off.offlineRequest("POST", "/api/transactions", despesa("b"));
  (navigator as { onLine: boolean }).onLine = true;
  // 1.º envio: chega ao servidor mas a resposta perde-se
  sincronizar = () => { throw new TypeError("Failed to fetch"); };
  await off.syncOffline();
  assert.equal(off.offlineInfo().count, 2);
  const primeiro = pedidos[pedidos.length - 1].body!;
  // entra uma 3.ª despesa antes de a rede voltar
  (navigator as { onLine: boolean }).onLine = false;
  await off.offlineRequest("POST", "/api/transactions", despesa("c"));
  (navigator as { onLine: boolean }).onLine = true;
  sincronizar = (p) => {
    const ops = p.body!.operations.map((o) => o.data.note);
    return resposta({ replay: ops.length === 2, state: { ...estadoInicial(), transactions: [] }, version: ops.length === 2 ? "v2" : "v3" }, "x");
  };
  await off.syncOffline();
  const enviados = pedidos.slice(-2).map((p) => ({ id: p.body!.id, version: p.body!.version, notas: p.body!.operations.map((o) => o.data.note) }));
  assert.deepEqual(enviados[0], { id: primeiro.id, version: primeiro.version, notas: ["a", "b"] }, "o lote reenviado é igual ao primeiro");
  assert.deepEqual(enviados[1].notas, ["c"], "a despesa nova vai num lote novo");
  assert.notEqual(enviados[1].id, primeiro.id);
  assert.equal(off.offlineInfo().count, 0);
});

test("cofre offline: o conflito reconhece-se pelo código, em qualquer idioma", async () => {
  const off = await import("../client/src/lib/offline");
  (navigator as { onLine: boolean }).onLine = false;
  await off.offlineRequest("POST", "/api/transactions", despesa("d"));
  (navigator as { onLine: boolean }).onLine = true;
  for (const [mensagem, code, esperado] of [["Conflict: the server data changed.", "offline_conflict", true], ["Conflito: os dados mudaram.", "offline_conflict", true], ["Identificador reutilizado", undefined, false]] as const) {
    sincronizar = () => resposta({ message: mensagem, ...(code ? { code } : {}) }, "x", 409);
    off.configureOffline(async (method, url, body) => {
      if (method === "GET") return resposta(estadoInicial(), "v1");
      const res = await sincronizar({ method, url, body: body as Pedido["body"] });
      if (!res.ok) { const j = await res.json(); throw Object.assign(new Error(j.message), { status: res.status, code: j.code }); }
      return res;
    }, () => {});
    await off.syncOffline();
    assert.equal(off.offlineInfo().conflict, esperado, mensagem);
  }
});

test("cofre offline: uma cópia guardada com outro código fica assinalada", async () => {
  const off = await import("../client/src/lib/offline");
  off.lockOffline();
  assert.equal(await off.unlockOffline("outro-codigo-qualquer"), false);
  assert.equal(off.offlineInfo().lockedCopy, true);
  assert.equal(await off.unlockOffline(CODIGO), true);
  assert.equal(off.offlineInfo().lockedCopy, false);
});

test("cofre offline: descartar as alterações por enviar mantém a cópia dos dados", async () => {
  const off = await import("../client/src/lib/offline");
  (navigator as { onLine: boolean }).onLine = false;
  await off.unlockOffline(CODIGO).catch(() => {});
  if (!off.offlineInfo().enabled) await off.enableOffline(CODIGO);
  await off.offlineRequest("POST", "/api/transactions", despesa("presa"));
  assert.ok(off.offlineInfo().count >= 1);
  await off.discardPendingOffline();
  assert.equal(off.offlineInfo().count, 0);
  assert.equal(off.offlineInfo().enabled, true, "a cópia continua ativa");
});
