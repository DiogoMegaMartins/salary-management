import { SummaryRows, ToolSummary } from "@/components/tool-summary";
import { SEG_TRACK, segButton } from "@/components/ui/segmented";
import { useState } from "react";
import { tr } from "@/i18n/core";
import { ArchiveRestore, ArrowLeft, ChevronRight, Plus, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { MonthYearPicker } from "@/components/month-year-picker";
import { isValidDecimalDraft, parseDecimalDraft, isValidEuroDraft, parseEuroDraft } from "@/components/months/number-field";
import { emergencyIdsWith, sharePct } from "@shared/parcel-form";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAppState, useDerived, useSave } from "@/lib/app";
import { cn } from "@/lib/utils";
import type { Parcel } from "@shared/schema";
import { KINDS, fmtEur, fmtPct } from "@shared/calc";
import { PlatformPicker, CreateTypeDialog } from "@/components/catalogs";
import { ParcelDetail, parcelFigures, type ParcelTab } from "@/components/parcels/parcel-detail";
import { comoErro } from "@/lib/erro";

const NEW_PARCEL = { name: "", kind: "investimento", color: "#2f9e8f", typeId: null as number | null, mode: "percentagem" as "fixo" | "percentagem", value: "", goal: false, target: "", deadline: "", emergency: false };
/** Lista e detalhe das parcelas: mesma altura; o que não couber desliza dentro do cartão. */
const PANE = "h-[min(38rem,75dvh)] overflow-y-auto";
export const PALETTE = ["#2f9e8f", "#3b7dd8", "#7a5cd0", "#c9a227", "#d97757", "#c2477f", "#2aa7c0", "#4b9c5c"];

