import { useState } from "react";
import { cn } from "@/lib/utils";
import { addMonthsYm } from "@shared/parcel-form";
import { suggestedContribution } from "@shared/evo08";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MonthYearPicker } from "@/components/month-year-picker";
import { useToast } from "@/hooks/use-toast";
import { useSave, type AppState } from "@/lib/app";
import { errMsg } from "@/components/catalogs";
import { isValidDecimalDraft, parseDecimalDraft, isValidEuroDraft, parseEuroDraft } from "@/components/months/number-field";
import { localToday } from "@/lib/utils";
import { convertAmount, fmtEur } from "@shared/calc";
import type { Subgoal } from "@shared/schema";

const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "BRL"];

type Context = { parcelName: string; parcelTotal: number; parcelTarget: number | null; subs: { id: number; target: number | null; currency: string; balance: number }[] };
/** Uma meta onde a submeta pode entrar (para o botão «Mudar»). */
export type MetaChoice = { id: number; currency: string; context: Context };

/**
 * Criar ou editar uma submeta. Uma submeta pode ser um objetivo (ex.: Casa) ou o dinheiro numa plataforma
 * (ex.: XTB); com plataforma escolhida, a lista mostra-a como "Plataforma". Noutra moeda, pede a taxa se ainda
 * não houver nenhuma.
 */
