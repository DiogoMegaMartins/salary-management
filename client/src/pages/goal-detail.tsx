import { useMemo } from "react";
import { tr } from "@/i18n/core";
import { useLocation, useParams } from "wouter";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GoalDetail } from "@/components/goals-card";
import { buildDashboardModel } from "@/lib/dashboard-model";
import { useAppState, useDerived } from "@/lib/app";

/** Detalhe de uma meta do Início (ritmo e submetas), numa página própria: /meta/<id>. */
export default function GoalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { data, isLoading } = useAppState();
  const d = useDerived(data);
  const model = useMemo(() => buildDashboardModel(d, data), [d, data]);
  const goal = model?.goals.find((g) => String(g.parcel.id) === id) ?? null;

  const back = (
    <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate("/")} data-testid="button-goal-back">
      <ArrowLeft className="h-4 w-4" />
      {tr("movimentos_periodo.voltar_ao_inicio")}
    </Button>
  );

  if (isLoading || !d || !model) {
    return (
      <AppShell title={tr("goal_detail.meta")} subtitle={tr("dashboard.a_carregar")} actions={back}>
        <Skeleton className="h-[240px] rounded-lg" />
      </AppShell>
    );
  }
  if (!goal) {
    return (
      <AppShell title={tr("goal_detail.meta")} subtitle={tr("goal_detail.subtitulo")} actions={back}>
        <p className="py-6 text-center text-sm text-muted-foreground" data-testid="goal-not-found">{tr("goal_detail.nao_encontrada")}</p>
      </AppShell>
    );
  }
  return (
    <AppShell title={goal.parcel.name} subtitle={tr("goal_detail.subtitulo")} actions={back}>
      <GoalDetail g={goal} />
    </AppShell>
  );
}
