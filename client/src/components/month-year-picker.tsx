import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { monthName, monthNames } from "@shared/calc";

/**
 * Mês e ano numa só caixa («Junho 2028»), usada nas metas e submetas. Abre um calendário de 12 meses com setas
 * de ano; «Sem data» limpa o valor. O `value` é `AAAA-MM` ou "" (como no `MonthInput`).
 */
export function MonthYearPicker({ value, onChange, className, "aria-label": label, "data-testid": tid }: { value: string; onChange: (value: string) => void; "aria-label": string; className?: string; "data-testid"?: string }) {
  const [y, m] = /^\d{4}-\d{2}$/.test(value) ? value.split("-").map(Number) : [0, 0];
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(y || new Date().getFullYear());
  const text = y ? `${monthName(m)} ${y}` : tr("month_input.escolher");
  const pick = (v: string) => { setOpen(false); onChange(v); };
  return (
    <Popover open={open} onOpenChange={(o) => { if (o) setYear(y || new Date().getFullYear()); setOpen(o); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${text}`}
          data-testid={tid}
          className={cn("flex h-9 w-full min-w-0 items-center justify-between gap-1 rounded-md border border-input bg-background px-2.5 text-left text-sm ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", !y && "text-muted-foreground", className)}
        >
          <span className="truncate">{text}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="w-[min(18rem,calc(100vw-2rem))] p-3" aria-label={label}>
        <div className="mb-2 flex items-center justify-between">
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={year <= 1900} onClick={() => setYear(year - 1)} aria-label={tr("month_picker.ano_anterior")} data-testid={tid ? `${tid}-prev` : undefined}><ChevronLeft className="h-4 w-4" aria-hidden="true" /></Button>
          <span className="tnum text-sm font-semibold" aria-live="polite">{year}</span>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={year >= 2999} onClick={() => setYear(year + 1)} aria-label={tr("month_picker.ano_seguinte")} data-testid={tid ? `${tid}-next` : undefined}><ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {monthNames().map((name, i) => {
            const on = year === y && i + 1 === m;
            return (
              <button
                key={name} type="button" aria-pressed={on} aria-label={`${name} ${year}`} data-testid={tid ? `${tid}-month-${i + 1}` : undefined}
                onClick={() => pick(`${year}-${String(i + 1).padStart(2, "0")}`)}
                className={cn("rounded-md border px-1 py-2 text-xs font-medium transition-colors hover:bg-muted pointer-coarse:min-h-11", on ? "border-primary bg-primary/10 text-primary" : "border-border")}
              >
                {name.slice(0, 3)}
              </button>
            );
          })}
        </div>
        {y > 0 && (
          <Button type="button" variant="ghost" size="sm" className="mt-2 w-full text-muted-foreground" onClick={() => pick("")} data-testid={tid ? `${tid}-clear` : undefined}>{tr("month_input.sem_data")}</Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