export function SubgoalDialog({
  state,
  parcelId: parcelId0,
  refCurrency: refCurrency0,
  editing,
  open,
  onOpenChange,
  context: context0,
  choices,
}: {
  state: AppState;
  parcelId: number;
  refCurrency: string;
  editing: Subgoal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** a meta onde a submeta entra: nome, acumulado, objetivo e as submetas que já tem (para as contas do ritmo) */
  context?: Context;
  /** as metas entre as quais se pode escolher ao criar uma submeta (com mais do que uma, aparece «Mudar») */
  choices?: MetaChoice[];
}) {
  const save = useSave();
  const { toast } = useToast();
  const [f, setF] = useState({ name: "", platformId: "", currency: refCurrency0, target: "", deadline: "", rate: "" });
  const [wasOpen, setWasOpen] = useState(false);
  const [metaId, setMetaId] = useState(parcelId0); // a meta escolhida (só muda ao criar, com «Mudar»)
  const [choosing, setChoosing] = useState(false); // a lista de metas está aberta
  const choice = !editing ? choices?.find((c) => c.id === metaId) : undefined;
  const parcelId = choice?.id ?? parcelId0;
  const refCurrency = choice?.currency ?? refCurrency0;
  const context = choice?.context ?? context0;
  const canChange = !editing && (choices?.length ?? 0) > 1;
  if (open !== wasOpen) {
    setWasOpen(open);
    setMetaId(parcelId0);
    setChoosing(false);
    if (open)
      setF(
        editing
          ? { name: editing.name, platformId: editing.platformId != null ? String(editing.platformId) : "", currency: editing.currency, target: editing.target != null ? String(editing.target).replace(".", ",") : "", deadline: editing.deadline ?? "", rate: "" }
          : { name: "", platformId: "", currency: refCurrency0, target: "", deadline: "", rate: "" },
      );
  }
  const other = f.currency !== refCurrency;
  const hasRate = !other || convertAmount(1, f.currency, refCurrency, state.fxRates ?? []) != null;
  const target = f.target.trim() === "" ? null : parseEuroDraft(f.target);
  const rate = f.rate.trim() === "" ? null : parseDecimalDraft(f.rate);
  const valid = !!f.name.trim() && (f.target.trim() === "" || (target != null && target >= 0)) && (f.rate.trim() === "" || (rate != null && rate > 0)) && /^[A-Z]{3}$/.test(f.currency);
  const fail = (title: string) => (e: unknown) => toast({ title, description: errMsg(e), variant: "destructive" });
  const nowYm = localToday().slice(0, 7);
  const accumulated = editing ? (context?.subs.find((x) => x.id === editing.id)?.balance ?? 0) : 0;
  const pace = target != null && target > 0 && f.deadline ? suggestedContribution({ target, reserved: accumulated, dueMonth: f.deadline, status: "ativa" }, nowYm) : null;
  // objetivos de todas as submetas (a que se edita conta com o valor do formulário), na moeda da meta
  const inRef = (v: number | null, cur: string) => (v == null ? 0 : cur === refCurrency ? v : (convertAmount(v, cur, refCurrency, state.fxRates ?? []) ?? 0));
  const subsTargets = context ? context.subs.filter((x) => x.id !== editing?.id).reduce((a, x) => a + inRef(x.target, x.currency), 0) + inRef(target, f.currency) : 0;
  const parcelTarget = context?.parcelTarget ?? null;

  const submit = () => {
    if (!valid) return;
    const body = { name: f.name.trim(), platformId: f.platformId ? Number(f.platformId) : null, currency: f.currency, target, deadline: f.deadline || null };
    const done = () => {
      if (other && rate != null)
        save.createFxRate.mutate({ fromCurrency: f.currency, toCurrency: refCurrency, rate, date: localToday() }, { onError: fail(tr("subgoal_dialog.guardada_sem_taxa")) });
      onOpenChange(false);
      toast({ title: editing ? tr("subgoal_dialog.submeta_atualizada") : tr("subgoal_dialog.submeta_criada") });
    };
    if (editing) save.updateSubgoal.mutate({ id: editing.id, patch: body }, { onSuccess: done, onError: fail(tr("subgoal_dialog.nao_foi_possivel_guardar")) });
    else save.createSubgoal.mutate({ parcelId, ...body }, { onSuccess: done, onError: fail(tr("subgoal_dialog.nao_foi_possivel_criar")) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="form-dialog" data-testid="dialog-subgoal">
        <DialogHeader>
          <DialogTitle>{editing ? tr("subgoal_dialog.editar_submeta") : tr("parcel_detail.nova_submeta")}</DialogTitle>
          <DialogDescription>{tr("subgoal_dialog.uma_parte_da_parcela_com_saldo_proprio")}</DialogDescription>
        </DialogHeader>
        <div className="form-dialog-body">
          {context && choosing && canChange && (
            <div className="form-dialog-wide overflow-hidden rounded-xl border border-primary bg-card" data-testid="subgoal-meta-list" role="group" aria-label={tr("subgoal_dialog.escolhe_a_meta")}>
              <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground">
                <span>{tr("subgoal_dialog.escolhe_a_meta")}</span>
                <button type="button" className="rounded-md px-1.5 py-0.5 hover:text-foreground pointer-coarse:min-h-9" onClick={() => setChoosing(false)} data-testid="button-subgoal-meta-close">{tr("subgoal_dialog.fechar")}</button>
              </div>
              {(choices ?? []).map((c) => {
                const on = c.id === parcelId;
                return (
                  <button key={c.id} type="button" aria-pressed={on} data-testid={`subgoal-meta-option-${c.id}`}
                    onClick={() => { if (!on) { if (f.currency === refCurrency) setF({ ...f, currency: c.currency }); setMetaId(c.id); } setChoosing(false); }}
                    className={cn("flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left last:border-b-0 hover:bg-muted/60 pointer-coarse:min-h-14", on && "bg-primary/10")}>
                    <span className={cn("grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-2", on ? "border-primary" : "border-border")}>{on && <span className="h-2 w-2 rounded-full bg-primary" />}</span>
                    <span className="min-w-0 flex-1"><MetaSummary context={c.context} name /></span>
                  </button>
                );
              })}
            </div>
          )}
          {context && !(choosing && canChange) && (
            <div className="form-dialog-wide flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3 text-xs" data-testid="subgoal-context">
              <div className="min-w-0 flex-1"><MetaSummary context={context} label /></div>
              {canChange && <Button type="button" variant="outline" size="sm" className="shrink-0 text-primary" onClick={() => setChoosing(true)} aria-expanded={false} data-testid="button-subgoal-change">{tr("subgoal_dialog.mudar")}</Button>}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="subgoal-name" className="text-xs text-muted-foreground">{tr("parcel_detail.nome")}</Label>
            <Input id="subgoal-name" value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={tr("subgoal_dialog.ex_acoes_eua_ou_casa")} className="h-9 text-sm" data-testid="input-subgoal-name" />
          </div>
          <div className="grid grid-cols-[1fr_6.5rem] gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("subgoal_dialog.plataforma")}</Label>
              <Select value={f.platformId || "none"} onValueChange={(v) => setF({ ...f, platformId: v === "none" ? "" : v })}>
                <SelectTrigger aria-label={tr("subgoal_dialog.plataforma")} className="h-9 text-sm" data-testid="select-subgoal-platform"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{tr("subgoal_dialog.nenhuma_e_um_objetivo")}</SelectItem>
                  {state.platforms.filter((p) => !p.archived || String(p.id) === f.platformId).map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("subgoal_dialog.moeda")}</Label>
              <Select value={f.currency} onValueChange={(v) => setF({ ...f, currency: v })}>
                <SelectTrigger aria-label={tr("subgoal_dialog.moeda")} className="h-9 text-sm" data-testid="select-subgoal-currency"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from(new Set([refCurrency, f.currency, ...CURRENCIES])).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {other && (
            <div className="form-dialog-wide space-y-1.5 rounded-md bg-muted/40 p-2.5">
              <Label htmlFor="subgoal-rate" className="text-xs text-muted-foreground">
                {tr("subgoal_dialog.taxa_de_hoje", { cur: f.currency, ref: refCurrency })}{hasRate ? tr("subgoal_dialog.opcional_ja_existe_uma_taxa") : ""}
              </Label>
              <Input id="subgoal-rate" inputMode="decimal" value={f.rate} onChange={(e) => isValidDecimalDraft(e.target.value) && setF({ ...f, rate: e.target.value })} placeholder={tr("subgoal_dialog.ex_0_92")} className="tnum h-9 text-sm" data-testid="input-subgoal-rate" />
              {!hasRate && f.rate.trim() === "" && <p className="text-xs text-warning">{tr("subgoal_dialog.sem_taxa_esta_submeta_nao_entra_no_tot")}</p>}
            </div>
          )}
          <div className="form-dialog-wide grid grid-cols-[minmax(0,1fr)_minmax(10.5rem,1fr)] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="subgoal-target" className="text-xs text-muted-foreground">Objetivo ({f.currency})</Label>
              <Input id="subgoal-target" inputMode="decimal" value={f.target} onChange={(e) => isValidEuroDraft(e.target.value) && setF({ ...f, target: e.target.value })} placeholder={tr("subgoal_dialog.opcional")} className="tnum h-9 text-sm" data-testid="input-subgoal-target" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("subgoal_dialog.prazo")}</Label>
              <MonthYearPicker data-testid="input-subgoal-deadline" aria-label={tr("subgoal_dialog.prazo")} value={f.deadline} onChange={(v) => setF({ ...f, deadline: v })} className="h-9 text-sm" />
            </div>
          </div>
          <div className="form-dialog-wide flex flex-wrap gap-1.5" role="group" aria-label={tr("subgoal_dialog.prazo_rapido")} data-testid="subgoal-deadline-chips">
            {[3, 6, 12, 24].map((n) => {
              const ym = addMonthsYm(nowYm, n - 1); // o mês de hoje já conta: «12 meses» são 12 contribuições
              return (
                <button key={n} type="button" aria-pressed={f.deadline === ym} onClick={() => setF({ ...f, deadline: ym })} data-testid={`subgoal-deadline-${n}`}
                  className={cn("rounded-full border px-3 py-1 text-xs font-medium pointer-coarse:min-h-9", f.deadline === ym ? "border-primary bg-primary/10 text-primary" : "border-border")}>
                  {tr("subgoal_dialog.n_meses", { n })}
                </button>
              );
            })}
          </div>
          {(pace || (parcelTarget != null && parcelTarget > 0 && target != null && target > 0)) && (
            <div className="form-dialog-wide space-y-1.5 rounded-xl bg-muted/50 p-3 text-xs" data-testid="subgoal-pace" aria-live="polite">
              {target != null && target > 0 && (
                <div className="flex justify-between gap-2 text-muted-foreground"><span>{tr("subgoal_dialog.ja_acumulado")}</span><b className="tnum text-foreground">{fmtEur(accumulated)}</b></div>
              )}
              {pace && (
                <div className="flex justify-between gap-2 text-muted-foreground" data-testid="subgoal-pace-month">
                  <span>{pace.overdue ? tr("subgoal_dialog.prazo_passou") : tr("subgoal_dialog.para_chegar_a_tempo")}</span>
                  <b className="tnum text-foreground">{pace.missing <= 0 ? tr("subgoal_dialog.ja_atingido") : pace.overdue ? fmtEur(pace.missing) : tr("subgoal_dialog.por_mes", { v: fmtEur(pace.perMonth) })}</b>
                </div>
              )}
              {parcelTarget != null && parcelTarget > 0 && target != null && target > 0 && (
                <div className="flex justify-between gap-2 text-muted-foreground" data-testid="subgoal-fit">
                  <span>{tr("subgoal_dialog.objetivos_das_submetas")}</span>
                  <b className={cn("tnum", subsTargets > parcelTarget ? "text-warning" : "text-foreground")}>{tr("subgoal_dialog.x_de_y", { x: fmtEur(subsTargets), y: fmtEur(parcelTarget) })}</b>
                </div>
              )}
            </div>
          )}
        </div>
        <DialogFooter className="flex-row justify-end gap-2 border-t border-border pt-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{tr("parcel_detail.cancelar")}</Button>
          <Button disabled={!valid} onClick={submit} data-testid="button-save-subgoal">{tr("parcel_detail.guardar")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Nome (ou «Meta: nome»), quantas submetas tem, quanto já juntou e a barra de progresso. */
function MetaSummary({ context, name, label }: { context: Context; name?: boolean; label?: boolean }) {
  const pct = context.parcelTarget ? Math.min(100, Math.max(0, (context.parcelTotal / context.parcelTarget) * 100)) : null;
  return (
    <span className="block min-w-0">
      {label && <span className="block text-xs text-muted-foreground">{tr("subgoal_dialog.meta_label")}</span>}
      <b className={cn("block truncate", name ? "text-sm" : "text-sm")}>{context.parcelName}</b>
      <span className="tnum block text-xs text-muted-foreground" style={{ whiteSpace: "normal" }}>
        {context.subs.length === 0 ? tr("subgoal_dialog.sem_submetas") : tr("subgoal_dialog.ja_tem_n", { n: context.subs.length })}
        {context.parcelTarget ? ` · ${tr("subgoal_dialog.x_de_y", { x: fmtEur(context.parcelTotal), y: fmtEur(context.parcelTarget) })}` : ` · ${fmtEur(context.parcelTotal)}`}
      </span>
      {pct != null && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true"><span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></span>}
    </span>
  );
}
