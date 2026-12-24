import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { localDecimal, tr } from "@/i18n/core";
import { fmtEur } from "@shared/calc";

const cents = (v: number) => Math.round(v * 100) / 100;
const show = (v: number) => localDecimal(v.toFixed(2));

/** Janela ao fechar o mês: quanto do que ficou por gastar passa para o mês seguinte. */
export function CarrySpendingDialog({ open, left, busy, onCancel, onConfirm }: { open: boolean; left: number; busy: boolean; onCancel: () => void; onConfirm: (value: number) => void }) {
  const [value, setValue] = useState(left);
  const [typed, setTyped] = useState<string | null>(null); // o que está a ser escrito no campo
  const v = Math.min(value, left);
  const type = (text: string) => {
    setTyped(text);
    const n = Number(text.replace(/\s/g, "").replace(",", "."));
    setValue(Number.isFinite(n) ? cents(Math.min(left, Math.max(0, n))) : 0);
  };
  const pct = left > 0 ? (v / left) * 100 : 0;
  // a arrastar anda de 5 em 5 €; perto do fim encosta ao total (que pode ter cêntimos)
  const snap = (x: number) => (x >= left - 2.5 ? left : Math.min(left, Math.round(x / 5) * 5));
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent
        className="max-w-sm" data-testid="carry-dialog"
        // o foco fica na janela e não no campo, para o valor não aparecer selecionado ao abrir
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
      >
        <DialogHeader>
          <DialogTitle>{tr("closing.sobraram_dos_gastos", { v: fmtEur(left) })}</DialogTitle>
          <DialogDescription>{tr("closing.quanto_levar")}</DialogDescription>
        </DialogHeader>
        <div className="flex items-baseline justify-between gap-3 rounded-lg bg-muted/60 p-3 text-sm" aria-live="polite" data-testid="carry-stays">
          <span>{tr("closing.fica_neste_mes")}</span>
          <span className="tnum text-base font-semibold">{fmtEur(cents(left - v))}</span>
        </div>
        <label className="space-y-1">
          <span className="block text-xs text-muted-foreground">{tr("closing.vai_para_o_mes_seguinte")}</span>
          <Input
            inputMode="decimal" value={typed ?? show(v)} onChange={(e) => type(e.target.value)} onBlur={() => setTyped(null)}
            className="tnum text-right text-lg font-semibold" data-testid="carry-input"
          />
        </label>
        <input
          type="range" min={0} max={left} step={0.01} value={v} aria-label={tr("closing.quanto_levar")} aria-valuetext={fmtEur(v)}
          onPointerDown={() => (document.activeElement as HTMLElement | null)?.blur?.()}
          onChange={(e) => { setTyped(null); setValue(snap(Number(e.target.value))); }} data-testid="carry-range"
          className="sm-range w-full min-w-0 cursor-pointer"
          style={{ ["--range-color" as string]: "hsl(var(--primary))", backgroundImage: `linear-gradient(to right, hsl(var(--primary)) ${pct}%, hsl(var(--muted)) ${pct}%)` }}
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>{tr("closing.cancelar_fecho")}</Button>
          <Button disabled={busy} onClick={() => onConfirm(v)} data-testid="button-carry-confirm">{tr("closing.fechar_mes")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
