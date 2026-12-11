import { isAccessSession } from "@/lib/access-session";
import { tr } from "@/i18n/core";
import { supportsOffline, projectOffline, type OfflineData, type OfflineOp } from "@shared/offline";
import type { AppState } from "@/lib/app";
import { comoErro } from "@/lib/erro";

/** `sentCount`: quantas operações do início da fila já foram enviadas num pedido que pode ter chegado ao servidor sem a resposta voltar. */
type Vault = { state: AppState; version: string; at: string; operations: OfflineOp[]; batchId: string; reads: Record<string, unknown>; sentCount?: number };
type Envelope = { salt: number[]; iv: number[]; bytes: number[] };
const CACHE = "particao-private-v1";
const vaultUrl = () => new URL("./__offline_vault__", document.baseURI).href;
let vault: Vault | null = null;
let key: CryptoKey | null = null;
let salt: Uint8Array;
let error = "";
let syncing = false;
let conflict = false;
/** Há uma cópia neste dispositivo, mas não abriu com o código atual (por exemplo, o código mudou noutro aparelho). */
let lockedCopy = false;
let serial: Promise<unknown> = Promise.resolve();
let rawRequest: (method: string, url: string, data?: unknown) => Promise<Response>;
let invalidate: () => void = () => {};
const changed = () => window.dispatchEvent(new Event("sm:offline"));
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
export function offlineInfo() { return { enabled: !!vault, count: vault?.operations.length ?? 0, at: vault?.at ?? "", error, syncing, conflict, lockedCopy, online: navigator.onLine }; }
export function configureOffline(request: typeof rawRequest, refresh: () => void) { rawRequest = request; invalidate = refresh; }
async function derive(code: string, s: Uint8Array) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: s as BufferSource, iterations: 310000, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function write(next: Vault) {
  if (!key) throw new Error(tr("offline.bloqueada"));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(next)));
  const cache = await caches.open(CACHE);
  await cache.put(vaultUrl(), new Response(JSON.stringify({ salt: Array.from(salt), iv: Array.from(iv), bytes: Array.from(new Uint8Array(bytes)) })));
  vault = next; error = ""; conflict = false; changed();
}
async function readWithKey() {
  const response = await (await caches.open(CACHE)).match(vaultUrl());
  if (!response || !key) throw new Error(tr("offline.indisponivel"));
  const env: Envelope = await response.json();
  const bytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(env.iv) }, key, new Uint8Array(env.bytes));
  return JSON.parse(new TextDecoder().decode(bytes)) as Vault;
}
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = () => navigator.locks ? navigator.locks.request("particao-offline", fn) : fn();
  const next = serial.then(run, run);
  serial = next.catch(() => {});
  return next;
}
export async function hasOffline() {
  try { return !!await (await caches.open(CACHE)).match(vaultUrl()); } catch { return false; }
}
export async function unlockOffline(code: string) {
  try {
    const response = await (await caches.open(CACHE)).match(vaultUrl());
    if (!response) return false;
    const env: Envelope = await response.json();
    salt = new Uint8Array(env.salt);
    key = await derive(code, salt);
    vault = await readWithKey();
    lockedCopy = false;
    changed(); return true;
  } catch {
    key = null; vault = null;
    // a cópia existe mas não abriu: avisa-se, para as alterações pendentes não ficarem esquecidas
    lockedCopy = await hasOffline();
    changed(); return false;
  }
}
export function lockOffline() { key = null; vault = null; error = ""; conflict = false; lockedCopy = false; changed(); }
export async function enableOffline(code: string) {
  if (isAccessSession() && code.length < 8) throw new Error(tr("offline.conta"));
  if (code.length < 8) throw new Error(tr("offline.codigo"));
  if (!window.isSecureContext || !("serviceWorker" in navigator)) throw new Error(tr("offline.https"));
  try { await caches.open(CACHE); } catch { throw new Error(tr("offline.navegador")); }
  if (await hasOffline()) {
    if (!await unlockOffline(code)) throw new Error(tr("offline.outro_codigo"));
    return;
  }
  const registration = await navigator.serviceWorker.register(new URL("./sw.js", document.baseURI));
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(tr("offline.nao_pronta"))), 20000);
    })]);
  } finally { if (timer) clearTimeout(timer); }
  if (!registration.active) throw new Error(tr("offline.ainda_nao"));
  const res = await rawRequest("GET", "/api/state");
  const state = await res.json();
  const version = res.headers.get("X-State-Version");
  if (!version) throw new Error(tr("offline.sem_sync"));
  state.settings.accessCode = "";
  salt = crypto.getRandomValues(new Uint8Array(16));
  key = await derive(code, salt);
  await exclusive(() => write({ state, version, at: new Date().toISOString(), operations: [], batchId: crypto.randomUUID(), reads: {} }));
  try { await navigator.storage?.persist(); } catch { /* browser may refuse persistent storage */ }
}
export async function forgetOffline() {
  await exclusive(async () => {
    if (key) vault = await readWithKey();
    if (vault?.operations.length) throw new Error(tr("offline.pendentes"));
    await caches.delete(CACHE);
    lockOffline();
  });
}
/** Apaga só as alterações por enviar; a cópia dos dados continua neste dispositivo para consulta. */
export async function discardPendingOffline() {
  await exclusive(async () => {
    if (key) vault = await readWithKey();
    if (!vault) return;
    await write({ ...vault, operations: [], batchId: crypto.randomUUID(), reads: {}, sentCount: undefined });
  });
}
export function exportOffline() {
  if (!vault) return;
  const blob = new Blob([JSON.stringify({ ...vault, notice: tr("offline.aviso_export") }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = `particao-offline-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function syncOffline() {
  if (!vault || syncing || !navigator.onLine) return;
  syncing = true; changed();
  let pending = false;
  try {
    await exclusive(async () => {
      const local = await readWithKey();
      if (!local.operations.length) {
        // Another tab may already have synchronized this encrypted queue.
        vault = local; error = ""; conflict = false; changed();
        return;
      }
      // Se um envio anterior pode ter chegado ao servidor sem a resposta voltar, reenvia-se exatamente o mesmo lote (o servidor
      // reconhece-o e não repete nada). As operações guardadas entretanto vão depois, num lote novo.
      const sentCount = local.sentCount ?? local.operations.length;
      if (local.sentCount === undefined) await write({ ...local, sentCount });
      const res = await rawRequest("POST", "/api/offline/sync", { id: local.batchId, version: local.version, operations: local.operations.slice(0, sentCount) });
      const result = await res.json();
      result.state.settings.accessCode = "";
      const later = local.operations.slice(sentCount);
      for (const op of later) projectOffline(result.state, op);
      await write({ state: result.state, version: result.version, at: new Date().toISOString(), operations: later, batchId: crypto.randomUUID(), reads: {} });
      if (later.length) pending = true;
    });
    invalidate();
  } catch (err) { const e = comoErro(err); error = e.message || tr("offline.sem_ligacao"); conflict = e.status === 409 && e.code === "offline_conflict"; }
  finally { syncing = false; changed(); }
  if (pending) await syncOffline(); // há operações guardadas depois do primeiro envio
}
export type ConflictReview = { state: AppState; version: string; batchId: string; operations: OfflineOp[] };
export async function reviewConflict(): Promise<ConflictReview> {
  if (!vault || !conflict) throw new Error(tr("offline.sem_conflito"));
  const res = await rawRequest("GET", "/api/state");
  const state = await res.json(); state.settings.accessCode = "";
  const version = res.headers.get("X-State-Version");
  if (!version) throw new Error(tr("offline.versao"));
  return { state, version, batchId: vault.batchId, operations: clone(vault.operations) };
}
export async function applyReviewedConflict(review: ConflictReview) {
  await exclusive(async () => {
    const local = await readWithKey();
    if (local.batchId !== review.batchId || JSON.stringify(local.operations) !== JSON.stringify(review.operations))
      throw new Error(tr("offline.mudaram"));
    const state = clone(review.state);
    for (const op of local.operations) projectOffline(state, op); // Closed months still block reapplication.
    await write({ ...local, state, version: review.version, batchId: crypto.randomUUID(), reads: {}, sentCount: undefined });
  });
  invalidate();
  await syncOffline(); // Server rechecks the reviewed version atomically, never force-writes.
}
export async function offlineRequest(method: string, url: string, data?: OfflineData): Promise<Response> {
  if (vault && method !== "GET" && supportsOffline(method, url)) {
    let result: unknown;
    await exclusive(async () => {
      const local = await readWithKey();
      if (local.operations.length >= 500) throw new Error(tr("offline.limite"));
      const op: OfflineOp = { method, url, data: clone(data ?? {}), localId: -Date.now() };
      result = projectOffline(local.state, op);
      local.operations.push(op);
      await write(local); // No optimistic success before durable encrypted write.
    });
    if (navigator.onLine) void syncOffline();
    return Response.json(result);
  }
  if (vault?.operations.length && method !== "GET") throw new Error(tr("offline.sync_primeiro"));
  if (vault && method === "PATCH" && url === "/api/settings" && data && "accessCode" in data)
    throw new Error(tr("offline.remover_antes"));
  if (vault && method === "GET" && vault.operations.length && url === "/api/state") return Response.json(vault.state);
  try {
    const res = await rawRequest(method, url, data);
    if (vault && method === "GET" && url === "/api/state") {
      const state = await res.clone().json();
      state.settings.accessCode = "";
      const version = res.headers.get("X-State-Version");
      if (version) await exclusive(async () => {
        const local = await readWithKey();
        if (!local.operations.length) await write({ ...local, state, version, at: new Date().toISOString() });
      });
    }
    return res;
  } catch (e) {
    // HTTP validation/auth/conflict errors are never presented as a successful offline read.
    if (comoErro(e).status || !vault) throw e;
    if (method === "GET" && url === "/api/state") return Response.json(vault.state);
    throw new Error(tr("offline.operacao"));
  }
}
window.addEventListener("online", () => { changed(); void syncOffline(); });
window.addEventListener("offline", changed);
window.addEventListener("focus", () => { if (vault) void syncOffline(); });
