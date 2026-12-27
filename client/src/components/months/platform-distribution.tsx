import { useIsMobile } from "@/hooks/use-mobile";
import { MobileLine, MobileStepper } from "@/components/mobile-line";
import { SEG_TRACK, segButton } from "@/components/ui/segmented";
import { useMemo, useState } from "react";
import { tr, localDecimal } from "@/i18n/core";
import { Plus, Scale, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { errMsg } from "@/components/catalogs";
import { AssetsEditor, Donut, Slider } from "@/components/assets-editor";
import { NumberInput } from "@/components/number-input";
import { distribute, convertLines, equalParts, type DistLine, fmtEur } from "@shared/calc";

/** Cores das plataformas (a mesma plataforma tem sempre a mesma cor dentro de uma parcela). */
const PALETTE = ["#2a64b8", "#7a5bd0", "#2c9c8d", "#d97b57", "#c9a227", "#cc4f7e", "#4a8f3c", "#6b7a8c"];
const colorOf = (i: number) => PALETTE[i % PALETTE.length];

/** Barra com uma fatia por plataforma; o que falta detalhar fica a cinzento. */
function SplitBar({ parts, total }: { parts: { cents: number; color: string; label: string }[]; total: number }) {
  const t = Math.max(1, Math.round(total * 100));
  return (
    <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={parts.map((p) => `${p.label} ${fmtEur(p.cents / 100)}`).join(", ") || "Sem detalhe"}>
      {parts.map((p, i) => <span key={i} style={{ width: `${Math.min(100, (Math.max(0, p.cents) / t) * 100)}%`, background: p.color }} />)}
    </div>
  );
}

/**
 * Detalhe de uma parcela por plataforma (EVO-03). No cartão da parcela vê-se só um resumo. «Detalhar» abre uma janela com
 * o anel e o que falta à esquerda e, à direita, uma linha por plataforma (valor, cursor e ativos). Reparte-se por valor
 * (€) ou por percentagem, e os ativos de cada plataforma abrem noutra janela.
 */
export function PlatformDistribution({
  monthId, parcelId, parcelName, allocationId, total,
}: {
  monthId: number; parcelId: number; parcelName?: string; allocationId: number | null; total: number;
}) {
  const { data } = useAppState();
  const save = useSave();
  const { toast } = useToast();
  const saved = useMemo(() => (data?.allocationPlatforms ?? []).filter((l) => l.allocationId === allocationId).sort((a, b) => b.value - a.value), [data, allocationId]); // do maior para o menor
  const savedLines: DistLine[] = saved.map((l) => ({ platformId: l.platformId, mode: l.mode as DistLine["mode"], value: l.value }));
  const [open, setOpen] = useState(false);
  const mobile = useIsMobile();
  const [openLine, setOpenLine] = useState<number | null>(null);
  const [lines, setLines] = useState<DistLine[]>([]);
  const platforms = data?.platforms ?? [];
  const nameOf = (id: number) => platforms.find((x) => x.id === id)?.name ?? "—";
  const savedResult = distribute(total, savedLines);
  const mode: "fixo" | "percentagem" = lines[0]?.mode ?? savedLines[0]?.mode ?? "fixo";
  const r = distribute(total, lines);
  const totalCents = Math.max(1, Math.round(total * 100));
  const pctOf = (cents: number) => (cents / totalCents) * 100;
  const assetCount = (platformId: number) => (data?.allocationAssets ?? []).filter((x) => x.allocationId === allocationId && x.platformId === platformId).length;

  const begin = () => { setLines(savedLines.map((l) => ({ ...l }))); setOpenLine(savedLines.length ? 0 : null); setOpen(true); };
  const usable = (current: number) => platforms.filter((x) => (!x.archived || x.id === current) && (x.id === current || !lines.some((l) => l.platformId === x.id)));
  const addLine = () => {
    const free = platforms.find((x) => !x.archived && !lines.some((l) => l.platformId === x.id));
    if (!free) { toast({ title: tr("platform_distribution.sem_plataformas_disponiveis"), description: tr("platform_distribution.cria_plataformas_em_organizar_platafor"), variant: "destructive" }); return; }
    setLines([...lines, { platformId: free.id, mode, value: 0 }]);
    setOpenLine(lines.length);
  };
  const patchLine = (i: number, patch: Partial<DistLine>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const switchMode = (m: "fixo" | "percentagem") => { if (m !== mode) setLines(convertLines(total, lines, m)); };
  const equalise = () => {
    if (lines.length === 0) return;
    const parts = equalParts(mode === "fixo" ? total : 100, lines.length, 2);
    setLines(lines.map((l, i) => ({ ...l, value: parts[i] })));
  };
  const fillRest = (i: number) => {
    if (r.remainingCents <= 0) return;
    patchLine(i, { value: mode === "fixo" ? Math.round((lines[i].value + r.remainingCents / 100) * 100) / 100 : Math.round((lines[i].value + (r.remainingCents / totalCents) * 100) * 100) / 100 });
  };

  const submit = (after?: () => void) => {
    save.setDistribution.mutate({ monthId, parcelId, lines }, {
      onSuccess: () => {
        if (after) { setTimeout(after, 80); return; } // guardou para poder abrir os ativos: a janela fica aberta
        toast({ title: lines.length ? tr("platform_distribution.detalhe_guardado") : "Detalhe removido", description: tr("platform_distribution.planeamento_apenas_saldos_e_movimentos") });
        setOpen(false);
      },
      onError: (e) => toast({ title: tr("platform_distribution.nao_foi_possivel_guardar"), description: errMsg(e), variant: "destructive" }),
    });
  };
  // os ativos dependem do montante guardado de cada plataforma: se a linha mudou, guarda primeiro e só depois abre
  const sameAsSaved = (l: DistLine) => savedLines.some((s) => s.platformId === l.platformId && s.mode === l.mode && Math.abs(s.value - l.value) < 0.005) && savedLines.length === lines.length;
  const withAssets = (l: DistLine) => (go: () => void) => {
    if (!r.ok) { toast({ title: tr("platform_distribution.corrige_o_detalhe_primeiro"), description: r.error, variant: "destructive" }); return; }
    if (sameAsSaved(l)) go(); else submit(go);
  };

  const savedParts = saved.map((l, i) => ({ cents: savedResult.ok ? savedResult.amountsCents[i] ?? 0 : 0, color: colorOf(i), label: nameOf(l.platformId) }));
  const donutParts = lines.map((_, i) => ({ pct: r.ok ? pctOf(r.amountsCents[i] ?? 0) : 0, color: colorOf(i) }));
  const sliderStep = mode === "percentagem" ? 0.5 : total >= 1000 ? 5 : total >= 100 ? 1 : 0.5;
  const remainingUnits = mode === "fixo" ? r.remainingCents / 100 : (r.remainingCents / totalCents) * 100;

  return (
    <>
      {/* resumo no cartão da parcela */}
      <div className="space-y-2" data-testid={`detail-${parcelId}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs font-semibold text-primary" onClick={begin} disabled={allocationId == null}
            title={allocationId == null ? tr("platform_distribution.guarda_a_divisao_do_mes_primeiro") : undefined} data-testid={`button-distribute-${parcelId}`}>
            {saved.length ? tr("platform_distribution.detalhe_por_plataforma_length", { length: saved.length }) : tr("platform_distribution.detalhar_por_plataforma")}
          </Button>
          {saved.length > 0 && savedResult.ok && (
            <span className="text-xs text-muted-foreground" data-testid={`detail-status-${parcelId}`}>
              {savedResult.remainingCents > 0
                ? <><span className="font-medium text-warning">{tr("platform_distribution.por_detalhar", { valor: fmtEur(savedResult.remainingCents / 100) })}</span></>
                : <><span className="font-medium text-success">{tr("platform_distribution.detalhe_completo")}</span></>}
            </span>
          )}
          {saved.length > 0 && !savedResult.ok && <span className="text-xs font-medium text-destructive" role="alert">{tr("platform_distribution.excede_o_total_da_parcela_corrige_o_de")}</span>}
        </div>
        {saved.length > 0 && savedResult.ok && (
          <>
            {!mobile && <SplitBar parts={savedParts} total={total} />}
            {mobile ? (
              <ul className="space-y-2" data-testid={`detail-rows-${parcelId}`}>
                {saved.map((l, i) => {
                  const cents = savedResult.amountsCents[i] ?? 0;
                  return (
                    <li key={l.platformId} className="space-y-1">
                      <div className="flex items-baseline gap-2 text-sm">
                        <span className="min-w-0 flex-1 wrap-break-word">{nameOf(l.platformId)}{assetCount(l.platformId) > 0 && <span className="text-xs text-muted-foreground"> · {assetCount(l.platformId)} {assetCount(l.platformId) === 1 ? "ativo" : "ativos"}</span>}</span>
                        <span className="tnum font-semibold">{fmtEur(cents / 100)}</span>
                        <span className="tnum text-xs text-muted-foreground">{localDecimal(pctOf(cents).toFixed(1))} %</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full" style={{ width: `${Math.min(100, pctOf(cents))}%`, background: colorOf(i) }} /></div>
                    </li>
                  );
                })}
              </ul>
            ) : (
            <ul className="flex flex-wrap gap-1.5 text-[11px]">
              {saved.map((l, i) => (
                <li key={l.platformId} className="flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-0.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: colorOf(i) }} aria-hidden />
                  {nameOf(l.platformId)} <span className="tnum text-muted-foreground">{fmtEur((savedResult.amountsCents[i] ?? 0) / 100)}</span>
                  {assetCount(l.platformId) > 0 && <span className="text-muted-foreground">· {assetCount(l.platformId)} {assetCount(l.platformId) === 1 ? "ativo" : "ativos"}</span>}
                </li>
              ))}
            </ul>
            )}
          </>
        )}
      </div>

      {/* janela de edição */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="flex flex-col gap-0 p-0 sm:rounded-2xl" data-testid={`panel-distribute-${parcelId}`}
          // inline: o CSS global das janelas (sem camada) limita a largura e a altura e ganharia às classes
          style={{ width: "min(62rem, calc(100dvw - 1rem))", maxWidth: "calc(100dvw - 1rem)", maxHeight: "calc(100dvh - 1rem)", overflow: "hidden" }}
        >
          <DialogHeader className="space-y-1 border-b border-border p-5 pr-14 text-left">
            <DialogTitle>{tr("platform_distribution.detalhar_titulo", { parcela: parcelName ?? tr("platform_distribution.parcela_generica"), total: fmtEur(total) })}</DialogTitle>
            <DialogDescription>{tr("platform_distribution.por_plataforma_e_dentro_de_cada_uma_po")}</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <div className="flex flex-col gap-5 md:flex-row">
              {/* resumo sempre à vista */}
              <div className="flex shrink-0 flex-col items-stretch gap-3 md:w-56" data-testid={`summary-dist-${parcelId}`}>
                <div className="hidden justify-center md:flex">
                  <Donut size={170} parts={donutParts} center={fmtEur(r.distributedCents / 100)} sub={tr("platform_distribution.sub_distribuido")} />
                </div>
                <div className="md:hidden"><SplitBar parts={lines.map((l, i) => ({ cents: r.ok ? r.amountsCents[i] ?? 0 : 0, color: colorOf(i), label: nameOf(l.platformId) }))} total={total} /></div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm md:flex-col md:items-center md:gap-0.5">
                  <span>{tr("platform_distribution.distribuido")} <b className="tnum">{fmtEur(r.distributedCents / 100)}</b></span>
                  <span>{tr("division_glance.restante")} <b className={`tnum ${r.remainingCents < 0 ? "text-destructive" : r.remainingCents === 0 && lines.length > 0 ? "text-success" : ""}`}>{fmtEur(r.remainingCents / 100)}</b></span>
                  {mode === "percentagem" && lines.length > 0 && <span className="text-xs text-muted-foreground">{tr("platform_distribution.percent_distribuido", { valor: r.percentSum.toFixed(2) })}</span>}
                </div>
                {!r.ok && <p className="text-center text-xs font-medium text-destructive" role="alert" data-testid={`error-dist-${parcelId}`}>{r.error}</p>}
                <div className={SEG_TRACK} role="radiogroup" aria-label={tr("platform_distribution.repartir_por")} data-testid={`select-dist-mode-${parcelId}`}>
                  {([["fixo", "Valor (€)"], ["percentagem", "Percentagem"]] as const).map(([m, label]) => (
                    <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => switchMode(m)} data-testid={`mode-dist-${parcelId}-${m}`}
                      className={segButton(mode === m, "flex-1 text-xs")}>{label}</button>
                  ))}
                </div>
                <Button variant="outline" size="sm" className="min-h-9 gap-1.5" onClick={equalise} disabled={lines.length < 2} data-testid={`button-equalise-${parcelId}`}>
                  <Scale className="h-4 w-4" aria-hidden />{tr("platform_distribution.dividir_igualmente")}
                </Button>
              </div>

              {/* uma linha por plataforma */}
              <div className="min-w-0 flex-1 space-y-2.5">
                {lines.length === 0 && (
                  <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                    {tr("platform_distribution.sem_plataformas_o_valor_fica_integralm")}
                  </p>
                )}
                {lines.map((l, i) => {
                  const savedIdx = savedResult.ok ? saved.findIndex((s) => s.platformId === l.platformId) : -1;
                  const amount = r.ok ? (r.amountsCents[i] ?? 0) / 100 : 0;
                  if (mobile) return (
                    <MobileLine key={`${l.platformId}-${i}`} testId={`dist-line-${parcelId}-${i}`} open={openLine === i} onToggle={() => setOpenLine(openLine === i ? null : i)}
                      color={colorOf(i)} name={nameOf(l.platformId)} amount={amount} share={`${localDecimal(pctOf(r.amountsCents[i] ?? 0).toFixed(1))} %`}>
                      <MobileStepper value={l.value} step={mode === "fixo" ? 10 : 1} decimals={mode === "fixo" ? 2 : 4} onChange={(v) => patchLine(i, { value: v })} name={nameOf(l.platformId)}
                        label={`${mode === "fixo" ? tr("platform_distribution.valor_em_euros") : tr("platform_distribution.percentagem")} de ${nameOf(l.platformId)}`} testId={`input-dist-value-${parcelId}-${i}`}
                        aside={mode === "fixo" ? `${localDecimal(pctOf(r.amountsCents[i] ?? 0).toFixed(1))} %` : "%"} />
                      <div className="flex items-center gap-2">
                        <Select value={String(l.platformId)} onValueChange={(v) => patchLine(i, { platformId: Number(v) })}>
                          <SelectTrigger className="h-11 min-w-0 flex-1 text-sm" aria-label={tr("platform_distribution.plataforma")} data-testid={`select-dist-platform-${parcelId}-${i}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {usable(l.platformId).map((x) => <SelectItem key={x.id} value={String(x.id)}>{x.name}{x.archived ? " (arquivada)" : ""}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-muted-foreground hover:text-destructive" aria-label={tr("platform_distribution.remover_v1", { v1: nameOf(l.platformId) })} onClick={() => { setLines(lines.filter((_, k) => k !== i)); setOpenLine(null); }}>
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {allocationId != null && (
                          <AssetsEditor
                            monthId={monthId} parcelId={parcelId} allocationId={allocationId} platformId={l.platformId} platformName={nameOf(l.platformId)}
                            amount={savedIdx >= 0 && savedResult.ok ? (savedResult.amountsCents[savedIdx] ?? 0) / 100 : amount}
                            disabledReason={amount <= 0 ? tr("platform_distribution.indica_primeiro_um_valor_para_esta_pla") : null}
                            beforeOpen={withAssets(l)}
                          />
                        )}
                        {r.remainingCents > 0 && <button type="button" onClick={() => fillRest(i)} className="ml-auto text-xs font-medium text-primary">{tr("platform_distribution.restante")}</button>}
                      </div>
                    </MobileLine>
                  );
                  return (
                    <section key={`${l.platformId}-${i}`} className="space-y-1.5 rounded-xl border border-card-border bg-card p-3" aria-label={nameOf(l.platformId)} data-testid={`dist-line-${parcelId}-${i}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: colorOf(i) }} aria-hidden />
                        <Select value={String(l.platformId)} onValueChange={(v) => patchLine(i, { platformId: Number(v) })}>
                          <SelectTrigger className="h-10 min-w-0 flex-1 basis-40 text-sm" aria-label={tr("platform_distribution.plataforma")} data-testid={`select-dist-platform-${parcelId}-${i}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {usable(l.platformId).map((x) => <SelectItem key={x.id} value={String(x.id)}>{x.name}{x.archived ? " (arquivada)" : ""}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <NumberInput value={l.value} onCommit={(v) => patchLine(i, { value: v })} decimals={mode === "fixo" ? 2 : 4} label={`${mode === "fixo" ? tr("platform_distribution.valor_em_euros") : tr("platform_distribution.percentagem")} de ${nameOf(l.platformId)}`} className="h-10 w-24 text-sm" testId={`input-dist-value-${parcelId}-${i}`} />
                        <span className="w-4 text-sm text-muted-foreground">{mode === "fixo" ? "€" : "%"}</span>
                        {allocationId != null && (
                          <AssetsEditor
                            monthId={monthId} parcelId={parcelId} allocationId={allocationId} platformId={l.platformId} platformName={nameOf(l.platformId)}
                            amount={savedIdx >= 0 && savedResult.ok ? (savedResult.amountsCents[savedIdx] ?? 0) / 100 : amount}
                            disabledReason={amount <= 0 ? tr("platform_distribution.indica_primeiro_um_valor_para_esta_pla") : null}
                            beforeOpen={withAssets(l)}
                          />
                        )}
                        <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0 text-muted-foreground hover:text-destructive" aria-label={tr("platform_distribution.remover_v1", { v1: nameOf(l.platformId) })} onClick={() => setLines(lines.filter((_, k) => k !== i))}>
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <div className="min-w-[10rem] flex-1 basis-full sm:basis-0"><Slider value={l.value} scale={mode === "fixo" ? total : 100} limit={l.value + Math.max(0, remainingUnits)} step={sliderStep} onChange={(v) => patchLine(i, { value: Math.round(v * 100) / 100 })} label={tr("platform_distribution.cursor_de_v1", { v1: nameOf(l.platformId) })} color={colorOf(i)} /></div>
                        <span className="tnum ml-auto text-xs text-muted-foreground sm:w-36 sm:shrink-0 sm:text-right">
                          {mode === "percentagem" ? fmtEur(amount) : `${localDecimal(pctOf(r.amountsCents[i] ?? 0).toFixed(1))} % da parcela`}
                        </span>
                        <button type="button" onClick={() => fillRest(i)} className={`shrink-0 text-xs font-medium text-primary hover:underline ${r.remainingCents > 0 ? "" : "invisible"}`} title={tr("platform_distribution.poe_nesta_plataforma_o_que_falta_distr")}>{tr("platform_distribution.restante")}</button>
                      </div>
                    </section>
                  );
                })}
                {mobile && <Button variant="outline" className="min-h-11 w-full gap-1.5 border-[1.5px] border-dashed border-primary font-semibold text-primary" onClick={addLine} data-testid={`button-add-dist-line-${parcelId}`}><Plus className="h-4 w-4" aria-hidden />{tr("platform_distribution.adicionar_plataforma")}</Button>}
              </div>
            </div>
          </div>

          <DialogFooter className="flex-row flex-wrap items-center gap-2 border-t border-border bg-background p-4 sm:space-x-0">
            {!mobile && <>
              <Button variant="outline" className="min-h-10 gap-1.5" onClick={addLine} data-testid={`button-add-dist-line-${parcelId}`}><Plus className="h-4 w-4" aria-hidden />{tr("platform_distribution.adicionar_plataforma")}</Button>
              <span className="flex-1" />
            </>}
            <Button variant={mobile ? "outline" : "ghost"} className="min-h-10 max-md:min-h-11 max-md:flex-1" onClick={() => setOpen(false)}>{tr("platform_distribution.cancelar")}</Button>
            <Button className="min-h-10 max-md:min-h-11 max-md:flex-1" disabled={!r.ok || save.setDistribution.isPending} onClick={() => submit()} data-testid={`button-save-dist-${parcelId}`}>{tr("platform_distribution.guardar_detalhe")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
