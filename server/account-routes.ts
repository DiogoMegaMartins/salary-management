import type { Express, Request, Response } from "express";
import { tr } from "@shared/i18n/core";
import { createHash, timingSafeEqual } from "node:crypto";
import { authLimiter, globalLimiter, GLOBAL_KEY, ipKey, makeLimiter } from "./access";
import {
  accountById, listAccounts, setActive,
  accountCount, checkLogin, clearSessionCookie, createAccount, createSession, endSession, normalizeEmail, passwordProblem,
  sessionCookie, sessionTokenFrom, setPassword, validEmail,
} from "./accounts";

/** Falhas por email, além das por IP: abranda quem tenta adivinhar a palavra-passe de uma conta a partir de vários sítios. */
const emailLimiter = makeLimiter(40, 15 * 60 * 1000, "conta");
/** Falhas por email vindas do MESMO endereço: bloqueia esse endereço depressa, sem trancar o dono a quem vem de outro sítio. */
const emailIpLimiter = makeLimiter(8, 15 * 60 * 1000, "conta-ip");

const secureCookie = (req: Request) => process.env.NODE_ENV === "production" || req.headers["x-forwarded-proto"] === "https";
const sha = (s: string) => createHash("sha256").update(s).digest();
const sameSecret = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));
const tooManyText = () => tr("srv_routes.demasiadas_tentativas_tenta_novamente_");

/** Segredo de emergência (só no Worker/ambiente): permite repor a palavra-passe sem email. Desligado se não existir. */
const resetSecret = () => {
  const s = (process.env.ACCOUNT_RESET_CODE ?? "").trim();
  return s.length >= 16 ? s : "";
};

function waitFor(ip: string, email?: string): number {
  return Math.max(
    authLimiter.retryAfterSeconds(ip),
    globalLimiter.retryAfterSeconds(GLOBAL_KEY),
    email ? emailLimiter.retryAfterSeconds(email) : 0,
    email ? emailIpLimiter.retryAfterSeconds(`${email}|${ip}`) : 0,
  );
}
function tooMany(res: Response, wait: number) {
  res.setHeader("Retry-After", String(wait));
  return res.status(429).json({ ok: false, message: tooManyText() });
}
const text = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : "");

/**
 * Rotas das contas. Entrar e repor são públicas (não há sessão ainda); criar a conta e mudar a palavra-passe exigem
 * já estar dentro (pelo código de acesso atual ou por uma sessão), por isso ninguém consegue criar contas de fora.
 */
