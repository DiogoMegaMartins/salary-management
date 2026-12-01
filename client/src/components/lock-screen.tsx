import { useEffect, useRef, useState } from "react";
import { Lock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/layout";
import { API_BASE } from "@/lib/app";
import { setAccessCode, restoreAccessCode, clearAccessCode } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { hasOffline, unlockOffline } from "@/lib/offline";
import { ACCESS_LOGOUT_URL, accessSessionEnded, announceAccessEnded, getAccessSession, goToLogin, setAccessSession } from "@/lib/access-session";

type Status = "a-verificar" | "livre" | "bloqueado" | "sessao" | "negado" | "conta";

export function AccessGate({ children }: { children: React.ReactNode }) {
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
      .then((r) => { if (!r.ok) throw new Error("Servidor indisponível."); return r.json(); })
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
              ? temCopia ? "Sem ligação. Usa o código da cópia offline deste dispositivo." : "Sem ligação e sem cópia offline preparada. Liga-te à internet para entrar."
              : temCopia ? "O servidor não respondeu como esperado. Usa o código da cópia offline deste dispositivo." : "O servidor não respondeu como esperado (a tua ligação está bem). Tenta de novo daqui a um minuto.",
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
        if (!await unlockOffline(code.trim())) { setError("Código incorreto ou cópia offline indisponível."); return; }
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
        setError("Código incorreto. Tenta outra vez.");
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
      setError("Não foi possível validar o código.");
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
            <div className="text-sm font-semibold leading-tight">Personal Salary Management</div>
          </div>
          <div className="rounded-lg border border-border bg-card p-6" role="status" data-testid={negado ? "access-denied" : "access-ended"}>
            <div className="mb-5 flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10"><Lock className="h-4 w-4 text-primary" /></div>
              <div>
                <h1 className="text-base font-semibold">{negado ? "Esta conta não tem acesso" : "A tua sessão terminou"}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {negado
                    ? "Entraste com uma conta que não está autorizada a usar esta aplicação. Entra com a conta certa."
                    : "Entra de novo com a tua conta para ver os teus dados. Os dados continuam guardados."}
                </p>
              </div>
            </div>
            <Button className="w-full" onClick={() => (negado ? window.location.assign(ACCESS_LOGOUT_URL) : goToLogin())} data-testid="button-access-login">
              {negado ? "Entrar com outra conta" : "Entrar com a conta"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2.5">
          <Logo className="h-7 w-7 text-primary" />
          <div className="leading-tight">
            <div className="text-sm font-semibold">Personal Salary Management</div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6">
          <div className="mb-5 flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
              <Lock className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h1 className="text-base font-semibold">Espaço privado</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Introduz o código de acesso para ver os teus dados.
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-3">
            <Input
              ref={inputRef}
              type="password"
              inputMode="text"
              autoComplete="new-password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Código de acesso"
              className="tnum tracking-widest"
              data-testid="input-access-code"
            />
            {error && (
              <p className="text-sm text-destructive" data-testid="text-access-error">
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={busy || !code.trim()}
              data-testid="button-unlock"
            >
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Entrar
            </Button>
          </form>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          A cópia offline é cifrada com o teu código. Sincroniza e remove a cópia local antes de alterar o código em Segurança.
        </p>
      </div>
    </div>
  );
}

/** Entrada com email e palavra-passe. Quem se esqueceu repõe a palavra-passe com o código de emergência do Cloudflare. */
function AccountLogin({ onDone, canReset }: { onDone: (expiresAt: number) => void; canReset: boolean }) {
  const [mode, setMode] = useState<"entrar" | "repor">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emergency, setEmergency] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  useEffect(() => emailRef.current?.focus(), [mode]);

  const post = async (path: string, body: unknown) => {
    const res = await fetch(`${API_BASE}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    let j: any = {};
    try { j = await res.json(); } catch { /* sem corpo */ }
    return { ok: res.ok, status: res.status, message: j?.message as string | undefined };
  };
  const entrar = async () => {
    const r = await post("/api/auth/login", { email, password });
    if (!r.ok) {
      setError(r.status === 429 ? "Demasiadas tentativas. Espera uns minutos e tenta de novo." : r.message ?? "Não foi possível entrar.");
      setPassword("");
      return;
    }
    const st = await (await fetch(`${API_BASE}/api/auth/status`)).json().catch(() => null);
    onDone(Number(st?.accounts?.expiresAt) || Date.now() + 24 * 3600 * 1000);
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !email.trim() || !password) return;
    setBusy(true); setError(""); setInfo("");
    try {
      if (mode === "entrar") await entrar();
      else {
        const r = await post("/api/auth/reset", { email, password, resetCode: emergency });
        if (!r.ok) { setError(r.message ?? "Não foi possível repor a palavra-passe."); return; }
        setInfo("Palavra-passe reposta. Entra com ela."); setMode("entrar"); setPassword(""); setEmergency("");
      }
    } catch {
      setError("Não foi possível ligar ao servidor. Verifica a ligação.");
    } finally {
      setBusy(false);
    }
  }
  const repor = mode === "repor";
  return (
    <div className="flex h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2.5">
          <Logo className="h-7 w-7 text-primary" />
          <div className="text-sm font-semibold leading-tight">Personal Salary Management</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-6">
          <div className="mb-5 flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10"><Lock className="h-4 w-4 text-primary" /></div>
            <div>
              <h1 className="text-base font-semibold">{repor ? "Repor a palavra-passe" : "Entrar"}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {repor ? "Usa o código de emergência que guardaste no Cloudflare e escolhe uma palavra-passe nova." : "Entra com o teu email e a tua palavra-passe para ver os teus dados."}
              </p>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <Input ref={emailRef} type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" data-testid="input-account-email" />
            <Input type="password" autoComplete={repor ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={repor ? "Palavra-passe nova (12 ou mais caracteres)" : "Palavra-passe"} aria-label={repor ? "Palavra-passe nova" : "Palavra-passe"} data-testid="input-account-password" />
            {repor && <Input type="password" autoComplete="off" value={emergency} onChange={(e) => setEmergency(e.target.value)} placeholder="Código de emergência" aria-label="Código de emergência" data-testid="input-account-reset" />}
            {info && <p className="text-sm text-success" role="status" data-testid="text-account-info">{info}</p>}
            {error && <p className="text-sm text-destructive" role="alert" data-testid="text-account-error">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy || !email.trim() || !password || (repor && !emergency)} data-testid="button-account-login">
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {repor ? "Repor palavra-passe" : "Entrar"}
            </Button>
          </form>
          {(canReset || repor) && (
            <button type="button" className="mt-4 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => { setMode(repor ? "entrar" : "repor"); setError(""); setInfo(""); }} data-testid="button-account-switch">
              {repor ? "Voltar a entrar" : "Esqueci-me da palavra-passe"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
