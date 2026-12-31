import { useState } from "react";
import { tr, localDecimal } from "@/i18n/core";
import { AlertTriangle, CheckCircle2, Info, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout";
import { SectionCard } from "@/components/kpi";
import { useUiMode } from "@/lib/ui-mode";
import { visibleSections } from "@shared/ui-mode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { goalTotalOf } from "@/components/goal-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppState, useDerived, useSave } from "@/lib/app";
import { FilterBar } from "@/components/filter-bar";
import { EditableSectionGrid, type SectionSpec } from "@/components/editable-section-grid";
import { usePageLayout } from "@/lib/page-layout";
import { CategoryYearOverYear, useYoYEmpty } from "@/components/yoy";
import {
  budgetVsRealByCategory,
  fmtEur,
  fmtPct,
  projectYearEnd,
  runwayOf,
  sortMonths,
  type ProjectionMethod,
} from "@shared/calc";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/confirm";

export default function BudgetPage() {
  const uiMode = useUiMode();
  const { data, isLoading } = useAppState();
  const d = useDerived(data);
  const yoyEmpty = useYoYEmpty(d);
  const save = useSave();
  const { ask, dialog: confirmDialog } = useConfirm();
  const pageLayout = usePageLayout(data?.settings ?? {}, "orcamento");
  const [addingCategory, setAddingCategory] = useState(false);
  const [draft, setDraft] = useState({ name: "", monthlyBudget: "", essential: false });
  const [alertThreshold, setAlertThreshold] = useState(10);
  const [projMethod, setProjMethod] = useState<ProjectionMethod>("media_simples");
  const [runwayChoice, setRunwayChoice] = useState<3 | 6 | 12 | null>(null);
  const savedWindow = data?.settings?.runwayMonthsWindow;
  const runwayWindow: 3 | 6 | 12 = runwayChoice ?? (savedWindow === 6 || savedWindow === 12 ? savedWindow : 3);
  const setRunwayWindow = setRunwayChoice;

  if (isLoading || !d || !data) {
    return (
      <AppShell title={tr("budget.orcamento")} subtitle={tr("dashboard.a_carregar")}>
        <Skeleton className="h-[420px] rounded-lg" />
      </AppShell>
    );
  }

  const categories = data.categories.filter((c) => c.active);
  // SM-008: a página respeita o filtro global de período (Painel/FilterBar).
  // A projeção de final de ano continua a precisar de um ano concreto — usa-se
  // o ano mais recente presente no período filtrado (ou o ano corrente).
  const year =
    d.months.length > 0 ? Math.max(...d.months.map((m) => m.year)) : new Date().getFullYear();
  const currentMonth = sortMonths(data.months).find(
    (m) => m.year === new Date().getFullYear() && m.month === new Date().getMonth() + 1,
  );

  // SM-004: orçamento vs real do período filtrado (SM-008)
  const monthIdsInPeriod = new Set(d.months.map((m) => m.id));
  const txsInPeriod = data.transactions.filter((t) => monthIdsInPeriod.has(t.monthId));
  const budgetRows = budgetVsRealByCategory(txsInPeriod, categories, alertThreshold);
  const budgetEmpty = categories.length === 0 && budgetRows.length === 0;

  // SM-005: projeção de final de ano
  const goal = data.settings.annualSavingsGoal ?? 0;
  const projection = projectYearEnd(
    data.months,
    d.savedByMonthId,
    currentMonth?.id ?? null,
    year,
    goal,
    projMethod,
  );

  // SM-006: reserva de emergência / runway
  const emergencyIds = (data.settings.emergencyParcelIds || "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
  const emergencyParcels = d.allParcels.filter((p) => emergencyIds.includes(p.id));
  const saldoReserva = emergencyParcels.reduce(
    (acc, p) => acc + goalTotalOf(data, p, d.allComputed),
    0,
  );
  // o runway usa meses já fechados: o mês corrente (a meio) e os futuros não entram na média
  const sortedMonths = sortMonths(data.months);
  const currentIdx = currentMonth ? sortedMonths.findIndex((m) => m.id === currentMonth.id) : -1;
  const orderedMonthIds = (currentIdx >= 0 ? sortedMonths.slice(0, currentIdx) : sortedMonths).map((m) => m.id);
  const runway = runwayOf(saldoReserva, d.essentialExpensesByMonthId, orderedMonthIds, runwayWindow);

  function saveCategory() {
    if (!draft.name.trim()) return;
    save.createCategory.mutate({
      name: draft.name.trim(),
      monthlyBudget: Number(draft.monthlyBudget.replace(",", ".")) || 0,
      essential: draft.essential ? 1 : 0,
    });
    setDraft({ name: "", monthlyBudget: "", essential: false });
    setAddingCategory(false);
  }

  return (
    <AppShell
      title={tr("budget.orcamento")}
      subtitle={tr("budget.orcamento_vs_real_projecao_anual_e_res")}
      filters={<FilterBar d={d} showParcels={false} />}
    >
      {(() => {
        const sections: SectionSpec[] = [
          {
            id: "orc-projecao",
            title: tr("budget.projecao_de_final_de_ano"),
            group: "orc-topo",
            groupClass: "grid gap-4 lg:grid-cols-2",
            defaultLayout: { x: 0, y: 0, w: 6, h: 11 },
            node: (
        <SectionCard
          title={tr("budget.projecao_de_final_de_ano")}
          description={tr("budget.estimativa_para_year_com_base_em_meses", { year: year })}
          actions={
            <Select value={projMethod} onValueChange={(v) => setProjMethod(v as ProjectionMethod)}>
              <SelectTrigger aria-label={tr("budget.metodo_de_projecao")} className="w-44" data-testid="select-projection-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="media_simples">{tr("budget.media_simples")}</SelectItem>
                <SelectItem value="media_3m">{tr("budget.media_ultimos_3_meses")}</SelectItem>
                <SelectItem value="orcamento">{tr("budget.orcamento_planeado")}</SelectItem>
              </SelectContent>
            </Select>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <Stat label={tr("budget.projecao")} value={fmtEur(projection.projecaoAnual)} testId="stat-projecao" />
            <Stat label={tr("budget.meta")} value={fmtEur(projection.meta)} testId="stat-meta" />
            <Stat
              label={tr("budget.diferenca")}
              value={fmtEur(projection.diferenca)}
              tone={projection.diferenca >= 0 ? "positive" : "negative"}
              testId="stat-diferenca"
            />
            <Stat label={tr("budget.meses_restantes")} value={String(projection.mesesRestantes)} testId="stat-meses-restantes" />
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {tr("budget.estimativa_nota", { n: projection.mesesConsiderados.length })}
          </p>
        </SectionCard>
            ),
          },
          {
            id: "orc-reserva",
            title: tr("budget.reserva_de_emergencia"),
            group: "orc-topo",
            groupClass: "grid gap-4 lg:grid-cols-2",
            defaultLayout: { x: 6, y: 0, w: 6, h: 11 },
            node: (
        <SectionCard
          title={tr("budget.reserva_de_emergencia")}
          description={
            emergencyParcels.length
              ? tr("budget.parcela_s_v1", { v1: emergencyParcels.map((p) => p.name).join(", ") })
              : tr("budget.nenhuma_parcela_definida_como_reserva")
          }
          actions={
            <Select value={String(runwayWindow)} onValueChange={(v) => setRunwayWindow(Number(v) as 3 | 6 | 12)}>
              <SelectTrigger aria-label={tr("budget.janela_da_reserva_de_emergencia")} className="w-44" data-testid="select-runway-window">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">{tr("budget.media_3_meses")}</SelectItem>
                <SelectItem value="6">{tr("budget.media_6_meses")}</SelectItem>
                <SelectItem value="12">{tr("budget.media_12_meses")}</SelectItem>
              </SelectContent>
            </Select>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <Stat label={tr("budget.saldo_reserva")} value={fmtEur(runway.saldoReservaElegivel)} testId="stat-saldo-reserva" />
            <Stat
              label={tr("budget.despesa_essencial_media")}
              value={fmtEur(runway.mediaDespesasEssenciais)}
              testId="stat-despesa-essencial"
            />
            <Stat
              label={tr("budget.meses_de_cobertura")}
              value={runway.mediaDespesasEssenciais > 0 ? localDecimal(runway.runwayMeses.toFixed(1)) : "—"}
              testId="stat-runway"
            />
            <Stat
              label={tr("budget.categorias_essenciais")}
              value={String(categories.filter((c) => c.essential).length)}
              testId="stat-categorias-essenciais"
            />
          </div>
          {categories.filter((c) => c.essential).length === 0 && (
            <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {tr("budget.marca_categorias_como_essenciais_abaix")}
            </p>
          )}
        </SectionCard>
            ),
          },
          {
            id: "orc-categorias",
            title: tr("budget.orcamento_vs_real_por_categoria"),
            defaultLayout: { x: 0, y: 11, w: 12, h: budgetEmpty ? 8 : 18 },
            collapsedH: budgetEmpty ? 5 : undefined,
            node: (
      <SectionCard
        className={budgetEmpty ? "min-h-0" : undefined}
        title={tr("budget.orcamento_vs_real_por_categoria")}
        description={tr("budget.periodlabel_alerta_a_partir_de_alertth", { periodLabel: d.periodLabel, alertThreshold: alertThreshold })}
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] text-muted-foreground" aria-hidden="true">{tr("budget.avisar_acima_de")}</span>
              <div className="relative">
                <Input
                  type="number"
                  value={alertThreshold}
                  onChange={(e) => setAlertThreshold(Number(e.target.value) || 0)}
                  className="w-24 pr-7"
                  aria-label={tr("budget.limite_de_alerta_em_percentagem")}
                  data-testid="input-alert-threshold"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
              </div>
            </div>
            <Button variant="outline" size="sm" className="min-h-11 w-full gap-1.5 border-primary font-semibold text-primary sm:min-h-9 sm:w-auto" onClick={() => setAddingCategory(true)} data-testid="button-add-category">
              <Plus className="h-4 w-4" aria-hidden />
              {tr("expenses.nova_categoria")}
            </Button>
          </div>
        }
      >
        {categories.length === 0 && budgetRows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {tr("budget.ainda_nao_ha_categorias_cria_a_primeir")}
          </p>
        ) : (
          <div className="tabela-fixa" tabIndex={0}>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-card-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">{tr("expenses.categoria")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{tr("budget.orcamento")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{tr("budget.real")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{tr("budget.desvio")}</th>
                  <th className="py-2 pr-3 text-right font-medium">{tr("budget.desvio_2")}</th>
                  <th className="py-2 pr-3 font-medium">{tr("budget.estado")}</th>
                  <th className="py-2 pr-3 font-medium">{tr("budget.essencial")}</th>
                  <th className="py-2 pr-1 font-medium"><span className="sr-only">{tr("budget.acoes")}</span></th>
                </tr>
              </thead>
              <tbody>
                {budgetRows.map((row) => (
                  <tr key={row.category?.id ?? row.categoryName} className="border-b border-card-border/60">
                    <td className="py-2 pr-3 font-medium">{row.categoryName}</td>
                    <td className="tnum py-2 pr-3 text-right">{row.budget > 0 ? fmtEur(row.budget) : "—"}</td>
                    <td className="tnum py-2 pr-3 text-right">{fmtEur(row.real)}</td>
                    <td
                      className={cn(
                        "tnum py-2 pr-3 text-right",
                        row.desvioEUR > 0 ? "text-destructive" : "text-success",
                      )}
                    >
                      {row.budget > 0 ? fmtEur(row.desvioEUR) : "—"}
                    </td>
                    <td className="tnum py-2 pr-3 text-right">{row.budget > 0 ? fmtPct(row.desvioPercentual / 100) : "—"}</td>
                    <td className="py-2 pr-3">
                      {row.category === null ? (
                        <Badge variant="outline">{tr("budget.sem_categoria_gerida")}</Badge>
                      ) : row.overBudget ? (
                        <Badge className="gap-1 bg-destructive/15 text-destructive hover:bg-destructive/15">
                          <AlertTriangle className="h-3 w-3" /> {tr("budget.acima_do_orcamento")}
                        </Badge>
                      ) : row.budget > 0 ? (
                        <Badge className="gap-1 bg-primary/15 text-primary hover:bg-primary/15">
                          <CheckCircle2 className="h-3 w-3" /> {tr("budget.dentro_do_orcamento")}
                        </Badge>
                      ) : (
                        <Badge variant="outline">{tr("budget.sem_limite")}</Badge>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      {row.category && (
                        <Switch
                          checked={row.essential}
                          aria-label={tr("budget.essencial_categoryname", { categoryName: row.categoryName })}
                          onCheckedChange={(v) =>
                            save.updateCategory.mutate({ id: row.category!.id, patch: { essential: v ? 1 : 0 } })
                          }
                          data-testid={`switch-essential-${row.category.id}`}
                        />
                      )}
                    </td>
                    <td className="py-2 pr-1 text-right">
                      {row.category && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                          aria-label={tr("budget.eliminar_a_categoria_categoryname", { categoryName: row.categoryName })}
                          onClick={() => ask(tr("budget.eliminar_a_categoria_categoryname_2", { categoryName: row.categoryName }), undefined, tr("organize_movements.eliminar")).then((ok) => ok && save.deleteCategory.mutate(row.category!.id))}
                          data-testid={`button-delete-category-${row.category.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
            ),
          },
        ];
        sections.push(
          {
            id: "orc-ano-anterior",
            title: tr("budget.comparacao_mensal_e_anual"),
            defaultLayout: { x: 0, y: 29, w: 12, h: 12 },
            collapsedH: yoyEmpty ? 5 : undefined,
            node: (
              <SectionCard className={yoyEmpty ? "min-h-0" : undefined} title={tr("budget.comparacao_mensal_e_anual")} description={tr("budget.despesa_por_categoria_a_escolha_e_a_me")}>
                <CategoryYearOverYear d={d} />
              </SectionCard>
            ),
          },
        );
        return (
          <EditableSectionGrid
            pageKey="orcamento"
            sections={visibleSections("orcamento", sections, uiMode)}
            savedLayout={pageLayout.savedLayout}
            isSaving={pageLayout.isSaving}
            onSave={pageLayout.onSave}
          />
        );
      })()}

      <Dialog open={addingCategory} onOpenChange={setAddingCategory}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr("expenses.nova_categoria")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label htmlFor="cat-name">{tr("budget.nome")}</Label>
              <Input
                id="cat-name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder={tr("budget.ex_mercado")}
                data-testid="input-category-name"
              />
            </div>
            <div>
              <Label htmlFor="cat-budget">{tr("budget.orcamento_mensal")}</Label>
              <Input
                id="cat-budget"
                type="text"
                inputMode="decimal"
                value={draft.monthlyBudget}
                onChange={(e) => setDraft({ ...draft, monthlyBudget: e.target.value })}
                placeholder="0"
                data-testid="input-category-budget"
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-card-border px-3 py-2">
              <Label htmlFor="cat-essential" className="text-sm">
                {tr("budget.despesa_essencial")}
              </Label>
              <Switch
                id="cat-essential"
                checked={draft.essential}
                onCheckedChange={(v) => setDraft({ ...draft, essential: v })}
                data-testid="switch-new-category-essential"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddingCategory(false)}>
              {tr("budget.cancelar")}
            </Button>
            <Button onClick={saveCategory} data-testid="button-save-category">
              {tr("budget.adicionar")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </AppShell>
  );
}

function Stat({
  label,
  value,
  tone = "neutral",
  testId,
}: {
  label: string;
  value: string;
  tone?: "neutral" | "positive" | "negative";
  testId?: string;
}) {
  return (
    <div className="rounded-xl border border-card-border/70 p-3" data-testid={testId}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "tnum mt-1 whitespace-nowrap text-base font-semibold",
          tone === "positive" && "text-success",
          tone === "negative" && "text-destructive",
        )}
      >
        {value}
      </p>
    </div>
  );
}
