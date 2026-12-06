import { useState } from "react";
import { tr } from "@/i18n/core";
import { DashboardSubgoals, formatGoalMoney } from "@/components/dashboard-subgoals";
import { GoalPaceLine } from "@/components/insights";
import { cn } from "@/lib/utils";
import { goalChip } from "@shared/goals-view";
import type { buildDashboardModel } from "@/lib/dashboard-model";

type Goal = NonNullable<ReturnType<typeof buildDashboardModel>>["goals"][number];
const TONE = { ok: "bg-success/15 text-success", warn: "bg-warning/15 text-warning", bad: "bg-destructive/15 text-destructive" } as const;

function Chip({ status }: { status: string }) {
  const c = goalChip(status);
  return c ? <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold", TONE[c.tone])} data-testid="goal-chip">{c.text}</span> : null;
}

/** Anel de progresso em CSS: o texto no meio diz a percentagem (o anel é só decoração). */
function Ring({ pct, color, size }: { pct: number; color: string; size: number }) {
  const inner = Math.round(size * 0.76);
  return (
    <div className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: `conic-gradient(${color} 0 ${pct}%, hsl(var(--muted)) ${pct}% 100%)` }} aria-hidden>
      <div className="tnum grid place-items-center rounded-full bg-card font-semibold" style={{ width: inner, height: inner, fontSize: size >= 90 ? 20 : 14 }}>{pct}%</div>
    </div>
  );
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

function missingLine(g: Goal) {
  if (!hasTarget(g)) return tr("goals_card.sem_objetivo_meta_principal");
  if (g.incomplete) return tr("goals_card.progresso_parcial");
  if (g.missing <= 0) return tr("goals_card.meta_concluida");
  const m = money(g);
  return g.monthsLeft ? tr("goals_card.faltam_ritmo", { falta: m(g.missing), prazo: span(g.monthsLeft), ritmo: m(g.pace) }) : tr("goals_card.faltam", { falta: m(g.missing) });
}

/**
 * Cartão de Metas do Início: cada meta é um cartão pequeno com o anel de progresso; nenhuma vem escolhida. Ao escolher
 * uma, abre por baixo com o ritmo e as submetas; carregar outra vez na mesma fecha o detalhe.
 */
export function GoalsCard({ goals }: { goals: Goal[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  if (goals.length === 0) {
    return <p className="py-6 text-center text-xs text-muted-foreground">{tr("goals_card.define_uma_meta_em_parcelas_e_metas_pa")}</p>;
  }
  const selected = goals.find((g) => g.parcel.id === picked) ?? null;
  const pct = (g: Goal) => Math.round(g.pct * 100);
  const eta = (g: Goal) => (hasTarget(g) && !g.incomplete && g.missing > 0 && g.monthsLeft ? tr("goals_card.para_chegar", { prazo: span(g.monthsLeft) }) : null);

  return (
    <div className="space-y-4">
      <div role="group" aria-label={tr("dashboard.metas")} className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3">
        {goals.map((g) => {
          const on = g.parcel.id === selected?.parcel.id;
          return (
            <button
              key={g.parcel.id} type="button" aria-pressed={on} onClick={() => setPicked(on ? null : g.parcel.id)}
              className={cn(
                "flex h-full min-w-0 flex-col gap-2 rounded-2xl border p-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11",
                on ? "border-primary bg-primary/5 ring-1 ring-primary/40" : "border-card-border bg-background/60",
              )}
              data-testid={`dashboard-goal-${g.parcel.id}`}
            >
              <span className="flex w-full min-w-0 items-center gap-3">
                <Ring pct={pct(g)} color={g.parcel.color} size={52} />
                <span className="flex min-h-[2.5em] min-w-0 flex-1 items-center gap-2 text-sm font-semibold leading-tight"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: g.parcel.color }} aria-hidden /><span className="min-w-0 wrap-break-word">{g.parcel.name}</span></span>
              </span>
              <span className="tnum text-xs leading-snug text-muted-foreground">{amounts(g)}</span>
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

      {selected == null ? (
        <p className="text-center text-xs text-muted-foreground" data-testid="goals-pick-hint">{tr("goals_card.escolhe_uma_meta_para_ver_o_ritmo_e_as")}</p>
      ) : (
      <section aria-label={tr("goals_card.detalhe_de_name", { name: selected.parcel.name })} className="space-y-3 rounded-2xl border border-card-border bg-muted/20 p-4" data-testid={`dashboard-goal-detail-${selected.parcel.id}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex min-w-0 items-center gap-2 text-base font-semibold">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: selected.parcel.color }} aria-hidden />
            <span className="min-w-0 wrap-break-word">{selected.parcel.name}</span>
          </h3>
          <span className="tnum text-sm text-muted-foreground">{amounts(selected)}</span>
        </div>
        {hasTarget(selected) && (
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct(selected))}%`, background: selected.parcel.color }} />
          </div>
        )}
        {incompleteNote(selected)}
        <p className="text-sm text-muted-foreground">{missingLine(selected)}</p>
        {!selected.incomplete && <GoalPaceLine pace={selected.paceInfo} money={money(selected)} testId={`dashboard-goal-pace-${selected.parcel.id}`} />}
        {selected.subs.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr("goals_card.submetas")}</p>
            <DashboardSubgoals subs={selected.subs} />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{tr("goals_card.esta_meta_ainda_nao_tem_submetas")}</p>
        )}
      </section>
      )}
    </div>
  );
}
