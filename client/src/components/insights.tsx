import { useMemo } from "react";
import { tr } from "@/i18n/core";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Derived } from "@/lib/app";
import { cn } from "@/lib/utils";
import { fmtEur, formatYearMonth, spendAnomalies, type GoalPace } from "@shared/calc";

/** Variação relativa com sinal ("+12,3%"); "—" quando não há base de comparação. */
/** Variação em %: sem sinal quando é zero (não houve aumento nem diminuição). */
export const pctSigned = (x: number | null) => {
  if (x == null) return "—";
  const v = Math.round(x * 1000) / 10;
  return `${v > 0 ? "+" : ""}${(v === 0 ? 0 : v).toFixed(1).replace(".", ",")}%`;
};

const GOOD = "text-success";
const BAD = "text-destructive";

/* ------------------------------------------------------------------ ritmo das metas */

/** Uma linha sobre o ritmo da meta face ao prazo. Não mostra nada quando não há o que dizer. */
export function GoalPaceLine({ pace, money, testId }: { pace: GoalPace; money: (n: number) => string; testId?: string }) {
  const until = (ym: string | null) => formatYearMonth(ym);
  let text: string | null = null;
  let tone: "ok" | "warn" = "ok";
  switch (pace.status) {
    case "no_ritmo":
      text = tr("insights.pace.no_ritmo", { quando: until(pace.projectedMonth) });
      break;
    case "atrasada":
      tone = "warn";
      text = tr("insights.pace.atrasada", { quando: until(pace.projectedMonth), n: pace.delayMonths ?? 0, mensal: money(pace.requiredMonthly ?? 0) });
      break;
    case "sem_ritmo":
      tone = "warn";
      text = tr("insights.pace.sem_ritmo", { mensal: money(pace.requiredMonthly ?? 0) });
      break;
    case "prazo_passado":
      tone = "warn";
      text = tr("insights.pace.prazo_passado", { falta: money(pace.missing) });
      break;
    default:
      return null;
  }
  return (
    <p className={cn("mt-1 flex items-start gap-1.5 text-xs", tone === "warn" ? BAD : GOOD)} data-testid={testId} data-pace={pace.status}>
      {tone === "warn" ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{text}</span>
    </p>
  );
}

/* ------------------------------------------------------------ despesas fora do padrão */

/**
 * Despesas que fogem ao habitual de cada categoria. Sem `monthId`, usa o último mês do período
 * (com despesas registadas); com `monthId`, usa esse mês (ex.: o mês escolhido em Despesas).
 */
export function AnomaliesCard({ d, monthId }: { d: Derived; monthId?: number }) {
  const result = useMemo(() => {
    const withSpend = new Set(d.allTransactions.filter((t) => t.type === "expense").map((t) => t.monthId));
    const target = monthId != null
      ? (d.allMonths.find((m) => m.id === monthId && withSpend.has(m.id)) ?? null)
      : ([...d.months].reverse().find((m) => withSpend.has(m.id)) ?? null);
    if (!target) return null;
    const priorWithData = d.allMonths.filter((m) => m.year * 12 + m.month < target.year * 12 + target.month).length;
    return { target, priorWithData, items: spendAnomalies(d.allTransactions, d.allMonths, target.id) };
  }, [d.allMonths, d.allTransactions, d.months, monthId]);
  if (!result) {
    return (
      <p className="flex items-start gap-2 py-4 text-xs text-muted-foreground" data-testid="anomalies-nospend">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {tr("insights.sem_despesas_registadas_no_periodo_par")}
      </p>
    );
  }
  const target = result.target;
  const label = target.label || `${target.month}/${target.year}`;

  if (result.priorWithData < 3) {
    return (
      <p className="flex items-start gap-2 py-4 text-xs text-muted-foreground" data-testid="anomalies-nohistory">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {tr("insights.sem_historico", { mes: label })}
      </p>
    );
  }
  if (result.items.length === 0) {
    return (
      <p className="flex items-start gap-2 py-4 text-xs text-muted-foreground" data-testid="anomalies-none">
        <CheckCircle2 className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", GOOD)} aria-hidden="true" />
        {tr("insights.nenhuma_fugiu", { mes: label })}
      </p>
    );
  }
  return (
    <div className="space-y-2" data-testid="anomalies-list">
      <p className="text-xs text-muted-foreground">
        {tr("insights.categorias_acima", { mes: label })}
      </p>
      <ul className="space-y-1.5">
        {result.items.map((a) => (
          <li key={a.category} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-t border-border pt-1.5 text-sm" data-testid={`anomaly-${a.category.toLowerCase().replace(/\s+/g, "-")}`}>
            <span className="flex items-center gap-2">
              <span className="font-medium">{a.category}</span>
              {a.kind === "novo" && <Badge variant="outline" className="text-[10px]">{tr("insights.novo")}</Badge>}
            </span>
            <span className="tnum text-xs">
              <span className={cn("font-semibold", BAD)}>{fmtEur(a.current)}</span>
              <span className="text-muted-foreground">
                {a.kind === "novo" ? tr("insights.sem_gasto_nos_meses_anteriores") : tr("insights.habitual_v1_v2", { v1: fmtEur(a.mean), v2: a.ratio!.toFixed(1).replace(".", ",") })}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
