import { useState } from "react";
import { tr } from "@/i18n/core";
import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SectionCard } from "@/components/kpi";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { errMsg } from "@/components/catalogs";

type Status = { enabled: boolean; accounts?: { signedIn?: boolean }; setup?: { reset?: boolean } };
const MIN = 12;

/**
 * Conta de acesso (email e palavra-passe). Enquanto não existe, cria-se aqui, já dentro pelo código de acesso; depois
 * disso o código deixa de entrar e só a conta serve. Com a conta criada, aqui muda-se a palavra-passe.
 */
export function AccountCard() {
  const { toast } = useToast();
  const status = useQuery<Status>({ queryKey: ["/api/auth/status"], staleTime: 0 });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const hasAccount = !!status.data?.accounts;
  const signedIn = !!status.data?.accounts?.signedIn;
  const resetReady = !!status.data?.setup?.reset;

  const check = (pw: string) => {
    if (pw.length < MIN) return `A palavra-passe precisa de pelo menos ${MIN} caracteres.`;
    if (pw !== again) return "As duas palavras-passe não são iguais.";
    return "";
  };
  const run = async (path: string, body: unknown, done: string, reload: boolean) => {
    setBusy(true);
    setError("");
    try {
      await apiRequest("POST", path, body);
      toast({ title: done });
      setPassword(""); setAgain(""); setCurrent("");
      if (reload) window.setTimeout(() => window.location.reload(), 400);
      else status.refetch();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const p = check(password);
    if (!email.trim()) return setError(tr("login.val.emailVazio"));
    if (p) return setError(p);
    void run("/api/account", { email, password }, "Conta criada. A partir de agora entras com o email e a palavra-passe.", true);
  };
  const change = (e: React.FormEvent) => {
    e.preventDefault();
    const p = check(password);
    if (!current) return setError(tr("account_card.indica_a_palavra_passe_atual"));
    if (p) return setError(p);
    void run("/api/account/password", { current, next: password }, "Palavra-passe alterada. As outras sessões foram fechadas.", false);
  };

  return (
    <SectionCard title={tr("account_card.conta_de_acesso")} description={tr("account_card.entrar_com_email_e_palavra_passe_em_ve")}>
      <div className="space-y-4" data-testid="account-card">
        <div className="flex items-start gap-3 rounded-md border border-border bg-muted/40 p-3">
          <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-xs leading-relaxed text-muted-foreground" data-testid="text-account-state">
            {hasAccount
              ? signedIn
                ? tr("account_card.entras_com_a_tua_conta_a_sessao_dura_2")
                : tr("account_card.a_conta_existe_mas_nao_estas_a_entrar_")
              : tr("account_card.ainda_nao_ha_conta_quando_a_criares_o_")}
          </p>
        </div>

        {!hasAccount && !resetReady && status.data && (
          <p className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs leading-relaxed" role="note" data-testid="text-account-needs-reset">
            {tr("account_card.antes_de_criares_a_conta_define_no_clo")} <b>{tr("account_card.account_reset_code")}</b> {tr("account_card.workers_amp_pages_o_teu_worker_setting")}
          </p>
        )}

        {!hasAccount && (
          <form onSubmit={create} className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="conta-email">{tr("account_card.email")}</Label><Input id="conta-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-new-email" /></div>
            <div className="space-y-1.5"><Label htmlFor="conta-pw">{tr("account_card.palavra_passe_12_ou_mais_caracteres")}</Label><Input id="conta-pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-new-password" /></div>
            <div className="space-y-1.5"><Label htmlFor="conta-pw2">{tr("account_card.repete_a_palavra_passe")}</Label><Input id="conta-pw2" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} data-testid="input-new-password-again" /></div>
            {error && <p className="text-sm text-destructive" role="alert" data-testid="text-account-form-error">{error}</p>}
            <Button type="submit" disabled={busy || !resetReady} data-testid="button-create-account">{tr("account_card.criar_a_conta")}</Button>
          </form>
        )}

        {hasAccount && signedIn && (
          <form onSubmit={change} className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="conta-atual">{tr("account_card.palavra_passe_atual")}</Label><Input id="conta-atual" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} data-testid="input-current-password" /></div>
            <div className="space-y-1.5"><Label htmlFor="conta-nova">{tr("account_card.palavra_passe_nova_12_ou_mais_caracter")}</Label><Input id="conta-nova" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-next-password" /></div>
            <div className="space-y-1.5"><Label htmlFor="conta-nova2">{tr("account_card.repete_a_palavra_passe_nova")}</Label><Input id="conta-nova2" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} data-testid="input-next-password-again" /></div>
            {error && <p className="text-sm text-destructive" role="alert" data-testid="text-account-form-error">{error}</p>}
            <Button type="submit" disabled={busy} data-testid="button-change-password">{tr("account_card.mudar_a_palavra_passe")}</Button>
          </form>
        )}
      </div>
    </SectionCard>
  );
}
