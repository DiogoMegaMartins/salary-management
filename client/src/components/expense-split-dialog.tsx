import { useEffect, useState } from "react";
import { Plus, Scale, X } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToastAction } from "@/components/ui/toast";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { errMsg } from "@/components/catalogs";
import { isValidDecimalDraft, parseDecimalDraft } from "@/components/months/number-field";
import { fmtEur } from "@shared/calc";
import { splitDifference, splitEqually, splitRest, validSplit } from "@shared/expense-split";
import type { Transaction } from "@shared/schema";

const NONE = "__none__";
const COLORS = ["#3b7dd8", "#d97757", "#2f9e8f", "#7a5cd0", "#c9a227", "#c2477f"];
type Row = { category: string; value: string };
const num = (v: string) => (v.trim() === "" ? 0 : (parseDecimalDraft(v) ?? NaN));
const fmt = (n: number) => String(n).replace(".", ",");

/**
 * Dividir uma despesa por categorias (ex.: uma compra de 70 € no supermercado, 52,30 € de Supermercado e 17,70 € de Casa).
 * A despesa original fica com a primeira parte e nascem as outras, com a mesma data, parcela e descrição. As partes têm de somar o total.
 */
export function ExpenseSplitDialog({ tx, open, onOpenChange }: { tx: Transaction | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data } = useAppState();
  const save = useSave();
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && tx) { setRows([{ category: tx.category?.trim() || NONE, value: fmt(tx.value) }, { category: NONE, value: "" }]); setError(null); }
  }, [open, tx?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!tx || !data) return null;
  const total = tx.value;
  const values = rows.map((r) => num(r.value));
  const valuesNum = values.map((v) => (Number.isFinite(v) ? v : 0));
  const diff = splitDifference(total, valuesNum);
  // «usar o que falta» vai para a primeira parte ainda a 0 ou, se não houver, para a última
  const target = valuesNum.findIndex((v) => v === 0) >= 0 ? valuesNum.findIndex((v) => v === 0) : rows.length - 1;
  const valid = validSplit(total, values);
  const categories = data.categories.filter((c) => c.active).map((c) => c.name);
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  const guardar = () => {
    if (!valid || save.splitTransaction.isPending) return;
    save.splitTransaction.mutate(
      { id: tx.id, parts: rows.map((r, i) => ({ value: values[i], category: r.category === NONE ? "" : r.category })) },
      {
        onSuccess: (r: { ok: boolean; transactions?: Transaction[] }) => {
          onOpenChange(false);
          const nascidas = (r.transactions ?? []).slice(1).map((t) => t.id);
          const antes = { id: tx.id, value: tx.value, category: tx.category ?? "" };
          toast({
            title: tr("expense_split.despesa_dividida"), description: tr("expense_split.em_n_partes", { n: rows.length }),
            action: nascidas.length ? (
              <ToastAction altText={tr("expenses.desfazer")} data-testid="button-undo-split" onClick={() => save.unsplitTransaction.mutate({ id: antes.id, ids: nascidas, value: antes.value, category: antes.category }, { onError: (e) => toast({ title: tr("expense_dialog.nao_foi_possivel_desfazer"), description: errMsg(e), variant: "destructive" }) })}>{tr("expenses.desfazer")}</ToastAction>
            ) : undefined,
          });
        },
        onError: (e) => setError(errMsg(e)),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md" data-testid="split-dialog">
        <DialogHeader>
          <DialogTitle>{tr("expense_split.dividir_despesa")}</DialogTitle>
          <DialogDescription>{tr("expense_split.descricao")}</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
          <div className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm">
            {tx.note?.trim() || tr("expenses.sem_descricao")} · {tr("expense_split.total")} <b className="tnum">{fmtEur(total)}</b>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="h-8 gap-1 px-2.5 text-xs" aria-label={tr("expense_split.repartir_igualmente")} onClick={() => setRows(rows.map((r, i) => ({ ...r, value: fmt(splitEqually(total, rows.length)[i]) })))} data-testid="split-equal">
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />{tr("expense_split.igualar")}
            </Button>
            <span
              role="status" aria-live="polite" data-testid="split-diff"
              className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium tnum", diff === 0 ? "bg-success/15 text-success" : "bg-warning/15 text-warning")}
            >
              {diff === 0 ? `✓ ${tr("expense_split.soma_certa")}` : diff > 0 ? tr("expense_split.falta_v", { v: fmtEur(diff) }) : tr("expense_split.excede_v", { v: fmtEur(-diff) })}
            </span>
          </div>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={tr("expense_split.barra_aria")}>
            {values.map((v, i) => <span key={i} style={{ width: `${Math.max(0, Math.min(100, (Number.isFinite(v) ? v : 0) / total * 100))}%`, background: COLORS[i % COLORS.length] }} />)}
          </div>
          <ul className="space-y-2">
            {rows.map((r, i) => (
              <li key={i} className="flex items-center gap-1.5 rounded-xl border border-border border-l-4 bg-muted/30 p-1.5" style={{ borderLeftColor: COLORS[i % COLORS.length] }} data-testid={`split-row-${i}`}>
                <div className="min-w-0 flex-1">
                  <Select value={r.category} onValueChange={(v) => set(i, { category: v })}>
                    <SelectTrigger aria-label={tr("expense_split.categoria_n", { n: i + 1 })} className="h-9 w-full px-2 text-sm" data-testid={`split-category-${i}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{tr("register_expense.sem_categoria")}</SelectItem>
                      {Array.from(new Set([...categories, ...(r.category !== NONE ? [r.category] : [])])).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="relative w-[4.75rem] shrink-0">
                  <Input inputMode="decimal" value={r.value} onChange={(e) => isValidDecimalDraft(e.target.value) && set(i, { value: e.target.value })} aria-label={tr("expense_split.valor_n", { n: i + 1 })} className="h-9 pl-1.5 pr-5 text-right text-sm font-semibold tnum" data-testid={`split-value-${i}`} />
                  <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground" aria-hidden="true">€</span>
                </div>
                {rows.length > 2 && <Button type="button" variant="ghost" size="icon" onClick={() => setRows(rows.filter((_, k) => k !== i))} aria-label={tr("expense_split.remover_parte_n", { n: i + 1 })} className="h-7 w-7 min-h-0! min-w-0! shrink-0 text-muted-foreground hover:text-destructive"><X className="h-4 w-4" aria-hidden="true" /></Button>}
              </li>
            ))}
          </ul>
          {diff > 0 && (
            <button type="button" onClick={() => set(target, { value: fmt(splitRest(total, valuesNum, target)) })} className="text-left text-xs font-semibold text-primary hover:underline pointer-coarse:min-h-9" data-testid="split-rest">
              {tr("expense_split.usar_o_que_falta", { v: fmtEur(diff) })}
            </button>
          )}
          {rows.length < 12 && (
            <button type="button" onClick={() => setRows([...rows, { category: NONE, value: "" }])} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border px-3 py-2.5 text-sm font-semibold text-primary hover:bg-muted/40 pointer-coarse:min-h-11" data-testid="split-add">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />{tr("expense_split.adicionar_categoria")}
            </button>
          )}
          {error && <p role="alert" className="text-sm text-destructive" data-testid="split-error">{error}</p>}
          <DialogFooter className="flex-row justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{tr("platform_distribution.cancelar")}</Button>
            <Button type="submit" disabled={!valid || save.splitTransaction.isPending} data-testid="split-save">{tr("reconciliation_panel.guardar")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
