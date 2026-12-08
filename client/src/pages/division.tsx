import { useEffect, useRef, useState } from "react";
import { tr } from "@/i18n/core";
import { Link, useLocation, useRoute } from "wouter";
import { AppShell } from "@/components/layout";
import { SectionCard } from "@/components/kpi";
import { Skeleton } from "@/components/ui/skeleton";
import { MonthPicker } from "@/components/month-picker";
import { useAppState, useDerived } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import { takePendingDividirTab, type DividirTab } from "@/lib/dividir-tab";
import { DivisionPanel } from "@/components/months/division-panel";
import { MovementsPanel } from "@/components/months/movements-panel";
import { DividirSteps } from "@/components/dividir-steps";
import { SalaryInfo } from "@/components/salary-info";
import { ClosingChecklist, type ChecklistItem } from "@/components/closing-checklist";
import { ParcelsPanel } from "@/pages/parcels";
import { Composition, MonthClosing, Recurring, Simulator } from "@/pages/closing";
import { cn } from "@/lib/utils";
import { computeMonth, fmtEur } from "@shared/calc";
import { dividirSteps } from "@shared/dividir";
import { parseUiMode } from "@shared/ui-mode";

type View = "salario" | "repartir" | "gastos" | "parcelas" | "fechar" | "recorrencias" | "simulador" | "composicao";
const FROM_TAB: Record<DividirTab, View> = { divisao: "repartir", movimentos: "gastos", parcelas: "parcelas", fecho: "fechar" };
/** O mês da rota; sem rota válida, o último mês aberto (ou o último, se todos estiverem fechados). */
function pickMonth<T extends { id: number; status: string }>(months: T[], wanted: number): T | undefined {
  return months.find((m) => m.id === wanted) ?? [...months].reverse().find((m) => m.status !== "fechado") ?? months[months.length - 1];
}
const hoje = () => new Date().toLocaleDateString("sv-SE");

/**
 * Plano do mês (rota /divisao): à esquerda os 3 passos do mês (Rendimento, Distribuição, Fecho) e as
 * ferramentas; à direita o que se escolheu. O Básico mostra só as ferramentas do dia a dia; o Detalhado junta as outras.
 * O mês vem da rota (`#/divisao/<id>`); sem id, usa o último mês aberto (ou o último, se todos estiverem fechados).
 */
