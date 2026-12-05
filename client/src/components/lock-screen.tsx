import { useEffect, useRef, useState } from "react";
import { tr } from "@/i18n/core";
import { Lock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout";
import { LoginShell, PasswordField, LoginAlert } from "@/components/login-shell";
import { validateLogin } from "@/lib/login-tour";
import { useT, tNow, type TKey } from "@/i18n";
import { API_BASE } from "@/lib/app";
import { setAccessCode, restoreAccessCode, clearAccessCode } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { hasOffline, unlockOffline } from "@/lib/offline";
import { ACCESS_LOGOUT_URL, accessSessionEnded, announceAccessEnded, getAccessSession, goToLogin, setAccessSession } from "@/lib/access-session";

type Status = "a-verificar" | "livre" | "bloqueado" | "sessao" | "negado" | "conta";

export function AccessGate({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const [status, setStatus] = useState<Status>("a-verificar");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [accountsInfo, setAccountsInfo] = useState<{ reset: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/auth/status`)
      .then((r) => { if (!r.ok) throw new Error("server"); return r.json(); })
      .then(async (d) => {
        if (!alive) return;
        // login por conta (Cloudflare Access): o Cloudflare já tratou do login; aqui só se vê o resultado
        setAccessSession(d?.access?.signedIn ? { expiresAt: Number(d.access.expiresAt) || 0 } : d?.accounts?.signedIn ? { expiresAt: Number(d.accounts.expiresAt) || 0, kind: "conta" } : null);
        setAccountsInfo(d?.accounts ? { reset: !!d.accounts.reset } : null);
        // contas com email e palavra-passe: é preciso entrar com elas (o código deixa de servir)
        if (d?.accounts?.login && !d.accounts.signedIn && !d?.access?.signedIn) return setStatus("conta");
        if (d?.access?.denied) return setStatus("negado");
        if (d?.access?.needLogin) return setStatus("sessao");
        if (!d?.enabled) return setStatus("livre");
        // tenta retomar a sessão guardada (validada no servidor antes de mostrar dados)
        const saved = restoreAccessCode();
        if (saved) {
          try {
            const r = await fetch(`${API_BASE}/api/auth`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: saved }),
            });
            if (r.ok) {
              if (await hasOffline()) await unlockOffline(saved);
              return alive && setStatus("livre");
            }
          } catch {
            /* sem rede: pede o código */
          }
          clearAccessCode();
        }
        if (alive) setStatus("bloqueado");
      })
      .catch(async (err) => {
        if (!alive) return;
        // falha de rede (fetch rejeita com TypeError) é diferente de o servidor responder com erro
        const rede = err instanceof TypeError;
        setOffline(true);
        const saved = restoreAccessCode();
        if (saved && await unlockOffline(saved)) { if (alive) setStatus("livre"); return; }
        if (alive) {
          setStatus("bloqueado");
          const temCopia = await hasOffline();
          setError(
            rede
              ? temCopia ? tNow("lock.erro.semLigacaoCopia") : tNow("lock.erro.semLigacaoSemCopia")
              : temCopia ? tNow("lock.erro.servidorCopia") : tNow("lock.erro.servidor"),
          );
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  // a sessão com email e palavra-passe acabou (um pedido foi recusado): volta ao ecrã de entrada
  useEffect(() => {
    const onNeeded = () => { queryClient.clear(); setAccessSession(null); setStatus((s) => (s === "livre" ? "conta" : s)); };
    window.addEventListener("sm:login-needed", onNeeded);
    return () => window.removeEventListener("sm:login-needed", onNeeded);
  }, []);

  // sessão por conta terminada: avisada por um pedido recusado, ou descoberta ao voltar ao separador depois de expirar
  useEffect(() => {
    const onEnded = () => { queryClient.clear(); setAccessSession(null); setStatus((s) => (s === "negado" ? s : "sessao")); };
    const onVisible = () => {
      const a = getAccessSession();
      if (document.visibilityState === "visible" && a && a.expiresAt && Date.now() > a.expiresAt) void accessSessionEnded().then((fim) => { if (fim) announceAccessEnded(); });
    };
    window.addEventListener("sm:access-ended", onEnded);
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.removeEventListener("sm:access-ended", onEnded); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  useEffect(() => {
    const onLock = () => {
      clearAccessCode();
      queryClient.clear();
      setCode("");
      setError("");
      setStatus("bloqueado");
    };
    window.addEventListener("sm:locked", onLock);
    return () => window.removeEventListener("sm:locked", onLock);
  }, []);

  useEffect(() => {
    if (status === "bloqueado") inputRef.current?.focus();
  }, [status]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      if (offline || !navigator.onLine) {
        if (!await unlockOffline(code.trim())) { setError(t("lock.codigo.erroOffline")); return; }
        setAccessCode(code.trim());
        setCode("");
        queryClient.invalidateQueries();
        setStatus("livre");
        return;
      }
      const res = await fetch(`${API_BASE}/api/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      if (!res.ok) {
        setError(t("lock.codigo.erro"));
        setCode("");
        inputRef.current?.focus();
        return;
      }
      setAccessCode(code.trim());
      if (await hasOffline()) await unlockOffline(code.trim());
      setCode("");
      queryClient.invalidateQueries();
      setStatus("livre");
    } catch {
      setError(t("lock.codigo.erroValidar"));
    } finally {
      setBusy(false);
    }
  }

  if (status === "livre") return <>{children}</>;

  if (status === "a-verificar") {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (status === "conta") {
    return <AccountLogin canReset={!!accountsInfo?.reset} onDone={(expiresAt) => { setAccessSession({ expiresAt, kind: "conta" }); queryClient.invalidateQueries(); setStatus("livre"); }} />;
  }

  if (status === "sessao" || status === "negado") {
    const negado = status === "negado";
    return (
      <div className="flex h-screen items-center justify-center bg-background px-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5">
            <Logo className="h-7 w-7 text-primary" />
            <div className="text-sm font-semibold leading-tight">{tr("lock_screen.personal_salary_management")}</div>
          </div>
          <div className="rounded-lg border border-border bg-card p-6" role="status" data-testid={negado ? "access-denied" : "access-ended"}>
            <div className="mb-5 flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10"><Lock className="h-4 w-4 text-primary" /></div>
              <div>
                <h1 className="text-base font-semibold">{negado ? t("lock.negado.titulo") : t("lock.sessao.titulo")}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {negado ? t("lock.negado.texto") : t("lock.sessao.texto")}
                </p>
              </div>
            </div>
            <Button className="w-full" onClick={() => (negado ? window.location.assign(ACCESS_LOGOUT_URL) : goToLogin())} data-testid="button-access-login">
              {negado ? t("lock.negado.botao") : t("lock.sessao.botao")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <LoginShell note={t("lock.codigo.nota")}>
      <h1>{t("lock.codigo.titulo")}</h1>
      <p className="lg-lead">{t("lock.codigo.texto")}</p>
      <form onSubmit={submit} noValidate>
        {error && <LoginAlert testId="text-access-error">{error}</LoginAlert>}
        <PasswordField id="access-code" label={t("lock.codigo.label")} value={code} onChange={setCode} autoComplete="new-password" placeholder={t("lock.codigo.label")} testId="input-access-code" eyeTestId="button-access-eye" inputRef={inputRef} />
        <button type="submit" className="lg-btn" disabled={busy || !code.trim()} data-testid="button-unlock">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t("lock.entrar")}
        </button>
      </form>
    </LoginShell>
  );
}

/** Entrada com email e palavra-passe. Quem se esqueceu repõe a palavra-passe com o código de emergência do Cloudflare. */
function AccountLogin({ onDone, canReset }: { onDone: (expiresAt: number) => void; canReset: boolean }) {
  const { t } = useT();
  const [mode, setMode] = useState<"entrar" | "repor">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emergency, setEmergency] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [fields, setFields] = useState<{ email?: TKey; password?: TKey }>({});
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);
  useEffect(() => emailRef.current?.focus(), [mode]);

  const post = async (path: string, body: unknown) => {
    const res = await fetch(`${API_BASE}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    let j: { message?: string } = {};
    try { j = await res.json(); } catch { /* sem corpo */ }
    return { ok: res.ok, status: res.status, message: j?.message as string | undefined };
  };
  const entrar = async () => {
    const r = await post("/api/auth/login", { email, password });
    if (!r.ok) {
      setError(r.status === 429 ? t("login.erro.demasiadas") : r.message ?? t("login.erro.entrar"));
      setPassword("");
      setShake((n) => n + 1);
      return;
    }
    const st = await (await fetch(`${API_BASE}/api/auth/status`)).json().catch(() => null);
    onDone(Number(st?.accounts?.expiresAt) || Date.now() + 24 * 3600 * 1000);
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setInfo("");
    const repor = mode === "repor";
    const v: { email?: TKey; password?: TKey } = validateLogin(email, password);
    if (repor && !v.password && password.length < 12) v.password = "login.erro.doze";
    if (repor && !emergency) setError(t("login.erro.emergencia"));
    setFields(v);
    if (v.email || v.password || (repor && !emergency)) { if (v.email) emailRef.current?.focus(); return; }
    setBusy(true);
    try {
      if (!repor) await entrar();
      else {
        const r = await post("/api/auth/reset", { email, password, resetCode: emergency });
        if (!r.ok) { setError(r.message ?? t("login.erro.repor")); return; }
        setInfo(t("login.info.reposta")); setMode("entrar"); setPassword(""); setEmergency("");
      }
    } catch {
      setError(t("login.erro.rede"));
    } finally {
      setBusy(false);
    }
  }
  const repor = mode === "repor";
  return (
    <LoginShell>
      <div key={mode + shake} className={shake ? "lg-shake" : undefined}>
        <h1>{repor ? t("login.reset.titulo") : t("login.titulo")}</h1>
        <p className="lg-lead">{repor ? t("login.reset.lead") : t("login.lead")}</p>
        <form onSubmit={submit} noValidate>
          {info && <LoginAlert info testId="text-account-info">{info}</LoginAlert>}
          {error && <LoginAlert testId="text-account-error">{error}</LoginAlert>}
          <div className="lg-fld">
            <div className="lg-lab"><label htmlFor="lg-email">{t("login.email")}</label></div>
            <div className={`lg-box${fields.email ? " bad" : ""}`}>
              <input ref={emailRef} id="lg-email" type="email" inputMode="email" autoComplete="username" autoCapitalize="off" spellCheck={false} value={email} placeholder={t("login.email.placeholder")}
                onChange={(e) => { setEmail(e.target.value); setFields((f) => ({ ...f, email: undefined })); }} aria-describedby="lg-email-m" aria-invalid={!!fields.email} data-testid="input-account-email" />
            </div>
            <div id="lg-email-m" className="lg-msg err" role="alert">{fields.email ? t(fields.email) : ""}</div>
          </div>
          <PasswordField id="lg-pw" label={repor ? t("login.senha.nova") : t("login.senha")} value={password} onChange={(v) => { setPassword(v); setFields((f) => ({ ...f, password: undefined })); }}
            autoComplete={repor ? "new-password" : "current-password"} placeholder={repor ? t("login.senha.placeholderNova") : t("login.senha.placeholder")} error={fields.password ? t(fields.password) : undefined} testId="input-account-password" eyeTestId="button-account-eye"
            aside={!repor && canReset ? <button type="button" className="lg-lnk" onClick={() => { setMode("repor"); setError(""); setInfo(""); setFields({}); }} data-testid="button-account-switch">{t("login.esqueci")}</button> : null} />
          {repor && <PasswordField id="lg-reset" label={t("login.emergencia")} value={emergency} onChange={setEmergency} autoComplete="off" testId="input-account-reset" eyeTestId="button-account-reset-eye" capsHint={false} />}
          <button type="submit" className="lg-btn" disabled={busy} data-testid="button-account-login">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {busy ? t("lock.entrando") : repor ? t("login.repor") : t("lock.entrar")}
          </button>
        </form>
        {repor && <button type="button" className="lg-lnk" style={{ marginTop: 14 }} onClick={() => { setMode("entrar"); setError(""); setInfo(""); setFields({}); }} data-testid="button-account-switch">{t("login.voltar")}</button>}
      </div>
    </LoginShell>
  );
}
