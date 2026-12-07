import { ArrowRight } from "lucide-react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { useAppState } from "@/lib/app";
import type { Month } from "@shared/schema";
import { allocationAmount, availableOf, fmtEur } from "@shared/calc";

/**
 * Faixa encostada ao rodapé do editor do mês: quanto falta distribuir, uma barra de progresso e o botão para a
 * Distribuição. Editar faz-se só na página Distribuição; aqui há o resumo e a ligação para lá.
 */
export function DivisionGlance({ month, onOpen }: { month: Month; onOpen: () => void }) {
  const { data } = useAppState();
  const available = availableOf(month, data!.settings);
  const allocs = (data?.allocations ?? []).filter((a) => a.monthId === month.id);
  const allocated = allocs.reduce((acc, a) => acc + allocationAmount(a, available), 0);
  const movements = (data?.transactions ?? []).filter((t) => t.monthId === month.id).length;
  const started = allocs.length > 0 || movements > 0;
  const total = available + (month.carryIn ?? 0);
  const remaining = total - allocated;
  const done = started && Math.abs(remaining) < 0.005;
  const pct = total > 0 ? Math.min(100, Math.max(0, (allocated / total) * 100)) : 0;
  const closed = month.status === "fechado";
  const label = closed ? tr("division_glance.rever_distribuicao") : started ? tr("division_glance.abrir_divisao") : tr("division_glance.planear_este_mes");
  return (
    <div className="shrink-0 space-y-2 border-t border-border/50 bg-muted/40 px-6 py-3" data-testid="division-glance">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`text-sm ${done ? "text-success" : ""}`} aria-live="polite" data-testid="division-glance-status">
          {!started ? tr("division_glance.ainda_nada_distribuido") : done ? tr("months.tudo_distribuido") : <span className="tnum" style={{ whiteSpace: "normal" }}>{tr("months.falta_distribuir", { v: fmtEur(remaining) })}</span>}
        </p>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 bg-primary/10 text-xs text-primary hover:bg-primary/15 hover:text-primary" onClick={onOpen} data-testid="button-open-division">
          {label}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={tr("division_glance.progresso")}>
        <div className={`h-full ${done ? "bg-success" : "bg-primary"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
