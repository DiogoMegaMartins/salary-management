import { useState } from "react";
import { tr } from "@/i18n/core";
import { useLocation } from "wouter";
import { CalendarPlus, ChevronDown, ChevronRight, ClipboardCheck, Copy, Ellipsis, Eye, Lock, Pencil, Trash2 } from "lucide-react";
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
  const [status, setStatus] = useState<"todos" | "aberto" | "fechado">("todos");
  const [toggled, setToggled] = useState<Record<number, boolean>>({}); // anos abertos ou fechados à mão
  const [allTotals, setAllTotals] = useState<Record<number, boolean>>({});

  if (isLoading || !d || !data) {
    return (
      <AppShell title={tr("division.meses")} subtitle={tr("dashboard.a_carregar")}>
        <Skeleton className="h-[420px] rounded-lg" />
      </AppShell>
    );
  }

  const all = d.allMonths
    .map((m) => computeMonth(m, data.allocations, data.parcels, data.settings))
    .sort((a, b) => b.month.year * 12 + b.month.month - (a.month.year * 12 + a.month.month)); // do mais recente para o mais antigo
  const rows = all.filter((r) => status === "todos" || r.month.status === status);
  const years = [...new Set(rows.map((r) => r.month.year))];
  const latestYear = all[0]?.month.year;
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
    ? <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground" data-testid={`month-status-${m.id}`}><Lock className="h-3 w-3" aria-hidden="true" />{tr("months.fechado")}</span>
    : <span className="inline-flex items-center rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success" data-testid={`month-status-${m.id}`}>{tr("months.aberto")}</span>;

  /** Botão principal (Distribuir, ou Ver se o mês está fechado) e menu ⋯ com o resto das ações. */
  const Actions = ({ m, mobile }: { m: Month; mobile?: boolean }) => {
    const closed = m.status === "fechado";
    const label = monthLabelOf(m);
    return (
      <div className="flex items-center justify-end gap-1.5">
        {canDistribute && (
          <Button variant={closed ? "outline" : "default"} size="sm" onClick={() => navigate(`/divisao/${m.id}`)} data-testid={mobile ? `button-mobile-division-${m.id}` : `button-division-${m.id}`}>
            {closed ? tr("months.ver") : tr("months.dividir_valores")}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={tr("months.mais_acoes", { label })} data-testid={`button-month-menu-${m.id}`}><Ellipsis className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => edit(m)} data-testid={mobile ? `button-mobile-menu-edit-${m.id}` : `button-menu-edit-${m.id}`}>{closed ? <Eye className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}{closed ? tr("months.ver_vencimento") : tr("months.editar_vencimento")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => duplicate(m)} data-testid={`button-duplicate-${m.id}`}><Copy className="h-4 w-4" />{tr("months.duplicar_para_o_mes_seguinte")}</DropdownMenuItem>
            {canDistribute && <DropdownMenuItem onSelect={() => openClosing(m)} data-testid={`button-closing-${m.id}`}><ClipboardCheck className="h-4 w-4" />{tr("months.fecho_do_mes")}</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={closed} className="text-destructive focus:text-destructive" onSelect={() => setDeleting(m)} data-testid={`button-delete-${m.id}`}><Trash2 className="h-4 w-4" />{tr("months.eliminar")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const Stat = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
    <div className="min-w-0 rounded-xl border border-card-border bg-card px-3 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className={cn("tnum text-sm font-semibold wrap-break-word", tone)}>{value}</dd>
    </div>
  );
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
          <div role="group" aria-label={tr("months.estado_do_mes")} className="flex flex-wrap gap-2">
            {(["todos", "aberto", "fechado"] as const).map((k) => (
              <button
                key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)} data-testid={`months-status-${k}`}
                className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium pointer-coarse:min-h-11", status === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}
              >
                {k === "todos" ? tr("months.filtro_todos") : k === "aberto" ? tr("months.filtro_abertos") : tr("months.filtro_fechados")}
              </button>
            ))}
          </div>
          {rows.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{tr("months.sem_meses_filtro")}</p>}
          {years.map((y) => {
            const list = rows.filter((r) => r.month.year === y);
            const open = isOpen(y);
            const rem = sum(list, "remaining");
            const alloc = sum(list, "allocated");
            const avail = sum(list, "available");
            const pctAlloc = avail > 0 ? Math.min(100, Math.max(0, (alloc / avail) * 100)) : 0;
            return (
              <section key={y} aria-label={String(y)} className="space-y-3" data-testid={`months-year-${y}`}>
                <button type="button" aria-expanded={open} onClick={() => setToggled((t) => ({ ...t, [y]: !open }))} data-testid={`months-year-toggle-${y}`}
                  className="flex w-full items-start justify-between gap-3 whitespace-normal rounded-xl bg-muted/60 px-3.5 py-2.5 text-left hover:bg-muted pointer-coarse:min-h-11">
                  <span className="min-w-0">
                    <span className="text-base font-semibold">{y}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{tr("months.n_meses", { n: list.length })}</span>
                    <span className="tnum mt-0.5 block text-xs leading-relaxed text-muted-foreground wrap-break-word" style={{ whiteSpace: "normal" }}>
                      {tr("month_editor.liquido")} <b className="text-foreground">{fmtEur(sum(list, "net"))}</b> · {tr("division_panel.alocado")} <b className="text-foreground">{fmtEur(alloc)}</b> · {tr("division_glance.restante")} <b className={cn("text-foreground", remTone(rem))}>{fmtEur(rem)}</b> · {tr("months.poupanca")} <b className="text-foreground">{fmtPct(avgSavings(list), 0)}</b>
                    </span>
                  </span>
                  {open ? <ChevronDown className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronRight className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />}
                </button>
                {open && (
                  <>
                    <div>
                      <button type="button" className="text-xs font-medium text-primary hover:underline pointer-coarse:min-h-11" aria-expanded={!!allTotals[y]} onClick={() => setAllTotals((t) => ({ ...t, [y]: !t[y] }))} data-testid={`months-totals-toggle-${y}`}>
                        {allTotals[y] ? tr("months.esconder_totais") : tr("months.ver_totais")}
                      </button>
                      {allTotals[y] && (
                        <div className="mt-2 space-y-2" data-testid={`months-totals-${y}`}>
                          <dl className="grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2">
                            <Stat label={tr("month_editor.bruto")} value={fmtEur(sum(list, "gross"))} />
                            <Stat label={tr("month_editor.descontos")} value={fmtEur(sum(list, "descontos"))} />
                            <Stat label={tr("month_editor.liquido")} value={fmtEur(sum(list, "net"))} />
                            <Stat label={tr("months.subsidio")} value={fmtEur(sum(list, "meal"))} />
                            <Stat label={tr("reconciliation_panel.disponivel")} value={fmtEur(avail)} />
                            <Stat label={tr("division_panel.alocado")} value={fmtEur(alloc)} />
                            <Stat label={tr("division_glance.restante")} value={fmtEur(rem)} tone={remTone(rem)} />
                            <Stat label={tr("months.poupanca")} value={fmtPct(avgSavings(list), 0)} />
                          </dl>
                          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-full bg-primary" style={{ width: `${pctAlloc}%` }} /></div>
                          <p className="tnum text-xs text-muted-foreground">{tr("months.alocado_pct", { pct: Math.round(pctAlloc) })} · {tr("months.por_distribuir_pct", { pct: Math.round(100 - pctAlloc) })}</p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3 md:hidden" data-testid={`mobile-months-${y}`}>
                      {list.map((r) => (
                        <article key={r.month.id} className="rounded-2xl border border-card-border bg-card p-4">
                          <div className="flex items-start justify-between gap-3">
                            <button className="min-w-0 text-left font-semibold" data-testid={`button-mobile-edit-${r.month.id}`} onClick={() => edit(r.month)}>
                              {monthLabelOf(r.month)} <span className="text-muted-foreground">{r.month.year}</span>
                            </button>
                            <StatusChip m={r.month} />
                          </div>
                          <dl className="my-3 grid grid-cols-2 gap-3 text-sm">
                            {([[tr("reconciliation_panel.disponivel"), r.available], [tr("division_panel.alocado"), r.allocated], [tr("month_editor.liquido"), r.net], [tr("division_glance.restante"), r.remaining]] as const).map(([label, value]) => (
                              <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="tnum font-medium">{fmtEur(value)}</dd></div>
                            ))}
                          </dl>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-muted-foreground">{r.remaining > 0.01 ? tr("months.falta_distribuir", { v: fmtEur(r.remaining) }) : tr("months.tudo_distribuido")}</span>
                            <Actions m={r.month} mobile />
                          </div>
                        </article>
                      ))}
                    </div>

                    <div className="hidden overflow-x-auto rounded-lg border border-card-border bg-card md:block">
                      <table className="w-full min-w-[780px] text-sm">
                        <thead className="bg-card">
                          <tr className="border-b border-border text-xs text-muted-foreground">
                            <th className="px-3 py-2.5 text-left font-medium">{tr("inicio_summary.mes")}</th>
                            <th className="px-2.5 py-2.5 text-right font-medium">{tr("month_editor.bruto")}</th>
                            <th className="px-2.5 py-2.5 text-right font-medium">{tr("month_editor.descontos")}</th>
                            <th className="px-2.5 py-2.5 text-right font-medium">{tr("month_editor.liquido")}</th>
                            <th className="hidden px-2.5 py-2.5 text-right font-medium min-[1400px]:table-cell">{tr("months.subsidio")}</th>
                            <th className="px-2.5 py-2.5 text-right font-medium">{tr("reconciliation_panel.disponivel")}</th>
                            <th className="px-2.5 py-2.5 text-right font-medium">{tr("division_panel.alocado")}</th>
                            <th className="px-2.5 py-2.5 text-right font-medium">{tr("division_glance.restante")}</th>
                            <th className="px-2.5 py-2.5 text-right font-medium">{tr("months.poupanca")}</th>
                            <th className="sticky right-0 bg-card px-2 py-2.5"><span className="sr-only">{tr("months.acoes")}</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {list.map((r) => (
                            <tr key={r.month.id} className="border-b border-border/60 last:border-0 hover:bg-accent/40" data-testid={`row-month-${r.month.id}`}>
                              <td className="whitespace-nowrap px-2.5 py-2.5">
                                <span className="flex items-center gap-2">
                                  <button className="-my-1.5 py-1.5 text-left font-medium hover:text-primary" onClick={() => edit(r.month)} data-testid={`button-edit-${r.month.id}`}>
                                    {monthLabelOf(r.month)}
                                  </button>
                                  <StatusChip m={r.month} />
                                </span>
                              </td>
                              <td className="tnum px-2.5 py-2.5 text-right text-muted-foreground">{fmtEur(r.gross)}</td>
                              <td className="tnum px-2.5 py-2.5 text-right text-muted-foreground">
                                {fmtEur(r.descontos)}
                                {r.month.descontosMode === "manual" && (
                                  <span className="ml-1 rounded-sm bg-muted px-1 py-0.5 text-[10px] font-medium uppercase text-muted-foreground" title={tr("months.descontos_introduzidos_a_mao_nao_calcu")}>{tr("months.manual")}</span>
                                )}
                              </td>
                              <td className="tnum px-2.5 py-2.5 text-right font-medium">{fmtEur(r.net)}</td>
                              <td className="tnum hidden px-2.5 py-2.5 text-right text-muted-foreground min-[1400px]:table-cell">{fmtEur(r.meal)}</td>
                              <td className="tnum px-2.5 py-2.5 text-right">{fmtEur(r.available)}</td>
                              <td className="tnum px-2.5 py-2.5 text-right text-muted-foreground">{fmtEur(r.allocated)}</td>
                              <td className={cn("tnum px-2.5 py-2.5 text-right font-medium", remTone(r.remaining))}>{fmtEur(r.remaining)}</td>
                              <td className="tnum px-2.5 py-2.5 text-right text-muted-foreground">{fmtPct(r.savingsRate, 0)}</td>
                              <td className="sticky right-0 bg-card px-2 py-2.5 shadow-[-8px_0_8px_-8px_hsl(var(--border))]"><Actions m={r.month} /></td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-border bg-muted/70 text-sm font-semibold">
                            <td className="px-3 py-2.5">{tr("months.total_n", { n: list.length })}</td>
                            <td className="tnum px-2.5 py-2.5 text-right">{fmtEur(sum(list, "gross"))}</td>
                            <td className="tnum px-2.5 py-2.5 text-right">{fmtEur(sum(list, "descontos"))}</td>
                            <td className="tnum px-2.5 py-2.5 text-right">{fmtEur(sum(list, "net"))}</td>
                            <td className="tnum hidden px-2.5 py-2.5 text-right min-[1400px]:table-cell">{fmtEur(sum(list, "meal"))}</td>
                            <td className="tnum px-2.5 py-2.5 text-right">{fmtEur(avail)}</td>
                            <td className="tnum px-2.5 py-2.5 text-right">{fmtEur(alloc)}</td>
                            <td className="tnum px-2.5 py-2.5 text-right">{fmtEur(rem)}</td>
                            <td colSpan={2}></td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </>
                )}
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
