import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { tr } from "@/i18n/core";
import { DashboardSubgoals, formatGoalMoney } from "@/components/dashboard-subgoals";
import { GoalPaceLine } from "@/components/insights";
import { cn } from "@/lib/utils";
import { goalChip } from "@shared/goals-view";
import { formatYearMonth } from "@shared/calc";
import type { buildDashboardModel } from "@/lib/dashboard-model";

export type Goal = NonNullable<ReturnType<typeof buildDashboardModel>>["goals"][number];
const TONE = { ok: "bg-success/15 text-success", warn: "bg-warning/15 text-warning", bad: "bg-destructive/15 text-destructive" } as const;

function Chip({ status }: { status: string }) {
  const c = goalChip(status);
  return c ? <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold", TONE[c.tone])} data-testid="goal-chip">{c.text}</span> : null;
}

const hasTarget = (g: Goal) => g.parcel.targetAmount != null && g.parcel.targetAmount > 0;
const money = (g: Goal) => (n: number) => formatGoalMoney(n, g.parcel.currency || "EUR");
const amounts = (g: Goal) => `${money(g)(g.acc)}${hasTarget(g) ? tr("goals_card.de_total", { total: money(g)(g.parcel.targetAmount!) }) : ""}`;

function incompleteNote(g: Goal) {
  return g.incomplete ? <p className="mt-1 text-xs text-destructive">{tr("goals_card.acumulado_incompleto", { taxas: g.missingRates.join(", ") })}</p> : null;
}

/** "~8 meses", "~1 mês" ou, a partir de 2 anos, "~24 anos": 288 meses lê-se mal. */
function span(months: number) {
  if (months >= 24) return tr("goals_card.anos", { n: Math.round(months / 12) });
  return tr("goals_card.meses", { n: months });
}

/** Uma linha do «Resumo», num cartão. */
function Row({ label, value, strong, testId }: { label: string; value: string; strong?: boolean; testId?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-3 rounded-xl border px-3.5 py-2.5 text-sm", strong ? "border-primary bg-primary/10" : "border-card-border")} data-testid={testId}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tnum font-semibold">{value}</dd>
    </div>
  );
}

function GoalSummary({ g }: { g: Goal }) {
  const m = money(g);
  const pct = Math.round(g.pct * 100);
  const known = hasTarget(g) && !g.incomplete;
  const open = known && g.missing > 0;
  const eta = g.paceInfo.projectedMonth;
  return (
    <>
      {hasTarget(g) && (
        <div className="space-y-1.5">
          <p className="tnum text-3xl font-bold">{pct}%</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: g.parcel.color }} />
          </div>
        </div>
      )}
      {incompleteNote(g)}
      {!hasTarget(g) && <p className="text-sm text-muted-foreground">{tr("goals_card.sem_objetivo_meta_principal")}</p>}
      {hasTarget(g) && g.incomplete && <p className="text-sm text-muted-foreground">{tr("goals_card.progresso_parcial")}</p>}
      <dl className="space-y-2">
        {open && <Row label={tr("goals_card.falta")} value={m(g.missing)} strong testId="goal-row-falta" />}
        {known && !open && <Row label={tr("goals_card.falta")} value={tr("goals_card.meta_concluida")} strong testId="goal-row-falta" />}
        <Row label={tr("goals_card.ja_tens")} value={amounts(g)} />
        {open && g.pace > 0 && <Row label={tr("goals_card.ritmo_atual")} value={tr("goals_card.por_mes", { valor: m(g.pace) })} />}
        {open && eta && <Row label={tr("goals_card.data_prevista")} value={formatYearMonth(eta)} />}
      </dl>
      {!g.incomplete && <GoalPaceLine pace={g.paceInfo} money={m} testId={`dashboard-goal-pace-${g.parcel.id}`} />}
    </>
  );
}

/**
 * Cartão de Metas do Início: cada meta é um cartão pequeno com o anel de progresso; nenhuma vem escolhida. Ao escolher
 * uma, abre uma janela (no telemóvel, quase o ecrã inteiro) com separadores «Resumo» (ritmo) e «Submetas».
 */
