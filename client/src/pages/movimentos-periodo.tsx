import type { Transaction } from "@shared/schema";
import { useMemo } from "react";
import { tr } from "@/i18n/core";
import { useLocation, useParams } from "wouter";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DrillDownView } from "@/components/drill-down-view";
import { FilterBar } from "@/components/filter-bar";
import { useAppState, useDerived } from "@/lib/app";

/**
 * Movimentos do período filtrado, numa página própria (antes era um painel que abria por cima do Início).
 * /movimentos/gastos · /movimentos/todos · /movimentos/parcela-<id>
 */
export default function PeriodMovementsPage() {
  const { tipo = "todos" } = useParams<{ tipo?: string }>();
  const [, navigate] = useLocation();
  const { data, isLoading } = useAppState();
  const d = useDerived(data);

  const view = useMemo(() => {
    if (!d) return null;
    const ms = d.months;
    const monthIds = new Set(ms.map((m) => m.id));
    if (tipo === "gastos") {
      return {
        title: tr("movimentos_periodo.gastos_do_periodo"),
        description: tr("movimentos_periodo.movimentos_do_tipo_despesa_nos_length_", { length: ms.length }),
        filter: (t: Transaction) => t.type === "expense" && monthIds.has(t.monthId),
      };
    }
    if (tipo.startsWith("parcela-")) {
      const id = Number(tipo.slice(8));
      const parcel = d.parcels.find((p) => p.id === id);
      return {
        title: tr("movimentos_periodo.movimentos_v1", { v1: parcel?.name ?? "parcela" }),
        description: tr("movimentos_periodo.lancamentos_individuais_desta_parcela_", { length: ms.length }),
        filter: (t: Transaction) => monthIds.has(t.monthId) && (t.parcelId === id || t.targetParcelId === id),
      };
    }
    return {
      title: tr("movimentos_periodo.movimentos_do_periodo"),
      description: tr("movimentos_periodo.todos_os_lancamentos_individuais_nos_l", { length: ms.length }),
      filter: (t: Transaction) => monthIds.has(t.monthId),
    };
  }, [d, tipo]);

  const back = (
    <Button variant="outline" size="sm" className="gap-1.5 max-md:min-w-11" onClick={() => navigate("/")} data-testid="button-drilldown-back">
      <ArrowLeft className="h-4 w-4" />
      <span className="max-md:sr-only">{tr("movimentos_periodo.voltar_ao_inicio")}</span>
    </Button>
  );

  if (isLoading || !d || !view) {
    return (
      <AppShell title={tr("movimentos_periodo.movimentos_do_periodo")} subtitle={tr("dashboard.a_carregar")} actions={back}>
        <Skeleton className="h-[320px] rounded-lg" />
      </AppShell>
    );
  }

  return (
    <AppShell title={view.title} subtitle={tr("movimentos_periodo.periodo_escolhido_no_inicio")} actions={back} filters={<FilterBar d={d} />}>
      <DrillDownView
        title={view.title}
        description={view.description}
        transactions={data!.transactions.filter(view.filter)}
        parcels={d.parcels}
        months={d.months}
      />
    </AppShell>
  );
}
