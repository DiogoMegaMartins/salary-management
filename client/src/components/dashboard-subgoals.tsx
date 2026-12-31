import * as React from "react";
import { tr, currentLocale } from "@/i18n/core";
import { Progress } from "@/components/ui/progress";
import { suggestedContribution } from "@shared/evo08";
import { localToday } from "@/lib/utils";
import { SummaryRows } from "@/components/tool-summary";
import { fmtPct, type SubBreakdown } from "@shared/calc";

export function formatGoalMoney(amount: number, currency: string) {
  return new Intl.NumberFormat(currentLocale(), {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: "always",
  }).format(amount);
}

/** Objetivo, percentagem, o que falta e (com prazo) quanto pôr por mês: um por linha. */
export function SubgoalRows({ sub, balance, remaining, progress }: Pick<SubBreakdown, "sub" | "balance" | "remaining" | "progress">) {
  const money = (n: number) => formatGoalMoney(n, sub.currency);
  const pace = sub.deadline ? suggestedContribution({ target: sub.target!, reserved: balance, dueMonth: sub.deadline, status: "ativa" }, localToday().slice(0, 7)) : null;
  const reached = remaining != null && remaining <= 0;
  return (
    <>
    <SummaryRows className="border border-border" stats={[
      { label: tr("dashboard_subgoals.objetivo"), value: money(sub.target!) },
      { label: tr("goals_card.ja_tens"), value: fmtPct(Math.max(0, Math.min(1, progress ?? 0)), 0) },
      ...(reached ? [] : [{ label: tr("parcel_detail.faltam"), value: money(Math.max(0, remaining ?? 0)) }]),
      ...(pace && pace.missing > 0 && !pace.overdue ? [{ label: tr("dashboard_subgoals.por_mes"), value: money(pace.perMonth) }] : []),
    ]} />
    {reached && <p className="text-xs font-medium text-success">{tr("dashboard_subgoals.objetivo_atingido")}</p>}
    </>
  );
}

/** Read-only summary. Balances and progress come from the shared goal breakdown. */
export function DashboardSubgoals({ subs }: { subs: SubBreakdown[] }) {
  if (!subs.length) return null;

  return (
    <ul aria-label={tr("goals_card.submetas")} className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
      {subs.map(({ sub, balance, remaining, progress }) => {
        const hasTarget = sub.target != null && sub.target > 0;
        const pct = Math.max(0, Math.min(1, progress ?? 0));
        return (
          <li key={sub.id} className="min-w-0 space-y-2 rounded-xl border border-card-border bg-card p-3" data-testid={`dashboard-subgoal-${sub.id}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="min-w-0 wrap-break-word text-sm font-medium">{sub.name}</span>
              <span className="tnum font-semibold">{formatGoalMoney(balance, sub.currency)}</span>
            </div>
            {hasTarget ? (
              <>
                <Progress value={pct * 100} aria-valuenow={pct * 100} aria-valuetext={fmtPct(pct, 0)} aria-label={tr("dashboard_subgoals.progresso_de_name", { name: sub.name })} className="h-1.5" />
                <SubgoalRows sub={sub} balance={balance} remaining={remaining} progress={progress} />
              </>
            ) : (
              <p className="text-xs text-muted-foreground">{tr("dashboard_subgoals.sem_objetivo_definido")}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