export function GoalsCard({ goals }: { goals: Goal[] }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [tab, setTab] = useState("resumo");
  if (goals.length === 0) {
    return <p className="py-6 text-center text-xs text-muted-foreground">{tr("goals_card.define_uma_meta_em_parcelas_e_metas_pa")}</p>;
  }
  const pct = (g: Goal) => Math.round(g.pct * 100);
  const opened = goals.find((g) => g.parcel.id === openId) ?? null;
  const eta = (g: Goal) => (hasTarget(g) && !g.incomplete && g.missing > 0 && g.monthsLeft ? tr("goals_card.para_chegar", { prazo: span(g.monthsLeft) }) : null);

  const cardRows = (g: Goal): [string, string][] => {
    if (!hasTarget(g)) return [[tr("goals_card.ja_tens"), money(g)(g.acc)]];
    const rows: [string, string][] = [[tr("goals_card.ja_tens"), `${pct(g)}%`]];
    if (!g.incomplete) rows.push([tr("parcel_detail.faltam"), g.missing > 0 ? money(g)(g.missing) : tr("goals_card.meta_concluida")]);
    if (!g.incomplete && g.missing > 0 && g.pace > 0) rows.push([tr("goals_card.ritmo_atual"), tr("goals_card.por_mes", { valor: money(g)(g.pace) })]);
    return rows;
  };

  return (
    <div className="space-y-4">
      <div role="group" aria-label={tr("dashboard.metas")} className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3">
        {goals.map((g) => {
          return (
            <button
              key={g.parcel.id} type="button" onClick={() => { setTab("resumo"); setOpenId(g.parcel.id); }} aria-haspopup="dialog"
              className={cn(
                "flex h-full min-w-0 flex-col gap-2 rounded-2xl border p-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11",
                "border-card-border bg-background/60",
              )}
              data-testid={`dashboard-goal-${g.parcel.id}`}
            >
              <span className="flex w-full min-w-0 items-center gap-2 text-sm font-semibold leading-tight"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: g.parcel.color }} aria-hidden /><span className="min-w-0 wrap-break-word">{g.parcel.name}</span></span>
              {hasTarget(g) && (
                <span className="block h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden><span className="block h-full rounded-full" style={{ width: `${Math.min(100, pct(g))}%`, background: g.parcel.color }} /></span>
              )}
              <span className="block w-full divide-y divide-border rounded-xl border border-border bg-card px-3 text-[13px]">
                {cardRows(g).map(([label, value]) => (
                  <span key={label} className="flex items-baseline justify-between gap-3 py-2">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="tnum text-right font-bold" style={{ whiteSpace: "normal" }}>{value}</span>
                  </span>
                ))}
              </span>
              <span className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <Chip status={g.paceInfo.status} />
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  {eta(g) && <span>{eta(g)}</span>}
                  {g.subs.length > 0 && <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground/80" data-testid={`dashboard-goal-subs-${g.parcel.id}`}>{tr("goals_card.n_submetas", { n: g.subs.length })}</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <Dialog open={opened !== null} onOpenChange={(o) => { if (!o) setOpenId(null); }}>
        {opened && <GoalDialogContent g={opened} tab={tab} setTab={setTab} />}
      </Dialog>
    </div>
  );
}

/** Janela com o detalhe de uma meta: «Resumo» (valor, o que falta, ritmo) e «Submetas». */
function GoalDialogContent({ g, tab, setTab }: { g: Goal; tab: string; setTab: (t: string) => void }) {
  return (
    <DialogContent
      className="goal-popup flex h-[500px] max-h-[calc(100dvh-2rem)] max-w-none flex-col gap-3 overflow-hidden p-4 sm:max-w-none"
      data-testid={`dashboard-goal-detail-${g.parcel.id}`}
    >
      <DialogHeader className="pr-10 text-left">
        <DialogTitle className="flex min-w-0 items-center gap-2 text-lg">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.parcel.color }} aria-hidden />
          <span className="min-w-0 wrap-break-word">{g.parcel.name}</span>
        </DialogTitle>
        <DialogDescription className="sr-only">{tr("goals_card.detalhe_de_name", { name: g.parcel.name })}</DialogDescription>
        <div><Chip status={g.paceInfo.status} /></div>
      </DialogHeader>
      <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col gap-3">
        <TabsList aria-label={tr("goals_card.detalhe_de_name", { name: g.parcel.name })}>
          <TabsTrigger value="resumo" className="min-h-11 flex-1" data-testid="goal-tab-resumo">{tr("goals_card.resumo")}</TabsTrigger>
          <TabsTrigger value="submetas" className="min-h-11 flex-1" data-testid="goal-tab-submetas">{tr("goals_card.submetas_n", { n: g.subs.length })}</TabsTrigger>
        </TabsList>
        <TabsContent value="resumo" className="m-0 min-h-0 flex-1 space-y-3 overflow-y-auto">
          <GoalSummary g={g} />
        </TabsContent>
        <TabsContent value="submetas" className="m-0 min-h-0 flex-1 space-y-2 overflow-y-auto">
          {g.subs.length > 0 ? <DashboardSubgoals subs={g.subs} /> : <p className="text-sm text-muted-foreground">{tr("goals_card.esta_meta_ainda_nao_tem_submetas")}</p>}
        </TabsContent>
      </Tabs>
    </DialogContent>
  );
}
