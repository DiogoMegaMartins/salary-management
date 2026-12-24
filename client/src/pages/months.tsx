import { useState } from "react";
import { tr } from "@/i18n/core";
import { useLocation } from "wouter";
import { ArrowRight, CalendarPlus, CircleCheck, ChevronDown, ChevronRight, ClipboardCheck, Copy, Ellipsis, Eye, Lock, Pencil, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useDerived, useSave } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import { blankMonth } from "@/lib/new-month";
import { setPendingDividirTab } from "@/lib/dividir-tab";
import { cn } from "@/lib/utils";
import type { Month } from "@shared/schema";
import { MONTH_NAMES, monthLabelOf, monthName, computeMonth, fmtEur, fmtPct } from "@shared/calc";
import { MonthEditor } from "@/components/months/month-editor";
import { MonthFilters } from "@/components/months-filters";
import { emptyFilter, matchesFilter, sortRows, yearsFor, type MonthFilter } from "@shared/months-filter";
import { comoErro } from "@/lib/erro";

export default function Months() {
  const features = useFeatures();
  const [, navigate] = useLocation();
  const { data, isLoading } = useAppState();
  const d = useDerived(data);
  const save = useSave();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Month | null>(null);
  const [deleting, setDeleting] = useState<Month | null>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<MonthFilter>(emptyFilter);
  const [toggled, setToggled] = useState<Record<number, boolean>>({}); // anos abertos ou fechados à mão

  if (isLoading || !d || !data) {
    return (
      <AppShell title={tr("division.meses")} subtitle={tr("dashboard.a_carregar")}>
        <Skeleton className="h-[420px] rounded-lg" />
      </AppShell>
    );
  }

  const all = d.allMonths.map((m) => computeMonth(m, data.allocations, data.parcels, data.settings));
  const rows = sortRows(all.filter((r) => matchesFilter(r, filter, monthName)), filter.sort);
  const years = yearsFor(rows, filter.sort);
  const allYears = yearsFor(all, "recente");
  const latestYear = allYears[0];
  const isOpen = (y: number) => toggled[y] ?? y === latestYear;
  const sum = (list: typeof rows, k: "gross" | "descontos" | "net" | "meal" | "available" | "allocated" | "remaining") => list.reduce((a, r) => a + r[k], 0);
  const avgSavings = (list: typeof rows) => (list.length ? list.reduce((a, r) => a + r.savingsRate, 0) / list.length : 0);
  const canDistribute = features.divisao || features.movimentos;

  const nextMonth = () => {
    const last = d.allMonths[d.allMonths.length - 1];
    const year = last ? (last.month === 12 ? last.year + 1 : last.year) : new Date().getFullYear();
    const month = last ? (last.month === 12 ? 1 : last.month + 1) : new Date().getMonth() + 1;
    return { year, month };
  };
  const edit = (m: Month) => { setCreating(false); setEditing(m); };
  const duplicate = (m: Month) => {
    const month = m.month === 12 ? 1 : m.month + 1;
    const year = m.month === 12 ? m.year + 1 : m.year;
    save.duplicateMonth.mutate({ id: m.id, year, month, label: MONTH_NAMES[month - 1] }, {
      onSuccess: () => toast({ title: tr("months.mes_duplicado"), description: tr("months.mes_duplicado_desc", { mes: monthName(month), ano: year }) }),
    });
  };
  const openClosing = (m: Month) => { setPendingDividirTab("fecho"); navigate(`/divisao/${m.id}`); };

  const StatusChip = ({ m }: { m: Month }) => m.status === "fechado"
    ? <span className="inline-flex w-22 items-center justify-center gap-1 rounded-full bg-destructive py-0.5 text-xs font-semibold text-white" data-testid={`month-status-${m.id}`}><Lock className="h-3 w-3" aria-hidden="true" />{tr("months.fechado")}</span>
    : <span className="inline-flex w-22 items-center justify-center gap-1 rounded-full bg-success text-white dark:bg-emerald-700 py-0.5 text-xs font-semibold" data-testid={`month-status-${m.id}`}><CircleCheck className="h-3 w-3" aria-hidden="true" />{tr("months.aberto")}</span>;

  /** Botão principal: «Distribuir» (cheio) num mês aberto, «Rever» (azul suave) num mês fechado. */
  const MainButton = ({ m, mobile }: { m: Month; mobile?: boolean }) => {
    if (!canDistribute) return null;
    const closed = m.status === "fechado";
    return (
      <Button
        size="sm" variant={closed ? "ghost" : "default"} onClick={() => navigate(`/divisao/${m.id}`)}
        className={cn("h-9 w-29 gap-1.5 px-0 font-semibold", closed && "bg-primary/10 text-primary hover:bg-primary/15")}
        data-testid={mobile ? `button-mobile-division-${m.id}` : `button-division-${m.id}`}
      >
        {closed ? <Eye className="h-4 w-4" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        {closed ? tr("months.ver") : tr("months.dividir_valores")}
      </Button>
    );
  };
  /** Menu ⋯ com as outras ações do mês: botão quadrado com contorno, da mesma altura que o principal. */
  const MonthMenu = ({ m, mobile }: { m: Month; mobile?: boolean }) => {
    const closed = m.status === "fechado";
    const label = monthLabelOf(m);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" className="h-9 w-9" aria-label={tr("months.mais_acoes", { label })} data-testid={`button-month-menu-${m.id}`}><Ellipsis className="h-4 w-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => edit(m)} data-testid={mobile ? `button-mobile-menu-edit-${m.id}` : `button-menu-edit-${m.id}`}>{closed ? <Eye className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}{closed ? tr("months.ver_vencimento") : tr("months.editar_vencimento")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => duplicate(m)} data-testid={`button-duplicate-${m.id}`}><Copy className="h-4 w-4" />{tr("months.duplicar_para_o_mes_seguinte")}</DropdownMenuItem>
          {canDistribute && <DropdownMenuItem onSelect={() => openClosing(m)} data-testid={`button-closing-${m.id}`}><ClipboardCheck className="h-4 w-4" />{tr("months.fecho_do_mes")}</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={closed} className="text-destructive focus:text-destructive" onSelect={() => setDeleting(m)} data-testid={`button-delete-${m.id}`}><Trash2 className="h-4 w-4" />{tr("months.eliminar")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };
  const remTone = (v: number) => (v < -0.01 ? "text-destructive" : v > 0.01 ? "text-success" : "");

  return (
    <AppShell
      title={tr("division.meses")}
      subtitle={tr("months.subtitulo")}
      actions={
        <Button
          size="sm"
          className="gap-1.5"
          data-testid="button-new-month"
          onClick={() => {
            const { year, month } = nextMonth();
            // SM: não persiste ainda — só cria o mês na base de dados quando o utilizador guardar.
            setCreating(true);
            setEditing(blankMonth(data.settings, year, month));
          }}
        >
          <CalendarPlus className="h-4 w-4" />
          {tr("months.novo_mes")}
        </Button>
      }
    >
      {all.length === 0 ? (
        <div className="flex h-[50vh] flex-col items-center justify-center gap-2 text-center">
          <p className="text-sm font-medium">{tr("months.sem_meses_neste_periodo")}</p>
          <p className="text-xs text-muted-foreground">{tr("months.cria_um_mes_novo")}</p>
        </div>
      ) : (
        <div className="space-y-4" data-testid="months-list">
          <MonthFilters filter={filter} onChange={setFilter} years={allYears} shown={rows.length} total={all.length} />
          {rows.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground" data-testid="months-empty">{tr("months.sem_meses_filtro")}</p>}
          {years.map((y) => {
            const list = rows.filter((r) => r.month.year === y);
            const open = isOpen(y);
            const rem = sum(list, "remaining");
            const stats: { label: string; value: string; tone?: string }[] = [
              { label: tr("month_editor.bruto"), value: fmtEur(sum(list, "gross")) },
              { label: tr("month_editor.descontos"), value: fmtEur(sum(list, "descontos")) },
              { label: tr("month_editor.liquido"), value: fmtEur(sum(list, "net")) },
              { label: tr("division_panel.alocado"), value: fmtEur(sum(list, "allocated")) },
              { label: tr("division_glance.restante"), value: fmtEur(rem), tone: remTone(rem) },
              { label: tr("months.poupanca"), value: fmtPct(avgSavings(list), 0) },
            ];
            /** Cabeçalho do ano: o ano e os meses em cima; fechado, por baixo uma linha discreta e os totais. */
            const header = (desktop: boolean) => (
              <button
                type="button" aria-expanded={open} onClick={() => setToggled((t) => ({ ...t, [y]: !open }))} data-testid={desktop ? `months-year-toggle-${y}` : `months-year-toggle-m-${y}`}
                className="block w-full whitespace-normal bg-muted/50 py-3 text-left hover:bg-muted pointer-coarse:min-h-11"
              >
                <span className="flex items-center justify-between gap-3 px-3">
                  <span><span className="text-base font-semibold">{y}</span><span className="ml-2 text-xs text-muted-foreground">{tr("months.n_meses", { n: list.length })}</span></span>
                  {open ? <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
                </span>
                {!open && (
                  <>
                    <span className="mx-3 my-2 block border-t border-border/50" aria-hidden="true" />
                    {desktop ? (
                      <span className="block" data-testid={`months-year-totals-${y}`}>
                        <span className="grid grid-cols-[8rem_7rem_repeat(6,minmax(0,1fr))_10.5rem]">
                          <span />
                          <span />
                          {stats.map((st) => <span key={st.label} className="px-3 text-[11px] text-muted-foreground">{st.label}</span>)}
                          <span />
                        </span>
                        <span className="grid grid-cols-[8rem_7rem_repeat(6,minmax(0,1fr))_10.5rem]">
                          <span className="px-3 text-xs font-medium text-muted-foreground">{tr("months.total_do_ano")}</span>
                          <span />
                          {stats.map((st) => <span key={st.label} className={cn("tnum px-3 text-sm font-semibold", st.tone)}>{st.value}</span>)}
                          <span />
                        </span>
                      </span>
                    ) : (
                      <span className="grid grid-cols-2 gap-2 px-3" data-testid={`months-year-totals-m-${y}`}>
                        {[stats[2], stats[3], stats[4], stats[5]].map((st) => (
                          <span key={st.label} className="block rounded-lg border border-card-border bg-card px-2.5 py-1.5">
                            <span className="block text-[11px] text-muted-foreground">{st.label}</span>
                            <span className={cn("tnum block text-sm font-semibold wrap-break-word", st.tone)}>{st.value}</span>
                          </span>
                        ))}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
            return (
              <section key={y} aria-label={String(y)} className="space-y-3" data-testid={`months-year-${y}`}>
                <div className="hidden overflow-x-auto rounded-xl border border-card-border bg-card md:block">
                  <div className="min-w-[860px]">
                    {header(true)}
                    {open && (
                      <table className="w-full table-fixed text-sm" data-testid={`months-table-${y}`}>
                        <colgroup><col className="w-32" /><col className="w-28" />{Array.from({ length: 6 }, (_, i) => <col key={i} />)}<col className="w-42" /></colgroup>
                        <thead>
                          <tr className="border-b border-border text-xs text-muted-foreground">
                            <th className="px-3 py-2.5 text-left font-medium">{tr("inicio_summary.mes")}</th>
                            <th className="px-3 py-2.5 text-left font-medium">{tr("months.estado")}</th>
                            {stats.map((st) => <th key={st.label} className="px-3 py-2.5 text-left font-medium">{st.label}</th>)}
                            <th className="px-3 py-2.5"><span className="sr-only">{tr("months.acoes")}</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {list.map((r) => (
                            <tr key={r.month.id} className="border-b border-border/60 hover:bg-accent/40" data-testid={`row-month-${r.month.id}`}>
                              <td className="px-3 py-2.5">
                                <button className="-my-1.5 block max-w-full truncate py-1.5 text-left font-medium hover:text-primary" title={monthLabelOf(r.month)} onClick={() => edit(r.month)} data-testid={`button-edit-${r.month.id}`}>{monthLabelOf(r.month)}</button>
                              </td>
                              <td className="px-3 py-2.5"><StatusChip m={r.month} /></td>
                              <td className="tnum px-3 py-2.5 text-left text-muted-foreground">{fmtEur(r.gross)}</td>
                              <td className="tnum px-3 py-2.5 text-left text-muted-foreground">
                                {fmtEur(r.descontos)}
                                {r.month.descontosMode === "manual" && (
                                  <Pencil className="ml-1 inline h-3 w-3 text-muted-foreground" role="img" aria-label={tr("months.descontos_introduzidos_a_mao_nao_calcu")} />
                                )}
                              </td>
                              <td className="tnum px-3 py-2.5 text-left font-medium">{fmtEur(r.net)}</td>
                              <td className="tnum px-3 py-2.5 text-left text-muted-foreground">{fmtEur(r.allocated)}</td>
                              <td className={cn("tnum px-3 py-2.5 text-left font-medium", remTone(r.remaining))}>{fmtEur(r.remaining)}</td>
                              <td className="tnum px-3 py-2.5 text-left text-muted-foreground">{fmtPct(r.savingsRate, 0)}</td>
                              <td className="px-3 py-2"><div className="flex items-center justify-end gap-1.5"><MainButton m={r.month} /><MonthMenu m={r.month} /></div></td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-muted/60 text-sm font-semibold" data-testid={`months-total-${y}`}>
                            <td className="px-3 py-2.5">{tr("months.total_n", { n: list.length })}</td>
                            <td />
                            {stats.map((st) => <td key={st.label} className={cn("tnum px-3 py-2.5 text-left", st.tone)}>{st.value}</td>)}
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    )}
                  </div>
                </div>

                <div className="space-y-3 md:hidden" data-testid={`mobile-months-${y}`}>
                  <div className="overflow-hidden rounded-xl border border-card-border">{header(false)}</div>
                  {open && <div className="border-t border-border/50" aria-hidden="true" />}
                  {open && list.map((r) => (
                    <article key={r.month.id} className="overflow-hidden rounded-2xl border border-card-border bg-card">
                      <div className="flex items-start justify-between gap-2 p-4 pb-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 pt-1">
                          <button className="min-w-0 text-left text-base font-semibold" data-testid={`button-mobile-edit-${r.month.id}`} onClick={() => edit(r.month)}>
                            {monthLabelOf(r.month)} <span className="font-medium text-muted-foreground">{r.month.year}</span>
                          </button>
                          <StatusChip m={r.month} />
                        </div>
                        <MonthMenu m={r.month} mobile />
                      </div>
                      <div className="border-t border-border/50" aria-hidden="true" />
                      <dl className="grid grid-cols-2 gap-3 px-4 py-3 text-sm">
                        {([[tr("reconciliation_panel.disponivel"), r.available], [tr("division_panel.alocado"), r.allocated], [tr("month_editor.liquido"), r.net], [tr("division_glance.restante"), r.remaining]] as const).map(([label, value]) => (
                          <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="tnum font-medium">{fmtEur(value)}</dd></div>
                        ))}
                      </dl>
                      <div className="border-t border-border/50" aria-hidden="true" />
                      <div className="flex items-center justify-between gap-3 bg-muted/40 px-4 py-3" data-testid={`month-footer-${r.month.id}`}>
                        <span className={cn("text-xs font-semibold", r.remaining > 0.01 ? "text-warning" : "text-success")}>{r.remaining > 0.01 ? tr("months.falta_distribuir", { v: fmtEur(r.remaining) }) : tr("months.tudo_distribuido")}</span>
                        <MainButton m={r.month} mobile />
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {editing && (
        <MonthEditor
          key={editing.id}
          month={d.allMonths.find((m) => m.id === editing.id) ?? editing}
          isNew={creating}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("months.eliminar_titulo", { label: deleting ? monthLabelOf(deleting) : "", ano: deleting?.year ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>
              {tr("months.o_mes_e_as_respetivas_alocacoes_sao_re")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("platform_distribution.cancelar")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
              disabled={save.deleteMonth.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (!deleting) return;
                const target = deleting;
                save.deleteMonth.mutate(target.id, {
                  onSuccess: () => {
                    toast({ title: tr("months.mes_eliminado"), description: `${monthLabelOf(target)} ${target.year}` });
                    setDeleting(null);
                  },
                  onError: (err: unknown) => {
                    toast({
                      title: tr("months.erro_ao_eliminar_o_mes"),
                      description: comoErro(err).message || tr("errors.nao_foi_possivel_eliminar_tenta_novamente"),
                      variant: "destructive",
                    });
                  },
                });
              }}
            >
              {tr("months.eliminar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
