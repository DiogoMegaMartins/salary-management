import express from "express";
import type { Express } from "express";
import { storage } from "./storage";
import { accessConfig, accessMisconfigured, accessTokenFrom, verifyAccessToken, type AccessIdentity } from "./cf-access";
import { accountCount, sessionAccount, sessionTokenFrom } from "./accounts";
import { withUserData } from "./db";
import { authLimiter, globalLimiter, GLOBAL_KEY, ipKey, verifyCodeAsync, secretCode, isInternalRequest } from "./access";

/**
 * Configuração base partilhada pelo servidor e pelos testes: proxy, cabeçalhos, limites de corpo
 * e proteção CSRF (os pedidos que alteram dados exigem o cabeçalho `x-sm-client`, que um
 * formulário de outro site não consegue enviar sem pré-verificação CORS, que não está ativa).
 */
/**
 * Estado do login por conta (Cloudflare Access) de um pedido:
 *  - "desligado": o Access não está configurado, vale só o código de acesso (como antes);
 *  - "ok": o token do Cloudflare é válido e o email é o permitido;
 *  - "negado": veio um token mas não vale (assinatura, validade, destino ou email errados);
 *  - "sem-token": o Access está configurado e o pedido não trouxe token.
 */
export type AccessState = { state: "desligado" | "sem-token" | "negado" | "ok"; required: boolean; identity?: AccessIdentity };
export async function accessState(req: { headers: Record<string, string | string[] | undefined> }): Promise<AccessState> {
  const cfg = accessConfig();
  if (!cfg) return { state: "desligado", required: false };
  const token = accessTokenFrom(req.headers);
  if (!token) return { state: "sem-token", required: cfg.required };
  const r = await verifyAccessToken(token, cfg);
  if (r.ok) return { state: "ok", required: cfg.required, identity: r.identity };
  console.warn(`Cloudflare Access: token recusado (${r.reason}).`);
  return { state: "negado", required: cfg.required };
}

/** Rotas de entrada: não há sessão antes delas, por isso passam sem sessão nem cabeçalho anti-CSRF (a sessão é SameSite=Strict). */
const PUBLIC_AUTH = new Set(["/auth/login", "/auth/reset"]);

/** Rotas que tratam das contas: usam sempre a base principal, nunca a de uma pessoa. */
const isAccountPath = (p: string) => p === "/auth" || p.startsWith("/auth/") || p === "/account" || p.startsWith("/account/") || p === "/users" || p.startsWith("/users/");

/**
 * No Worker, cada pessoa tem o seu Durable Object. Quem encaminha (o Worker, que já validou a sessão) indica a conta no
 * cabeçalho `x-sm-conta`, e apaga sempre qualquer valor vindo de fora. Só se aceita no Worker: no servidor Node o
 * cabeçalho não vale nada, por isso ninguém o pode usar para entrar como outra pessoa.
 */
export function delegatedAccount(headers: Record<string, string | string[] | undefined>) {
  if (process.env.SM_WORKER !== "1") return null;
  const v = headers["x-sm-conta"];
  return typeof v === "string" && /^\d{1,9}$/.test(v) ? { id: Number(v), email: "", role: "user", expiresAt: 0 } : null;
}

