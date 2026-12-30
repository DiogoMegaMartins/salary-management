import type { ReactNode } from "react";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { fmtEur } from "@shared/calc";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/number-input";

/** Telemóvel: uma linha de plataforma ou de ativo que abre e fecha ao tocar no cabeçalho. */
export function MobileLine({ open, onToggle, color, name, amount, share, testId, children }: {
  open: boolean; onToggle: () => void; color: string; name: string; amount: number; share: string; testId: string; children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-card-border bg-card" aria-label={name} data-testid={testId}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2 px-3 py-2 text-left" data-testid={`${testId}-toggle`}>
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
        <span className="min-w-0 flex-1 wrap-break-word text-sm font-medium">{name}</span>
        <span className="tnum text-sm font-semibold">{fmtEur(amount)}</span>
        <span className="tnum min-w-14 text-right text-xs text-muted-foreground">{share}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
      </button>
      {open && <div className="space-y-2 px-3 pb-3">{children}</div>}
    </section>
  );
}

/** Telemóvel: «−  valor  +» numa só linha; `aside` é a unidade, quando o campo não é em euros. */
export function MobileStepper({ value, step, decimals, onChange, label, name, testId, aside }: {
  value: number; step: number; decimals: number; onChange: (v: number) => void; label: string; name: string; testId: string; aside?: string;
}) {
  const nudge = (dir: 1 | -1) => onChange(Math.max(0, Math.round((value + dir * step) * 10000) / 10000));
  return (
    <div className="flex items-center gap-1.5">
      <Button type="button" variant="outline" size="icon" className="h-11 w-11 shrink-0" onClick={() => nudge(-1)} aria-label={tr("division_panel.diminuir_name", { name })}><Minus className="h-4 w-4" /></Button>
      <NumberInput value={value} onCommit={onChange} decimals={decimals} label={label} testId={testId} className="h-11 min-w-0 flex-1 px-1 text-center" />
      <Button type="button" variant="outline" size="icon" className="h-11 w-11 shrink-0" onClick={() => nudge(1)} aria-label={tr("division_panel.aumentar_name", { name })}><Plus className="h-4 w-4" /></Button>
      {aside && <span className="shrink-0 pl-1 text-sm text-muted-foreground">{aside}</span>}
    </div>
  );
}
