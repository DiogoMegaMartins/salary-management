import { useEffect, useRef, useState } from "react";
import { tr } from "@/i18n/core";
import { useLocation } from "wouter";
import { useConfirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import type { Month } from "@shared/schema";
import { errMsg } from "@/components/catalogs";
import { monthNames, availableOf, descontosOf, fmtEur, grossOf, mealOf } from "@shared/calc";
import { editableMonthPatch } from "@shared/month-patch";
import { monthTemplateJson, parseMonthTemplate } from "@shared/month-template";
import { NumberField } from "@/components/months/number-field";
import { DivisionGlance } from "@/components/months/division-glance";
import { Summary } from "@/components/months/summary";

export function MonthEditor({ month, isNew, onClose }: { month: Month; isNew: boolean; onClose: () => void }) {
  const { data } = useAppState();
  const features = useFeatures();
  const save = useSave();
  const { toast } = useToast();
  const [form, setForm] = useState<Month>(month);
  const [saveError, setSaveError] = useState("");
  useEffect(() => setForm(month), [month.id]);

  const settings = data!.settings;

  const available = availableOf(form, settings);
  const isClosedMonth = month.status === "fechado";

  const set = <K extends keyof Month>(key: K, value: Month[K]) => setForm((f) => ({ ...f, [key]: value }));

  const isDraft = month.id < 0;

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

  /** Modelo para os meses novos: guarda os valores do recibo que estão agora no formulário (mesmo por guardar). */
  const hasTemplate = !!parseMonthTemplate(settings.monthTemplate);
  const saveTemplate = (json: string, title: string) =>
    save.settings.mutate({ monthTemplate: json }, { onSuccess: () => toast({ title }), onError: (err: any) => toast({ title: tr("month_editor.nao_foi_possivel_guardar_o_modelo"), description: errMsg(err), variant: "destructive" }) });

  const persist = () => {
    if (!form.label || !form.label.trim()) {
      toast({ title: tr("month_editor.etiqueta_obrigatoria"), description: tr("month_editor.indica_um_nome_para_o_mes"), variant: "destructive" });
      return;
    }
    setSaveError("");
    const patch = editableMonthPatch(form, isDraft ? undefined : month);
    if (!isDraft && !Object.keys(patch).length) { onClose(); return; }
    if (isDraft) {
      save.createMonth.mutate(patch as any, {
        onSuccess: () => {
          toast({ title: tr("month_editor.mes_criado"), description: `${form.label} ${form.year}` });
          onClose();
        },
        onError: (err: any) => {
          setSaveError(errMsg(err));
          toast({
            title: tr("month_editor.erro_ao_criar_o_mes"),
            description: err?.message ?? "Não foi possível guardar. Tenta novamente.",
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
          onError: (err: any) => {
            setSaveError(errMsg(err));
            toast({
              title: tr("month_editor.erro_ao_guardar_o_mes"),
              description: err?.message ?? "Não foi possível guardar. Tenta novamente.",
              variant: "destructive",
            });
          },
        },
      );
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && requestClose()}>
      <DialogContent
        className="month-editor flex max-h-[90dvh] max-w-3xl flex-col gap-0 overflow-hidden p-0"
        data-testid="month-editor"
        // sem isto o primeiro campo (Etiqueta) fica com o cursor assim que o mês abre, e no telemóvel abre o teclado
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="shrink-0 px-6 pt-6">
          <DialogTitle>
            {form.label} <span className="text-muted-foreground">{form.year}</span>
          </DialogTitle>
          <DialogDescription>
            {isNew ? (hasTemplate ? tr("month_editor.ja_vem_preenchido_com_o_teu_modelo_aju") : tr("month_editor.preenche_os_valores_do_recibo")) : tr("month_editor.edita_os_valores_do_recibo")}
          </DialogDescription>
        </DialogHeader>

        <div className="month-editor-body min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-4">
        <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">{tr("month_editor.etiqueta")}</Label>
                <Input
                  value={form.label}
                  onChange={(e) => set("label", e.target.value)}
                  className="h-9 text-sm"
                  aria-label={tr("month_editor.etiqueta_do_mes")}
                  data-testid="input-label"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">{tr("inicio_summary.mes")}</Label>
                <Select value={String(form.month)} onValueChange={(v) => set("month", Number(v))}>
                  <SelectTrigger aria-label={tr("inicio_summary.mes")} className="h-9 text-sm" data-testid="select-month">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {monthNames().map((m, i) => (
                      <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <NumberField label={tr("filter_bar.ano")} value={form.year} onChange={(v) => set("year", v)} suffix="" step={1} />
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr("month_editor.rendimentos")}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <NumberField label={tr("month_editor.vencimento_base")} value={form.base} onChange={(v) => set("base", v)} testId="input-base" />
                <NumberField
                  label={tr("month_editor.retribuicao_extraordinaria")}
                  value={form.extraordinaria}
                  onChange={(v) => set("extraordinaria", v)}
                />
                <NumberField
                  label={tr("month_editor.outros_rend_suj_irs_e_ss")}
                  value={form.outrosIrsSs}
                  onChange={(v) => set("outrosIrsSs", v)}
                />
                <NumberField
                  label={tr("month_editor.outros_rend_suj_irs")}
                  value={form.outrosIrs}
                  onChange={(v) => set("outrosIrs", v)}
                  hint={settings.excludeOutrosIrsFromNet ? tr("month_editor.excluido_do_liquido_definicoes") : undefined}
                />
                <NumberField label={tr("month_editor.rendimentos_isentos")} value={form.isentos} onChange={(v) => set("isentos", v)} />
                {features.irsJovem && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">{tr("month_editor.irs_jovem")}</Label>
                  <Select value={form.irsJovem || "nenhum"} onValueChange={(v) => set("irsJovem", v === "nenhum" ? "" : v)}>
                    <SelectTrigger aria-label={tr("month_editor.irs_jovem")} className="h-9 text-sm" data-testid="select-irs-jovem">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nenhum">{tr("month_editor.nao_aplicavel")}</SelectItem>
                      {["1º ano", "2º ano", "3º ano", "4º ano", "5º ano", "6º ano", "7º ano", "8º ano", "9º ano", "10º ano"].map((y) => (
                        <SelectItem key={y} value={y}>{y}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr("month_editor.descontos")}</p>
                <Select value={form.descontosMode} onValueChange={(v) => set("descontosMode", v)}>
                  <SelectTrigger aria-label={tr("month_editor.modo_dos_descontos")} className="h-8 w-[210px] text-xs" data-testid="select-descontos-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">{tr("month_editor.calcular_pela_formula")}</SelectItem>
                    <SelectItem value="manual">{tr("month_editor.valor_do_recibo_manual")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.descontosMode === "manual" ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <NumberField
                    label={tr("month_editor.descontos_recibo")}
                    value={form.descontosManual}
                    onChange={(v) => set("descontosManual", v)}
                    testId="input-descontos"
                  />
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  <NumberField
                    label={tr("month_editor.taxa_seguranca_social")}
                    value={form.taxaSs * 100}
                    onChange={(v) => set("taxaSs", v / 100)}
                    suffix="%"
                    step={0.001}
                  />
                  <NumberField
                    label={tr("month_editor.taxa_irs_base")}
                    value={form.taxaIrsBase * 100}
                    onChange={(v) => set("taxaIrsBase", v / 100)}
                    suffix="%"
                    step={0.0001}
                  />
                  <NumberField
                    label={tr("month_editor.taxa_irs_extra")}
                    value={form.taxaIrsExtra * 100}
                    onChange={(v) => set("taxaIrsExtra", v / 100)}
                    suffix="%"
                    step={0.0001}
                  />
                </div>
              )}
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {tr("month_editor.subsidio_de_alimentacao")}
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <NumberField label={tr("month_editor.valor_diario")} value={form.mealDaily} onChange={(v) => set("mealDaily", v)} />
                <NumberField label={tr("month_editor.dias_no_mes")} value={form.mealDays} onChange={(v) => set("mealDays", v)} suffix="dias" step={0.5} />
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">{tr("dashboard.total")}</Label>
                  <div className="tnum flex h-9 items-center rounded-md border border-border bg-muted/40 px-3 text-sm">
                    {fmtEur(mealOf(form))}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("month_editor.notas")}</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
                rows={2}
                placeholder={tr("month_editor.ex_subsidio_de_ferias_pago_neste_mes")}
                aria-label={tr("month_editor.notas_do_mes")}
                className="text-sm"
              />
            </div>

            <div className="grid gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-4">
              <Summary label={tr("month_editor.bruto")} value={fmtEur(grossOf(form))} />
              <Summary label={tr("month_editor.descontos")} value={fmtEur(descontosOf(form))} />
              <Summary label={tr("month_editor.liquido")} value={fmtEur(available - (settings.includeMeal ? mealOf(form) : 0))} strong />
              <Summary label={tr("reconciliation_panel.disponivel")} value={fmtEur(available)} strong />
            </div>
          {!isDraft && (features.divisao || features.movimentos) && <DivisionGlance month={month} onOpen={openDivision} />}
        </div>
        </div>

        <DialogFooter className="shrink-0 border-t border-border bg-background px-6 py-4">
          {saveError && <p role="alert" className="w-full text-sm text-destructive" data-testid="error-save-month">{saveError}</p>}
          <div className="mr-auto flex flex-wrap gap-2">
            <Button
              variant="outline" size="sm" disabled={save.settings.isPending} data-testid="button-save-template"
              onClick={() => saveTemplate(monthTemplateJson(form), "Modelo guardado: os meses novos começam com estes valores.")}
            >
              {tr("division_panel.guardar_como_modelo")}
            </Button>
            {hasTemplate && (
              <Button variant="ghost" size="sm" disabled={save.settings.isPending} data-testid="button-remove-template" onClick={() => saveTemplate("", "Modelo removido.")}>
                {tr("month_editor.remover_modelo")}
              </Button>
            )}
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