export function installBase(app: Express) {
  // Só se confia em X-Forwarded-For com TRUST_PROXY (ex.: TRUST_PROXY=1 atrás do proxy de uma plataforma).
  // Por omissão não: sem proxy à frente, qualquer pessoa podia forjar o cabeçalho e fugir ao limite por IP.
  const tp = (process.env.TRUST_PROXY ?? "").trim();
  if (tp && tp !== "false") app.set("trust proxy", /^\d+$/.test(tp) ? Number(tp) : tp === "true" ? true : tp);

  // CSP só em produção (o Vite em desenvolvimento usa scripts inline e WebSocket). Sem frame-ancestors:
  // a pré-visualização da plataforma mostra a app dentro de uma moldura. Estilos inline são usados pela interface.
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  const production = process.env.NODE_ENV === "production";
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    if (production) res.setHeader("Content-Security-Policy", csp);
    next();
  });

  // Código de acesso ANTES de ler corpos: um pedido sem código não faz o servidor descomprimir e
  // interpretar até 50 MB de JSON. Só por cabeçalho: o código nunca viaja em URLs (histórico/logs).
  app.use("/api", async (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      if (req.path === "/auth" || req.path === "/auth/status" || req.path === "/health" || PUBLIC_AUTH.has(req.path)) return next();
      // Worker: um segredo ACCESS_CODE curto não conta como código (secretCode devolve ""); em vez de deixar a app
      // aberta, recusa tudo até o segredo ser corrigido.
      if (process.env.ACCESS_CODE_FROM_SECRET === "1" && (process.env.ACCESS_CODE ?? "").trim() && !secretCode())
        return res.status(503).json({ ok: false, message: "O segredo ACCESS_CODE é demasiado curto (mínimo 8 caracteres). Corrige-o na Cloudflare." });
      if (isInternalRequest(req.headers["x-sm-interno"])) return next();
      const delegada = delegatedAccount(req.headers);
      if (delegada) { (req as any).account = delegada; return next(); }
      // Login por conta (Cloudflare Access). Meio configurado é erro: melhor recusar do que deixar passar.
      if (accessMisconfigured())
        return res.status(503).json({ ok: false, message: "O login por conta está mal configurado: faltam variáveis CF_ACCESS_TEAM_DOMAIN, CF_ACCESS_AUD ou CF_ACCESS_EMAILS." });
      const acc = await accessState(req);
      if (acc.state === "ok") return next();
      if (acc.state === "negado") return res.status(401).json({ ok: false, access: "negado", message: "Esta conta não tem permissão para entrar." });
      if (acc.state === "sem-token" && acc.required) return res.status(401).json({ ok: false, access: "sessao", message: "Entra com a tua conta para continuar." });
      // Contas com email e palavra-passe: uma sessão válida entra. Havendo contas, o código de acesso deixa de servir.
      const conta = sessionAccount(sessionTokenFrom(req.headers));
      if (conta) { (req as any).account = conta; return next(); }
      if (accountCount() > 0) return res.status(401).json({ ok: false, login: "conta", message: "Entra com o teu email e palavra-passe." });
      // sem token e sem obrigação: segue o código de acesso (alternativa de emergência)
      const code = storage.getAccessCode().trim();
      if (!code) return next();
      const given = String(req.headers["x-codigo-acesso"] ?? "").trim();
      if (given) {
        // O limite vem ANTES de olhar para o código: um IP bloqueado leva 429 mesmo com o código certo. Se o certo
        // passasse, «429 ou 200» dizia a quem está bloqueado se acertou, e os palpites não custavam nada.
        const ip = ipKey(req.ip);
        const wait = Math.max(authLimiter.retryAfterSeconds(ip), globalLimiter.retryAfterSeconds(GLOBAL_KEY));
        if (wait) {
          res.setHeader("Retry-After", String(wait));
          return res.status(429).json({ ok: false, message: "Demasiadas tentativas. Tenta novamente dentro de alguns minutos." });
        }
        if (await verifyCodeAsync(code, given)) return next();
        authLimiter.fail(ip);
        globalLimiter.fail(GLOBAL_KEY);
      }
      res.status(401).json({ message: "Código de acesso inválido." });
    } catch (e) {
      next(e);
    }
  });

  // Importações de backup/CSV e sincronização offline precisam de corpos grandes; o resto não.
  // Sem `inflate`: a app não comprime pedidos, e descomprimir é a forma barata de inflar memória.
  app.use("/api/import", express.json({ limit: "50mb", inflate: false }));
  app.use("/api/offline", express.json({ limit: "10mb", inflate: false }));
  app.use(express.json({ limit: "1mb" }));

  app.use("/api", (req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS" || req.path === "/auth" || PUBLIC_AUTH.has(req.path)) return next();
    if (req.get("x-sm-client") === "1") return next();
    res.status(403).json({ message: "Pedido recusado: cabeçalho de cliente em falta." });
  });

  // Cada pessoa vê só os seus dados: a partir daqui o pedido usa a base dela (no Worker já chega ao objeto dela).
  // Depois dos corpos lidos: o contexto perde-se se for aberto antes de o corpo chegar.
  app.use("/api", (req, _res, next) => {
    const a = (req as any).account as { id: number; role: string } | undefined;
    if (process.env.SM_WORKER === "1" || !a || a.role === "owner" || isAccountPath(req.path)) return next();
    withUserData(a.id, next);
  });
}
