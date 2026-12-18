import { AlertTriangle } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { UNCLASSIFIED, categoryKey, fmtEur, type CategoryTotal } from "@shared/calc";

const label = (c: CategoryTotal) => (c.key === UNCLASSIFIED ? tr("expenses.sem_categoria") : c.name);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/**
 * Despesas por categoria: no computador um painel com barras ao lado da lista; no telemóvel uma faixa de mosaicos
 * por cima. Tocar numa categoria filtra a lista por ela (tocar outra vez tira o filtro). `flagged` marca as que
 * fogem ao habitual.
 */
export function ExpenseCategories({ rows, active, flagged, onSelect }: { rows: CategoryTotal[]; active: string | null; flagged: Set<string>; onSelect: (key: string | null) => void }) {
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.total));
  const isOn = (key: string) => active != null && categoryKey(active) === categoryKey(key);
  const toggle = (key: string) => onSelect(isOn(key) ? null : key);
  return (
    <>
      <nav className="hidden rounded-xl border border-card-border bg-card p-3 md:block" aria-label={tr("expense_categories.por_categoria")} data-testid="expense-categories">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tr("expense_categories.por_categoria")}</p>
        <ul className="space-y-0.5">
          {rows.map((r) => (
            <li key={r.key}>
              <button
                type="button" aria-pressed={isOn(r.key)} onClick={() => toggle(r.key)} data-testid={`category-${slug(r.key)}`}
                className={cn("w-full space-y-1 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60", isOn(r.key) && "bg-muted")}
              >
                <span className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-1.5 truncate">{label(r)}{flagged.has(categoryKey(r.name)) && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warning" aria-label={tr("expense_categories.acima_do_habitual")} />}</span>
                  <span className="tnum font-medium">{fmtEur(r.total)}</span>
                </span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${(r.total / max) * 100}%` }} /></span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:hidden" role="group" aria-label={tr("expense_categories.por_categoria")} data-testid="expense-categories-strip">
        {rows.map((r) => (
          <button
            key={r.key} type="button" aria-pressed={isOn(r.key)} onClick={() => toggle(r.key)}
            className={cn("grid min-w-[6.5rem] shrink-0 gap-0.5 rounded-xl border px-3 py-2 text-left text-sm pointer-coarse:min-h-11", isOn(r.key) ? "border-primary bg-primary/10" : "border-card-border bg-card")}
          >
            <span className="flex items-center gap-1 text-xs text-muted-foreground">{label(r)}{flagged.has(categoryKey(r.name)) && <AlertTriangle className="h-3 w-3 text-warning" aria-label={tr("expense_categories.acima_do_habitual")} />}</span>
            <span className="tnum font-semibold">{fmtEur(r.total)}</span>
          </button>
        ))}
      </div>
    </>
  );
}
