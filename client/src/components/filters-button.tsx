import { useState } from "react";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type ActiveFilter = { key: string; label: string; clear: () => void };

/** O botão «Filtros» das Despesas: abre uma janela com as escolhas e mostra quantas estão ativas. */
export function FiltersButton({ active, onClear, children, testPrefix }: { active: ActiveFilter[]; onClear: () => void; children: React.ReactNode; testPrefix: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" className="h-10 shrink-0 gap-1.5 bg-card px-3 font-semibold pointer-coarse:min-h-11 max-md:w-11 max-md:px-0" onClick={() => setOpen(true)} aria-haspopup="dialog" data-testid={`${testPrefix}-filters`}>
        <SlidersHorizontal className="h-4 w-4 md:hidden" aria-hidden />
        <span className="max-md:sr-only">{tr("expenses.filtros")}</span>
        {active.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{active.length}</span>}
        <ChevronDown className="h-4 w-4 opacity-60 max-md:hidden" aria-hidden="true" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md content-start gap-4" data-testid={`${testPrefix}-filters-dialog`}>
          <DialogHeader>
            <DialogTitle>{tr("expenses.filtros")}</DialogTitle>
            <DialogDescription className="sr-only">{tr("manage_list.filtros_descricao")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">{children}</div>
          <DialogFooter className="gap-2 sm:justify-between">
            {active.length > 0 ? <Button variant="ghost" onClick={onClear}>{tr("expenses.limpar_filtros")}</Button> : <span />}
            <Button onClick={() => setOpen(false)} data-testid={`${testPrefix}-filters-done`}>{tr("manage_list.ver_resultados")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Etiquetas dos filtros ativos, por baixo da barra; tocar numa retira-a. */
export function FilterChips({ active }: { active: ActiveFilter[] }) {
  if (active.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="active-filters">
      {active.map((f) => (
        <button key={f.key} type="button" onClick={f.clear} aria-label={tr("expenses.remover_filtro", { nome: f.label })} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary bg-primary/10 px-3 text-xs font-semibold text-primary pointer-coarse:min-h-10">
          {f.label}<X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