export function registerAccountRoutes(app: Express) {
  app.post("/api/auth/login", async (req, res) => {
    const email = normalizeEmail(text(req.body?.email, 254));
    const password = text(req.body?.password, 400);
    const ip = ipKey(req.ip);
    const wait = waitFor(ip, email || undefined);
    if (wait) return tooMany(res, wait);
    const acc = email && password ? await checkLogin(email, password) : null;
    if (!acc) {
      authLimiter.fail(ip);
      globalLimiter.fail(GLOBAL_KEY);
      if (email) { emailLimiter.fail(email); emailIpLimiter.fail(`${email}|${ip}`); }
      return res.status(401).json({ ok: false, message: tr("srv_account_routes.email_ou_palavra_passe_incorretos") });
    }
    authLimiter.reset(ip);
    emailLimiter.reset(email);
    emailIpLimiter.reset(`${email}|${ip}`);
    const s = createSession(acc.id);
    res.setHeader("Set-Cookie", sessionCookie(s.token, s.maxAgeSeconds, secureCookie(req)));
    res.json({ ok: true });
  });

  app.post("/api/auth/logout", (req, res) => {
    endSession(sessionTokenFrom(req.headers));
    res.setHeader("Set-Cookie", clearSessionCookie(secureCookie(req)));
    res.json({ ok: true });
  });

  /** Reposição de emergência: o segredo `ACCOUNT_RESET_CODE` do Worker repõe (ou cria, se não há contas) a conta do dono. */
  app.post("/api/auth/reset", async (req, res) => {
    const secret = resetSecret();
    if (!secret) return res.status(404).json({ ok: false, message: tr("srv_account_routes.a_reposicao_de_emergencia_nao_esta_ati") });
    const ip = ipKey(req.ip);
    const wait = waitFor(ip);
    if (wait) return tooMany(res, wait);
    const email = normalizeEmail(text(req.body?.email, 254));
    const password = text(req.body?.password, 400);
    const code = text(req.body?.resetCode, 400);
    if (!code || !sameSecret(code, secret)) {
      authLimiter.fail(ip);
      globalLimiter.fail(GLOBAL_KEY);
      return res.status(401).json({ ok: false, message: tr("srv_account_routes.codigo_de_emergencia_incorreto") });
    }
    if (!validEmail(email)) return res.status(400).json({ ok: false, message: tr("srv_account_routes.indica_um_email_valido") });
    const problem = passwordProblem(password, email);
    if (problem) return res.status(400).json({ ok: false, message: problem });
    if (accountCount() === 0) await createAccount(email, password, "owner");
    else if (!(await setPassword(email, password))) return res.status(404).json({ ok: false, message: tr("srv_account_routes.esse_email_nao_e_o_de_nenhuma_conta") });
    authLimiter.reset(ip);
    res.json({ ok: true });
  });

  /** Cria a conta do dono (só enquanto não há nenhuma). Chega-se aqui já dentro, pelo código de acesso. */
  app.post("/api/account", async (req, res) => {
    if (accountCount() > 0) return res.status(409).json({ ok: false, message: tr("srv_account_routes.ja_existe_uma_conta") });
    // sem o segredo de emergência, esquecer a palavra-passe significaria ficar sem acesso: não se deixa criar a conta
    if (!resetSecret()) return res.status(409).json({ ok: false, message: tr("srv_account_routes.antes_de_criares_a_conta_define_o_segr") });
    const email = normalizeEmail(text(req.body?.email, 254));
    const password = text(req.body?.password, 400);
    if (!validEmail(email)) return res.status(400).json({ ok: false, message: tr("srv_account_routes.indica_um_email_valido") });
    const problem = passwordProblem(password, email);
    if (problem) return res.status(400).json({ ok: false, message: problem });
    await createAccount(email, password, "owner");
    // já fica com a sessão iniciada, para não ser deitado fora ao criar a conta
    const acc = await checkLogin(email, password);
    if (acc) {
      const s = createSession(acc.id);
      res.setHeader("Set-Cookie", sessionCookie(s.token, s.maxAgeSeconds, secureCookie(req)));
    }
    res.json({ ok: true });
  });

  /** Muda a palavra-passe (exige a atual). Fecha as outras sessões. */
  app.post("/api/account/password", async (req, res) => {
    const account = (req as any).account as { id: number; email: string } | undefined;
    if (!account) return res.status(409).json({ ok: false, message: tr("srv_account_routes.entra_com_a_tua_conta_para_mudar_a_pal") });
    const current = text(req.body?.current, 400);
    const next = text(req.body?.next, 400);
    const ip = ipKey(req.ip);
    const wait = waitFor(ip, account.email);
    if (wait) return tooMany(res, wait);
    if (!(await checkLogin(account.email, current))) {
      authLimiter.fail(ip);
      emailLimiter.fail(account.email);
      return res.status(401).json({ ok: false, message: tr("srv_account_routes.a_palavra_passe_atual_esta_incorreta") });
    }
    const problem = passwordProblem(next, account.email);
    if (problem) return res.status(400).json({ ok: false, message: problem });
    await setPassword(account.email, next);
    emailLimiter.reset(account.email);
    const s = createSession(account.id);
    res.setHeader("Set-Cookie", sessionCookie(s.token, s.maxAgeSeconds, secureCookie(req)));
    res.json({ ok: true });
  });

  /* ---- pessoas: só o dono (cada pessoa tem a sua base de dados, com os seus dados) ---- */
  const dono = (req: Request, res: Response) => {
    const a = (req as any).account as { id: number; role: string } | undefined;
    if (a?.role === "owner") return a;
    res.status(403).json({ ok: false, message: tr("srv_account_routes.so_o_dono_da_conta_gere_as_pessoas") });
    return null;
  };

  app.get("/api/users", (req, res) => {
    if (!dono(req, res)) return;
    res.json({ users: listAccounts() });
  });

  /** Cria a conta de outra pessoa, com uma palavra-passe inicial que o dono lhe dá (e ela muda depois). */
  app.post("/api/users", async (req, res) => {
    if (!dono(req, res)) return;
    const email = normalizeEmail(text(req.body?.email, 254));
    const password = text(req.body?.password, 400);
    if (!validEmail(email)) return res.status(400).json({ ok: false, message: tr("srv_account_routes.indica_um_email_valido") });
    const problem = passwordProblem(password, email);
    if (problem) return res.status(400).json({ ok: false, message: problem });
    await createAccount(email, password, "user");
    res.json({ ok: true });
  });

  app.post("/api/users/:id/active", (req, res) => {
    if (!dono(req, res)) return;
    const id = Number(req.params.id);
    const alvo = Number.isInteger(id) ? accountById(id) : undefined;
    if (!alvo) return res.status(404).json({ ok: false, message: tr("srv_account_routes.pessoa_nao_encontrada") });
    if (alvo.role === "owner") return res.status(400).json({ ok: false, message: tr("srv_account_routes.a_conta_do_dono_nao_se_desativa") });
    setActive(id, !!req.body?.active);
    res.json({ ok: true });
  });

  /** O dono define uma palavra-passe nova a outra pessoa (por exemplo, se ela se esqueceu). Fecha as sessões dela. */
  app.post("/api/users/:id/password", async (req, res) => {
    if (!dono(req, res)) return;
    const id = Number(req.params.id);
    const alvo = Number.isInteger(id) ? accountById(id) : undefined;
    if (!alvo) return res.status(404).json({ ok: false, message: tr("srv_account_routes.pessoa_nao_encontrada") });
    if (alvo.role === "owner") return res.status(400).json({ ok: false, message: tr("srv_account_routes.a_palavra_passe_do_dono_muda_se_em") });
    const password = text(req.body?.password, 400);
    const problem = passwordProblem(password, alvo.email);
    if (problem) return res.status(400).json({ ok: false, message: problem });
    await setPassword(alvo.email, password);
    res.json({ ok: true });
  });
}
