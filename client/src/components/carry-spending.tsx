import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { localDecimal, tr } from "@/i18n/core";
import { fmtEur } from "@shared/calc";

const cents = (v: number) => Math.round(v * 100) / 100;
const show = (v: number) => localDecimal(v.toFixed(2));

/** Na janela de fechar o mês: levar, ou não, o que ficou por gastar (e quanto). `value` é o que se leva com o interruptor ligado. */
export function CarrySpending({ left, on, value, onToggle, onChange }: { left: number; on: boolean; value: number; onToggle: (on: boolean) => void; onChange: (value: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null); // o que está a ser escrito no campo
  const v = Math.min(value, left);
  const type = (text: string) => {
    setTyped(text);
    const n = Number(text.replace(/\s/g, "").replace(",", "."));
    onChange(Number.isFinite(n) ? cents(Math.min(left, Math.max(0, n))) : 0);
  };
  const pct = left > 0 ? (v / left) * 100 : 0;
  // a arrastar anda de 5 em 5 €; perto do fim encosta ao total (que pode ter cêntimos)
  const snap = (x: number) => (x >= left - 2.5 ? left : Math.min(left, Math.round(x / 5) * 5));
  return (
    <div className="space-y-3 rounded-lg border border-border p-3" data-testid="carry-spending">
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>
          {tr("closing.levar_dos_gastos")}
          <span className="tnum block text-xs text-muted-foreground">{tr("closing.sobraram", { v: fmtEur(left) })}</span>
        </span>
        <Switch checked={on} onCheckedChange={onToggle} data-testid="carry-switch" />
      </label>
      {on && (
        <>
          <Input
            inputMode="decimal" value={typed ?? show(v)} onChange={(e) => type(e.target.value)} onBlur={() => setTyped(null)}
            aria-label={tr("closing.quanto_levar")} className="tnum text-right text-lg font-semibold" data-testid="carry-input"
          />
          <input
            type="range" min={0} max={left} step={0.01} value={v} aria-label={tr("closing.quanto_levar")} aria-valuetext={fmtEur(v)}
            onPointerDown={() => (document.activeElement as HTMLElement | null)?.blur?.()}
            onChange={(e) => { setTyped(null); onChange(snap(Number(e.target.value))); }} data-testid="carry-range"
            className="sm-range w-full min-w-0 cursor-pointer"
            style={{ ["--range-color" as string]: "hsl(var(--primary))", backgroundImage: `linear-gradient(to right, hsl(var(--primary)) ${pct}%, hsl(var(--muted)) ${pct}%)` }}
          />
        </>
      )}
    </div>
  );
}
