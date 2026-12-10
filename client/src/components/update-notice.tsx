import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { APP_VERSION } from "@shared/version";
import type { AppInfo } from "@/lib/api-types";

/**
 * Avisa quando o servidor já tem uma versão mais nova do que a que esta janela carregou (por exemplo, depois de um deploy com a app aberta
 * ou guardada no ecrã inicial). A app não se atualiza sozinha: o botão recarrega a página para ir buscar a versão nova.
 */
export function UpdateNotice() {
  const q = useQuery<AppInfo>({ queryKey: ["/api/app-info"], staleTime: 5 * 60_000, refetchOnWindowFocus: true, retry: false });
  const server = q.data?.version;
  if (!server || server === APP_VERSION) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs" data-testid="update-notice">
      <span className="min-w-0 flex-1">{tr("update_notice.texto", { nova: server, atual: APP_VERSION })}</span>
      <Button size="sm" className="h-8 gap-1.5" onClick={() => window.location.reload()} data-testid="button-update-app">
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />{tr("update_notice.atualizar")}
      </Button>
    </div>
  );
}
