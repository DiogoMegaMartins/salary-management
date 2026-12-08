import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { monthLabelOf, monthName } from "@shared/calc";

export type PickerMonth = { id: number; year: number; month: number; label: string; status: string; remaining: number };
type State = "fechado" | "falta" | "ok";
const stateOf = (m: PickerMonth): State => (m.status === "fechado" ? "fechado" : m.remaining > 0.005 ? "falta" : "ok");
const DOT: Record<State, string> = { fechado: "bg-muted-foreground", falta: "bg-warning", ok: "bg-success" };
const stateText = (s: State) => (s === "fechado" ? tr("months.fechado") : s === "falta" ? tr("month_picker.falta_distribuir") : tr("month_picker.distribuido"));

/**
 * Escolha do mês no topo: o nome do mês abre um calendário de 12 meses com setas de ano. Cada mês traz uma bolinha
 * (verde: distribuído, amarelo: falta distribuir, cinzento: fechado); os meses que não existem ficam desligados.
 */
export function MonthPicker({ months, value, onChange }: { months: PickerMonth[]; value: number; onChange: (id: number) => void }) {
  const current = months.find((m) => m.id === value) ?? months[0];
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(current.year);
  useEffect(() => { if (open) setYear(current.year); }, [open, current.year]);
  const years = months.map((m) => m.year);
  const minY = Math.min(...years);
  const maxY = Math.max(...years);
  const cur = stateOf(current);
  return (
    <div className="flex items-center gap-2" data-testid="month-picker">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-9 gap-1.5 bg-card px-3 font-semibold" aria-label={`${tr("inicio_summary.mes")}: ${monthLabelOf(current)} ${current.year}`} data-testid="select-division-month">
            {monthLabelOf(current)} {current.year}
            <ChevronDown className="h-4 w-4 opacity-60" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" collisionPadding={12} className="w-[min(18rem,calc(100vw-2rem))] p-3" data-testid="month-picker-panel">
          <div className="mb-2 flex items-center justify-between">
            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={year <= minY} onClick={() => setYear(year - 1)} aria-label={tr("month_picker.ano_anterior")} data-testid="month-picker-prev"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></Button>
            <span className="tnum text-sm font-semibold" data-testid="month-picker-year">{year}</span>
            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={year >= maxY} onClick={() => setYear(year + 1)} aria-label={tr("month_picker.ano_seguinte")} data-testid="month-picker-next"><ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
              const m = months.find((x) => x.year === year && x.month === n);
              if (!m) return <span key={n} className="flex flex-col items-center gap-1 rounded-md px-1 py-2 text-xs text-muted-foreground/40">{monthName(n).slice(0, 3)}<span className="h-1.5 w-1.5" /></span>;
              const s = stateOf(m);
              return (
                <button
                  key={n} type="button" aria-pressed={m.id === value} aria-label={`${monthLabelOf(m)} ${m.year}: ${stateText(s)}`} data-testid={`month-pick-${m.id}`}
                  onClick={() => { onChange(m.id); setOpen(false); }}
                  className={cn("flex flex-col items-center gap-1 rounded-md border px-1 py-2 text-xs font-medium transition-colors hover:bg-muted pointer-coarse:min-h-11", m.id === value ? "border-primary bg-primary/10 text-primary" : "border-border")}
                >
                  {monthName(n).slice(0, 3)}
                  <span className={cn("h-1.5 w-1.5 rounded-full", DOT[s])} aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            {(["ok", "falta", "fechado"] as State[]).map((s) => <span key={s} className="inline-flex items-center gap-1"><span className={cn("h-1.5 w-1.5 rounded-full", DOT[s])} aria-hidden="true" />{stateText(s)}</span>)}
          </p>
        </PopoverContent>
      </Popover>
      <span
        className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", cur === "fechado" ? "bg-muted text-muted-foreground" : "bg-success/15 text-success")}
        data-testid="month-picker-status"
      >
        {cur === "fechado" ? <Lock className="h-3 w-3" aria-hidden="true" /> : <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
        {cur === "fechado" ? tr("months.fechado") : tr("months.aberto")}
      </span>
    </div>
  );
}
