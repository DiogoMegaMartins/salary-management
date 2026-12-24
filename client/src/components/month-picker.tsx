import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { fmtEur, monthLabelOf, monthName } from "@shared/calc";

export type PickerMonth = { id: number; year: number; month: number; label: string; status: string; remaining: number };
type State = "fechado" | "falta" | "ok";
const stateOf = (m: PickerMonth): State => (m.status === "fechado" ? "fechado" : m.remaining > 0.005 ? "falta" : "ok");
const DOT: Record<State, string> = { fechado: "bg-muted-foreground", falta: "bg-warning", ok: "bg-success" };
const stateText = (s: State) => (s === "fechado" ? tr("months.fechado") : s === "falta" ? tr("month_picker.falta_distribuir") : tr("month_picker.distribuido"));

/**
 * Escolha do mês no topo: o nome do mês abre um calendário de 12 meses com setas de ano. Cada mês traz uma bolinha
 * (verde: distribuído, amarelo: falta distribuir, cinzento: fechado); os meses que não existem ficam desligados.
 */
export function MonthPicker({ months, value, onChange, variant = "plano", triggerTestId = "select-division-month" }: { months: PickerMonth[]; value: number; onChange: (id: number) => void; variant?: "plano" | "setas" | "etiqueta" | "origem"; triggerTestId?: string }) {
  const current = months.find((m) => m.id === value) ?? months[0];
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(current.year);
  useEffect(() => { if (open) setYear(current.year); }, [open, current.year]);
  const years = months.map((m) => m.year);
  const minY = Math.min(...years);
  const maxY = Math.max(...years);
  const cur = stateOf(current);
  const stepper = variant === "setas";
  /** "etiqueta": só uma etiqueta «Mês Ano ▾» que abre o calendário (sem setas, sem estado, sem bolinhas). */
  const origem = variant === "origem";
  /** "origem": botão pequeno e destacado com calendário («Set 2026 ▾»), para escolher o mês de onde se copia. */
  const titulo = variant === "etiqueta" || origem;
  // mês anterior e seguinte entre os meses que existem
  const ordered = [...months].sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
  const at = ordered.findIndex((m) => m.id === current.id);
  const prev = at > 0 ? ordered[at - 1] : undefined;
  const next = at >= 0 && at < ordered.length - 1 ? ordered[at + 1] : undefined;
  const arrow = "h-9 w-9 shrink-0 rounded-none pointer-coarse:h-11 pointer-coarse:w-11";
  return (
    <div className={cn("flex items-center gap-2", stepper && "flex-wrap gap-x-3")} data-testid="month-picker">
      <div className={cn(stepper && "inline-flex items-stretch overflow-hidden rounded-lg border border-input bg-card shadow-xs max-sm:w-full")} data-testid={stepper ? "month-stepper" : undefined}>
      {stepper && (
        <Button variant="ghost" className={arrow} disabled={!prev} onClick={() => prev && onChange(prev.id)} aria-label={tr("month_picker.mes_anterior")} data-testid="month-prev"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></Button>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          {origem ? (
            <button type="button" className="relative inline-flex h-7 min-h-0! items-center gap-1 whitespace-nowrap rounded-[7px] border-[1.5px] border-primary bg-primary/10 px-2 text-xs! font-bold text-primary after:absolute after:inset-x-0 after:-inset-y-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring" aria-label={`${tr("models_manager.mes_de_origem")}: ${monthLabelOf(current)} ${current.year}`} data-testid={triggerTestId}>
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              {monthName(current.month).slice(0, 3)} {current.year}
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
          <Button variant={stepper ? "ghost" : "outline"} className={cn("h-9 gap-1.5 px-3 font-semibold", stepper ? "min-w-40 justify-center rounded-none border-x pointer-coarse:min-h-11 max-sm:flex-1" : titulo ? "rounded-full bg-card px-4 text-[15px] pointer-coarse:min-h-11" : "bg-card")} aria-label={`${tr("inicio_summary.mes")}: ${monthLabelOf(current)} ${current.year}`} data-testid={triggerTestId}>
            {monthLabelOf(current)} {current.year}
            <ChevronDown className="h-4 w-4 opacity-60" aria-hidden="true" />
          </Button>
          )}
        </PopoverTrigger>
        <PopoverContent align={stepper ? "center" : titulo ? "start" : "end"} collisionPadding={12} className="w-[min(18rem,calc(100vw-2rem))] p-3" data-testid="month-picker-panel">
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
                  key={n} type="button" aria-pressed={m.id === value} aria-label={titulo ? `${monthLabelOf(m)} ${m.year}` : `${monthLabelOf(m)} ${m.year}: ${stateText(s)}`} data-testid={`month-pick-${m.id}`}
                  onClick={() => { onChange(m.id); setOpen(false); }}
                  className={cn("flex flex-col items-center gap-1 rounded-md border px-1 py-2 text-xs font-medium transition-colors hover:bg-muted pointer-coarse:min-h-11", m.id === value ? "border-primary bg-primary/10 text-primary" : "border-border")}
                >
                  {monthName(n).slice(0, 3)}
                  {!titulo && <span className={cn("h-1.5 w-1.5 rounded-full", DOT[s])} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          {!titulo && <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            {(["ok", "falta", "fechado"] as State[]).map((s) => <span key={s} className="inline-flex items-center gap-1"><span className={cn("h-1.5 w-1.5 rounded-full", DOT[s])} aria-hidden="true" />{stateText(s)}</span>)}
          </p>}
        </PopoverContent>
      </Popover>
      {stepper && (
        <Button variant="ghost" className={arrow} disabled={!next} onClick={() => next && onChange(next.id)} aria-label={tr("month_picker.mes_seguinte")} data-testid="month-next"><ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
      )}
      </div>
      {titulo ? null : stepper ? (
        <span
          className={cn("inline-flex items-center gap-1.5 whitespace-nowrap h-9 rounded-md px-3.5 text-[13px] font-semibold pointer-coarse:h-11", cur === "fechado" ? "bg-destructive text-white" : cur === "falta" ? "bg-warning/15 text-warning" : "bg-success/15 text-success")}
          data-testid="month-picker-status"
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", cur === "fechado" ? "bg-white" : DOT[cur])} aria-hidden="true" />
          {cur === "fechado" ? tr("months.fechado") : cur === "falta" ? tr("month_picker.falta_distribuir_valor", { valor: fmtEur(current.remaining) }) : tr("month_picker.distribuido")}
        </span>
      ) : (
      <span
        className={cn("inline-flex w-28 items-center justify-center gap-1 h-9 rounded-md text-[13px] font-semibold pointer-coarse:h-11", cur === "fechado" ? "bg-destructive text-white" : "bg-success text-white dark:bg-emerald-700")}
        data-testid="month-picker-status"
      >
        {cur === "fechado" ? <Lock className="h-3 w-3" aria-hidden="true" /> : <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
        {cur === "fechado" ? tr("months.fechado") : tr("months.aberto")}
      </span>
      )}
    </div>
  );
}
