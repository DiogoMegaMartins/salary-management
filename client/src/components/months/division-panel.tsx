import { localDecimal } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SEG_TRACK, segButton } from "@/components/ui/segmented";
import { useMemo, useState } from "react";
import { tr } from "@/i18n/core";
import { Minus, Plus, Save, Wand2, Scale, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useConfirm } from "@/components/confirm";
import { useAppState, useSave } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import type { Month } from "@shared/schema";
import { errMsg } from "@/components/catalogs";
import { allocationAmount, allocatedTotal, availableOf, fmtEur } from "@shared/calc";
import { divisionStatus, shareOf } from "@shared/division";
import { isValidDecimalDraft, parseDecimalDraft, isValidEuroDraft, parseEuroDraft, formatNumberForInput } from "@/components/months/number-field";
import { Donut } from "@/components/assets-editor";
import { PlatformDistribution } from "@/components/months/platform-distribution";
import { DistributeLeftoverDialog, type LeftoverChange } from "@/components/months/distribute-leftover-dialog";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Divisão do salário de um mês por parcelas: escolher as que entram, ver de relance o que sobra e repartir. */
export function DivisionPanel({ month }: { month: Month }) {
  const { data } = useAppState();
  const features = useFeatures();
  const save = useSave();
  const { toast } = useToast();
  const { ask, dialog: confirmDialog } = useConfirm();
  const mobile = useIsMobile();
  const [leftoverOpen, setLeftoverOpen] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null); // um cartão de parcela aberto de cada vez
  const parcels = useMemo(
    () => (data?.parcels ?? []).filter((p) => !p.archived).sort((a, b) => a.sortOrder - b.sortOrder),
    [data?.parcels],
  );
  const allocations = (data?.allocations ?? []).filter((a) => a.monthId === month.id);
  const available = availableOf(month, data!.settings); // rendimento: é a base das parcelas em %
  const carry = month.carryIn ?? 0; // transporte do mês anterior: dinheiro por distribuir que não é rendimento
  const total = available + carry;
  const rows = parcels.map((p) => {
    const a = allocations.find((x) => x.parcelId === p.id);
    const included = (a?.included ?? 1) !== 0;
    const mode = a?.mode ?? p.defaultMode;
    const value = a?.value ?? 0;
    const amount = included ? allocationAmount({ mode, value }, available) : 0;
    return { p, a, included, mode, value, amount };
  });
  // o mesmo total do servidor, do Fecho e do assistente: conta todas as alocações do mês, mesmo as de parcelas arquivadas
  const allocated = allocatedTotal(allocations, available);
  const { status, remaining } = divisionStatus(total, allocated);
  const isClosedMonth = month.status === "fechado";

  const write = (r: (typeof rows)[number], patch: { mode?: string; value?: number; included?: boolean }) =>
    save.allocation.mutate({ monthId: month.id, parcelId: r.p.id, mode: patch.mode ?? r.mode, value: patch.value ?? r.value, included: patch.included });
  const setMode = (r: (typeof rows)[number], mode: "fixo" | "percentagem") => {
    if (mode === r.mode) return;
    // converte para o valor equivalente, para a parcela não mudar ao trocar de € para %
    const value = available > 0 ? (mode === "fixo" ? round2(r.amount) : Math.round((r.amount / available) * 1e6) / 1e4) : r.value;
    write(r, { mode, value });
  };
  const nudge = (r: (typeof rows)[number], dir: 1 | -1) => {
    const step = r.mode === "fixo" ? 10 : 1;
    write(r, { value: Math.max(0, round2(r.value + dir * step)) });
  };

  const applyLeftover = async (changes: LeftoverChange[]) => {
    try {
      for (const c of changes) {
        await save.allocation.mutateAsync({ monthId: month.id, parcelId: c.id, mode: "fixo", value: c.amount });
      }
      setLeftoverOpen(false);
      toast({ title: tr("division_panel.divisao_atualizada"), description: tr("division_panel.v1_distribuidos", { v1: fmtEur(remaining) }) });
    } catch (e) {
      toast({ title: tr("division_panel.nao_foi_possivel_distribuir"), description: errMsg(e), variant: "destructive" });
    }
  };

  const hasData = allocations.some((a) => a.value !== 0);
  const applyModel = async () => {
    if (hasData && !(await ask(tr("division_panel.aplicar_o_modelo_a_este_mes"), tr("division_panel.substitui_a_divisao_atual_das_parcelas")))) return;
    save.applyRules.mutate(month.id, {
      onSuccess: (res: { modelo?: { semDetalhe?: number[] } } | undefined) => {
        const sem: number[] = res?.modelo?.semDetalhe ?? [];
        toast({
          title: tr("division_panel.modelo_aplicado"),
          description: sem.length
            ? tr("division_panel.sem_detalhe_por_plataforma_nao_cabia_n", { v1: sem.map((id) => parcels.find((p) => p.id === id)?.name ?? "").filter(Boolean).join(", ") })
            : tr("division_panel.a_divisao_deste_mes_passou_a_seguir_o_"),
        });
      },
      onError: (e) => toast({ title: tr("division_panel.nao_foi_possivel_aplicar_o_modelo"), description: errMsg(e), variant: "destructive" }),
    });
  };

  const saveModel = () => save.saveAsRules.mutate(month.id, { onSuccess: () => toast({ title: tr("login.card.modelo_guardado"), description: tr("division_panel.esta_divisao_passou_a_ser_o_modelo_das") }) });
  const counted = rows.filter((r) => r.included && r.amount > 0);
  return (
    <div className="space-y-4" data-testid="division-panel">
      {/* visão de relance */}
      <section
        aria-label={tr("division_panel.resumo_da_divisao")}
        className={`space-y-4 rounded-2xl border p-4 sm:p-5 ${status === "completo" ? "border-primary/30 bg-primary/5" : status === "excede" ? "border-destructive/30 bg-destructive/5" : "border-card-border bg-card"}`}
        data-testid="division-summary"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{tr("division_panel.disponivel_este_mes")}</p>
            <p className="tnum text-2xl font-semibold" data-testid="division-available">{fmtEur(total)}</p>
            {carry > 0 && <p className="text-xs text-muted-foreground" data-testid="division-carry">{tr("division_panel.inclui_transportado", { valor: fmtEur(carry) })}</p>}
          </div>
          <div className="sm:text-right" role="status" aria-live="polite" data-testid="division-status">
            {status === "completo" && <p className="text-sm font-medium text-success">{tr("division_panel.tudo_distribuido")}</p>}
            {status === "livre" && <p className="text-sm font-medium">{tr("division_panel.por_distribuir")} <span className="tnum text-warning">{fmtEur(remaining)}</span></p>}
            {status === "excede" && <p className="text-sm font-medium text-destructive">{tr("division_panel.excede_em")} <span className="tnum">{fmtEur(-remaining)}</span></p>}
            <p className="text-xs text-muted-foreground">{tr("division_panel.alocado")} <span className="tnum">{fmtEur(allocated)}</span> {tr("division_panel.restante")} <span className="tnum" data-testid="badge-remaining">{fmtEur(remaining)}</span></p>
          </div>
        </div>
        {/* anel com o total ao meio e, por baixo, a lista: percentagem antes do valor */}
        <div className="flex justify-center" role="img" aria-label={tr("division_panel.divisao_v1", { v1: counted.map((r) => `${r.p.name} ${fmtEur(r.amount)}`).join(", ") || "sem valores" })} data-testid="division-bar">
          <Donut size={176} parts={counted.map((r) => ({ pct: total > 0 ? (r.amount / total) * 100 : 0, color: r.p.color }))} center={fmtEur(allocated)} sub={tr("platform_distribution.sub_distribuido")} />
        </div>
        <ul className="mx-auto grid w-full max-w-md grid-cols-[auto_minmax(0,1fr)_auto_auto] gap-x-2 gap-y-2" data-testid="division-rows">
          {counted.map((r) => (
            <li key={r.p.id} className="col-span-4 grid grid-cols-subgrid items-baseline text-sm">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.p.color }} aria-hidden />
              <span className="min-w-0 wrap-break-word">{r.p.name}</span>
              <span className="tnum border-r border-border pr-2 text-right text-xs text-muted-foreground" data-testid={`share-row-${r.p.id}`}>{localDecimal(String(shareOf(r.amount, total)))} %</span>
              <span className="tnum text-right font-semibold">{fmtEur(r.amount)}</span>
            </li>
          ))}
        </ul>
        {isClosedMonth && <p role="status" className="text-sm text-muted-foreground">{tr("division_panel.mes_fechado_reabre_o_em_fecho_e_planea")}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" className="h-9 gap-1.5" disabled={isClosedMonth || status !== "livre"} onClick={() => setLeftoverOpen(true)} data-testid="button-distribute-leftover">
            <Scale className="h-4 w-4" aria-hidden />
            {tr("division_panel.distribuir_o_que_sobra")}
          </Button>
          {mobile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="ml-auto h-9 gap-1.5" disabled={isClosedMonth} data-testid="button-model-menu">
                  {tr("division_panel.modelo")}<ChevronDown className="h-4 w-4 opacity-60" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem data-testid="button-apply-rules" disabled={save.applyRules.isPending} onSelect={() => void applyModel()}>
                  <Wand2 className="h-4 w-4" aria-hidden />{tr("division_panel.aplicar_modelo")}
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="button-save-as-rules" disabled={save.saveAsRules.isPending} onSelect={saveModel}>
                  <Save className="h-4 w-4" aria-hidden />{tr("division_panel.guardar_como_modelo")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
          <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-9 gap-1.5" data-testid="button-apply-rules" disabled={isClosedMonth || save.applyRules.isPending} onClick={applyModel}>
            <Wand2 className="h-4 w-4" aria-hidden />
            {tr("division_panel.aplicar_modelo")}
          </Button>
          <Button
            variant="outline" size="sm" className="h-9 gap-1.5" data-testid="button-save-as-rules"
            disabled={isClosedMonth || save.saveAsRules.isPending}
            onClick={saveModel}
          >
            <Save className="h-4 w-4" aria-hidden />
            {tr("division_panel.guardar_como_modelo")}
          </Button>
          </div>
          )}
        </div>
      </section>

      <p className="text-xs leading-relaxed text-muted-foreground">{tr("division_panel.os_valores_sao_guardados_ao_sair_de_ca")}</p>

      {/* parcelas: cada cartão abre e fecha, como as linhas das plataformas e dos ativos */}
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {rows.map((r) => {
          const open = openId === r.p.id;
          const barWidth = `${total > 0 ? Math.min(100, (r.amount / total) * 100) : 0}%`;
          return (
            <section
              key={r.p.id}
              className={`min-w-0 rounded-2xl border ${r.included ? "border-card-border bg-card" : "border-dashed border-border bg-transparent"}`}
              data-testid={`allocation-card-${r.p.id}`}
            >
              <button type="button" onClick={() => setOpenId(open ? null : r.p.id)} aria-expanded={open} className="block w-full rounded-2xl px-3 py-3 text-left sm:px-4" data-testid={`allocation-toggle-${r.p.id}`}>
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.p.color }} aria-hidden />
                  <span className={`min-w-0 flex-1 wrap-break-word text-sm font-medium ${r.included ? "" : "text-muted-foreground"}`}>{r.p.name}</span>
                  {r.included ? (
                    <>
                      <span className="tnum text-sm font-semibold">{fmtEur(r.amount)}</span>
                      <span className="tnum min-w-14 text-right text-xs text-muted-foreground">{localDecimal(String(shareOf(r.amount, total)))} %</span>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">{tr("division_panel.fora_deste_mes")}</span>
                  )}
                  <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
                </span>
                {!open && r.included && (
                  <span className="mt-2 block h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span className="block h-full" style={{ width: barWidth, background: r.p.color }} />
                  </span>
                )}
              </button>
              {open && (
                <fieldset disabled={isClosedMonth} className="min-w-0 space-y-3.5 px-3 pb-3 sm:px-4 sm:pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{tr("division_panel.entra_neste_mes")}</span>
                    <Switch
                      checked={r.included}
                      disabled={isClosedMonth}
                      aria-label={tr("division_panel.name_entra_neste_mes", { name: r.p.name })}
                      data-testid={`switch-include-${r.p.id}`}
                      onCheckedChange={(v) => write(r, { included: v })}
                    />
                  </div>
                  {r.included && (
                    <>
                  <div className="flex items-center gap-1 sm:gap-2">
                    <div className={cn(SEG_TRACK, "mr-auto shrink-0")} role="radiogroup" aria-label={tr("division_panel.modo_de_name", { name: r.p.name })}>
                      {(["fixo", "percentagem"] as const).map((m) => (
                        <button
                          key={m} type="button" role="radio" aria-checked={r.mode === m} disabled={isClosedMonth}
                          data-testid={`mode-${r.p.id}-${m}`}
                          onClick={() => setMode(r, m)}
                          className={segButton(r.mode === m, "min-w-7 px-2 text-xs sm:min-w-9 sm:px-3")}
                        >{m === "fixo" ? "€" : "%"}</button>
                      ))}
                    </div>
                    <Button type="button" variant="outline" size="icon" className="h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11" aria-label={tr("division_panel.diminuir_name", { name: r.p.name })} data-testid={`alloc-minus-${r.p.id}`} onClick={() => nudge(r, -1)}><Minus className="h-4 w-4" /></Button>
                    <Input
                      type="text"
                      inputMode="decimal"
                      aria-label={tr("division_panel.valor_de_name", { name: r.p.name })}
                      defaultValue={formatNumberForInput(r.value, r.mode === "percentagem" ? 4 : 2)}
                      key={`${r.p.id}-${r.mode}-${r.value}`}
                      onChange={(e) => {
                        if (!(r.mode === "percentagem" ? isValidDecimalDraft(e.target.value) : isValidEuroDraft(e.target.value))) e.target.value = e.target.value.slice(0, -1);
                      }}
                      onBlur={(e) => {
                        const raw = e.target.value;
                        const casas = r.mode === "percentagem" ? 4 : 2;
                        const parsed = raw === "" ? 0 : r.mode === "percentagem" ? parseDecimalDraft(raw) : parseEuroDraft(raw);
                        const v = parsed === null ? r.value : Math.max(0, parsed);
                        e.target.value = formatNumberForInput(v, casas);
                        // só se grava o que mudou no texto: sair do campo não arredonda um valor com mais casas
                        if (formatNumberForInput(v, casas) !== formatNumberForInput(r.value, casas)) write(r, { value: v });
                      }}
                      className="tnum h-9 w-28 shrink-0 px-1 text-center text-sm pointer-coarse:h-11"
                      data-testid={`input-alloc-${r.p.id}`}
                    />
                    <Button type="button" variant="outline" size="icon" className="h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11" aria-label={tr("division_panel.aumentar_name", { name: r.p.name })} data-testid={`alloc-plus-${r.p.id}`} onClick={() => nudge(r, 1)}><Plus className="h-4 w-4" /></Button>
                  </div>
                  {/* o montante já está no cabeçalho do cartão; aqui fica só para leitores de ecrã */}
                  <p className="sr-only" data-testid={`text-alloc-${r.p.id}`}>= {fmtEur(r.amount)}</p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div className="h-full" style={{ width: barWidth, background: r.p.color }} />
                  </div>
                  {features.plataformas && (
                    <PlatformDistribution monthId={month.id} parcelId={r.p.id} parcelName={r.p.name} allocationId={r.a?.id ?? null} total={r.amount} />
                  )}
                    </>
                  )}
                </fieldset>
              )}
            </section>
          );
        })}
      </div>
      {save.allocation.isPending && <p role="status" className="text-xs text-muted-foreground">{tr("division_panel.a_guardar_divisao")}</p>}
      {save.allocation.isError && <p role="alert" className="text-sm text-destructive">{tr("division_panel.nao_guardada", { erro: errMsg(save.allocation.error) })}</p>}

      <DistributeLeftoverDialog
        open={leftoverOpen}
        onOpenChange={setLeftoverOpen}
        remaining={remaining}
        parts={rows.filter((r) => r.included).map((r) => ({ id: r.p.id, name: r.p.name, amount: r.amount, fixed: r.mode === "fixo" }))}
        onApply={applyLeftover}
        busy={save.allocation.isPending}
      />
      {confirmDialog}
    </div>
  );
}
