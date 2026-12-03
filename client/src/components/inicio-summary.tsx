import { useState } from "react";
import { tr } from "@/i18n/core";
import { Link } from "wouter";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { AppState } from "@/lib/app";
import { computeMonth, fmtEur, sortMonths } from "@shared/calc";
import { inicioLabel, inicioSummary } from "@shared/inicio";
import { latestOpenMonth } from "@shared/assistant";

const hoje = () => new Date().toLocaleDateString("sv-SE");
const nomeMes = (year: number, month: number) => {
  const n = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("pt-PT", { month: "long", timeZone: "UTC" });
  return n.charAt(0).toUpperCase() + n.slice(1);
};
/** Só o aviso de atenção tem frase: no estado normal e quando se excede, o título e a cor do valor já dizem tudo. */
const AVISO_ATENCAO = () => tr("inicio_summary.aviso_atencao");

/**
 * Resumo do mês no topo do Início: "Valor disponível" = gastos mensais planeados − despesas registadas (passa a "Gasto acima do planeado" se se exceder),
 * a barra de progresso e para onde vai o dinheiro. O Básico mostra as 3 maiores categorias; o Detalhado, todas.
 */
/** Mês escolhido (por defeito o último aberto) e o resumo calculado para ele. `null` se ainda não há meses. */
export function useInicioData(state: AppState, pick: number | null) {
  const months = sortMonths(state.months);
  const month = months.find((m) => m.id === pick) ?? latestOpenMonth(months) ?? months[months.length - 1];
  if (!month) return null;
  const computed = computeMonth(month, state.allocations, state.parcels, state.settings);
  const kindOf = new Map(state.parcels.map((p) => [p.id, p.kind]));
  const expenses = state.transactions
    .filter((t) => t.monthId === month.id && t.type === "expense")
    .map((t) => ({ value: t.value, category: t.category, parcelKind: t.parcelId == null ? null : (kindOf.get(t.parcelId) ?? null) }));
  const s = inicioSummary({ month, planned: computed.byKind.gastos ?? 0, expenses, today: hoje() });
  return { months, month, computed, s };
}

export function InicioSummary({ state, detailed, hideCategories = false, pick: pickProp, onPick }: { state: AppState; detailed: boolean; hideCategories?: boolean; pick?: number | null; onPick?: (id: number) => void }) {
  const [ownPick, setOwnPick] = useState<number | null>(null);
  const pick = pickProp !== undefined ? pickProp : ownPick;
  const setPick = onPick ?? setOwnPick;
  const data = useInicioData(state, pick);
  if (!data) {
    return (
      <section className="rounded-2xl border border-card-border bg-card p-6 text-center" data-testid="inicio-summary">
        <p className="text-base font-medium">{tr("inicio_summary.ainda_nao_tens_nenhum_mes")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{tr("inicio_summary.cria_o_primeiro_mes_para_ver_aqui_quan")}</p>
        <Link href="/meses" className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">{tr("inicio_summary.ir_para_meses")}</Link>
      </section>
    );
  }
  const { months, month, computed, s } = data;
  const cats = detailed ? s.categories : s.categories.slice(0, 3);
  const tom = s.state === "excedido" ? "text-destructive" : s.state === "atencao" ? "text-warning" : "text-foreground";

  return (
    <section className="h-full overflow-hidden rounded-2xl border border-card-border bg-card" data-testid="inicio-summary">
      <div className="flex items-start justify-between gap-3 bg-accent px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-tight" data-testid="inicio-title">{nomeMes(month.year, month.month)}</h2>
          <p className="text-sm text-muted-foreground">
            {month.year}
            {s.daysLeft != null && ` · ${s.daysLeft === 0 ? tr("inicio_summary.ultimo_dia_do_mes") : tr("inicio_summary.dias_restantes", { n: s.daysLeft })}`}
          </p>
        </div>
        {months.length > 1 && (
          <Select value={String(month.id)} onValueChange={(v) => setPick(Number(v))}>
            <SelectTrigger className="h-9 w-40 bg-card text-sm" aria-label={tr("inicio_summary.mes")} data-testid="inicio-month"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[...months].reverse().map((m) => <SelectItem key={m.id} value={String(m.id)}>{nomeMes(m.year, m.month)} {m.year}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="space-y-5 px-5 py-5">
        {s.state === "sem-plano" ? (
          <div data-testid="inicio-no-plan">
            <p className="text-lg font-medium">{tr("inicio_summary.define_quanto_queres_gastar_este_mes")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{tr("inicio_summary.ainda_nao_ha_gastos_planeados_neste_me")}</p>
            <Link href="/divisao" className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">{tr("inicio_summary.ir_para_plano_do_mes")}</Link>
          </div>
        ) : (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground" data-testid="inicio-label">{inicioLabel(s.state)}</p>
            <p className={cn("tnum text-4xl font-semibold tracking-tight sm:text-5xl", tom)} data-testid="inicio-left" data-left={s.left}>{fmtEur(Math.abs(s.left))}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {s.state === "excedido" ? tr("inicio_summary.gastaste_de_planeados", { gasto: fmtEur(s.spent), planeado: fmtEur(s.planned) }) : tr("inicio_summary.de_planeados", { planeado: fmtEur(s.planned) })}
            </p>
            {s.state === "atencao" && (
              <p className="mt-3 inline-block rounded-full bg-warning/15 px-3 py-1 text-sm font-medium text-warning" data-testid="inicio-state">{AVISO_ATENCAO()}</p>
            )}
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={tr("inicio_summary.gasto_sobre_o_planeado")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.pctSpent} data-testid="inicio-progress">
              <div className={cn("h-full rounded-full", s.state === "excedido" ? "bg-destructive" : s.state === "atencao" ? "bg-warning" : "bg-primary")} style={{ width: `${s.pctSpent}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-xs text-muted-foreground"><span>{tr("inicio_summary.valor_gastos", { valor: fmtEur(s.spent) })}</span><span>{s.pctSpent}%</span></div>
          </div>
        )}

        {!hideCategories && (
        <div>
          <h3 className="text-sm font-semibold">{tr("inicio_basico.para_onde_vai_o_dinheiro")}</h3>
          {cats.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground" data-testid="inicio-categories">{tr("inicio_basico.ainda_nao_registaste_despesas_neste_me")}</p>
          ) : (
            <ul className="mt-2 space-y-2.5" data-testid="inicio-categories">
              {cats.map((c) => (
                <li key={c.name} className="text-sm">
                  <div className="flex items-baseline justify-between gap-3"><span className="truncate">{c.name}</span><span className="tnum font-medium">{fmtEur(c.value)}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.max(2, Math.round(c.pct))}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
          {!detailed && s.categories.length > 3 && <p className="mt-2 text-xs text-muted-foreground">{tr("inicio_summary.mais_categorias_no_modo_detalhado")}</p>}
        </div>
        )}

        {detailed && (
          <p className="text-sm text-muted-foreground" data-testid="inicio-undistributed">
            {tr("inicio_summary.por_distribuir_neste_mes")} <span className={cn("tnum font-medium", computed.remaining < -0.005 ? "text-destructive" : "text-foreground")}>{fmtEur(computed.remaining)}</span>
          </p>
        )}
      </div>
    </section>
  );
}
