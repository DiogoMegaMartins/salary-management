import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, CircleCheck, Lock, Pencil } from "lucide-react";
import { tr } from "@/i18n/core";
import { useLocation } from "wouter";
import { useConfirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { MonthClosure } from "@shared/schema";
import { transportePendente } from "@shared/closing";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import type { Month } from "@shared/schema";
import { errMsg } from "@/components/catalogs";
import { monthNames, availableOf, descontosOf, fmtEur, grossOf, irsJovemDe, mealOf, subsidioPrevisto } from "@shared/calc";
import { editableMonthPatch } from "@shared/month-patch";
import { monthTemplateJson, parseMonthTemplate } from "@shared/month-template";
import { NumberField } from "@/components/months/number-field";
import { DivisionGlance } from "@/components/months/division-glance";
import { setPendingDividirTab } from "@/lib/dividir-tab";
import { cn } from "@/lib/utils";

export function MonthEditor({ month, isNew, onClose }: { month: Month; isNew: boolean; onClose: () => void }) {
  const { data } = useAppState();
  const features = useFeatures();
  const save = useSave();
  const { toast } = useToast();
  const [form, setForm] = useState<Month>(month);
  const [saveError, setSaveError] = useState("");
  const [ident, setIdent] = useState(false); // etiqueta, mês e ano ficam recolhidos
  const [tab, setTab] = useState<"venc" | "rend" | "desc" | "notas">("venc");
  useEffect(() => setForm(month), [month.id]);

  const settings = data!.settings;

  const available = availableOf(form, settings);
  const isClosedMonth = month.status === "fechado";

  const set = <K extends keyof Month>(key: K, value: Month[K]) => setForm((f) => ({ ...f, [key]: value }));

  const isDraft = month.id < 0;
  // num mês por criar, mostra o restante que está à espera dele
  const closures = useQuery<MonthClosure[]>({ queryKey: ["/api/closures"], enabled: isDraft, staleTime: 0 });
  const carry = isDraft ? transportePendente(closures.data ?? [], data!.months, form.year, form.month).total : (month.carryIn ?? 0);

  // fechar com alterações por guardar pede confirmação (Esc, clique fora e "Fechar")
  const { ask, dialog: confirmDialog } = useConfirm();
  const initialForm = useRef(JSON.stringify(month));
  useEffect(() => { initialForm.current = JSON.stringify(month); }, [month.id]);
  const requestClose = async () => {
    const dirty = !isClosedMonth && JSON.stringify(form) !== initialForm.current;
    if (dirty && !(await ask(tr("month_editor.descartar_as_alteracoes"), tr("month_editor.os_valores_que_alteraste_neste_mes_ain")))) return;
    onClose();
  };

  const [, navigate] = useLocation();
  /** A divisão edita-se na página Divisão; com alterações por guardar, pergunta antes de sair. */
  const openDivision = async () => {
    const dirty = !isClosedMonth && JSON.stringify(form) !== initialForm.current;
    if (dirty && !(await ask(tr("month_editor.descartar_as_alteracoes"), tr("month_editor.os_valores_que_alteraste_neste_mes_ain")))) return;
    onClose();
    navigate(`/divisao/${month.id}`);
  };

  const reopen = async () => {
    onClose();
    setPendingDividirTab("fecho");
    navigate(`/divisao/${month.id}`);
  };

  /** Modelo para os meses novos: guarda os valores do recibo que estão agora no formulário (mesmo por guardar). */
  const hasTemplate = !!parseMonthTemplate(settings.monthTemplate);
  const saveTemplate = (json: string, title: string) =>
    save.settings.mutate({ monthTemplate: json }, { onSuccess: () => toast({ title }), onError: (err: unknown) => toast({ title: tr("month_editor.nao_foi_possivel_guardar_o_modelo"), description: errMsg(err), variant: "destructive" }) });

  const persist = () => {
    if (!form.label || !form.label.trim()) {
      toast({ title: tr("month_editor.etiqueta_obrigatoria"), description: tr("month_editor.indica_um_nome_para_o_mes"), variant: "destructive" });
      return;
    }
    setSaveError("");
    const patch = editableMonthPatch(form, isDraft ? undefined : month);
    if (!isDraft && !Object.keys(patch).length) { onClose(); return; }
    if (isDraft) {
      save.createMonth.mutate(patch, {
        onSuccess: () => {
          toast({ title: tr("month_editor.mes_criado"), description: `${form.label} ${form.year}` });
          onClose();
        },
        onError: (err: unknown) => {
          setSaveError(errMsg(err));
          toast({
            title: tr("month_editor.erro_ao_criar_o_mes"),
            description: errMsg(err),
            variant: "destructive",
          });
        },
      });
    } else {
      save.month.mutate(
        { id: month.id, patch },
        {
          onSuccess: () => {
            toast({ title: tr("month_editor.mes_guardado"), description: `${form.label} ${form.year}` });
            onClose();
          },
          onError: (err: unknown) => {
            setSaveError(errMsg(err));
            toast({
              title: tr("month_editor.erro_ao_guardar_o_mes"),
              description: errMsg(err),
              variant: "destructive",
            });
          },
        },
      );
    }
  };

  const ro = isClosedMonth;
  const liquido = available - (settings.includeMeal ? mealOf(form) : 0);
  const statusBadge = isDraft
    ? <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground" data-testid="month-editor-status">{tr("month_editor.novo")}</span>
    : ro
      ? <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-semibold text-white" data-testid="month-editor-status"><Lock className="h-3 w-3" aria-hidden="true" />{tr("months.fechado")}</span>
      : <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success" data-testid="month-editor-status"><CircleCheck className="h-3 w-3" aria-hidden="true" />{tr("months.aberto")}</span>;
  const TABS = [["venc", tr("month_editor.vencimento")], ["rend", tr("month_editor.outros_rendimentos")], ["desc", tr("month_editor.descontos")], ["notas", tr("month_editor.notas")]] as const;

  return (
    <Dialog open onOpenChange={(o) => !o && requestClose()}>
      <DialogContent
        className="month-editor flex h-[min(680px,90dvh)] max-w-xl flex-col gap-0 overflow-hidden p-0"
        data-testid="month-editor"
        // sem isto o primeiro campo (Etiqueta) fica com o cursor assim que o mês abre, e no telemóvel abre o teclado
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="shrink-0 px-6 pb-3 pt-6">
          <DialogTitle className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pr-6">
            <span>{form.label} <span className="text-muted-foreground">{form.year}</span></span>
            {statusBadge}
            <Button type="button" variant="ghost" size="sm" className="h-8 min-h-0! px-2 text-primary" aria-expanded={ident} aria-label={tr("month_editor.etiqueta_mes_ano")} title={tr("month_editor.etiqueta_mes_ano")} onClick={() => setIdent((v) => !v)} data-testid="button-edit-identity">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </DialogTitle>
          <DialogDescription className={ro ? "sr-only" : undefined}>
            {isNew ? (hasTemplate ? tr("month_editor.ja_vem_preenchido_com_o_teu_modelo_aju") : tr("month_editor.preenche_os_valores_do_recibo")) : tr("month_editor.edita_os_valores_do_recibo")}
          </DialogDescription>
        </DialogHeader>
        <div className="border-t border-border/50" aria-hidden="true" />

        <div className="month-editor-body min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-4">
          <div className="space-y-4">
            {ro && (
              <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm" data-testid="month-closed-banner">
                <span>{tr("month_editor.mes_fechado_aviso")}</span>
                <Button variant="outline" size="sm" onClick={reopen} data-testid="button-reopen-from-editor">{tr("closing.reabrir_mes")}</Button>
              </div>
            )}

              {ident && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">{tr("month_editor.etiqueta")}</Label>
                    <Input value={form.label} disabled={ro} onChange={(e) => set("label", e.target.value)} className="h-9 text-sm" aria-label={tr("month_editor.etiqueta_do_mes")} data-testid="input-label" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">{tr("inicio_summary.mes")}</Label>
                    <Select value={String(form.month)} disabled={ro} onValueChange={(v) => set("month", Number(v))}>
                      <SelectTrigger aria-label={tr("inicio_summary.mes")} className="h-9 text-sm" data-testid="select-month"><SelectValue /></SelectTrigger>
                      <SelectContent>{monthNames().map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <NumberField label={tr("filter_bar.ano")} value={form.year} onChange={(v) => set("year", v)} suffix="" step={1} disabled={ro} />
                </div>
              )}

            {!ident && (<>
            <div className="rounded-xl bg-muted/40 px-4 py-3" aria-live="polite" data-testid="month-hero">
              <p className="text-xs text-muted-foreground">{tr("month_editor.liquido_deste_mes")}</p>
              <p className="tnum text-3xl font-bold tracking-tight" data-testid="month-net">{fmtEur(liquido)}</p>
              <p className="tnum mt-0.5 text-xs leading-relaxed text-muted-foreground" style={{ whiteSpace: "normal" }}>
                {tr("month_editor.bruto")} <b className="text-foreground">{fmtEur(grossOf(form))}</b> · {tr("month_editor.descontos")} <b className="text-foreground">− {fmtEur(descontosOf(form))}</b> · {tr("reconciliation_panel.disponivel")} <b className="text-foreground">{fmtEur(available)}</b>
              </p>
            </div>

            <div className="space-y-2" data-testid="month-adjust">
                <div role="tablist" className="grid grid-cols-4 border-b border-border">
                  {TABS.map(([k, label]) => (
                    <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-testid={`month-tab-${k}`}
                      className={cn("-mb-px min-w-0 border-b-2 px-0.5 py-2 text-center text-[13px] font-medium leading-tight pointer-coarse:min-h-11", tab === k ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
                      {label}
                    </button>
                  ))}
                </div>

                {tab === "venc" && (
                  <div className="divide-y divide-border/50" role="tabpanel">
                    <NumberField row label={tr("month_editor.vencimento_base")} value={form.base} onChange={(v) => set("base", v)} testId="input-base" disabled={ro} />
                    <NumberField row label={tr("month_editor.valor_diario")} value={form.mealDaily} onChange={(v) => set("mealDaily", v)} disabled={ro} />
                    <NumberField row label={tr("month_editor.dias_no_mes")} value={form.mealDays} onChange={(v) => set("mealDays", v)} suffix="dias" step={0.5} disabled={ro} />
                    <div className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span>{tr("month_editor.subsidio_de_alimentacao")}</span>
                      <FixedValue value={mealOf(form)} testId="month-meal-total" />
                    </div>
                    {(settings.subsidyMode !== "nenhum" || form.subsidy > 0) && (
                      <div>
                        <NumberField row label={tr("subsidios.no_mes")} value={form.subsidy} onChange={(v) => set("subsidy", v)} testId="input-subsidy" disabled={ro} />
                        {!ro && subsidioPrevisto(form, settings) !== form.subsidy && (
                          <Button type="button" size="sm" variant="outline" className="mb-2" onClick={() => set("subsidy", subsidioPrevisto(form, settings))} data-testid="button-subsidy-usar">
                            {tr("subsidios.usar_previsto", { valor: fmtEur(subsidioPrevisto(form, settings)) })}
                          </Button>
                        )}
                      </div>
                    )}
                    {carry > 0 && (
                      <div className="flex items-center justify-between gap-3 py-2 text-sm" data-testid="month-carry">
                        <span>{tr("month_editor.transportado")}</span>
                        <FixedValue value={carry} className="text-success" />
                      </div>
                    )}
                  </div>
                )}

                {tab === "rend" && (
                  <div className="divide-y divide-border/50" role="tabpanel">
                    <NumberField row label={tr("month_editor.retribuicao_extraordinaria")} value={form.extraordinaria} onChange={(v) => set("extraordinaria", v)} disabled={ro} />
                    <NumberField row label={tr("month_editor.outros_rend_suj_irs_e_ss")} value={form.outrosIrsSs} onChange={(v) => set("outrosIrsSs", v)} disabled={ro} />
                    <NumberField row label={tr("month_editor.outros_rend_suj_irs")} value={form.outrosIrs} onChange={(v) => set("outrosIrs", v)} hint={settings.excludeOutrosIrsFromNet ? tr("month_editor.excluido_do_liquido_definicoes") : undefined} disabled={ro} />
                    <NumberField row label={tr("month_editor.rendimentos_isentos")} value={form.isentos} onChange={(v) => set("isentos", v)} disabled={ro} />
                    {features.irsJovem && (
                      <div className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <Label className="text-sm">{tr("month_editor.irs_jovem")}</Label>
                          {irsJovemDe(form) && (
                            <p className="text-[11px] text-muted-foreground" data-testid="text-irs-jovem">
                              {form.descontosMode === "manual"
                                ? tr("month_editor.irs_jovem_manual")
                                : tr("month_editor.irs_jovem_info", { percent: irsJovemDe(form)!.percent, teto: fmtEur(irsJovemDe(form)!.tetoMensal) })}
                            </p>
                          )}
                        </div>
                        <Select value={form.irsJovem || "nenhum"} disabled={ro} onValueChange={(v) => set("irsJovem", v === "nenhum" ? "" : v)}>
                          <SelectTrigger aria-label={tr("month_editor.irs_jovem")} className="h-9 min-h-0! w-40 shrink-0 text-sm pointer-coarse:h-11" data-testid="select-irs-jovem"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="nenhum">{tr("month_editor.nao_aplicavel")}</SelectItem>
                            {["1º ano", "2º ano", "3º ano", "4º ano", "5º ano", "6º ano", "7º ano", "8º ano", "9º ano", "10º ano"].map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                )}

                {tab === "desc" && (
                  <div className="space-y-2" role="tabpanel">
                    <Select value={form.descontosMode} disabled={ro} onValueChange={(v) => set("descontosMode", v)}>
                      <SelectTrigger aria-label={tr("month_editor.modo_dos_descontos")} className="h-9 w-full text-sm sm:w-[260px]" data-testid="select-descontos-mode"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">{tr("month_editor.calcular_pela_formula")}</SelectItem>
                        <SelectItem value="manual">{tr("month_editor.valor_do_recibo_manual")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="divide-y divide-border/50">
                      {form.descontosMode === "manual" ? (
                        <NumberField row label={tr("month_editor.descontos_recibo")} value={form.descontosManual} onChange={(v) => set("descontosManual", v)} testId="input-descontos" disabled={ro} />
                      ) : (
                        <>
                          <NumberField row label={tr("month_editor.taxa_seguranca_social")} value={form.taxaSs * 100} onChange={(v) => set("taxaSs", v / 100)} suffix="%" step={0.001} disabled={ro} />
                          <NumberField row label={tr("month_editor.taxa_irs_base")} value={form.taxaIrsBase * 100} onChange={(v) => set("taxaIrsBase", v / 100)} suffix="%" step={0.0001} disabled={ro} />
                          <NumberField row label={tr("month_editor.taxa_irs_extra")} value={form.taxaIrsExtra * 100} onChange={(v) => set("taxaIrsExtra", v / 100)} suffix="%" step={0.0001} disabled={ro} />
                        </>
                      )}
                    </div>
                  </div>
                )}

                {tab === "notas" && (
                  <div className="space-y-1.5" role="tabpanel">
                    <Label className="text-xs text-muted-foreground">{tr("month_editor.notas")}</Label>
                    <Textarea value={form.notes} disabled={ro} onChange={(e) => set("notes", e.target.value)} rows={3} placeholder={tr("month_editor.ex_subsidio_de_ferias_pago_neste_mes")} aria-label={tr("month_editor.notas_do_mes")} className="text-sm" />
                  </div>
                )}
            </div>
            </>)}

          </div>
        </div>

        {!isDraft && (features.divisao || features.movimentos) && <DivisionGlance month={month} onOpen={openDivision} />}

        <DialogFooter className="shrink-0 border-t border-border bg-background px-6 py-4">
          {saveError && <p role="alert" className="w-full text-sm text-destructive" data-testid="error-save-month">{saveError}</p>}
          <div className="mr-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" disabled={save.settings.isPending} data-testid="button-template-menu">
                  {tr("month_editor.modelo")}<ChevronDown className="h-4 w-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem data-testid="button-save-template" onSelect={() => saveTemplate(monthTemplateJson(form), tr("month_editor.modelo_guardado"))}>
                  {tr("division_panel.guardar_como_modelo")}
                </DropdownMenuItem>
                {hasTemplate && (
                  <DropdownMenuItem data-testid="button-remove-template" onSelect={() => saveTemplate("", "Modelo removido.")}>
                    {tr("month_editor.remover_modelo")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Button variant="ghost" onClick={requestClose} data-testid="button-close-month-editor">
            {tr("month_editor.fechar")}
          </Button>
          <Button onClick={persist} disabled={isClosedMonth || save.month.isPending || save.createMonth.isPending || save.allocation.isPending} data-testid="button-save-month">
            {save.month.isPending || save.createMonth.isPending ? tr("month_editor.a_guardar") : isDraft || Object.keys(editableMonthPatch(form, month)).length ? tr("month_editor.guardar_vencimento") : tr("month_editor.concluir")}
          </Button>
        </DialogFooter>
      </DialogContent>
    {confirmDialog}
    </Dialog>
  );
}

/** Valor calculado (sem caixa), alinhado com os números e o «€» dos campos acima. */
function FixedValue({ value, className = "", testId }: { value: number; className?: string; testId?: string }) {
  return (
    <span className={`relative w-40 shrink-0 pr-[41px] text-right ${className}`} data-testid={testId}>
      <b className="tnum">{fmtEur(value).replace(/\s*€/, "")}</b>
      <span className="absolute right-[13px] top-1/2 -translate-y-1/2 text-xs font-normal text-muted-foreground">€</span>
    </span>
  );
}
