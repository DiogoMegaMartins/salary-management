import { localToday } from "@/lib/utils";
import { storedText } from "@shared/i18n/stored";
import { monthLabelOf } from "@shared/calc";
import { MonthPicker } from "@/components/month-picker";
import { tr, type TKey } from "@/i18n/core";
import { useMemo, useState } from "react";
import { usePersisted } from "@/lib/persisted";
import { ExpenseDialog } from "@/components/expense-dialog";
import { ExpenseSplitDialog } from "@/components/expense-split-dialog";
import { Search, ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { useAppState, useDerived, useSave } from "@/lib/app";
import { useUiMode } from "@/lib/ui-mode";
import { SectionCard } from "@/components/kpi";
import { HabitualChip, OutOfPattern, OutOfPatternAlert, OutOfPatternSwitch, type OutMode } from "@/components/out-of-pattern";
import { errMsg } from "@/components/catalogs";
import { UNCLASSIFIED, categoryComparison, categoryKey, categoryTotals, expenseView, fmtEur } from "@shared/calc";
import { ExpenseCategories } from "@/components/expense-categories";
import type { Transaction } from "@shared/schema";

const ALL = "__all__";
const pad = (n: number) => String(n).padStart(2, "0");
const dayLabel = (iso: string, withYear = false) => {
  const [y, m, d] = iso.split("-").map(Number);
  // calendário puro: sem Date/fuso horário
  const wd = tr(`recurrence.wdn_${(new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7}` as TKey);
  return `${pad(d)}/${pad(m)}${withYear ? `/${y}` : ""} · ${wd}`;
};

export default function ExpensesPage() {
  const detailed = useUiMode() === "detalhado";
  const { data, isLoading } = useAppState();
  const derived = useDerived(data);
  const save = useSave();
  const { toast } = useToast();
  const { ask, dialog: confirmDialog } = useConfirm();
  const sorted = useMemo(() => [...(data?.months ?? [])].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month)), [data?.months]);
  const [monthSel, setMonthSel] = usePersisted("sm.exp.month", "");
  const [cat, setCat] = usePersisted("sm.exp.cat", ALL);
  const [parcel, setParcel] = usePersisted("sm.exp.parcel", ALL);
  const [platformSaved, setPlatform] = usePersisted("sm.exp.platform", ALL);
  const platform = detailed ? platformSaved : ALL; // no Básico não há filtro por plataforma, por isso nunca fica um filtro escondido
  const [search, setSearch] = usePersisted("sm.exp.search", "");
  const [allMonths, setAllMonths] = usePersisted("sm.exp.all", false); // pesquisar em todo o histórico
  const [outMode, setOutMode] = usePersisted<OutMode>("sm.exp.out", "graf"); // gráfico, tabela ou ambos em «Despesas fora do padrão»
  const [splitting, setSplitting] = useState<Transaction | null>(null); // despesa a dividir por categorias
  const [filtersOpen, setFiltersOpen] = useState(false); // janela «Filtros» (ao centro do ecrã)
  const [dialog, setDialog] = useState<{ edit: Transaction | null } | null>(null); // formulário de despesa (nova ou a editar)

  const month = sorted.find((m) => String(m.id) === monthSel) ?? sorted[0];
  const parcels = (data?.parcels ?? []).filter((p) => !p.archived);

  const view = useMemo(() => {
    if (!data || !month) return null;
    const platformParcels =
      platform === ALL ? undefined : (data.parcelPlatforms ?? []).filter((l) => String(l.platformId) === platform).map((l) => l.parcelId);
    return expenseView(data.transactions, allMonths ? null : month.id, {
      categoryKey: cat === ALL ? undefined : cat,
      parcelId: parcel === ALL ? undefined : Number(parcel),
      parcelIds: platformParcels,
      search,
    });
  }, [data, month, cat, parcel, platform, search, allMonths]);

  // total por categoria com os outros filtros (sem o da categoria), para o painel «Por categoria»
  const cats = useMemo(() => {
    if (!data || !month) return [];
    const platformParcels =
      platform === ALL ? undefined : (data.parcelPlatforms ?? []).filter((l) => String(l.platformId) === platform).map((l) => l.parcelId);
    const v = expenseView(data.transactions, allMonths ? null : month.id, { parcelId: parcel === ALL ? undefined : Number(parcel), parcelIds: platformParcels, search });
    return categoryTotals(v.days);
  }, [data, month, parcel, platform, search, allMonths]);
  const flaggedCats = useMemo(() => {
    if (!derived || !month || !detailed || allMonths) return new Set<string>();
    return new Set(categoryComparison(derived.allTransactions, derived.allMonths, month.id).rows.filter((r) => r.flagged).map((r) => categoryKey(r.category)));
  }, [derived, month, detailed, allMonths]);

  if (data && !isLoading && sorted.length === 0) {
    return (
      <AppShell title={tr("expenses.despesas")} subtitle={tr("expenses.despesas_por_mes_e_dia")}>
        <div className="flex h-[50vh] flex-col items-center justify-center gap-2 text-center" data-testid="expenses-empty">
          <p className="text-sm font-medium">{tr("expenses.ainda_nao_ha_meses")}</p>
          <p className="text-xs text-muted-foreground">{tr("expenses.cria_um_mes_em")} <a className="underline" href="#/meses">{tr("expenses.meses")}</a> {tr("expenses.para_registar_despesas")}</p>
        </div>
      </AppShell>
    );
  }
  if (isLoading || !data || !month || !view) {
    return (
      <AppShell title={tr("expenses.despesas")} subtitle={tr("expenses.despesas_por_mes_e_dia")}>
        <Skeleton className="h-[320px] rounded-lg" />
      </AppShell>
    );
  }
  const ym = `${month.year}-${pad(month.month)}`;
  const today = localToday();
  const defaultDate = today.startsWith(ym) ? today : `${ym}-01`;
  const categories = data.categories.filter((c) => c.active).map((c) => c.name);
  const usedCats = Array.from(new Set(data.transactions.filter((t) => t.monthId === month.id).map((t) => t.category.trim()).filter(Boolean)));
  const catOptions = Array.from(new Set([...categories, ...usedCats]));
  const parcelName = (id: number | null) => data.parcels.find((p) => p.id === id)?.name;
  const fail = (title: string) => (e: unknown) => toast({ title, description: errMsg(e), variant: "destructive" });
  const clearFilters = () => { setCat(ALL); setParcel(ALL); setPlatform(ALL); setSearch(""); setAllMonths(false); };
  const activeFilters: { key: string; label: string; clear: () => void }[] = [
    ...(allMonths ? [{ key: "todos", label: tr("expenses.todos_os_meses"), clear: () => setAllMonths(false) }] : []),
    ...(cat !== ALL ? [{ key: "cat", label: cat === UNCLASSIFIED ? tr("expenses.sem_categoria") : (catOptions.find((c) => categoryKey(c) === categoryKey(cat)) ?? cat), clear: () => setCat(ALL) }] : []),
    ...(parcel !== ALL ? [{ key: "parcel", label: parcels.find((p) => String(p.id) === parcel)?.name ?? parcel, clear: () => setParcel(ALL) }] : []),
    ...(platform !== ALL ? [{ key: "platform", label: data.platforms.find((p) => String(p.id) === platform)?.name ?? platform, clear: () => setPlatform(ALL) }] : []),
  ];

  return (
    <AppShell title={tr("expenses.despesas")} subtitle={tr("expenses.os_mesmos_movimentos_dos_meses_agrupad")}>
      <div className="space-y-4" data-testid="page-expenses">
        {confirmDialog}
        <ExpenseDialog open={dialog != null} onOpenChange={(o) => !o && setDialog(null)} edit={dialog?.edit ?? null} defaultDate={defaultDate} onSplit={setSplitting} testId="expense-dialog" />
        <ExpenseSplitDialog tx={splitting} open={splitting != null} onOpenChange={(o) => !o && setSplitting(null)} />
        <div className="flex flex-col gap-4 rounded-2xl border border-card-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:px-5" data-testid="expense-month-header">
          <div className="min-w-0 space-y-1.5 sm:space-y-0">
            <Label className="text-xs text-muted-foreground sm:sr-only">{tr("expenses.mes")}</Label>
            <MonthPicker
              variant="setas"
              triggerTestId="select-expense-month"
              months={data.months.map((m) => ({ id: m.id, year: m.year, month: m.month, label: m.label, status: m.status, remaining: derived?.allComputed.find((c) => c.month.id === m.id)?.remaining ?? 0 }))}
              value={month.id}
              onChange={(id) => setMonthSel(String(id))}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 sm:justify-end">
            <div data-testid="expense-month-total">
              <p className="text-xs text-muted-foreground">{allMonths ? tr("expenses.total_de_despesas_todos_os_meses") : tr("expenses.total_de_despesas_do_mes")}</p>
              <p className="tnum text-xl font-semibold">{fmtEur(view.monthTotal)}</p>
              {detailed && derived && !allMonths && <HabitualChip d={derived} monthId={month.id} />}
            </div>
            {view.filteredCount !== view.count && (
              <div data-testid="expense-filtered-total">
                <p className="text-xs text-muted-foreground">{tr("expenses.filtrado_n", { n: view.filteredCount })}</p>
                <p className="tnum text-xl font-semibold">{fmtEur(view.filteredTotal)}</p>
              </div>
            )}
          </div>
        </div>

        {detailed && derived && !allMonths && <OutOfPatternAlert d={derived} monthId={month.id} active={cat === ALL ? null : cat} onToggle={(c) => setCat(c ?? ALL)} />}

        <p className="text-xs text-muted-foreground">
          {tr("expenses.nota_total", { transf: view.excludedTransfers > 0 ? tr("expenses.transferencias_e", { n: view.excludedTransfers }) : "" })}
        </p>
        {view.unclassifiedCount > 0 && (
          <button type="button" className="text-xs text-warning underline" onClick={() => setCat(UNCLASSIFIED)} data-testid="button-show-unclassified">
            {tr("expenses.sem_categoria_n", { n: view.unclassifiedCount, valor: fmtEur(view.unclassifiedTotal) })}
          </button>
        )}

        <div className="flex flex-wrap gap-2" data-testid="expense-filters">
          <div className="relative min-w-0 flex-1 basis-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr("expenses.pesquisar_descricao")} aria-label={tr("expenses.pesquisar_descricao")} className="h-10 pl-9 text-sm" data-testid="input-expense-search" />
          </div>
          <Button variant="outline" className="h-10 shrink-0 gap-1.5 bg-card px-3 font-semibold pointer-coarse:min-h-11" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog" data-testid="button-expense-filters">
            {tr("expenses.filtros")}
            {activeFilters.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground" data-testid="expense-filters-count">{activeFilters.length}</span>}
            <ChevronDown className="h-4 w-4 opacity-60" aria-hidden="true" />
          </Button>
          <Button className="h-10 shrink-0 gap-1.5 pointer-coarse:min-h-11" onClick={() => setDialog({ edit: null })} data-testid="button-new-expense">
            <Plus className="h-4 w-4" aria-hidden />{tr("expenses.nova_despesa")}
          </Button>
        </div>
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" data-testid="expense-active-filters">
            {activeFilters.map((f) => (
              <button key={f.key} type="button" onClick={f.clear} aria-label={tr("expenses.remover_filtro", { nome: f.label })} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary bg-primary/10 px-3 text-xs font-semibold text-primary pointer-coarse:min-h-10">
                {f.label}<X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
            <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">{tr("expenses.limpar_filtros")}</Button>
          </div>
        )}
        <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
          <DialogContent className="w-[calc(100vw-2rem)] max-w-md content-start gap-4" data-testid="expense-filters-dialog">
            <DialogHeader>
              <DialogTitle>{tr("expenses.filtros")}</DialogTitle>
              <DialogDescription className="sr-only">{tr("expenses.filtros_descricao")}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <Button
                variant={allMonths ? "default" : "outline"}
                className="h-10 justify-between pointer-coarse:min-h-11"
                aria-pressed={allMonths}
                title={tr("expenses.procura_em_todos_os_meses_nao_so_no_es")}
                onClick={() => setAllMonths(!allMonths)}
                data-testid="button-all-months"
              >
                {tr("expenses.todos_os_meses")}
              </Button>
              <div className="grid gap-1.5">
                <Label className="text-xs text-muted-foreground">{tr("expenses.categoria")}</Label>
                <Select value={catOptions.find((c) => categoryKey(c) === categoryKey(cat)) ?? cat} onValueChange={setCat}>
                  <SelectTrigger className="h-10 w-full text-sm pointer-coarse:min-h-11" aria-label={tr("expenses.categoria")} data-testid="select-expense-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{tr("expenses.todas_as_categorias")}</SelectItem>
                    <SelectItem value={UNCLASSIFIED}>{tr("expenses.sem_categoria")}</SelectItem>
                    {catOptions.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs text-muted-foreground">{tr("expenses.parcela")}</Label>
                <Select value={parcel} onValueChange={setParcel}>
                  <SelectTrigger className="h-10 w-full text-sm pointer-coarse:min-h-11" aria-label={tr("expenses.parcela")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{tr("expenses.todas_as_parcelas")}</SelectItem>
                    {parcels.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {detailed && (
                <div className="grid gap-1.5">
                  <Label className="text-xs text-muted-foreground">{tr("expenses.plataforma")}</Label>
                  <Select value={platform} onValueChange={setPlatform}>
                    <SelectTrigger className="h-10 w-full text-sm pointer-coarse:min-h-11" aria-label={tr("expenses.plataforma")}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>{tr("expenses.todas_as_plataformas")}</SelectItem>
                      {data.platforms.filter((p) => !p.archived).map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter className="gap-2 sm:justify-between">
              {activeFilters.length > 0 ? <Button variant="ghost" onClick={clearFilters}>{tr("expenses.limpar_filtros")}</Button> : <span />}
              <Button onClick={() => setFiltersOpen(false)} data-testid="button-filters-done">{tr("expenses.ver_despesas")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <div className={cats.length > 0 ? "grid gap-4 md:grid-cols-[15rem_minmax(0,1fr)] md:items-start" : ""}>
          <ExpenseCategories rows={cats} active={cat === ALL ? null : cat} flagged={flaggedCats} onSelect={(k) => setCat(k ?? ALL)} />
          <div className="min-w-0">
            {view.days.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-testid="expenses-empty">
                {view.count === 0 ? tr("expenses.sem_despesas_neste_mes") : tr("expenses.nenhuma_despesa_corresponde_aos_filtro")}
              </p>
            ) : (
              <div className="space-y-3">
                {view.days.map((d) => (
                  <section key={d.date} data-testid={`day-${d.date}`}>
                    <div className="flex items-baseline justify-between border-b border-border pb-1 text-xs">
                      <h2 className="font-semibold">{dayLabel(d.date, allMonths)}</h2>
                      <span className="tnum font-semibold" data-testid={`day-total-${d.date}`}>{fmtEur(d.total)}</span>
                    </div>
                    {d.items.map((t) => (
                      <div key={t.id} className="flex items-center gap-2 border-b border-border/50 py-1.5 text-sm" data-testid={`row-expense-${t.id}`}>
                        <div className="min-w-0 flex-1">
                          <p className="truncate">{storedText(t.note) || <span className="text-muted-foreground">{tr("expenses.sem_descricao")}</span>}{t.type === "withdrawal" && <span className="ml-1.5 text-xs text-muted-foreground">{tr("expenses.retirada")}</span>}</p>
                          <p className="truncate text-xs text-muted-foreground">{storedText(t.category) || tr("expenses.sem_categoria")}{parcelName(t.parcelId) ? ` · ${parcelName(t.parcelId)}` : ""}</p>
                        </div>
                        <span className="tnum font-medium">{fmtEur(t.value)}</span>
                        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={tr("expenses.editar")} data-testid={`button-edit-expense-${t.id}`}
                          onClick={() => setDialog({ edit: t })}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" aria-label={tr("expenses.remover")} data-testid={`button-delete-expense-${t.id}`}
                          onClick={() => ask(tr("expenses.remover_a_despesa_de_v1_v2", { v1: fmtEur(t.value), v2: t.note ? ` (${t.note})` : "" })).then((ok) => ok && save.deleteTransaction.mutate(t.id, {
                            onError: fail(tr("valuations.nao_foi_possivel_remover")),
                            onSuccess: () => toast({
                              title: tr("expenses.despesa_removida"),
                              description: `${fmtEur(t.value)}${t.note ? ` · ${storedText(t.note)}` : ""}`,
                              action: (
                                <ToastAction
                                  altText={tr("expense_dialog.desfazer_remocao")}
                                  data-testid="button-undo-delete"
                                  onClick={() => save.createTransaction.mutate(
                                    { monthId: t.monthId, date: t.date.slice(0, 10), type: t.type, value: t.value, parcelId: t.parcelId, targetParcelId: t.targetParcelId, category: t.category, note: t.note, typeId: t.typeId, recurrenceId: t.recurrenceId, occurrenceKey: t.occurrenceKey },
                                    { onError: fail(tr("expense_dialog.nao_foi_possivel_desfazer")) },
                                  )}
                                >
                                  {tr("expenses.desfazer")}
                                </ToastAction>
                              ),
                            }),
                          }))}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
        {detailed && derived && (
          <SectionCard className="min-h-0" title={tr("expenses.despesas_fora_do_padrao")} description={tr("expenses.contra_habitual", { mes: `${monthLabelOf(month)} ${month.year}` })} actions={<OutOfPatternSwitch mode={outMode} onMode={setOutMode} />}>
            <OutOfPattern d={derived} monthId={month.id} mode={outMode} />
          </SectionCard>
        )}
      </div>
    </AppShell>
  );
}
