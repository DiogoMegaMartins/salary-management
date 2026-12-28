import { useState } from "react";
import { AlertTriangle, Bell, X } from "lucide-react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Um aviso do Início. A `key` identifica o conteúdo: um aviso fechado volta quando a chave muda. */
export interface Aviso {
  key: string;
  testId: string;
  tom: "aviso" | "erro";
  texto: string;
  acao?: { rotulo: string; fazer: () => void };
}

const STORE = "sm.avisos.fechados";
const lerFechados = (): string[] => {
  try { return JSON.parse(localStorage.getItem(STORE) ?? "[]"); } catch { return []; }
};

/** Tira os avisos já fechados neste aparelho. */
export function useAvisos(todos: Aviso[]) {
  const [fechados, setFechados] = useState(lerFechados);
  const guardar = (keys: string[]) => {
    const novos = [...fechados, ...keys].slice(-50);
    setFechados(novos);
    try { localStorage.setItem(STORE, JSON.stringify(novos)); } catch { /* sem armazenamento: fecha só até sair */ }
  };
  const visiveis = todos.filter((a) => !fechados.includes(a.key));
  return { visiveis, fechar: (key: string) => guardar([key]), fecharTodos: () => guardar(visiveis.map((a) => a.key)) };
}

function Cartao({ aviso, fechar, onAcao }: { aviso: Aviso; fechar: (key: string) => void; onAcao?: () => void }) {
  const Icone = aviso.tom === "erro" ? AlertTriangle : Bell;
  return (
    <div className={cn("flex items-start gap-2 rounded-lg border py-2 pl-3 pr-1 text-sm", aviso.tom === "erro" ? "border-destructive/40 bg-destructive/10" : "border-warning/50 bg-warning/10")} data-testid={aviso.testId}>
      <Icone className={cn("mt-2 h-4 w-4 shrink-0", aviso.tom === "erro" && "text-destructive")} aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 py-1.5">
        <span className="min-w-0 flex-1 basis-48">{aviso.texto}</span>
        {aviso.acao && <Button size="sm" variant="outline" onClick={() => { onAcao?.(); aviso.acao!.fazer(); }}>{aviso.acao.rotulo}</Button>}
      </div>
      <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0 pointer-coarse:h-11 pointer-coarse:w-11" onClick={() => fechar(aviso.key)} aria-label={tr("avisos.fechar")} data-testid="button-close-aviso">
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

/** Quando há um só aviso, fica à vista no topo da página. */
export function AvisoUnico({ aviso, fechar }: { aviso: Aviso; fechar: (key: string) => void }) {
  return <div className="mb-4" data-testid="lembretes"><Cartao aviso={aviso} fechar={fechar} /></div>;
}

/** Com mais do que um, ficam num sino na faixa do topo, que abre por cima da página. */
export function SinoAvisos({ visiveis, fechar, fecharTodos }: ReturnType<typeof useAvisos>) {
  const [aberto, setAberto] = useState(false);
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="icon" className="relative h-10 w-10 rounded-full bg-card pointer-coarse:h-11 pointer-coarse:w-11" aria-label={tr("avisos.n", { n: visiveis.length })} data-testid="button-avisos">
          <Bell className="h-4 w-4" aria-hidden="true" />
          <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-destructive px-1 text-[11px] font-bold leading-4 text-destructive-foreground">{visiveis.length}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} className="max-h-[70dvh] w-[min(calc(100vw-1.5rem),26rem)] space-y-2 overflow-y-auto p-3" aria-label={tr("avisos.titulo")} data-testid="popup-avisos">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">{tr("avisos.titulo")} ({visiveis.length})</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => { setAberto(false); fecharTodos(); }} data-testid="button-close-all-avisos">{tr("avisos.fechar_todos")}</Button>
        </div>
        {visiveis.map((a) => <Cartao key={a.key} aviso={a} fechar={fechar} onAcao={() => setAberto(false)} />)}
      </PopoverContent>
    </Popover>
  );
}
