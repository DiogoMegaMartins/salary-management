import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { tr } from "@/i18n/core";
import { fmtEur } from "@shared/calc";

const cents = (v: number) => Math.round(v * 100) / 100;

/** Janela ao fechar o mês: quanto do que ficou por gastar passa para o mês seguinte. */
export function CarrySpendingDialog({ open, left, busy, onCancel, onConfirm }: { open: boolean; left: number; busy: boolean; onCancel: () => void; onConfirm: (value: number) => void }) {
  const [value, setValue] = useState(left);
  const v = Math.min(value, left);
  const pct = left > 0 ? (v / left) * 100 : 0;
  // a arrastar anda de 5 em 5 €; perto do fim encosta ao total (que pode ter cêntimos)
  const snap = (x: number) => (x >= left - 2.5 ? left : Math.min(left, Math.round(x / 5) * 5));
  const shortcuts = [[tr("closing.atalho_nada"), 0], [tr("closing.atalho_metade"), cents(left / 2)], [tr("closing.atalho_tudo"), left]] as const;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-sm" data-testid="carry-dialog">
        <DialogHeader>
          <DialogTitle>{tr("closing.sobraram_dos_gastos", { v: fmtEur(left) })}</DialogTitle>
          <DialogDescription>{tr("closing.quanto_levar")}</DialogDescription>
        </DialogHeader>
        <input
          type="range" min={0} max={left} step={0.01} value={v} aria-label={tr("closing.quanto_levar")} aria-valuetext={fmtEur(v)}
          onChange={(e) => setValue(snap(Number(e.target.value)))} data-testid="carry-range"
          className="sm-range w-full min-w-0 cursor-pointer"
          style={{ ["--range-color" as string]: "hsl(var(--primary))", backgroundImage: `linear-gradient(to right, hsl(var(--primary)) ${pct}%, hsl(var(--muted)) ${pct}%)` }}
        />
        <div className="grid grid-cols-3 gap-2">
          {shortcuts.map(([label, x], i) => (
            <Button key={label} type="button" variant={v === x ? "default" : "outline"} aria-pressed={v === x} onClick={() => setValue(x)} className="h-auto flex-col gap-0 py-1.5" data-testid={`carry-shortcut-${i}`}>
              <span>{label}</span>
              <span className="tnum text-xs font-normal">{fmtEur(x)}</span>
            </Button>
          ))}
        </div>
        <p className="rounded-lg bg-muted/60 p-3 text-sm" aria-live="polite" data-testid="carry-summary">
          {tr("closing.resumo_transporte", { a: fmtEur(v), b: fmtEur(cents(left - v)) })}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>{tr("closing.cancelar_fecho")}</Button>
          <Button disabled={busy} onClick={() => onConfirm(v)} data-testid="button-carry-confirm">{tr("closing.fechar_mes")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
