import { localToday } from "@/lib/utils";
import { storedText } from "@shared/i18n/stored";
import { tr } from "@/i18n/core";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import type { Transaction } from "@shared/schema";
import { TRANSACTION_TYPES, TX_NATURES } from "@shared/constants";
import { CreateTypeDialog } from "@/components/catalogs";
import { categoryKey, fmtEur } from "@shared/calc";
import { useConfirm } from "@/components/confirm";
import { Plus, ArrowRightLeft } from "lucide-react";
import { BigValue, Chips, parseValue } from "@/components/chips";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { segButton, SEG_TRACK } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { comoErro } from "@/lib/erro";

export function TransactionsPanel({
  monthId,
  parcels,
  transactions,
}: {
  monthId: number;
  parcels: { id: number; name: string }[];
  transactions: Transaction[];
}) {
  const save = useSave();
  const { toast } = useToast();
  const { data } = useAppState();
  const { ask, dialog: confirmDialog } = useConfirm();
  const categories = (data?.categories ?? []).filter((c) => c.active);
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState<string>("expense");
  const [txTypeId, setTxTypeId] = useState<number | null>(null);
  const [newTypeOpen, setNewTypeOpen] = useState(false);
  const customTypes = (data?.txTypes ?? []).filter((t) => !t.archived && t.nature !== "ajuste");
  const natureBase = (n: string) => TX_NATURES.find((x) => x.value === n)?.baseType ?? "expense";
  const [valueText, setValue] = useState("");
  const value = parseValue(valueText) ?? 0;
  const [otherDay, setOtherDay] = useState(false);
  const [parcelId, setParcelId] = useState<number | "">("");
  const [targetParcelId, setTargetParcelId] = useState<number | "">("");
  const [category, setCategory] = useState("");
  const [customCategory, setCustomCategory] = useState(false);
  const [note, setNote] = useState("");
  // data por omissão: hoje, se cair no mês que se está a editar; senão o dia 1 desse mês
  const [date, setDate] = useState(() => {
    const today = localToday();
    const m = data?.months.find((x) => x.id === monthId);
    if (!m) return today;
    const prefix = `${m.year}-${String(m.month).padStart(2, "0")}`;
    return today.startsWith(prefix) ? today : `${prefix}-01`;
  });

  const reset = () => {
    setAdding(false);
    setType("expense");
    setTxTypeId(null);
    setValue("");
    setOtherDay(false);
    setParcelId("");
    setTargetParcelId("");
    setCategory("");
    setCustomCategory(false);
    setNote("");
  };

  // «Hoje» e «Ontem» só aparecem se caírem no mês que se está a ver
  const ofMonth = data?.months.find((x) => x.id === monthId);
  const prefix = ofMonth ? `${ofMonth.year}-${String(ofMonth.month).padStart(2, "0")}` : "";
  const dayChips = [0, 1]
    .map((back) => ({ value: localToday(new Date(Date.now() - back * 86_400_000)), label: tr(back ? "tx.ontem" : "tx.hoje") }))
    .filter((c) => c.value.startsWith(prefix));
  // o que sobra do orçamento da categoria depois desta despesa
  const budget = type === "expense" ? categories.find((c) => categoryKey(c.name) === categoryKey(category))?.monthlyBudget ?? 0 : 0;
  const budgetLeft = budget > 0 && value > 0
    ? budget - transactions.filter((t) => t.type === "expense" && categoryKey(t.category) === categoryKey(category)).reduce((a, t) => a + t.value, 0) - value
    : null;

  const submit = () => {
    if (type === "transfer" && (!parcelId || !targetParcelId)) {
      toast({
        title: tr("transactions_panel.falta_origem_ou_destino"),
        description: tr("transactions_panel.transferencias_exigem_parcela_de_orige"),
        variant: "destructive",
      });
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      toast({
        title: tr("transactions_panel.valor_invalido"),
        description: tr("transactions_panel.indica_um_valor_valido_e_maior_que_zer"),
        variant: "destructive",
      });
      return;
    }
    if (!monthId || monthId < 0) {
      toast({
        title: tr("transactions_panel.guarda_o_mes_primeiro"),
        description: tr("transactions_panel.guarda_o_mes_antes_de_adicionar_lancam"),
        variant: "destructive",
      });
      return;
    }
    save.createTransaction.mutate(
      {
        monthId,
        date,
        type,
        typeId: txTypeId,
        value,
        parcelId: parcelId === "" ? null : Number(parcelId),
        targetParcelId: targetParcelId === "" ? null : Number(targetParcelId),
        category,
        note,
      },
      {
        onSuccess: () => {
          toast({ title: tr("transactions_panel.lancamento_adicionado") });
          reset();
        },
        onError: (err: unknown) => {
          toast({
            title: tr("transactions_panel.erro_ao_adicionar_lancamento"),
            description: comoErro(err).message || tr("errors.nao_foi_possivel_guardar_tenta_novamente"),
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="space-y-3">
      {newTypeOpen && (
        <CreateTypeDialog
          kind="tx"
          open
          onOpenChange={setNewTypeOpen}
          onCreated={(t) => {
            setTxTypeId(t.id);
            setType(natureBase(t.nature));
          }}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr("transactions_panel.lancamentos_deste_mes")}</p>
        <Button size="sm" className="h-9 gap-1.5" onClick={() => setAdding(true)} data-testid="button-add-transaction">
          <Plus className="h-3.5 w-3.5" />
          {tr("transactions_panel.novo_lancamento")}
        </Button>
      </div>

      <Dialog open={adding} onOpenChange={(o) => (o ? setAdding(true) : reset())}>
        <DialogContent className="max-h-[92dvh] w-[calc(100vw-2rem)] max-w-md content-start gap-4 overflow-y-auto" data-testid="transaction-dialog">
          <DialogHeader>
            <DialogTitle>{tr("transactions_panel.novo_lancamento")}</DialogTitle>
            <DialogDescription className="sr-only">{tr("transactions_panel.lancamentos_deste_mes")}</DialogDescription>
          </DialogHeader>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <div className={cn(SEG_TRACK, "flex flex-wrap")} role="group" aria-label={tr("transactions_panel.tipo_de_movimento")} data-testid="select-tx-type">
              {TRANSACTION_TYPES.map((t) => (
                <button key={t.value} type="button" aria-pressed={!txTypeId && type === t.value} className={segButton(!txTypeId && type === t.value, "flex-auto whitespace-nowrap")} onClick={() => { setTxTypeId(null); setType(t.value); }} data-testid={`tx-type-${t.value}`}>{tr(`tx.curto_${t.value}`)}</button>
              ))}
              {customTypes.map((t) => (
                <button key={t.id} type="button" aria-pressed={txTypeId === t.id} className={segButton(txTypeId === t.id, "flex-auto whitespace-nowrap")} onClick={() => { setTxTypeId(t.id); setType(natureBase(t.nature)); }}>{t.name}</button>
              ))}
            </div>
            <Button type="button" variant="ghost" size="sm" className="justify-self-end" onClick={() => setNewTypeOpen(true)}>{tr("transactions_panel.criar_tipo")}</Button>
            <BigValue label={tr("transactions_panel.valor")} value={valueText} onChange={setValue} testId="input-tx-value" autoFocus />
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">{tr("yoy.categoria")}</Label>
              {categories.length > 0 && (
                <Chips
                  label={tr("yoy.categoria")} testId="tx-category"
                  value={customCategory ? "__custom__" : category}
                  options={[...categories.map((c) => ({ value: c.name, label: c.name })), { value: "__custom__", label: tr("tx.outra") }]}
                  onChange={(v) => { setCustomCategory(v === "__custom__"); setCategory(v === "__custom__" ? "" : v); }}
                />
              )}
              {(customCategory || categories.length === 0) && (
                <Input value={category} onChange={(e) => setCategory(e.target.value)} className="h-10" aria-label={tr("yoy.categoria")} placeholder={tr("transactions_panel.ex_mercado")} data-testid="input-tx-category-custom" />
              )}
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">{tr("tx.quando")}</Label>
              {dayChips.length > 0 && (
                <Chips
                  label={tr("tx.quando")} testId="tx-day"
                  value={otherDay ? "outro" : date}
                  options={[...dayChips, { value: "outro", label: tr("tx.outro_dia") }]}
                  onChange={(v) => { setOtherDay(v === "outro"); if (v !== "outro") setDate(v); }}
                />
              )}
              {(otherDay || dayChips.length === 0) && <Input type="date" aria-label={tr("transactions_panel.data")} value={date} onChange={(e) => setDate(e.target.value)} className="h-10" data-testid="input-tx-date" />}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid content-start gap-1.5">
                <Label className="text-xs text-muted-foreground">{type === "transfer" ? tr("transactions_panel.origem") : tr("dashboard.parcela")}</Label>
                <Select value={String(parcelId)} onValueChange={(v) => setParcelId(Number(v))}>
                  <SelectTrigger aria-label={tr("dashboard.parcela")} className="h-10" data-testid="select-tx-parcel">
                    <SelectValue placeholder={tr("transactions_panel.seleciona")} />
                  </SelectTrigger>
                  <SelectContent>
                    {parcels.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {type === "transfer" && (
                <div className="grid content-start gap-1.5">
                  <Label className="text-xs text-muted-foreground">{tr("transactions_panel.destino")}</Label>
                  <Select value={String(targetParcelId)} onValueChange={(v) => setTargetParcelId(Number(v))}>
                    <SelectTrigger aria-label={tr("distribute_leftover_dialog.parcela_de_destino")} className="h-10" data-testid="select-tx-target">
                      <SelectValue placeholder={tr("transactions_panel.seleciona")} />
                    </SelectTrigger>
                    <SelectContent>
                      {parcels.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className={cn("grid content-start gap-1.5", type === "transfer" && "sm:col-span-2")}>
                <Label className="text-xs text-muted-foreground">{tr("reconciliation_panel.nota")}</Label>
                <Input value={note} onChange={(e) => setNote(e.target.value)} className="h-10" aria-label={tr("reconciliation_panel.nota")} placeholder={tr("reconciliation_panel.opcional")} />
              </div>
            </div>
            {budgetLeft !== null && (
              <p className={cn("rounded-lg bg-muted/60 px-3 py-2 text-sm", budgetLeft < 0 && "text-warning")} data-testid="tx-budget">
                {budgetLeft < 0 ? tr("tx.passa_orcamento", { categoria: category, valor: fmtEur(-budgetLeft) }) : tr("tx.fica_orcamento", { categoria: category, valor: fmtEur(budgetLeft) })}
              </p>
            )}
            <DialogFooter className="flex-row justify-end gap-2">
              <Button type="button" variant="ghost" onClick={reset}>{tr("platform_distribution.cancelar")}</Button>
              <Button type="submit" data-testid="button-save-transaction">{tr("transactions_panel.adicionar")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {transactions.length === 0 ? (
        <p className="text-xs text-muted-foreground">{tr("transactions_panel.sem_lancamentos_individuais_neste_mes")}</p>
      ) : (
        <div className="space-y-1.5">
          {transactions.map((t) => {
            const label = TRANSACTION_TYPES.find((x) => x.value === t.type)?.label ?? t.type;
            const origin = parcels.find((p) => p.id === t.parcelId)?.name;
            const target = parcels.find((p) => p.id === t.targetParcelId)?.name;
            return (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-card px-3 py-2 text-sm"
                data-testid={`row-transaction-${t.id}`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {t.type === "transfer" && <ArrowRightLeft className="h-3.5 w-3.5 text-muted-foreground" />}
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {label}
                      {t.category && <span className="ml-1.5 text-xs text-muted-foreground">· {storedText(t.category)}</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.date}
                      {origin && ` · ${origin}`}
                      {target && ` → ${target}`}
                      {t.note && ` · ${storedText(t.note)}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tnum text-sm font-medium">{fmtEur(t.value)}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    aria-label={tr("transactions_panel.eliminar_label_de_v2", { label: label, v2: fmtEur(t.value) })}
                    onClick={() => ask(tr("transactions_panel.eliminar_label_de_v2_2", { label: label, v2: fmtEur(t.value) }), tr("transactions_panel.esta_acao_nao_se_pode_desfazer")).then((ok) => ok && save.deleteTransaction.mutate(t.id))}
                    data-testid={`button-delete-transaction-${t.id}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
