import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useConfirm } from "@/components/confirm";
import { lockOffline } from "@/lib/offline";
import { ACCESS_LOGOUT_URL } from "@/lib/access-session";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";
import { useToast } from "@/hooks/use-toast";

/** Termina a sessão: esquece o código guardado neste separador e volta ao ecrã do código (com confirmação). */
function endSession() {
  lockOffline();
  window.dispatchEvent(new Event("sm:locked"));
}

/**
 * Botão "Terminar sessão". Só aparece quando a aplicação tem código de acesso: sem código não há sessão
 * para terminar. Pede confirmação antes de sair.
 */
export function LogoutButton({ className, onDone }: { className?: string; onDone?: () => void }) {
  const status = useQuery<{ enabled: boolean; access?: { signedIn?: boolean }; accounts?: { signedIn?: boolean } }>({ queryKey: ["/api/auth/status"], staleTime: 5 * 60_000 });
  const { t } = useT();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const conta = status.data?.access?.signedIn;
  const contaApp = status.data?.accounts?.signedIn; // entrou com email e palavra-passe
  if (!status.data?.enabled && !conta && !contaApp) return null;
  if (contaApp) {
    return (
      <>
        {dialog}
        <button
          type="button" data-testid="button-logout"
          className={cn("flex items-center gap-3 rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground", className)}
          onClick={() =>
            ask(t("logout.pergunta"), t("logout.contaEmail")).then(async (ok) => {
              if (!ok) return;
              onDone?.();
              lockOffline();
              try {
                const res = await fetch("/api/auth/logout", { method: "POST", headers: { "x-sm-client": "1" } });
                if (!res.ok) throw new Error(String(res.status));
              } catch {
                // sem confirmação do servidor a sessão pode continuar aberta: avisa em vez de fingir que saiu
                toast({ title: t("logout.falhou"), variant: "destructive" });
                return;
              }
              window.location.reload();
            })
          }
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {t("logout.terminar")}
        </button>
      </>
    );
  }
  if (conta) {
    return (
      <>
        {dialog}
        <button
          type="button" data-testid="button-logout"
          className={cn("flex items-center gap-3 rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground", className)}
          onClick={() =>
            ask(t("logout.pergunta"), t("logout.contaAccess")).then((ok) => {
              if (!ok) return;
              onDone?.();
              lockOffline();
              window.location.assign(ACCESS_LOGOUT_URL);
            })
          }
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {t("logout.terminar")}
        </button>
      </>
    );
  }
  return (
    <>
      {dialog}
      <button
        type="button"
        data-testid="button-logout"
        className={cn("flex items-center gap-3 rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground", className)}
        onClick={() =>
          ask(t("logout.pergunta"), t("logout.codigo")).then((ok) => {
            if (!ok) return;
            onDone?.();
            endSession();
          })
        }
      >
        <LogOut className="h-4 w-4 shrink-0" />
        {t("logout.terminar")}
      </button>
    </>
  );
}
