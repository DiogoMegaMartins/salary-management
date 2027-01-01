import { ToolSummary } from "@/components/tool-summary";
import { segButton } from "@/components/ui/segmented";
import { useMemo, useState, type ReactNode } from "react";
import { currentLocale, tr } from "@/i18n/core";
import { BigValue, Chips, parseValue } from "@/components/chips";
import { CategoryPicker } from "@/components/category-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { SEG_TRACK } from "@/components/ui/segmented";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Lock, Plus, Trash2, PieChart, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MonthInput } from "@/components/month-input";
import { recurrenceSummary } from "@/components/recurrence-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/confirm";
import { SummaryRows } from "@/components/tool-summary";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useDerived } from "@/lib/app";
import { apiRequest } from "@/lib/queryClient";
import { errMsg } from "@/components/catalogs";
import { goalCtx } from "@/components/goal-panel";
import { allocationAmount, fmtEur, goalBreakdown, monthKeyOf, monthName } from "@shared/calc";
import { composeTotal, executionOfMonth, nextMonthKey, simulateGoal, suggestedContribution, ymOf } from "@shared/evo08";
import { closingPlan } from "@shared/closing";
import { CarrySpending } from "@/components/carry-spending";
import type { ClosureRow, MonthSummary, PendingRow, RecurringRow, ReserveRow, VerifyResult } from "@/lib/api-types";

