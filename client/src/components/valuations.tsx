import { useMemo, useState } from "react";
import { tr } from "@/i18n/core";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SectionCard } from "@/components/kpi";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/components/catalogs";
import { isValidEuroDraft, parseEuroDraft } from "@/components/months/number-field";
import { useSave, type Derived } from "@/lib/app";
import { cn, localToday } from "@/lib/utils";
import { fmtEur, fmtPct, parcelReturn } from "@shared/calc";
import { goalBaseAt } from "@/components/goal-panel";

const GOOD = "text-success";
const BAD = "text-destructive";

/** Ganho ou perda em euros: sem "+" quando é zero (não houve ganho nem perda). */
const gainText = (g: number) => (Math.abs(g) < 0.005 ? fmtEur(0) : `${g > 0 ? "+" : "−"}${fmtEur(Math.abs(g))}`);
const gainTone = (g: number | null) => (g == null || Math.abs(g) < 0.005 ? "text-muted-foreground" : g > 0 ? GOOD : BAD);
const pctText = (p: number) => {
  const v = Math.round(p * 1000) / 10;
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmtPct(Math.abs(v) / 100, 1)}`;
};

/**
 * Valor real das parcelas de poupança e investimento: escreves quanto vale cada uma numa data e a app compara
 * com o que lá puseste (saldo de partida mais alocações até esse mês). Não vai buscar cotações a lado nenhum.
 */
export function ValuationsCard({ d }: { d: Derived }) {
  const save = useSave();
  const { toast } = useToast();
  const { ask, dialog: confirmDialog } = useConfirm();
  const [adding, setAdding] = useState<{ parcelId: string } | null>(null);

  const valuations = d.state.valuations ?? [];
  const rows = useMemo(
    () =>
      d.parcels
        .filter((p) => p.kind !== "gastos" && !p.archived)
        // saldo de partida à data de cada avaliação: movimentos posteriores não mudam ganhos passados
        .map((p) => ({ parcel: p, ret: parcelReturn((asOf) => goalBaseAt(d.state, p, d.allComputed, asOf), d.allComputed, p.id, valuations) })),
    [d.parcels, d.allComputed, d.state, valuations],
  );
  const history = useMemo(
    () => [...valuations].sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1)).slice(0, 30),
    [valuations],
  );
  const parcelName = (id: number) => d.parcels.find((p) => p.id === id)?.name ?? "Parcela removida";

  const totals = rows.reduce(
    (a, r) => (r.ret.latest ? { value: a.value + r.ret.latest.value, contributed: a.contributed + r.ret.contributed } : a),
    { value: 0, contributed: 0 },
  );
  const totalGain = Math.round((totals.value - totals.contributed) * 100) / 100;
  const hasAny = rows.some((r) => r.ret.latest);

  const open = (parcelId?: number) => setAdding({ parcelId: String(parcelId ?? rows[0]?.parcel.id ?? "") });

  return (
    <SectionCard
      title={tr("valuations.valor_atual_e_rentabilidade")}
      description={tr("valuations.escreve_quanto_vale_cada_parcela_numa_")}
      actions={
        <Button variant="outline" size="sm" className="min-h-11 w-full gap-1.5 border-primary font-semibold text-primary sm:min-h-9 sm:w-auto" onClick={() => open()} disabled={rows.length === 0} data-testid="button-add-valuation">
          <Plus className="h-4 w-4" aria-hidden />{tr("valuations.registar_valor")}
        </Button>
      }
    >
      {confirmDialog}
      {rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">{tr("valuations.nao_ha_parcelas_de_poupanca_ou_investi")}</p>
      ) : (
        <div className="space-y-4">
          <div className="tabela-fixa" tabIndex={0}>
            <table className="w-full min-w-[560px] text-left text-sm" data-testid="valuations-table">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">{tr("dashboard.parcela")}</th>
                  <th className="px-3 py-2 text-right font-medium">{tr("valuations.posto")}</th>
                  <th className="px-3 py-2 text-right font-medium">{tr("transactions_panel.valor")}</th>
                  <th className="px-3 py-2 text-right font-medium">{tr("valuations.ganho_ou_perda")}</th>
                  <th className="py-2 pl-3 text-right font-medium">%</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ parcel, ret }) => (
                  <tr key={parcel.id} className="border-b border-border/60 last:border-0" data-testid={`valuation-row-${parcel.id}`}>
                    <td className="py-2 pr-3">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: parcel.color }} />
                        {parcel.name}
                      </span>
                    </td>
                    <td className="tnum px-3 py-2 text-right text-muted-foreground">{fmtEur(ret.contributed)}</td>
                    <td className="tnum px-3 py-2 text-right">
                      {ret.latest ? (
                        <>
                          {fmtEur(ret.latest.value)}
                          <span className="block text-[11px] text-muted-foreground">{tr("valuations.em_data", { data: ret.latest.date.split("-").reverse().join("/") })}</span>
                        </>
                      ) : (
                        <button type="button" className="text-xs text-primary underline-offset-2 hover:underline" onClick={() => open(parcel.id)}>
                          {tr("valuations.registar_valor")}
                        </button>
                      )}
                    </td>
                    <td className={cn("tnum px-3 py-2 text-right", gainTone(ret.gain))}>{ret.gain == null ? "—" : gainText(ret.gain)}</td>
                    <td className={cn("tnum py-2 pl-3 text-right", gainTone(ret.gain))}>{ret.gainPct == null ? "—" : pctText(ret.gainPct)}</td>
                  </tr>
                ))}
              </tbody>
              {hasAny && (
                <tfoot>
                  <tr className="border-t border-border text-xs font-medium" data-testid="valuations-total">
                    <td className="py-2 pr-3">{tr("valuations.total_das_parcelas_com_valor")}</td>
                    <td className="tnum px-3 py-2 text-right text-muted-foreground">{fmtEur(totals.contributed)}</td>
                    <td className="tnum px-3 py-2 text-right">{fmtEur(totals.value)}</td>
                    <td className={cn("tnum px-3 py-2 text-right", gainTone(totalGain))}>{gainText(totalGain)}</td>
                    <td className={cn("tnum py-2 pl-3 text-right", gainTone(totalGain))}>{totals.contributed > 0 ? pctText(totalGain / totals.contributed) : "—"}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            {tr("valuations.posto_e_o_saldo_de_partida_mais_as_alo")}
          </p>

          {history.length > 0 && (
            <div data-testid="valuations-history">
              <h3 className="mb-1 text-xs font-semibold text-muted-foreground">{tr("valuations.valores_registados")}</h3>
              <ul className="divide-y divide-border/60 text-sm">
                {history.map((v) => (
                  <li key={v.id} className="flex items-center gap-2 py-1.5" data-testid={`valuation-${v.id}`}>
                    <span className="tnum w-24 shrink-0 text-xs text-muted-foreground">{v.date.split("-").reverse().join("/")}</span>
                    <span className="min-w-0 flex-1 truncate">{parcelName(v.parcelId)}{v.note ? <span className="text-muted-foreground"> · {v.note}</span> : null}</span>
                    <span className="tnum font-medium">{fmtEur(v.value)}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label={tr("valuations.remover_o_valor_de_v1_em_date", { v1: parcelName(v.parcelId), date: v.date })}
                      data-testid={`button-delete-valuation-${v.id}`}
                      onClick={() =>
                        ask(tr("valuations.remover_o_valor_de_v1_v2_date", { v1: fmtEur(v.value), v2: parcelName(v.parcelId), date: v.date }), undefined, tr("expenses.remover")).then(
                          (ok) =>
                            ok &&
                            save.deleteValuation.mutate(v.id, {
                              onError: (e) => toast({ title: tr("valuations.nao_foi_possivel_remover"), description: errMsg(e), variant: "destructive" }),
                            }),
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <ValuationDialog
        parcels={rows.map((r) => r.parcel)}
        parcelId={adding ? Number(adding.parcelId) || null : null}
        open={!!adding}
        onOpenChange={(o) => !o && setAdding(null)}
      />
    </SectionCard>
  );
}

/**
 * Registar o valor de mercado de uma parcela numa data (Carteira e Parcelas). Com `parcelId` a parcela vem
 * escolhida; a lista deixa mudar para outra.
 */
export function ValuationDialog({
  parcels,
  parcelId,
  open,
  onOpenChange,
}: {
  parcels: { id: number; name: string }[];
  parcelId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const save = useSave();
  const { toast } = useToast();
  const [chosen, setChosen] = useState("");
  const [date, setDate] = useState(localToday());
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    // ao abrir, começa sempre limpo
    setWasOpen(open);
    if (open) { setChosen(String(parcelId ?? parcels[0]?.id ?? "")); setDate(localToday()); setValue(""); setNote(""); }
  }
  const parsed = parseEuroDraft(value);
  const valid = !!chosen && /^\d{4}-\d{2}-\d{2}$/.test(date) && parsed !== null && parsed >= 0;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" data-testid="dialog-valuation">
        <DialogHeader>
          <DialogTitle>{tr("valuations.registar_valor_de_mercado")}</DialogTitle>
          <DialogDescription>{tr("valuations.quanto_vale_a_parcela_nesta_data_por_e")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">{tr("dashboard.parcela")}</Label>
            <Select value={chosen} onValueChange={setChosen}>
              <SelectTrigger aria-label={tr("dashboard.parcela")} className="h-9 text-sm" data-testid="select-valuation-parcel"><SelectValue placeholder={tr("valuations.escolher_parcela")} /></SelectTrigger>
              <SelectContent>
                {parcels.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="valuation-date" className="text-xs text-muted-foreground">{tr("transactions_panel.data")}</Label>
              <Input id="valuation-date" type="date" value={date} max={localToday()} onChange={(e) => setDate(e.target.value)} className="h-9 text-sm" data-testid="input-valuation-date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="valuation-value" className="text-xs text-muted-foreground">{tr("register_expense.valor")}</Label>
              <Input
                id="valuation-value"
                inputMode="decimal"
                value={value}
                onChange={(e) => isValidEuroDraft(e.target.value) && setValue(e.target.value)}
                className="tnum h-9 text-sm"
                data-testid="input-valuation-value"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="valuation-note" className="text-xs text-muted-foreground">{tr("reconciliation_panel.nota")}</Label>
            <Input id="valuation-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={tr("reconciliation_panel.opcional")} className="h-9 text-sm" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{tr("platform_distribution.cancelar")}</Button>
          <Button
            disabled={!valid || save.createValuation.isPending}
            data-testid="button-save-valuation"
            onClick={() =>
              save.createValuation.mutate(
                { parcelId: Number(chosen), date, value: parsed!, note: note.trim() || undefined },
                {
                  onSuccess: () => { onOpenChange(false); toast({ title: tr("valuations.valor_registado") }); },
                  onError: (e) => toast({ title: tr("valuations.nao_foi_possivel_registar"), description: errMsg(e), variant: "destructive" }),
                },
              )
            }
          >
            {tr("reconciliation_panel.guardar")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