/** Parcelas e metas, para usar dentro de Dividir. */
export function ParcelsPanel() {
  const { data, isLoading } = useAppState();
  const d = useDerived(data);
  const save = useSave();
  const { toast } = useToast();
  const [deleting, setDeleting] = useState<Parcel | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(NEW_PARCEL);
  const [draftPlatforms, setDraftPlatforms] = useState<number[]>([]);
  const [newTypeFor, setNewTypeFor] = useState<null | { parcelId: number | null }>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<ParcelTab>("meta");
  const isMobile = useIsMobile();

  if (isLoading || !d || !data) {
    return (
      <Skeleton className="h-[420px] rounded-lg" />
    );
  }

  const active = d.allParcels.filter((p) => !p.archived);
  const archived = d.allParcels.filter((p) => p.archived);
  const percentSum = active
    .filter((p) => p.defaultMode === "percentagem")
    .reduce((a, p) => a + p.defaultValue, 0);
  const fixedSum = active.filter((p) => p.defaultMode === "fixo").reduce((a, p) => a + p.defaultValue, 0);

  const latest = [...d.allComputed].reverse().find((c) => c.month.status !== "fechado") ?? d.allComputed[d.allComputed.length - 1];
  const draftValue = draft.value.trim() === "" ? 0 : draft.mode === "percentagem" ? parseDecimalDraft(draft.value) : parseEuroDraft(draft.value);
  const goalTarget = draft.target.trim() === "" ? null : parseEuroDraft(draft.target);
  const previewPct = draftValue == null ? null : sharePct(draft.mode, draftValue, latest?.available ?? 0);
  const kindLabel = (draft.typeId ? (data.parcelTypes ?? []).find((t) => t.id === draft.typeId)?.name : KINDS.find((k) => k.value === draft.kind)?.label) ?? "";
  const previewText = `${kindLabel} · ${draftValue == null ? "—" : draft.mode === "percentagem" ? tr("parcel_form.do_liquido", { v: fmtPct((draftValue ?? 0) / 100, 1) }) : tr("parcel_form.por_mes", { v: fmtEur(draftValue ?? 0) })}`;
  const sel = active.find((p) => p.id === selected) ?? (isMobile ? null : active[0] ?? null);
  const figures = (p: Parcel) => parcelFigures(data, d, p);
  const totals = active.reduce((t, p) => { const x = figures(p); return { saved: t.saved + x.br.total, goals: t.goals + (x.target > 0 ? 1 : 0), missing: t.missing + x.missing }; }, { saved: 0, goals: 0, missing: 0 });
  const detail = sel && (
    <ParcelDetail
      fill={isMobile}
      state={data}
      d={d}
      parcel={sel}
      tab={tab}
      onTab={setTab}
      onNewType={() => setNewTypeFor({ parcelId: sel.id })}
      onDelete={() => setDeleting(sel)}
    />
  );
  const header = (p: Parcel) => (
    <div className="flex items-center gap-2">
      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: p.color }} />
      <h2 className="min-w-0 truncate text-base font-semibold">{p.name}</h2>
    </div>
  );

  return (
    <>
      <div className="mb-3">
        <ToolSummary
          icon={PiggyBank}
          title={tr("login.win.parcelas_e_metas")}
          action={<Button size="sm" className="h-9 gap-1.5" onClick={() => setAdding(true)} data-testid="button-new-parcel"><Plus className="h-4 w-4" aria-hidden="true" />{tr("parcels.nova_parcela")}</Button>}
          label={tr("portfolio.acumulado")}
          value={fmtEur(totals.saved)}
          stats={[{ label: tr("parcels.parcelas"), value: String(active.length) }, { label: tr("tool.com_meta"), value: String(totals.goals) }, { label: tr("tool.falta_metas"), value: fmtEur(totals.missing) }]}
        >
          <div className="mt-3" data-testid="parcels-rules-summary">
            <p className="px-1 text-xs font-semibold text-muted-foreground">{tr("parcels.regras_de_divisao")}</p>
            <SummaryRows className="mt-1" stats={percentSum === 0 && fixedSum === 0
              ? [{ label: tr("parcels.regras"), value: tr("parcels.regras_nenhuma") }]
              : [{ label: tr("parcels.do_disponivel"), value: fmtPct(percentSum / 100, 1) }, { label: tr("parcels.valores_fixos"), value: fmtEur(fixedSum) }]} />
          </div>
        </ToolSummary>
      </div>
      {percentSum > 100 && (
        <p className="mb-3 rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive" data-testid="rules-over">
          {tr("parcels.a_soma_das_percentagens_passa_dos_100_")}
        </p>
      )}
      <div className="@container">
      <div className="grid gap-4 @2xl:grid-cols-2">
        <div className={cn("@container min-w-0 rounded-2xl border border-card-border bg-card", isMobile ? "overflow-hidden" : PANE)} data-testid="parcels-list" {...(!isMobile && { tabIndex: 0 })}>
          {active.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">{tr("parcels.ainda_nao_ha_parcelas_cria_a_primeira_")}</p>
          ) : (
            <ul aria-label={tr("parcels.parcelas")} className="divide-y divide-border/60">
              {active.map((p) => {
                const f = figures(p);
                const on = sel?.id === p.id;
                const platforms = (data.parcelPlatforms ?? []).filter((l) => l.parcelId === p.id).map((l) => data.platforms.find((x) => x.id === l.platformId)?.name).filter(Boolean);
                const subsN = (data.subgoals ?? []).filter((s) => s.parcelId === p.id).length;
                const rule = p.defaultValue > 0 ? (p.defaultMode === "percentagem" ? `${fmtPct(p.defaultValue / 100, 1)} do disp.` : `${fmtEur(p.defaultValue, 0)} fixo`) : "sem regra";
                const meta = [rule, platforms.length ? platforms.join(" · ") : null, subsN ? `${subsN} ${subsN === 1 ? "submeta" : "submetas"}` : null].filter(Boolean).join(" · ");
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(p.id)}
                      aria-pressed={on}
                      className={cn(
                        "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-l-[3px] px-4 py-3 text-left transition-colors @md:grid-cols-[minmax(0,1fr)_auto_8.5rem]",
                        on ? "border-l-primary bg-primary/6" : "border-l-transparent hover:bg-muted/50",
                      )}
                      data-testid={`card-parcel-${p.id}`}
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-medium">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
                          <span className="truncate">{p.name}</span>
                        </span>
                        <span className="block truncate pl-[18px] text-xs text-muted-foreground">{meta}</span>
                      </span>
                      <span className="tnum flex items-center justify-end gap-1 text-right text-sm font-medium" data-testid={`text-acc-${p.id}`}>
                        {p.kind === "gastos" && !f.target ? "—" : fmtEur(f.br.total)}
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground @md:hidden" aria-hidden="true" />
                      </span>
                      <span className="col-span-2 min-w-0 @md:col-span-1">
                        {f.target > 0 ? (
                          <>
                            <Progress value={f.pct * 100} className="h-1.5" aria-label={tr("dashboard_subgoals.progresso_de_name", { name: p.name })} />
                            <span className="mt-1 block truncate text-[11px] text-muted-foreground">
                              {tr("parcels.pct_de_alvo", { pct: fmtPct(f.pct, 0), alvo: fmtEur(f.target, 0) })}{p.targetDate ? tr("parcels.ate_data", { data: p.targetDate.split("-").reverse().join("/") }) : ""}
                            </span>
                          </>
                        ) : (
                          <span className="hidden text-xs text-muted-foreground @md:block">{tr("parcels.sem_meta")}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {archived.length > 0 && (
            <details className="border-t border-border px-4 py-3 text-sm" data-testid="parcels-archived">
              <summary className="cursor-pointer text-muted-foreground">{tr("parcels.arquivadas_n", { n: archived.length })}</summary>
              <ul className="mt-2 flex flex-wrap gap-2">
                {archived.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-md border border-border px-2.5 py-1 text-xs">
                    <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
                    {p.name}
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-muted-foreground" title={tr("parcels.reativar")} aria-label={tr("parcels.reativar_name", { name: p.name })} onClick={() => save.parcel.mutate({ id: p.id, patch: { archived: 0 } })}>
                      <ArchiveRestore className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">{tr("parcels.usa_aplicar_regras_das_parcelas_no_edi")}</p>
        </div>

        {!isMobile && sel && (
          <section tabIndex={0} className={cn("@container min-w-0 rounded-2xl border border-card-border bg-card p-4 sm:p-5", PANE)} aria-label={tr("goals_card.detalhe_de_name", { name: sel.name })}>
            {header(sel)}
            <div className="mt-3">{detail}</div>
          </section>
        )}
      </div>
      </div>

      {isMobile && (
        <Sheet open={!!sel} onOpenChange={(o) => !o && setSelected(null)}>
          <SheetContent side="bottom" className="flex h-dvh! max-h-dvh! flex-col gap-0 overflow-hidden rounded-none border-0 p-0 [&>button.absolute]:hidden" data-testid="sheet-parcel">
            <SheetHeader className="flex shrink-0 flex-row items-center gap-1 space-y-0 border-b border-border px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-left">
              <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={() => setSelected(null)} aria-label={tr("parcels.voltar_as_parcelas")} data-testid="button-parcel-back">
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <SheetTitle className="min-w-0 flex-1 truncate">{sel && header(sel)}</SheetTitle>
              <SheetDescription className="sr-only">{tr("parcels.meta_submetas_historico_e_definicoes_d")}</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 px-4">{detail}</div>
          </SheetContent>
        </Sheet>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="form-dialog" data-testid="dialog-new-parcel">
          <DialogHeader>
            <DialogTitle>{tr("parcels.nova_parcela")}</DialogTitle>
          </DialogHeader>
          <div className="form-dialog-body">
            <div className="form-dialog-wide flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-3" data-testid="parcel-preview">
              <svg width="52" height="52" viewBox="0 0 52 52" className="shrink-0" aria-hidden="true">
                <circle cx="26" cy="26" r="21" fill="none" stroke="hsl(var(--muted))" strokeWidth="6" />
                <circle cx="26" cy="26" r="21" fill="none" stroke={draft.color} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${((previewPct ?? 0) / 100) * 131.9} 131.9`} transform="rotate(-90 26 26)" />
                <text x="26" y="30" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">{previewPct == null ? "—" : `${Math.round(previewPct)}%`}</text>
              </svg>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{draft.name.trim() || tr("parcel_form.nome_da_parcela")}</p>
                <p className="text-xs text-muted-foreground">{previewText}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("budget.nome")}</Label>
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder={tr("parcels.ex_obrigacoes")}
                aria-label={tr("parcels.nome_da_nova_parcela")}
                data-testid="input-new-parcel-name"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("parcels.tipo")}</Label>
              <Select
                value={draft.typeId ? `t:${draft.typeId}` : draft.kind}
                onValueChange={(v) => {
                  if (v === "__new__") return setNewTypeFor({ parcelId: null });
                  if (v.startsWith("t:")) {
                    const t = (data.parcelTypes ?? []).find((x) => x.id === Number(v.slice(2)));
                    setDraft({ ...draft, typeId: Number(v.slice(2)), kind: t?.baseKind ?? draft.kind });
                  } else setDraft({ ...draft, kind: v, typeId: null });
                }}
              >
                <SelectTrigger aria-label={tr("parcels.tipo_da_parcela")}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {KINDS.map((k) => (
                    <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>
                  ))}
                  {(data.parcelTypes ?? []).filter((t) => !t.archived).map((t) => (
                    <SelectItem key={t.id} value={`t:${t.id}`}>{t.name}</SelectItem>
                  ))}
                  <SelectItem value="__new__">{tr("parcels.criar_tipo")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("parcel_form.valor_por_omissao")}</Label>
              <div className="flex gap-2">
                <div role="group" aria-label={tr("parcel_form.tipo_de_valor")} className={SEG_TRACK}>
                  {([["percentagem", "%"], ["fixo", "€"]] as const).map(([m, label]) => (
                    <button key={m} type="button" aria-pressed={draft.mode === m} onClick={() => setDraft({ ...draft, mode: m })} data-testid={`button-parcel-mode-${m}`}
                      className={segButton(draft.mode === m, "min-w-9")}>{label}</button>
                  ))}
                </div>
                <Input inputMode="decimal" value={draft.value} onChange={(e) => (draft.mode === "percentagem" ? isValidDecimalDraft(e.target.value) : isValidEuroDraft(e.target.value)) && setDraft({ ...draft, value: e.target.value })} placeholder={draft.mode === "percentagem" ? "10" : "100"} aria-label={tr("parcel_form.valor_por_omissao")} className="tnum" data-testid="input-new-parcel-value" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("organize.plataformas")}</Label>
              <PlatformPicker state={data} value={draftPlatforms} onChange={setDraftPlatforms} testId="input-draft-platforms" />
            </div>
            {draft.kind !== "gastos" && (
              <div className="form-dialog-wide space-y-2 rounded-lg border border-border p-2.5">
                <label className="flex items-center justify-between gap-3">
                  <span><span className="block text-sm font-medium">{tr("parcel_form.definir_uma_meta")}</span><span className="block text-xs text-muted-foreground">{tr("parcel_form.objetivo_e_prazo")}</span></span>
                  <Switch checked={draft.goal} onCheckedChange={(v) => setDraft({ ...draft, goal: v })} data-testid="switch-new-parcel-goal" />
                </label>
                {draft.goal && (
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(10.5rem,1fr)] gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="new-parcel-target" className="text-xs text-muted-foreground">{tr("parcel_form.objetivo")}</Label>
                      <Input id="new-parcel-target" inputMode="decimal" value={draft.target} onChange={(e) => isValidEuroDraft(e.target.value) && setDraft({ ...draft, target: e.target.value })} placeholder="4000" className="tnum" data-testid="input-new-parcel-target" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{tr("parcel_form.prazo")}</Label>
                      <MonthYearPicker data-testid="input-new-parcel-deadline" aria-label={tr("parcel_form.prazo")} value={draft.deadline} onChange={(v) => setDraft({ ...draft, deadline: v })} />
                    </div>
                  </div>
                )}
                <label className="flex cursor-pointer items-center gap-2 text-sm pointer-coarse:min-h-11">
                  <Checkbox checked={draft.emergency} onCheckedChange={(v) => setDraft({ ...draft, emergency: v === true })} data-testid="checkbox-new-parcel-emergency" />
                  {tr("parcel_form.e_a_reserva_de_emergencia")}
                </label>
              </div>
            )}
            <div className="form-dialog-wide space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("parcels.cor")}</Label>
              <div className="flex flex-wrap gap-1.5">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    onClick={() => setDraft({ ...draft, color: c })}
                    className={`h-11 w-11 shrink-0 rounded-full border-2 ${draft.color === c ? "border-foreground" : "border-transparent"}`}
                    aria-pressed={draft.color === c}
                    style={{ background: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="flex-row justify-end gap-2 border-t border-border pt-3">
            <Button variant="ghost" onClick={() => setAdding(false)}>{tr("budget.cancelar")}</Button>
            <Button
              disabled={!draft.name.trim() || draftValue == null || (draft.goal && draft.kind !== "gastos" && draft.target.trim() !== "" && (goalTarget == null || goalTarget <= 0))}
              data-testid="button-create-parcel"
              onClick={() => {
                save.createParcel.mutate(
                  {
                    name: draft.name, kind: draft.kind, color: draft.color, typeId: draft.typeId, platformIds: draftPlatforms, sortOrder: d.allParcels.length,
                    defaultMode: draft.mode, defaultValue: draftValue ?? 0,
                    ...(draft.kind !== "gastos" && draft.goal && goalTarget != null && goalTarget > 0 ? { targetAmount: goalTarget, targetDate: draft.deadline || null } : {}),
                  },
                  {
                    onSuccess: (created: { id?: number }) => {
                      if (created?.id) { setSelected(created.id); setTab("definicoes"); }
                      if (created?.id && draft.emergency && draft.kind !== "gastos") save.settings.mutate({ emergencyParcelIds: emergencyIdsWith(data.settings.emergencyParcelIds, created.id) });
                      toast({ title: tr("parcels.parcela_criada"), description: draft.name });
                      setDraft(NEW_PARCEL);
                      setDraftPlatforms([]);
                      setAdding(false);
                    },
                  },
                );
              }}
            >
              {tr("expenses.criar")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {newTypeFor && (
        <CreateTypeDialog
          kind="parcel"
          open
          onOpenChange={(o) => !o && setNewTypeFor(null)}
          onCreated={(t) => {
            if (newTypeFor.parcelId != null) save.parcel.mutate({ id: newTypeFor.parcelId, patch: { typeId: t.id } });
            else setDraft((dr) => ({ ...dr, typeId: t.id, kind: t.baseKind }));
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("parcels.eliminar_nome", { nome: deleting?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>
              {tr("parcels.todas_as_alocacoes_desta_parcela_sao_r")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("budget.cancelar")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleting) save.deleteParcel.mutate(deleting.id, { onError: (e: unknown) => toast({ title: tr("parcels.nao_foi_possivel_eliminar_a_parcela"), description: comoErro(e).message, variant: "destructive" }) });
                setDeleting(null);
              }}
            >
              {tr("organize_movements.eliminar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
