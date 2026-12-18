import { useMemo } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Derived } from "@/lib/app";
import { categoryComparison, categoryKey, fmtEur, type CategoryCompareRow } from "@shared/calc";

export type OutMode = "graf" | "tab" | "amb";
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, "-");
const pct = (r: CategoryCompareRow) => (r.mean > 0 ? Math.round((r.current / r.mean - 1) * 100) : null);

/** Cada categoria do mês contra o habitual dos meses anteriores (e se há despesas para comparar). */
export function useCategoryComparison(d: Derived, monthId: number) {
  return useMemo(() => {
    const month = d.allMonths.find((m) => m.id === monthId);
    const hasSpend = d.allTransactions.some((t) => t.type === "expense" && t.monthId === monthId);
    return { month, hasSpend, ...categoryComparison(d.allTransactions, d.allMonths, monthId) };
  }, [d.allMonths, d.allTransactions, monthId]);
}

/** A categoria que mais foge ao habitual (a maior diferença em euros), para o aviso no topo. */
export const topDeviation = (rows: CategoryCompareRow[]) => rows.filter((r) => r.flagged).sort((a, b) => (b.current - b.mean) - (a.current - a.mean))[0] ?? null;

export function OutOfPatternSwitch({ mode, onMode }: { mode: OutMode; onMode: (m: OutMode) => void }) {
  const opts: [OutMode, string, string][] = [["graf", tr("out_of_pattern.grafico"), ""], ["tab", tr("out_of_pattern.tabela"), ""], ["amb", tr("out_of_pattern.ambos"), "hidden md:inline-flex"]];
  return (
    <div role="group" aria-label={tr("out_of_pattern.vista")} className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5" data-testid="out-switch">
      {opts.map(([k, label, cls]) => (
        <button
          key={k} type="button" aria-pressed={mode === k} onClick={() => onMode(k)} data-testid={`out-mode-${k}`}
          className={cn("items-center rounded-md px-2.5 py-1 text-xs font-medium pointer-coarse:min-h-9", cls || "inline-flex", mode === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Gráfico (barras com a risca do habitual) e/ou tabela de «Despesas fora do padrão». */
export function OutOfPattern({ d, monthId, mode }: { d: Derived; monthId: number; mode: OutMode }) {
  const c = useCategoryComparison(d, monthId);
  const label = c.month?.label || (c.month ? `${c.month.month}/${c.month.year}` : "");
  if (!c.hasSpend) {
    return <p className="flex items-start gap-2 py-4 text-xs text-muted-foreground" data-testid="anomalies-nospend"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{tr("insights.sem_despesas_registadas_no_periodo_par")}</p>;
  }
  if (!c.hasHistory) {
    return <p className="flex items-start gap-2 py-4 text-xs text-muted-foreground" data-testid="anomalies-nohistory"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{tr("insights.sem_historico", { mes: label })}</p>;
  }
  const flagged = c.rows.some((r) => r.flagged);
  const max = Math.max(1, ...c.rows.map((r) => Math.max(r.current, r.mean))) * 1.12;
  const byDiff = [...c.rows].sort((a, b) => (b.mean > 0 ? b.current / b.mean : Infinity) - (a.mean > 0 ? a.current / a.mean : Infinity));
  const chart = (
    <div className="space-y-3" data-testid="out-chart">
      <ul className="space-y-3">
        {c.rows.map((r) => (
          <li key={r.category} className="space-y-1" data-testid={r.flagged ? `anomaly-${slug(r.category)}` : undefined}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="flex items-center gap-2">{r.category}{r.novo && <Badge variant="outline" className="text-[10px]">{tr("insights.novo")}</Badge>}</span>
              <span className="tnum text-xs" style={{ whiteSpace: "normal" }}>
                <span className={cn("font-semibold", r.flagged ? "text-warning" : "")}>{fmtEur(r.current)}</span>
                <span className="text-muted-foreground"> · {r.novo ? tr("insights.sem_gasto_nos_meses_anteriores").replace(/^ · /, "") : tr("out_of_pattern.habitual_v", { v: fmtEur(r.mean) })}</span>
              </span>
            </div>
            <div className="relative h-2.5 rounded-full bg-muted" role="img" aria-label={`${r.category}: ${fmtEur(r.current)}, ${tr("out_of_pattern.habitual_v", { v: fmtEur(r.mean) })}`}>
              <div className={cn("absolute inset-y-0 left-0 rounded-full", r.flagged ? "bg-warning" : "bg-primary")} style={{ width: `${(r.current / max) * 100}%` }} />
              {r.mean > 0 && <div className="absolute -inset-y-0.5 w-0.5 bg-foreground/70" style={{ left: `${(r.mean / max) * 100}%` }} aria-hidden="true" />}
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">{tr("out_of_pattern.legenda")}</p>
    </div>
  );
  const table = (
    <div className="relative overflow-x-auto" tabIndex={0} data-testid="out-table">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th scope="col" className="py-1 pr-3 text-left font-medium">{tr("out_of_pattern.categoria")}</th>
            <th scope="col" className="px-2 py-1 text-right font-medium">{tr("out_of_pattern.este_mes")}</th>
            <th scope="col" className="px-2 py-1 text-right font-medium">{tr("out_of_pattern.habitual")}</th>
            <th scope="col" className="py-1 pl-2 text-right font-medium">{tr("out_of_pattern.diferenca")}</th>
          </tr>
        </thead>
        <tbody>
          {byDiff.map((r) => {
            const p = pct(r);
            return (
              <tr key={r.category} className="border-t border-border/60" data-testid={`anomaly-row-${slug(r.category)}`}>
                <td className="py-1.5 pr-3">{r.category}{r.novo && <Badge variant="outline" className="ml-2 text-[10px]">{tr("insights.novo")}</Badge>}</td>
                <td className="tnum px-2 py-1.5 text-right">{fmtEur(r.current)}</td>
                <td className="tnum px-2 py-1.5 text-right text-muted-foreground">{fmtEur(r.mean)}</td>
                <td className={cn("tnum py-1.5 pl-2 text-right", r.flagged ? "font-semibold text-warning" : p != null && p < 0 ? "text-success" : "")}>{p == null ? "—" : `${p > 0 ? "+" : ""}${p} %`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
  return (
    <div className="space-y-3" data-testid="anomalies-list" data-mode={mode}>
      {!flagged && <p className="flex items-start gap-2 text-xs text-muted-foreground" data-testid="anomalies-none"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />{tr("insights.nenhuma_fugiu", { mes: label })}</p>}
      {mode === "graf" && chart}
      {mode === "tab" && table}
      {mode === "amb" && (
        <div className="grid gap-5 md:grid-cols-2 md:items-start">
          {chart}
          <div className="hidden md:block">{table}</div>
        </div>
      )}
    </div>
  );
}

/** Faixa no topo das Despesas: a categoria que mais foge ao habitual, com um botão que filtra a lista por ela. */
export function OutOfPatternAlert({ d, monthId, active, onToggle }: { d: Derived; monthId: number; active: string | null; onToggle: (category: string | null) => void }) {
  const c = useCategoryComparison(d, monthId);
  const top = c.hasHistory ? topDeviation(c.rows) : null;
  if (!top) return null;
  const on = active != null && categoryKey(active) === categoryKey(top.category);
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-sm" data-testid="expense-alert">
      <span className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <span>
          {top.novo
            ? tr("out_of_pattern.aviso_novo", { c: top.category, cur: fmtEur(top.current) })
            : tr("out_of_pattern.aviso_acima", { c: top.category, x: (top.current / top.mean).toFixed(1).replace(".", ","), cur: fmtEur(top.current), mean: fmtEur(top.mean) })}
        </span>
      </span>
      <Button variant="outline" size="sm" className="h-8 bg-background" onClick={() => onToggle(on ? null : top.category)} aria-pressed={on} data-testid="button-alert-see">
        {on ? tr("out_of_pattern.ver_todas") : tr("out_of_pattern.ver_despesas")}
      </Button>
    </div>
  );
}

/** Quanto o mês vai acima ou abaixo do habitual (soma das categorias), junto ao total de despesas. */
export function HabitualChip({ d, monthId }: { d: Derived; monthId: number }) {
  const c = useCategoryComparison(d, monthId);
  if (!c.hasHistory || c.habitualTotal <= 0) return null;
  const delta = Math.round((c.rows.reduce((a, r) => a + r.current, 0) - c.habitualTotal) * 100) / 100;
  if (Math.abs(delta) < 0.005) return null;
  return (
    <span className={cn("mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium", delta > 0 ? "bg-warning/15 text-warning" : "bg-success/15 text-success")} style={{ whiteSpace: "normal" }} data-testid="expense-vs-habitual">
      {tr("out_of_pattern.face_ao_habitual", { v: `${delta > 0 ? "+" : "−"} ${fmtEur(Math.abs(delta))}` })}
    </span>
  );
}
