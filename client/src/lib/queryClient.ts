import { tr } from "@/i18n/core";
import { accessSessionEnded, announceAccessEnded, isAccessSession } from "@/lib/access-session";
import { MutationCache, QueryClient, QueryFunction } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { configureOffline, offlineRequest, lockOffline } from "./offline";
import { comoErro } from "@/lib/erro";
import type { OfflineData } from "@shared/offline";
import { SESSION_IDLE_MS, sessionIdleExpired } from "@/lib/session-idle";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";

/* Sessão de acesso: o código fica em memória e em sessionStorage (apagado ao fechar o separador),
   com expiração por inatividade. Cada pedido à API renova o prazo. */
const SESSION_KEY = "sm.session";
let accessCode = "";
/** Última atividade real da pessoa (só em memória: um pedido automático em segundo plano não conta). */
let lastActivity = Date.now();
function persist(code: string) {
  try {
    if (code) sessionStorage.setItem(SESSION_KEY, JSON.stringify({ c: code, t: Date.now() }));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* sem armazenamento disponível: fica só em memória */
  }
}
export function setAccessCode(code: string) {
  accessCode = code;
  lastActivity = Date.now();
  persist(code);
}
/** Se o prazo de inatividade passou com o separador aberto, pede o bloqueio (o ecrã de entrada apaga o código). */
function lockIfIdle(): boolean {
  if (!accessCode || !sessionIdleExpired(lastActivity, Date.now())) return false;
  window.dispatchEvent(new Event("sm:locked"));
  return true;
}
/** Recupera a sessão guardada se ainda estiver dentro do prazo de inatividade */
export function restoreAccessCode(): string {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return "";
    const { c, t } = JSON.parse(raw);
    if (typeof c === "string" && c && Date.now() - Number(t) < SESSION_IDLE_MS) {
      accessCode = c;
      return c;
    }
  } catch {
    /* ignora */
  }
  persist("");
  return "";
}
/** Renova o prazo com atividade real do utilizador (no máximo uma escrita por 30 s). Se o prazo já tinha passado, bloqueia em vez de renovar. */
let lastTouch = 0;
if (typeof window !== "undefined") {
  const touch = () => {
    if (!accessCode) return;
    if (lockIfIdle()) return;
    const now = Date.now();
    lastActivity = now;
    if (now - lastTouch > 30_000) {
      lastTouch = now;
      persist(accessCode);
    }
  };
  // «visibilitychange» não é atividade: voltar ao separador depois de muito tempo tem de bloquear, não renovar
  ["pointerdown", "keydown", "touchstart", "scroll", "hashchange"].forEach((ev) =>
    window.addEventListener(ev, touch, { passive: true, capture: true }),
  );
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") lockIfIdle(); });
  // e, com o separador aberto e parado, bloqueia quando o prazo chega ao fim
  window.setInterval(lockIfIdle, 30_000);
}
export function getAccessCode() {
  return accessCode;
}
export function clearAccessCode() {
  accessCode = "";
  persist("");
  lockOffline();
}
function authHeaders(): Record<string, string> {
  if (lockIfIdle()) return { "x-sm-client": "1" };
  // não renova o prazo aqui: pedidos automáticos em segundo plano não contam como atividade da pessoa
  return accessCode ? { "x-sm-client": "1", "x-codigo-acesso": accessCode } : { "x-sm-client": "1" };
}
/** URL da API (o código de acesso vai sempre em cabeçalho, nunca no URL) */
export function withAccessCode(path: string) {
  return `${API_BASE}${path}`;
}

async function throwIfResNotOk(res: Response) {
  if (res.status === 401) {
    // login por conta: a sessão terminou ou a conta não tem permissão
    let marca: string | undefined;
    let conta: string | undefined;
    try { const j = await res.clone().json(); marca = j?.access; conta = j?.login; } catch { /* resposta sem corpo JSON */ }
    if (marca) announceAccessEnded();
    else if (conta === "conta") window.dispatchEvent(new Event("sm:login-needed"));
    else if (accessCode) window.dispatchEvent(new Event("sm:locked"));
  }
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    let message = text;
    let code: string | undefined;
    try { const j = JSON.parse(text); message = j.message ?? text; if (typeof j.code === "string") code = j.code; } catch { /* non-JSON server error */ }
    throw Object.assign(new Error(message), { status: res.status, code });
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  // só chegam aqui pedidos com corpo JSON (um objeto); o resto não é aceite offline
  return offlineRequest(method, url, data as OfflineData | undefined);
}
async function rawRequest(method: string, url: string, data?: unknown): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${url}`, {
      method,
      headers: data
        ? { "Content-Type": "application/json", ...authHeaders() }
        : authHeaders(),
      body: data ? JSON.stringify(data) : undefined,
    });
  } catch (e) {
    // com o login por conta, uma sessão terminada também aparece como erro de rede: confirma antes de avisar
    if (e instanceof TypeError && isAccessSession() && navigator.onLine && (await accessSessionEnded())) announceAccessEnded();
    throw e;
  }

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    let res: Response;
    try { res = await apiRequest("GET", queryKey.join("/")); }
    catch (e) { if (unauthorizedBehavior === "returnNull" && comoErro(e).status === 401) return null; throw e; }

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

/** Mensagem útil de erros do tipo `409: {"message":"..."}`. */
function errorText(err: unknown): string {
  const raw = comoErro(err).message || tr("catalogs.erro_inesperado");
  const i = raw.indexOf("{");
  if (i >= 0) {
    try {
      const j = JSON.parse(raw.slice(i));
      return j.message ?? j.error ?? raw;
    } catch { /* texto simples */ }
  }
  return raw.replace(/^\d{3}:\s*/, "");
}

export const queryClient = new QueryClient({
  // Uma ação que falha nunca fica em silêncio: as mutações com `onError` próprio tratam do aviso, as restantes mostram-no aqui.
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      if (mutation.options.onError) return;
      toast({ title: tr("query_client.nao_foi_possivel_concluir"), description: errorText(error), variant: "destructive" });
    },
  }),
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
      networkMode: "always",
    },
    mutations: {
      retry: false,
      networkMode: "always",
    },
  },
});
configureOffline(rawRequest, () => { queryClient.invalidateQueries(); });