const num = (s: string) => { const t = s.trim().replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
const NONE = "__none__";
/** Campo com rótulo visível por cima (os formulários curtos desta página não tinham). */
function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={cn("min-w-0 space-y-1", wide && "col-span-2")}><span className="block text-xs text-muted-foreground">{label}</span>{children}</div>;
}
export const refresh = (qc: ReturnType<typeof useQueryClient>) => { qc.invalidateQueries({ queryKey: ["/api/state"] }); qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/") }); };

/* ------------------------------------------------------------------ fecho mensal */
/** Fecho do mês escolhido na página (a escolha do mês faz-se só no topo do Plano do mês). */
export function MonthClosing({ monthId }: { monthId: number }) {
  const { data } = useAppState();
  const d = useDerived(data);
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const sorted = useMemo(() => [...(data?.months ?? [])].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month)), [data?.months]);
  const [destChoice, setDestChoice] = useState<string | null>(null); // null = o destino por defeito
  const [target, setTarget] = useState(NONE);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false); // mensagem de confirmação antes de fechar
  const [carryOn, setCarryOn] = useState(true); // levar o que ficou por gastar
  const [carryValue, setCarryValue] = useState<number | null>(null); // null = tudo o que sobrou
  const month = sorted.find((m) => m.id === monthId) ?? sorted[0];
  const summary = useQuery<MonthSummary>({ queryKey: ["/api/months", month?.id ?? 0, "summary"], enabled: !!month, staleTime: 0 });
  const history = useQuery<ClosureRow[]>({ queryKey: ["/api/closures"], staleTime: 0 });
  const pend = useQuery<PendingRow[]>({ queryKey: ["/api/recurring/pending"], staleTime: 0 });
  const verify = useQuery<VerifyResult>({ queryKey: ["/api/verify"], staleTime: 0 });
  if (data && d && !month)
    return (
      <p className="py-10 text-center text-sm text-muted-foreground" data-testid="closing-empty">
        {tr("closing.ainda_nao_ha_meses_cria_um_mes_em")} <a className="underline" href="#/meses">{tr("expenses.meses")}</a> {tr("closing.para_fazer_o_fecho")}
      </p>
    );
  if (!data || !d || !month) return <Skeleton className="h-64 rounded-lg" />;

  const txs = data.transactions.filter((t) => t.monthId === month.id);
  const spending = new Set(data.parcels.filter((p) => p.kind === "gastos").map((p) => p.id));
  const computed = d.allComputed.find((c) => c.month.id === month.id)!;
  const exec = executionOfMonth(computed.available, data.allocations.filter((a) => a.monthId === month.id), txs, spending);
  const s = summary.data;
  const closed = month.status === "fechado";
  const nk = nextMonthKey(month.year, month.month);
  const nextMonth = data.months.find((m) => m.year === nk.year && m.month === nk.month);
  const plan = s ? closingPlan(s.remainder, !nextMonth || nextMonth.status !== "fechado") : null;
  // sem restante positivo não há nada a escolher; com restante, transporta-se por defeito (se for possível)
  const dest = plan?.needsDestination ? destChoice ?? plan.defaultDest : "manter";
  const pendingHere = (pend.data ?? []).filter((p) => p.monthId === month.id);
  const blocking = (verify.data?.issues ?? []).filter((i) => i.severity === "erro").length;
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); toast({ title: ok }); refresh(qc); } catch (e) { toast({ title: tr("closing.nao_foi_possivel_concluir"), description: errMsg(e), variant: "destructive" }); } finally { setBusy(false); }
  };
  const askSpending = exec.porExecutar > 0.005 && (!nextMonth || nextMonth.status !== "fechado");
  const carryAmount = Math.min(carryValue ?? exec.porExecutar, exec.porExecutar);
  const spendingCarry = askSpending && carryOn ? carryAmount : 0;
  const close = async () => {
    await run(() => apiRequest("POST", `/api/months/${month.id}/close`, { destination: dest, targetParcelId: target === NONE ? null : Number(target), note, spendingCarry }), tr("division.mes_fechado"));
  };
  const rem = s?.remainder ?? 0;
  // o que o mês seguinte recebe: o restante (se for para transportar) mais o que se leva dos gastos
  const toNext = Math.round(((dest === "transportar" ? Math.max(0, rem) : 0) + spendingCarry) * 100) / 100;
  const restanteText = plan?.kind === "deficit"
    ? tr("closing.acontece_defice", { v: fmtEur(-rem) })
    : !plan?.needsDestination ? tr("closing.acontece_sem_restante")
    : dest === "transportar" ? tr(nextMonth ? "closing.acontece_transporta" : "closing.acontece_guarda", { v: fmtEur(rem) })
    : dest === "reforcar" ? tr("closing.acontece_reforca", { v: fmtEur(rem) })
    : tr("closing.acontece_manter", { v: fmtEur(rem) });
  const rows = data.parcels.filter((p) => !p.archived).map((p) => {
    const planned = data.allocations.filter((a) => a.monthId === month.id && a.parcelId === p.id).reduce((acc, a) => acc + allocationAmount(a, computed.available), 0);
    const gastos = p.kind === "gastos";
    const done = txs.filter((t) => t.parcelId === p.id && (gastos ? t.type === "expense" || t.type === "withdrawal" : t.type === "contribution")).reduce((acc, t) => acc + t.value, 0);
    return { id: p.id, name: p.name, planned, done, left: gastos ? Math.max(0, Math.round((planned - done) * 100) / 100) : null };
  }).filter((r) => r.planned > 0.005 || r.done > 0.005);
  const reopen = async () => {
    if (!note.trim()) return toast({ title: tr("closing.indica_o_motivo_da_reabertura"), variant: "destructive" });
    if (!(await ask(tr("closing.reabrir_label_year_a_decisao_de_transp", { label: month.label, year: month.year })))) return;
    await run(() => apiRequest("POST", `/api/months/${month.id}/reopen`, { note }), tr("closing.mes_reaberto"));
  };
  return (
    <div className="space-y-4" data-testid="month-closing">
      {dialog}
      {/* o estado do mês já se vê no topo da página; aqui fica só para leitores de ecrã */}
      <span className="sr-only" data-testid="closing-status">{closed ? tr("months.fechado") : tr("months.aberto")}</span>

      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.por_parcela")} data-testid="closing-parcels">
        <h2 className="mb-2 text-sm font-semibold">{tr("closing.por_parcela")}</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr("closing.sem_parcelas_neste_mes")}</p>
        ) : (
          <div className="tabela-fixa" tabIndex={0}>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-1 pr-3 font-medium">{tr("closing.parcela")}</th>
                  <th scope="col" className="px-2 py-1 text-right font-medium">{tr("closing.planeado")}</th>
                  <th scope="col" className="px-2 py-1 text-right font-medium">{tr("closing.feito")}</th>
                  <th scope="col" className="py-1 pl-2 text-right font-medium">{tr("closing.por_gastar")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-border/60" data-testid={`closing-parcel-${r.id}`}>
                    <td className="py-1.5 pr-3">{r.name}</td>
                    <td className="tnum px-2 py-1.5 text-right">{fmtEur(r.planned)}</td>
                    <td className="tnum px-2 py-1.5 text-right">{fmtEur(r.done)}</td>
                    <td className={`tnum py-1.5 pl-2 text-right ${r.left != null && r.left > 0.005 ? "text-warning" : "text-muted-foreground"}`}>{r.left == null ? "—" : fmtEur(r.left)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <td className="py-1.5 pr-3">{tr("closing.total")}</td>
                  <td className="tnum px-2 py-1.5 text-right">{fmtEur(exec.planeado)}</td>
                  <td className="tnum px-2 py-1.5 text-right">{fmtEur(exec.executado)}</td>
                  <td className="tnum py-1.5 pl-2 text-right">{fmtEur(exec.porExecutar)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {exec.transferenciasInternas > 0.005 && <p className="mt-2 text-xs text-muted-foreground">{tr("closing.transferencias_internas_nota", { v: fmtEur(exec.transferenciasInternas) })}</p>}
        <ul className="mt-3 space-y-1 border-t border-border/50 pt-3 text-sm" data-testid="closing-pending">
          <li>{pendingHere.length === 0 ? tr("closing.sem_recorrencias_pendentes") : tr("closing.length_recorrencia_s_por_confirmar_sep", { length: pendingHere.length })}</li>
          <li>{blocking === 0 ? tr("closing.verificacao_de_dados_sem_erros_bloquea") : tr("closing.blocking_erro_s_na_verificacao_de_dado", { blocking: blocking })}</li>
        </ul>
      </section>
      <section className="space-y-3 rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.o_que_acontece_ao_fechar")} data-testid="closing-action">
        {!closed ? (
          <>
            <h2 className="text-sm font-semibold">{tr("closing.o_que_acontece_ao_fechar")}</h2>
            <ol className="divide-y divide-border/60 text-sm">
              <li className="flex items-start gap-3 py-2"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-xs font-semibold text-success">1</span>{tr("closing.acontece_leitura")}</li>
              <li className="flex items-start gap-3 py-2" data-testid="closing-happens"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-xs font-semibold text-success">2</span>{restanteText}</li>
              <li className="flex items-start gap-3 py-2"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-xs font-semibold text-success">3</span>{tr("closing.acontece_historico")}</li>
            </ol>
            {plan?.needsDestination ? (
              <div className="space-y-1.5">
                <p id="closing-dest-label" className="text-xs text-muted-foreground">{tr("closing.destino_do_restante")}</p>
                <div role="radiogroup" aria-labelledby="closing-dest-label" className="grid gap-1 rounded-[10px] bg-muted p-[3px] sm:grid-cols-3" data-testid="closing-dest">
                  {([["transportar", tr("closing.transportar_mes_seguinte"), !plan.canCarry], ["reforcar", tr("closing.reforcar_parcela_meta"), false], ["manter", tr("closing.manter_como_nao_atribuido"), false]] as const).map(([k, label, off]) => (
                    <button
                      key={k} type="button" role="radio" aria-checked={dest === k} disabled={off} onClick={() => setDestChoice(k)} data-testid={`closing-dest-${k}`}
                      title={off ? tr("closing.cria_o_mes_seguinte_primeiro") : undefined}
                      className={segButton(dest === k, "py-2 text-left text-xs pointer-coarse:min-h-11 disabled:cursor-not-allowed")}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground" role="status" data-testid="closing-no-destination">
                {plan?.kind === "deficit"
                  ? tr("closing.deficit", { valor: fmtEur(-(s?.remainder ?? 0)) })
                  : plan ? tr("closing.sem_restante_por_distribuir_podes_fech") : tr("closing.a_calcular_o_restante")}
              </p>
            )}
            {dest === "reforcar" && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">{tr("closing.parcela_meta")}</Label>
                <Select value={target} onValueChange={setTarget}>
                  <SelectTrigger aria-label={tr("closing.parcela_ou_meta_a_reforcar")} className="h-9 text-sm" data-testid="select-closing-target"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value={NONE}>{tr("closing.escolher")}</SelectItem>{data.parcels.filter((p) => !p.archived).map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{tr("closing.nota_opcional")}</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} className="h-9 text-sm" aria-label={tr("closing.nota_do_fecho")} />
            </div>
            <div className="flex justify-end">
              <Button className="h-10 gap-1.5 pointer-coarse:h-11" disabled={busy || !plan || (dest === "reforcar" && target === NONE)} onClick={() => { setCarryOn(true); setCarryValue(null); setConfirming(true); }} data-testid="button-close-month"><Lock className="h-4 w-4" aria-hidden />{busy ? tr("closing.a_fechar") : tr("closing.fechar_mes")}</Button>
            </div>
            <AlertDialog open={confirming} onOpenChange={setConfirming}>
              <AlertDialogContent data-testid="dialog-close-month" className="max-h-[92dvh] max-w-sm overflow-y-auto">
                <AlertDialogHeader>
                  <AlertDialogTitle>{tr("closing.fechar_titulo", { label: month.label, year: month.year })}</AlertDialogTitle>
                  <AlertDialogDescription>{tr("closing.fechar_aviso")}</AlertDialogDescription>
                </AlertDialogHeader>
                <SummaryRows stats={[
                  { label: tr("closing.distribuido"), value: fmtEur(exec.planeado) },
                  { label: tr(plan?.kind === "deficit" ? "closing.defice_label" : "closing.sobra"), value: fmtEur(Math.abs(rem)) },
                  ...(plan?.needsDestination && dest !== "transportar" ? [{ label: tr("closing.destino_do_restante"), value: dest === "reforcar" ? data.parcels.find((p) => String(p.id) === target)?.name ?? tr("closing.reforcar_parcela_meta") : tr("closing.manter_como_nao_atribuido") }] : []),
                ]} />
                {askSpending && <CarrySpending left={exec.porExecutar} on={carryOn} value={carryAmount} onToggle={setCarryOn} onChange={setCarryValue} />}
                {(askSpending || toNext > 0) && (
                  <div className="flex items-baseline justify-between gap-3 rounded-lg bg-muted/60 p-3 text-sm" aria-live="polite" data-testid="close-to-next">
                    <span>{tr("closing.vai_para", { mes: monthName(nk.month) })}</span>
                    <span className="tnum text-base font-semibold text-success">{fmtEur(toNext)}</span>
                  </div>
                )}
                <AlertDialogFooter className="flex-row justify-end gap-2">
                  <AlertDialogCancel className="mt-0" data-testid="button-close-month-cancel">{tr("platform_distribution.cancelar")}</AlertDialogCancel>
                  <AlertDialogAction disabled={busy} onClick={() => void close()} data-testid="button-close-month-ok">{tr("closing.fechar_mes")}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : (
          <>
            <h2 className="text-sm font-semibold">{tr("closing.mes_fechado")}</h2>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("closing.motivo_da_reabertura_obrigatorio")} aria-label={tr("closing.motivo_da_reabertura")} className="h-9 text-sm" data-testid="input-reopen-note" />
              <Button variant="outline" disabled={busy} onClick={reopen} data-testid="button-reopen-month">{tr("closing.reabrir_mes")}</Button>
            </div>
          </>
        )}
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.historico_de_fechos")}>
        <h2 className="mb-2 text-sm font-semibold">{tr("closing.historico_de_abertura_e_fecho")}</h2>
        {(history.data ?? []).filter((c) => c.monthId === month.id).length === 0 ? <p className="text-sm text-muted-foreground">{tr("closing.sem_registos_para_este_mes")}</p> : (
          <ul className="space-y-1 text-sm" data-testid="closing-history">
            {(history.data ?? []).filter((c) => c.monthId === month.id).map((c) => (
              <li key={c.id}>{c.at.slice(0, 16).replace("T", " ")} · {c.action === "fecho" ? tr("closing.fecho_restante_v1_destination", { v1: fmtEur(c.remainder), destination: c.destination }) : tr("closing.reabertura")}{c.action === "fecho" && c.spendingCarry > 0 ? ` · ${tr("closing.historico_dos_gastos", { v: fmtEur(c.spendingCarry) })}` : ""}{c.note ? ` · ${c.note}` : ""}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ recorrências e reservas */
export function Recurring() {
  const { data } = useAppState();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const recs = useQuery<RecurringRow[]>({ queryKey: ["/api/recurring"], staleTime: 0 });
  const pend = useQuery<PendingRow[]>({ queryKey: ["/api/recurring/pending"], staleTime: 0 });
  const res = useQuery<ReserveRow[]>({ queryKey: ["/api/reserves"], staleTime: 0 });
  const thisYm = new Date().toISOString().slice(0, 7);
  const [r, setR] = useState({ name: "", value: "", category: "", day: "1", start: thisYm, end: "" });
  const [v, setV] = useState({ name: "", target: "", due: "", reserved: "0" });
  const [kind, setKind] = useState<"recorrente" | "reserva" | null>(null);
  const [freq, setFreq] = useState<"semana" | "mes" | "ano">("mes");
  const [weekday, setWeekday] = useState("0");
  const [otherDue, setOtherDue] = useState(false);
  const [showPending, setShowPending] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!data) return <Skeleton className="h-64 rounded-lg" />;
  const nowYm = new Date().toISOString().slice(0, 7);
  const fail = (e: unknown) => toast({ title: tr("closing.nao_foi_possivel_concluir"), description: errMsg(e), variant: "destructive" });
  const act = async (fn: () => Promise<unknown>, ok: string) => { if (busy) return; setBusy(true); try { await fn(); toast({ title: ok }); refresh(qc); } catch (e) { fail(e); } finally { setBusy(false); } };

  const pending = pend.data ?? [];
  const day = Math.min(31, Math.max(1, Number(r.day) || 1));
  const recValue = parseValue(r.value);
  /** O prazo «daqui a n meses», contando este: 3 meses em agosto é outubro. */
  const inMonths = (n: number) => { const d = new Date(Number(nowYm.slice(0, 4)), Number(nowYm.slice(5, 7)) - 1 + n - 1, 1); return ymOf(d.getFullYear(), d.getMonth() + 1); };
  const resTarget = parseValue(v.target);
  const resReserved = parseValue(v.reserved || "0");
  const resPlan = resTarget && v.due && resReserved != null ? suggestedContribution({ target: resTarget, reserved: resReserved, dueMonth: v.due, status: "ativa" }, nowYm) : null;
  const addRec = () => {
    if (!r.name.trim() || recValue == null || recValue <= 0 || !r.start) return toast({ title: tr("closing.preenche_nome_valor_e_mes_de_inicio"), variant: "destructive" });
    void act(async () => {
      await apiRequest("POST", "/api/recurring", {
        name: r.name, value: recValue, category: r.category, dayOfMonth: freq === "semana" ? 1 : day, startMonth: r.start, endMonth: r.end || null,
        ...(freq === "mes" ? {} : { frequency: freq }),
        ...(freq === "semana" ? { weekdays: weekday, startDate: `${r.start}-01` } : {}),
      });
      setR({ name: "", value: "", category: "", day: "1", start: r.start, end: "" });
      setKind(null);
    }, tr("closing.recorrencia_criada"));
  };
  const addRes = () => {
    if (!v.name.trim() || resTarget == null || resTarget <= 0 || !v.due || resReserved == null) return toast({ title: tr("closing.preenche_nome_valor_alvo_e_prazo"), variant: "destructive" });
    void act(async () => {
      await apiRequest("POST", "/api/reserves", { name: v.name, target: resTarget, dueMonth: v.due, reserved: resReserved });
      setV({ name: "", target: "", due: "", reserved: "0" });
      setKind(null);
    }, "Reserva criada");
  };
  const card = "min-w-0 rounded-2xl border border-card-border bg-card p-4 sm:p-5";

  return (
    <div className="@container space-y-4" data-testid="recurring">
      {dialog}
      <ToolSummary
        icon={Repeat}
        title={tr("division.recorrencias_e_reservas")}
        action={<Button size="sm" className="h-9 gap-1.5" onClick={() => setKind("recorrente")} data-testid="button-new-recurring"><Plus className="h-4 w-4" aria-hidden="true" />{tr("rec.nova")}</Button>}
        label={tr("rec.por_confirmar")}
        value={fmtEur(pending.reduce((a, p) => a + p.value, 0))}
        stats={[{ label: tr("rec.recorrentes"), value: String((recs.data ?? []).length) }, { label: tr("rec.reservas"), value: String((res.data ?? []).length) }, { label: tr("tool.ja_reservado"), value: fmtEur((res.data ?? []).reduce((a, x) => a + x.reserved, 0)) }]}
      />
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">{tr("rec.por_confirmar")}</h2>
            {pending.length === 0
              ? <p className="text-sm text-muted-foreground" data-testid="pending-empty">{tr("closing.sem_ocorrencias_pendentes")}</p>
              : <p className="text-sm text-muted-foreground">{tr("rec.resumo_pendentes", { n: pending.length, total: fmtEur(pending.reduce((a, p) => a + p.value, 0)) })}</p>}
          </div>
          {pending.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" aria-expanded={showPending} onClick={() => setShowPending(!showPending)} data-testid="button-show-pending">{showPending ? tr("rec.esconder") : tr("rec.um_a_um")}</Button>
              <Button size="sm" disabled={busy} data-testid="button-confirm-all"
                onClick={() => { void act(async () => { for (const p of pending) await apiRequest("POST", "/api/recurring/confirm", { key: p.key }); }, tr("recurrence.todas_confirmadas", { n: pending.length })); }}>
                {tr("rec.confirmar_todos")}
              </Button>
            </div>
          )}
        </div>
        {showPending && pending.length > 0 && (
          <ul className="mt-3 divide-y divide-border" data-testid="pending-list">
            {pending.map((p) => (
              <li key={p.key} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1 basis-40 wrap-break-word">{p.date} · {p.name}{p.category ? ` · ${p.category}` : ""}</span>
                <span className="tnum font-medium">{fmtEur(p.value)}</span>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => act(() => apiRequest("POST", "/api/recurring/confirm", { key: p.key }), "Despesa criada")} data-testid={`button-confirm-${p.key}`}>{tr("closing.confirmar")}</Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(() => apiRequest("POST", "/api/recurring/skip", { key: p.key }), "Ocorrência ignorada")}>{tr("closing.ignorar")}</Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 @2xl:grid-cols-2">
        <section className={card}>
          <h2 className="text-sm font-semibold">{tr("rec.recorrentes")}</h2>
          {(recs.data ?? []).length === 0 && <p className="mt-2 text-sm text-muted-foreground">{tr("rec.sem_recorrentes")}</p>}
          <ul className="mt-1 divide-y divide-border text-sm" data-testid="recurring-list">
            {(recs.data ?? []).map((x) => (
              <li key={x.id} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block wrap-break-word font-medium">{x.name}</span>
                  <span className="block text-xs text-muted-foreground">{recurrenceSummary(x)}</span>
                </span>
                <span className="tnum shrink-0 font-semibold">{fmtEur(x.value)}</span>
                <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive" aria-label={`${tr("organize_movements.eliminar")} ${x.name}`} onClick={async () => (await ask(tr("closing.eliminar_a_recorrencia_name_os_movimen", { name: x.name }), undefined, tr("organize_movements.eliminar"))) && act(() => apiRequest("DELETE", `/api/recurring/${x.id}`), "Recorrência eliminada")}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
              </li>
            ))}
          </ul>
        </section>
        <section className={card}>
          <h2 className="text-sm font-semibold">{tr("rec.reservas")}</h2>
          <p className="text-xs text-muted-foreground">{tr("closing.uma_reserva_nao_e_uma_despesa_paga_so_")}</p>
          {(res.data ?? []).length === 0 && <p className="mt-2 text-sm text-muted-foreground">{tr("rec.sem_reservas")}</p>}
          <ul className="mt-1 divide-y divide-border text-sm" data-testid="reserve-list">
            {(res.data ?? []).map((x) => {
              const sg = suggestedContribution(x, nowYm);
              return (
                <li key={x.id} className="space-y-1.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 wrap-break-word font-medium">{tr("closing.reserva_linha", { nome: x.name, mes: x.dueMonth, estado: x.status })}</span>
                    <span className="tnum">{fmtEur(x.reserved)} / {fmtEur(x.target)}</span>
                  </div>
                  <Progress value={x.target > 0 ? Math.min(100, (x.reserved / x.target) * 100) : 0} className="h-1.5" aria-label={x.name} />
                  {x.status === "ativa" && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="basis-full" data-testid={`reserve-suggest-${x.id}`}>{sg.overdue ? tr("closing.prazo_ultrapassado", { valor: fmtEur(sg.missing) }) : tr("closing.faltam_em", { valor: fmtEur(sg.missing), meses: tr("unit.meses", { n: sg.monthsLeft }), sugestao: fmtEur(sg.perMonth) })}</span>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => {
                        const first = [...data.months].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month)).find((m) => m.status !== "fechado");
                        if (!first) return toast({ title: tr("closing.nao_ha_mes_aberto_para_registar_o_paga"), variant: "destructive" });
                        act(() => apiRequest("POST", `/api/reserves/${x.id}/pay`, { monthId: first.id, date: `${ymOf(first.year, first.month)}-01` }), "Reserva paga e despesa criada");
                      }}>{tr("closing.marcar_como_paga")}</Button>
                      <Button size="sm" variant="ghost" className="hover:text-destructive" onClick={async () => (await ask(tr("closing.eliminar_a_reserva_name", { name: x.name }), undefined, tr("organize_movements.eliminar"))) && act(() => apiRequest("DELETE", `/api/reserves/${x.id}`), "Reserva eliminada")}>{tr("organize_movements.eliminar")}</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <Dialog open={kind !== null} onOpenChange={(o) => !o && setKind(null)}>
        <DialogContent className="flex h-[min(40rem,92dvh)] w-[calc(100vw-2rem)] max-w-md flex-col gap-4" data-testid="recurring-dialog">
          <DialogHeader>
            <DialogTitle>{kind === "reserva" ? tr("rec.nova_reserva") : tr("rec.nova_recorrente")}</DialogTitle>
            <DialogDescription className="sr-only">{tr("division.desc_recorrencias")}</DialogDescription>
          </DialogHeader>
          <div className={cn(SEG_TRACK, "flex")} role="group">
            {(["recorrente", "reserva"] as const).map((k) => (
              <button key={k} type="button" className={segButton(kind === k, "flex-1")} aria-pressed={kind === k} onClick={() => setKind(k)} data-testid={`new-kind-${k}`}>{tr(`rec.${k}`)}</button>
            ))}
          </div>
          {kind === "recorrente" ? (
            <form className="flex min-h-0 flex-1 flex-col gap-3" onSubmit={(e) => { e.preventDefault(); addRec(); }}>
              <div className="-mx-1 grid min-h-0 flex-1 content-start gap-3 overflow-y-auto px-1 pb-1">
              <Field label={tr("budget.nome")}><Input aria-label={tr("budget.nome")} value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} className="h-10" autoFocus data-testid="input-rec-name" /></Field>
              <BigValue label={tr("expenses.valor_2")} value={r.value} onChange={(value) => setR({ ...r, value })} testId="input-rec-value" />
              <Field label={tr("rec.repete")}><Chips label={tr("rec.repete")} testId="rec-freq" value={freq} onChange={setFreq} options={(["semana", "mes", "ano"] as const).map((f) => ({ value: f, label: tr(`rec.${f}`) }))} /></Field>
              {freq === "semana" && (
                <Field label={tr("rec.dia_semana")}><Chips label={tr("rec.dia_semana")} value={weekday} onChange={setWeekday} options={[0, 1, 2, 3, 4, 5, 6].map((i) => ({ value: String(i), label: tr(`recurrence.wd_${i}` as "recurrence.wd_0") }))} /></Field>
              )}
              <div className="grid grid-cols-2 gap-3">
                {freq !== "semana" && <Field label={tr("closing.dia_do_mes")}><Input aria-label={tr("closing.dia_do_mes")} inputMode="numeric" value={r.day} onChange={(e) => setR({ ...r, day: e.target.value })} className="h-10" /></Field>}
                <Field wide label={tr("closing.comeca_em")}><MonthInput aria-label={tr("closing.inicio")} value={r.start} onChange={(x) => setR({ ...r, start: x })} className="h-10" data-testid="input-rec-start" /></Field>
                <Field wide label={tr("closing.acaba_em_opcional")}><MonthInput clearable aria-label={tr("closing.fim_opcional")} value={r.end} onChange={(x) => setR({ ...r, end: x })} className="h-10" /></Field>
              </div>
              <CategoryPicker value={r.category} onChange={(category) => setR({ ...r, category })} testId="rec-category" />
              {!!recValue && (
                <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm" data-testid="rec-preview">
                  {tr(`rec.frase_${freq}`, { valor: fmtEur(recValue), dia: day, total: fmtEur(recValue * (freq === "semana" ? 52 : 12)) })}
                </p>
              )}
              </div>
              <DialogFooter className="flex-row justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setKind(null)}>{tr("budget.cancelar")}</Button>
                <Button type="submit" disabled={busy} data-testid="button-add-rec">{tr("budget.adicionar")}</Button>
              </DialogFooter>
            </form>
          ) : (
            <form className="flex min-h-0 flex-1 flex-col gap-3" onSubmit={(e) => { e.preventDefault(); addRes(); }}>
              <div className="-mx-1 grid min-h-0 flex-1 content-start gap-3 overflow-y-auto px-1 pb-1">
              <Field label={tr("budget.nome")}><Input placeholder={tr("closing.nome_ex_seguro_anual")} aria-label={tr("closing.nome_da_reserva")} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className="h-10" autoFocus data-testid="input-res-name" /></Field>
              <BigValue label={tr("closing.valor_alvo_2")} value={v.target} onChange={(target) => setV({ ...v, target })} testId="input-res-target" />
              <Field label={tr("rec.preciso_em")}>
                <Chips
                  label={tr("rec.preciso_em")} testId="res-due"
                  value={otherDue ? "outro" : v.due}
                  options={[...[3, 6, 9, 12].map((n) => ({ value: inMonths(n), label: tr("rec.n_meses", { n }) })), { value: "outro", label: tr("rec.outro_mes") }]}
                  onChange={(x) => { setOtherDue(x === "outro"); if (x !== "outro") setV({ ...v, due: x }); }}
                />
              </Field>
              {otherDue && <Field label={tr("closing.prazo")}><MonthInput aria-label={tr("closing.prazo")} value={v.due} onChange={(x) => setV({ ...v, due: x })} className="h-10" data-testid="input-res-due" /></Field>}
              <Field label={tr("closing.ja_reservado")}><Input aria-label={tr("closing.ja_reservado_2")} inputMode="decimal" value={v.reserved} onChange={(e) => setV({ ...v, reserved: e.target.value })} className="tnum h-10" /></Field>
              {resPlan && !resPlan.overdue && resPlan.missing > 0 && (
                <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm" data-testid="res-preview">{tr("rec.guarda_por_mes", { valor: fmtEur(resPlan.perMonth), meses: tr("unit.meses", { n: resPlan.monthsLeft }) })}</p>
              )}
              </div>
              <DialogFooter className="flex-row justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setKind(null)}>{tr("budget.cancelar")}</Button>
                <Button type="submit" disabled={busy} data-testid="button-add-res">{tr("budget.adicionar")}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ simulador */
export function Simulator() {
  const { data } = useAppState();
  const d = useDerived(data);
  const [pid, setPid] = useState("");
  const [more, setMore] = useState(false);
  const [f, setF] = useState({ monthly: "100", extraAt: "", extraAmt: "", pauseFrom: "", pauseLen: "", deadline: "" });
  if (!data || !d) return <Skeleton className="h-64 rounded-lg" />;
  const goals = d.allParcels.filter((p) => p.targetAmount && p.targetAmount > 0);
  if (goals.length === 0) return <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{tr("closing.define_uma_meta_em_parcelas_e_metas_pa")}</p>;
  const p = goals.find((x) => String(x.id) === pid) ?? goals[0];
  const monthly = d.allComputed.map((x) => ({ key: monthKeyOf(x.month.year, x.month.month), amount: x.byParcel[p.id] ?? 0 }));
  const current = goalBreakdown(goalCtx(data, p, monthly), p.id).total;
  const n = (s: string) => (s.trim() === "" ? null : num(s));
  const res = simulateGoal({
    current, target: p.targetAmount ?? 0, monthlyContribution: n(f.monthly) ?? 0,
    extra: n(f.extraAt) && n(f.extraAmt) ? [{ atMonth: Math.round(n(f.extraAt)!), amount: n(f.extraAmt)! }] : [],
    pause: n(f.pauseFrom) && n(f.pauseLen) ? { from: Math.round(n(f.pauseFrom)!), months: Math.round(n(f.pauseLen)!) } : undefined,
    deadlineMonths: n(f.deadline) != null ? Math.round(n(f.deadline)!) : null,
  });
  const fld = (k: keyof typeof f, label: string, ph = "") => (
    <div className="space-y-1"><Label className="text-xs text-muted-foreground">{label}</Label><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={ph} aria-label={label} inputMode="decimal" className="tnum h-10" data-testid={`sim-${k}`} /></div>
  );
  const target = p.targetAmount ?? 0;
  const missing = Math.max(0, target - current);
  const amount = n(f.monthly) ?? 0;
  // o cursor vai até ao valor que fecha a meta num ano (pelo menos 500 €)
  const max = Math.max(500, Math.ceil(missing / 12 / 50) * 50, amount);
  const reachedOn = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + (res.monthsToReach ?? 0)); return d.toLocaleDateString(currentLocale(), { month: "long", year: "numeric" }); };
  const extras = (["extraAt", "extraAmt", "pauseFrom", "pauseLen", "deadline"] as const).filter((k) => f[k].trim() !== "").length;
  return (
    <div className="@container space-y-4" data-testid="simulator">
      <div className="flex items-center gap-2.5">
        <span className="shrink-0 text-sm text-muted-foreground" aria-hidden>{tr("budget.meta")}</span>
        <Select value={String(p.id)} onValueChange={setPid}>
          <SelectTrigger className="h-10 w-auto max-w-full min-w-0 gap-2.5 bg-card text-sm font-semibold max-lg:h-11 pointer-coarse:h-11" aria-label={tr("budget.meta")} data-testid="sim-goal"><SelectValue /></SelectTrigger>
          <SelectContent>{goals.map((g) => <SelectItem key={g.id} value={String(g.id)}>{g.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid items-start gap-4 @2xl:grid-cols-2">
        <section className="space-y-2 rounded-2xl border border-card-border bg-card p-4 text-sm sm:p-5" data-testid="sim-result" aria-live="polite">
          {missing <= 0 ? <p className="text-2xl font-bold" data-testid="sim-outcome">{tr("sim.ja_chegaste", { alvo: fmtEur(target) })}</p> : res.reachable ? (
            <>
              <p className="text-muted-foreground">{tr("sim.chegas_em", { alvo: fmtEur(target) })}</p>
              <p className="text-3xl font-bold" data-testid="sim-outcome">{reachedOn()}</p>
              <p className="text-muted-foreground">{tr("sim.meses_por_mes", { meses: tr("unit.meses", { n: res.monthsToReach ?? 0 }), valor: fmtEur(amount) })}</p>
            </>
          ) : <p className="font-semibold" data-testid="sim-outcome">{tr("closing.a_meta_nao_e_atingivel_com_estes_press")}{res.reason ? ` ${res.reason}` : ""}</p>}
          <Progress value={target > 0 ? Math.min(100, (current / target) * 100) : 0} className="h-2" aria-label={p.name} />
          <p className="flex justify-between gap-3 text-xs text-muted-foreground"><span>{tr("sim.ja_tens", { valor: fmtEur(current) })}</span><span>{tr("sim.faltam", { valor: fmtEur(missing) })}</span></p>
          {res.finalAtDeadline != null && <p>{tr("closing.no_prazo", { valor: fmtEur(res.finalAtDeadline) })}{res.shortfallAtDeadline ? tr("closing.faltam_valor", { valor: fmtEur(res.shortfallAtDeadline) }) : ""}.</p>}
          {res.requiredMonthly != null && <p>{tr("closing.contribuicao_mensal_necessaria_para_cu")} <span className="tnum font-medium">{fmtEur(res.requiredMonthly)}</span>.</p>}
        </section>
        <div className="grid gap-3">
          <div className="space-y-2 rounded-2xl border border-card-border bg-card p-4 sm:p-5">
            {fld("monthly", tr("sim.contribuicao"), "100")}
            <input type="range" min={0} max={max} step={10} value={amount} onChange={(e) => setF({ ...f, monthly: e.target.value })} aria-label={tr("sim.guardo")} className="h-8 w-full accent-primary" data-testid="sim-range" />
          </div>
          <Button variant="outline" onClick={() => setMore(true)} aria-haspopup="dialog" data-testid="sim-more">
            {tr("sim.mais_opcoes")}
            {extras > 0 && <span className="ml-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{extras}</span>}
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{tr("closing.simulacao_sem_alterar_dados_reais_pres")}</p>
      <Dialog open={more} onOpenChange={setMore}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md content-start gap-4" data-testid="sim-dialog">
          <DialogHeader>
            <DialogTitle>{tr("sim.opcoes")}</DialogTitle>
            <DialogDescription className="sr-only">{tr("closing.simulacao_sem_alterar_dados_reais_pres")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 items-end gap-3">
            {fld("extraAt", tr("sim.reforco_mes"), tr("sim.exemplo_3"))}
            {fld("extraAmt", tr("sim.valor_reforco"))}
            {fld("pauseFrom", tr("sim.pausa_desde"))}
            {fld("pauseLen", tr("sim.pausa_duracao"))}
            <div className="col-span-2">{fld("deadline", tr("sim.prazo"))}</div>
          </div>
          <DialogFooter className="flex-row justify-end gap-2">
            {extras > 0 && <Button variant="ghost" onClick={() => setF({ ...f, extraAt: "", extraAmt: "", pauseFrom: "", pauseLen: "", deadline: "" })}>{tr("sim.limpar")}</Button>}
            <Button onClick={() => setMore(false)}>{tr("sim.aplicar")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ composição */
function CompositionSummary() {
  const { data } = useAppState();
  const d = useDerived(data);
  if (!data || !d) return null;
  const periodLabels = new Set(d.computed.map((c) => `${String(c.month.month).padStart(2, "0")}/${c.month.year}`));
  const rows = d.allParcels.filter((p) => !p.archived).map((p) => {
    const monthly = d.allComputed.map((x) => ({ key: monthKeyOf(x.month.year, x.month.month), amount: x.byParcel[p.id] ?? 0 }));
    const labels = d.allComputed.map((x) => ({ label: `${String(x.month.month).padStart(2, "0")}/${x.month.year}`, amount: x.byParcel[p.id] ?? 0 }));
    const c = composeTotal(goalBreakdown(goalCtx(data, p, monthly), p.id), labels, periodLabels, (data.goalEntries ?? []).filter((e) => e.parcelId === p.id));
    return { name: p.name, ...c };
  });
  const biggest = [...rows].sort((a, b) => b.accumulated - a.accumulated)[0];
  return (
    <ToolSummary
      icon={PieChart}
      title={tr("division.composicao_dos_totais")}
      label={tr("portfolio.acumulado")}
      value={fmtEur(rows.reduce((a, r) => a + r.accumulated, 0))}
      stats={[{ label: tr("tool.no_periodo"), value: fmtEur(rows.reduce((a, r) => a + r.periodFlow, 0)) }, { label: tr("parcels.parcelas"), value: String(rows.length) }, { label: tr("tool.maior"), value: biggest?.name ?? "—" }]}
    />
  );
}

export function Composition() {
  const { data } = useAppState();
  const d = useDerived(data);
  const [open, setOpen] = useState<number | null>(null);
  if (!data || !d) return <Skeleton className="h-64 rounded-lg" />;
  const periodLabels = new Set(d.computed.map((c) => `${String(c.month.month).padStart(2, "0")}/${c.month.year}`));
  return (
    <div className="space-y-3" data-testid="composition">
      <CompositionSummary />
      <p className="text-xs text-muted-foreground">{tr("closing.nota_acumulado", { periodo: d.periodLabel })}</p>
      {d.allParcels.filter((p) => !p.archived).map((p) => {
        const monthly = d.allComputed.map((x) => ({ key: monthKeyOf(x.month.year, x.month.month), amount: x.byParcel[p.id] ?? 0 }));
        const b = goalBreakdown(goalCtx(data, p, monthly), p.id);
        const labels = d.allComputed.map((x) => ({ label: `${String(x.month.month).padStart(2, "0")}/${x.month.year}`, amount: x.byParcel[p.id] ?? 0 }));
        const c = composeTotal(b, labels, periodLabels, (data.goalEntries ?? []).filter((e) => e.parcelId === p.id));
        return (
          <section key={p.id} className="rounded-xl border border-card-border bg-card p-3" data-testid={`composition-${p.id}`}>
            <button type="button" className="flex w-full items-center justify-between text-left text-sm" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
              <span className="font-medium">{p.name}</span>
              <span className="tnum"><span className="text-xs text-muted-foreground">{tr("closing.periodo_valor", { valor: fmtEur(c.periodFlow) })}</span><span className="font-semibold">{fmtEur(c.accumulated)}</span></span>
            </button>
            {open === p.id && (
              <div className="mt-2 space-y-2 text-sm">
                {c.lines.map((l, i) => (
                  <div key={i}>
                    <div className="flex justify-between"><span>{l.label}</span><span className="tnum">{fmtEur(l.amount)}</span></div>
                    {l.sources.length > 0 && (
                      <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">{tr("closing.registos_origem", { n: l.sources.length })}</summary>
                        <ul className="mt-1 space-y-0.5">{l.sources.slice(0, 60).map((s, j) => <li key={j} className="flex justify-between"><span>{s.date ? `${s.date} · ` : ""}{s.label}</span><span className="tnum">{fmtEur(s.amount)}</span></li>)}</ul>
                      </details>
                    )}
                  </div>
                ))}
                <div className="flex justify-between border-t border-border pt-1 font-semibold"><span>{tr("portfolio.acumulado")}</span><span className="tnum">{fmtEur(c.accumulated)}</span></div>
                {b.incomplete && <p className="text-xs text-warning">{tr("closing.falta_taxa", { taxas: b.missing.join(", ") })}</p>}
                {c.check !== 0 && <p className="text-xs text-destructive" data-testid="composition-mismatch">{tr("closing.diferenca_composicao", { valor: fmtEur(c.check) })}</p>}
              </div>
            )}
          </section>
        );
      })}
      <p className="text-xs text-muted-foreground">{tr("closing.valores_arredondados_ao_centimo_as_som")}</p>
    </div>
  );
}
