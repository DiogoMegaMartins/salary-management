/**
 * Cloudflare Access: o Cloudflare mostra o login à frente da app e envia, em cada pedido, um token assinado
 * (cabeçalho `Cf-Access-Jwt-Assertion`) com o email de quem entrou. Aqui confirma-se esse token: assinatura (chaves
 * públicas do Cloudflare), emissor, destino (AUD), validade e que o email é o permitido. Sem isto o pedido não vale.
 *
 * Configuração (segredos do Worker ou variáveis de ambiente; nenhum é secreto, mas o email é pessoal):
 *   CF_ACCESS_TEAM_DOMAIN  ex.: a-minha-equipa.cloudflareaccess.com
 *   CF_ACCESS_AUD          identificador (AUD) da aplicação do Access
 *   CF_ACCESS_EMAILS       emails permitidos, separados por vírgulas (só o do dono, para já)
 *   CF_ACCESS_REQUIRED=1   (opcional) sem token válido não se entra, nem com o código de acesso
 */
export type AccessConfig = { teamDomain: string; aud: string; emails: string[]; required: boolean };
export type AccessIdentity = { email: string; sub: string; exp: number };
export type AccessResult = { ok: true; identity: AccessIdentity } | { ok: false; reason: string };

type Jwk = { kid?: string; kty: string; alg?: string; n?: string; e?: string };

const env = (k: string) => (process.env[k] ?? "").trim();

/** Lê a configuração do ambiente. Devolve null se o Access não estiver configurado (tudo como antes). */
export function accessConfig(): AccessConfig | null {
  const teamDomain = env("CF_ACCESS_TEAM_DOMAIN").replace(/^https?:\/\//, "").replace(/\/+$/, "").toLowerCase();
  const aud = env("CF_ACCESS_AUD");
  const emails = env("CF_ACCESS_EMAILS").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!teamDomain || !aud || emails.length === 0) return null;
  return { teamDomain, aud, emails, required: env("CF_ACCESS_REQUIRED") === "1" };
}

/** O Access está parcialmente configurado (falta alguma das três peças): é erro de configuração, não "desligado". */
export function accessMisconfigured(): boolean {
  const set = [env("CF_ACCESS_TEAM_DOMAIN"), env("CF_ACCESS_AUD"), env("CF_ACCESS_EMAILS")].filter(Boolean).length;
  return set > 0 && set < 3;
}

/* ------------------------------------------------------------------ chaves públicas */
let keyFetcher: (teamDomain: string) => Promise<{ keys: Jwk[] }> = async (teamDomain) => {
  const r = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error(`certs ${r.status}`);
  return (await r.json()) as { keys: Jwk[] };
};
/** Só para testes: troca a forma de obter as chaves (sem rede). */
export function setAccessKeyFetcher(fn: typeof keyFetcher) { keyFetcher = fn; keyCache.clear(); }

const keyCache = new Map<string, { at: number; keys: Map<string, CryptoKey> }>();
const KEY_TTL = 60 * 60 * 1000; // as chaves mudam raramente; 1 hora
const MIN_REFRESH = 60 * 1000; // um kid desconhecido não pode obrigar a ir ao Cloudflare mais de 1 vez por minuto

async function importKeys(jwks: { keys: Jwk[] }): Promise<Map<string, CryptoKey>> {
  const out = new Map<string, CryptoKey>();
  for (const k of jwks.keys ?? []) {
    if (k.kty !== "RSA" || !k.kid || !k.n || !k.e) continue;
    out.set(k.kid, await crypto.subtle.importKey("jwk", { kty: "RSA", n: k.n, e: k.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
  }
  return out;
}

async function keyFor(teamDomain: string, kid: string): Promise<CryptoKey | null> {
  let entry = keyCache.get(teamDomain);
  const fresh = entry && Date.now() - entry.at < KEY_TTL;
  if (entry && fresh && entry.keys.has(kid)) return entry.keys.get(kid)!;
  if (!entry || !fresh || Date.now() - entry.at >= MIN_REFRESH) {
    entry = { at: Date.now(), keys: await importKeys(await keyFetcher(teamDomain)) };
    keyCache.set(teamDomain, entry);
  }
  return entry.keys.get(kid) ?? null;
}

/* ------------------------------------------------------------------ validação */
const b64url = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const json = (s: string) => JSON.parse(new TextDecoder().decode(b64url(s)));

/** Confirma um token do Cloudflare Access. Nunca lança: devolve a razão, para registar sem expor detalhes ao cliente. */
export async function verifyAccessToken(token: string | undefined | null, cfg: AccessConfig, now = Date.now()): Promise<AccessResult> {
  const fail = (reason: string): AccessResult => ({ ok: false, reason });
  try {
    if (!token) return fail("sem token");
    const parts = token.split(".");
    if (parts.length !== 3) return fail("token mal formado");
    const header = json(parts[0]);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return fail("algoritmo não aceite");
    const key = await keyFor(cfg.teamDomain, header.kid);
    if (!key) return fail("chave desconhecida");
    const okSig = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!okSig) return fail("assinatura inválida");
    const p = json(parts[1]);
    const sec = Math.floor(now / 1000);
    const leeway = 60;
    if (typeof p.exp !== "number" || p.exp + leeway < sec) return fail("token expirado");
    if (typeof p.nbf === "number" && p.nbf - leeway > sec) return fail("token ainda não válido");
    if (p.iss !== `https://${cfg.teamDomain}`) return fail("emissor errado");
    const aud = Array.isArray(p.aud) ? p.aud : [p.aud];
    if (!aud.includes(cfg.aud)) return fail("destino errado");
    const email = typeof p.email === "string" ? p.email.trim().toLowerCase() : "";
    if (!email) return fail("sem email");
    if (!cfg.emails.includes(email)) return fail("email não permitido");
    return { ok: true, identity: { email, sub: String(p.sub ?? ""), exp: p.exp } };
  } catch (e) {
    return fail(`erro a validar (${(e as { message?: string } | null)?.message ?? "desconhecido"})`);
  }
}

/** O Cloudflare acrescenta o token a cada pedido no cabeçalho `Cf-Access-Jwt-Assertion`. Só se aceita esse (não o cookie). */
export function accessTokenFrom(headers: { get(name: string): string | null | undefined } | Record<string, string | string[] | undefined>): string | null {
  const v = "get" in headers && typeof headers.get === "function" ? headers.get("cf-access-jwt-assertion") : (headers as Record<string, string | string[] | undefined>)["cf-access-jwt-assertion"];
  const t = Array.isArray(v) ? v[0] : v;
  return typeof t === "string" && t.trim() ? t.trim() : null;
}
