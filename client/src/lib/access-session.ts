const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";

/**
 * Sessão por conta (Cloudflare Access). O Cloudflare trata do login; a app só sabe quem entrou (pelo estado da API) e
 * deteta quando a sessão acaba. Quando acaba, um pedido da app é redirecionado para o login e o navegador recusa-o com
 * um erro de rede, igual ao de uma falha de ligação. Por isso, depois de um erro de rede, pergunta-se à API sem seguir
 * o redirecionamento: se a resposta for um redirecionamento, a sessão terminou; se for um erro de rede, é falta de ligação.
 */
/** `kind: "conta"` = sessão com email e palavra-passe; sem `kind` = sessão do Cloudflare Access. */
export type AccessSession = { expiresAt: number; kind?: "conta" } | null;
let session: AccessSession = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setAccessSession(s: AccessSession) { session = s; emit(); }
export function getAccessSession(): AccessSession { return session; }
export const isAccessSession = () => session !== null;
export function onAccessSession(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Endereço que faz o Cloudflare terminar a sessão (volta ao ecrã de login). */
export const ACCESS_LOGOUT_URL = "/cdn-cgi/access/logout";

/** A sessão por conta terminou? Só responde "sim" com um redirecionamento do Access; falta de ligação é "não". */
export async function accessSessionEnded(): Promise<boolean> {
  try {
    const r = await fetch(`${API_BASE}/api/health`, { redirect: "manual", cache: "no-store" });
    return r.type === "opaqueredirect" || r.status === 401 || r.status === 403;
  } catch {
    return false;
  }
}

/** Avisa a interface de que a sessão terminou (mostra «Entra de novo»). */
export function announceAccessEnded() { window.dispatchEvent(new Event("sm:access-ended")); }

/** Volta ao login: navega (o service worker deixa passar as navegações e o Access redireciona para o login). */
export function goToLogin() { window.location.assign(`${window.location.pathname}?entrar=${Date.now()}`); }