export default function DivisionPage() {
  const { data, isLoading } = useAppState();
  const d = useDerived(data);
  const features = useFeatures();
  const [, params] = useRoute("/divisao/:mes?");
  const [, navigate] = useLocation();
  const [pending] = useState<DividirTab | null>(() => takePendingDividirTab());
  const [viewChoice, setView] = useState<View | null>(pending ? FROM_TAB[pending] : null);
  const openedAt = useRef<Record<number, View>>({}); // o passo em curso quando se abriu cada mês: a vista não salta sozinha ao mudar o estado

  // fixa o mês na rota: assim, fechar o mês não faz a página saltar para outro mês
  const routeId = Number(params?.mes);
  const pickedId = d ? pickMonth(d.allMonths, routeId)?.id : undefined;
  useEffect(() => {
    if (pickedId != null && pickedId !== routeId) navigate(`/divisao/${pickedId}`, { replace: true });
  }, [pickedId, routeId, navigate]);

  if (isLoading || !d || !data) {
    return (
      <AppShell title={tr("division.plano_do_mes")} subtitle={tr("dashboard.a_carregar")}>
        <Skeleton className="h-[360px] rounded-lg" />
      </AppShell>
    );
  }

  const months = d.allMonths;
  const subtitle = tr("dividir_steps.o_teu_mes_em_3_passos");
  if (!months.length) {
    return (
      <AppShell title={tr("division.plano_do_mes")} subtitle={subtitle}>
        <SectionCard description={tr("division.ainda_nao_ha_meses")}>
          <p className="text-sm" data-testid="division-empty">
            {tr("division.cria_primeiro_um_mes_em")} <Link href="/meses" className="font-medium text-primary underline-offset-4 hover:underline">{tr("division.meses")}</Link> {tr("division.para_o_dividires_aqui")}
          </p>
        </SectionCard>
      </AppShell>
    );
  }

  const month = pickMonth(months, routeId)!;
  const computed = computeMonth(month, data.allocations, data.parcels, data.settings);
  const carry = month.carryIn ?? 0;
  const { steps, current } = dividirSteps({ available: computed.available, remaining: computed.remaining, closed: month.status === "fechado", carryIn: carry });
  const detailed = parseUiMode(data.settings.uiMode) === "detalhado";
  const previous = months.find((m) => (month.month === 1 ? m.year === month.year - 1 && m.month === 12 : m.year === month.year && m.month === month.month - 1)) ?? null;

  const tools: { key: View; label: string; testId: string; show: boolean }[] = [
    { key: "gastos", label: tr("division.gastos_do_mes"), testId: "tool-gastos", show: features.movimentos && features.divisao },
    { key: "parcelas", label: tr("login.win.parcelas_e_metas"), testId: "tool-parcelas", show: features.parcelas },
    { key: "recorrencias", label: tr("division.recorrencias_e_reservas"), testId: "tool-recorrencias", show: detailed },
    { key: "simulador", label: tr("division.simulador_de_metas"), testId: "tool-simulador", show: detailed },
    { key: "composicao", label: tr("division.composicao_dos_totais"), testId: "tool-composicao", show: detailed },
  ];
  const shownTools = tools.filter((t) => t.show);
  openedAt.current[month.id] ??= current;
  const view: View = viewChoice && (["salario", "repartir", "fechar"].includes(viewChoice) || shownTools.some((t) => t.key === viewChoice)) ? viewChoice : openedAt.current[month.id];
  const splitPanel = features.divisao ? <DivisionPanel key={month.id} month={month} /> : features.movimentos ? <MovementsPanel key={month.id} month={month} /> : null;

  const lastDay = new Date(month.year, month.month, 0).toLocaleDateString("sv-SE");
  const daysLeft = Math.max(0, Math.round((new Date(lastDay).getTime() - new Date(hoje()).getTime()) / 86400000));
  const hasSalary = computed.available > 0.005;
  const split = hasSalary && Math.abs(computed.remaining) < 0.005;
  const checklist: ChecklistItem[] = [
    { key: "salario", done: hasSalary, text: hasSalary ? tr("division.salario_definido") : tr("division.falta_definir_o_salario_deste_mes") },
    { key: "repartido", done: split, text: split ? tr("division.todo_o_valor_repartido") : computed.remaining > 0.005 ? tr("division.falta_repartir_valor", { valor: fmtEur(computed.remaining) }) : computed.remaining < -0.005 ? tr("division.a_divisao_excede_o_disponivel_em_v1", { v1: fmtEur(-computed.remaining) }) : tr("division.falta_repartir_o_valor") },
    month.status === "fechado"
      ? { key: "fim", done: true, text: tr("division.mes_fechado") }
      : daysLeft === 0
        ? { key: "fim", done: true, text: tr("division.o_mes_ja_acabou") }
        : { key: "fim", done: false, text: tr("division.o_mes_ainda_nao_acabou_v1_podes_fechar", { v1: tr("inicio_summary.dias_restantes", { n: daysLeft }) }) },
  ];

  return (
    <AppShell
      title={tr("division.plano_do_mes")}
      subtitle={subtitle}
      actions={
        <MonthPicker
          months={months.map((m) => ({ id: m.id, year: m.year, month: m.month, label: m.label, status: m.status, remaining: d.allComputed.find((c) => c.month.id === m.id)?.remaining ?? 0 }))}
          value={month.id}
          onChange={(id) => navigate(`/divisao/${id}`, { replace: true })}
        />
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]" data-testid="page-dividir">
        <aside className="min-w-0 space-y-3">
          <div className="rounded-2xl border border-card-border bg-card p-1.5">
            <DividirSteps steps={steps} shown={["salario", "repartir", "fechar"].includes(view) ? view : null} onShow={setView} />
          </div>
          {shownTools.length > 0 && (
            <nav className="rounded-2xl border border-card-border bg-card p-3" aria-label={tr("division.mais_ferramentas")} data-testid="dividir-tools">
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tr("division.mais_ferramentas")}</p>
              <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
                {shownTools.map((t) => (
                  <li key={t.key} className="shrink-0 lg:shrink">
                    <button
                      type="button" onClick={() => setView(t.key)} data-testid={t.testId} aria-current={view === t.key ? "page" : undefined}
                      className={cn("w-full whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted/60 lg:whitespace-normal", view === t.key ? "bg-accent font-medium text-primary" : "text-foreground")}
                    >
                      {t.label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </aside>

        <div className="min-w-0 space-y-4" data-testid="dividir-view" data-view={view}>
          {view === "salario" && (
            <SalaryInfo
              month={month} income={computed.available} carryIn={carry} previous={previous} gross={computed.gross} descontos={computed.descontos}
              previousTotal={previous ? (d.allComputed.find((c) => c.month.id === previous.id)?.available ?? 0) + (previous.carryIn ?? 0) : null}
              onDistribute={() => setView("repartir")}
            />
          )}
          {view === "repartir" && splitPanel}
          {view === "gastos" && <MovementsPanel key={month.id} month={month} />}
          {view === "parcelas" && <ParcelsPanel />}
          {view === "fechar" && (
            <>
              <ClosingChecklist items={checklist} />
              <MonthClosing key={month.id} monthId={month.id} />
            </>
          )}
          {view === "recorrencias" && <Recurring />}
          {view === "simulador" && <Simulator />}
          {view === "composicao" && <Composition />}
        </div>
      </div>
    </AppShell>
  );
}
