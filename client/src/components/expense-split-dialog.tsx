import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  const diff = splitDifference(total, values.map((v) => (Number.isFinite(v) ? v : 0)));
  const valid = validSplit(total, values);
  const categories = data.categories.filter((c) => c.active).map((c) => c.name);
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  const guardar = () => {
    if (!valid || save.splitTransaction.isPending) return;
    save.splitTransaction.mutate(
      { id: tx.id, parts: rows.map((r, i) => ({ value: values[i], category: r.category === NONE ? "" : r.category })) },
      { onSuccess: () => { onOpenChange(false); toast({ title: tr("expense_split.despesa_dividida"), description: tr("expense_split.em_n_partes", { n: rows.length }) }); }, onError: (e) => setError(errMsg(e)) },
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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 p-3 text-sm">
            <span className="min-w-0">{tx.note?.trim() || tr("expenses.sem_descricao")} · {tr("expense_split.total")} <b className="tnum">{fmtEur(total)}</b></span>
            <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setRows(rows.map((r, i) => ({ ...r, value: fmt(splitEqually(total, rows.length)[i]) })))} data-testid="split-equal">{tr("expense_split.repartir_igualmente")}</Button>
          </div>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={tr("expense_split.barra_aria")}>
            {values.map((v, i) => <span key={i} style={{ width: `${Math.max(0, Math.min(100, (Number.isFinite(v) ? v : 0) / total * 100))}%`, background: COLORS[i % COLORS.length] }} />)}
          </div>
          <ul className="space-y-2">
            {rows.map((r, i) => (
              <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 sm:grid-cols-[auto_minmax(0,1fr)_5.5rem_auto]" data-testid={`split-row-${i}`}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true" />
                <Select value={r.category} onValueChange={(v) => set(i, { category: v })}>
                  <SelectTrigger aria-label={tr("expense_split.categoria_n", { n: i + 1 })} className="h-10 w-full text-sm sm:h-9 [&>span]:truncate" data-testid={`split-category-${i}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{tr("register_expense.sem_categoria")}</SelectItem>
                    {Array.from(new Set([...categories, ...(r.category !== NONE ? [r.category] : [])])).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
                <span className="col-start-2 flex items-center gap-2 sm:contents">
                  <Input inputMode="decimal" value={r.value} onChange={(e) => isValidDecimalDraft(e.target.value) && set(i, { value: e.target.value })} aria-label={tr("expense_split.valor_n", { n: i + 1 })} className="h-10 min-w-0 flex-1 text-right text-sm tnum sm:h-9 sm:flex-none" data-testid={`split-value-${i}`} />
                  <span className="flex shrink-0 items-center gap-1">
                    <Button type="button" variant="outline" size="sm" onClick={() => set(i, { value: fmt(splitRest(total, values.map((v) => (Number.isFinite(v) ? v : 0)), i)) })} className="h-10 px-3 text-xs sm:h-8" data-testid={`split-rest-${i}`}>{tr("expense_split.por_o_resto_aqui")}</Button>
                    {rows.length > 2 && <Button type="button" variant="ghost" size="icon" onClick={() => setRows(rows.filter((_, k) => k !== i))} aria-label={tr("expense_split.remover_parte_n", { n: i + 1 })} className="h-10 w-10 text-muted-foreground hover:text-destructive sm:h-8 sm:w-8"><X className="h-4 w-4" aria-hidden="true" /></Button>}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {rows.length < 12 && <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={() => setRows([...rows, { category: NONE, value: "" }])} data-testid="split-add"><Plus className="h-3.5 w-3.5" aria-hidden="true" />{tr("expense_split.adicionar_categoria")}</Button>}
          <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-sm" data-testid="split-summary">
            <div className="flex justify-between text-muted-foreground"><span>{tr("expense_split.soma")}</span><b className="tnum text-foreground">{fmtEur(values.reduce((a, v) => a + (Number.isFinite(v) ? v : 0), 0))}</b></div>
            <div className="flex justify-between text-muted-foreground"><span>{tr("expense_split.diferenca")}</span><b className={cn("tnum", diff === 0 ? "text-success" : "text-warning")} data-testid="split-diff">{fmtEur(diff)}{diff === 0 ? " ✓" : ""}</b></div>
          </div>
          {error && <p role="alert" className="text-sm text-destructive" data-testid="split-error">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{tr("platform_distribution.cancelar")}</Button>
            <Button type="submit" disabled={!valid || save.splitTransaction.isPending} data-testid="split-save">{tr("expense_split.guardar_divisao")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
