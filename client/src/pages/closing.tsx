import { segButton } from "@/components/ui/segmented";
import { useMemo, useState, type ReactNode } from "react";
import { tr } from "@/i18n/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MonthInput } from "@/components/month-input";
import { recurrenceSummary } from "@/components/recurrence-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useDerived } from "@/lib/app";
import { apiRequest } from "@/lib/queryClient";
import { errMsg } from "@/components/catalogs";
import { goalCtx } from "@/components/goal-panel";
import { allocationAmount, fmtEur, goalBreakdown, monthKeyOf } from "@shared/calc";
import { composeTotal, executionOfMonth, nextMonthKey, simulateGoal, suggestedContribution, ymOf } from "@shared/evo08";
import { closingPlan } from "@shared/closing";
import { CarrySpendingDialog } from "@/components/carry-spending-dialog";
import type { ClosureRow, MonthSummary, PendingRow, RecurringRow, ReserveRow, VerifyResult } from "@/lib/api-types";

const num = (s: string) => { const t = s.trim().replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
const NONE = "__none__";
/** Campo com rótulo visível por cima (os formulários curtos desta página não tinham). */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0 space-y-1"><span className="block text-xs text-muted-foreground">{label}</span>{children}</div>;
}
const refresh = (qc: ReturnType<typeof useQueryClient>) => { qc.invalidateQueries({ queryKey: ["/api/state"] }); qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/") }); };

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
  const [sure, setSure] = useState(false); // confirmação expressa antes de fechar
  const [asking, setAsking] = useState(false); // janela: quanto levar dos gastos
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
  const close = async (spendingCarry = 0) => {
    setAsking(false);
    await run(() => apiRequest("POST", `/api/months/${month.id}/close`, { destination: dest, targetParcelId: target === NONE ? null : Number(target), note, spendingCarry }), tr("division.mes_fechado"));
  };
  const rem = s?.remainder ?? 0;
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
      {asking && <CarrySpendingDialog open left={exec.porExecutar} busy={busy} onCancel={() => setAsking(false)} onConfirm={(v) => void close(v)} />}
      {/* o estado do mês já se vê no topo da página; aqui fica só para leitores de ecrã */}
      <span className="sr-only" data-testid="closing-status">{closed ? tr("months.fechado") : tr("months.aberto")}</span>

      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.por_parcela")} data-testid="closing-parcels">
        <h2 className="mb-2 text-sm font-semibold">{tr("closing.por_parcela")}</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr("closing.sem_parcelas_neste_mes")}</p>
        ) : (
          <div className="relative overflow-x-auto" tabIndex={0}>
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
            {/* confirmar e fechar lado a lado, com a mesma altura; o bloco fica verde quando está confirmado */}
            <div className={cn("flex flex-wrap items-center gap-2 rounded-xl border p-3 transition-colors", sure ? "border-success bg-success/10" : "border-border/60")}>
              <Button type="button" variant="outline" className={cn("h-10 gap-2 pointer-coarse:h-11", sure && "border-success text-success")} aria-pressed={sure} onClick={() => setSure(!sure)} data-testid="closing-confirm">
                <span className={cn("flex h-4 w-4 items-center justify-center rounded-full border", sure ? "border-success bg-success text-background" : "border-muted-foreground")} aria-hidden>{sure && <Check className="h-3 w-3" />}</span>
                {tr("closing.confirmo")}
              </Button>
              <Button className="h-10 gap-1.5 pointer-coarse:h-11" disabled={busy || !sure || !plan || (dest === "reforcar" && target === NONE)} onClick={() => (askSpending ? setAsking(true) : void close())} data-testid="button-close-month"><Lock className="h-4 w-4" aria-hidden />{busy ? tr("closing.a_fechar") : tr("closing.fechar_mes")}</Button>
            </div>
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
  const [r, setR] = useState({ name: "", value: "", category: "", day: "1", start: "", end: "" });
  const [v, setV] = useState({ name: "", target: "", due: "", reserved: "0" });
  const [busy, setBusy] = useState(false);
  if (!data) return <Skeleton className="h-64 rounded-lg" />;
  const nowYm = new Date().toISOString().slice(0, 7);
  const fail = (e: unknown) => toast({ title: tr("closing.nao_foi_possivel_concluir"), description: errMsg(e), variant: "destructive" });
  const act = async (fn: () => Promise<unknown>, ok: string) => { if (busy) return; setBusy(true); try { await fn(); toast({ title: ok }); refresh(qc); } catch (e) { fail(e); } finally { setBusy(false); } };

  return (
    <div className="space-y-4" data-testid="recurring">
      {dialog}
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{tr("closing.ocorrencias_pendentes_de_confirmacao")}</h2>
          {(pend.data ?? []).length > 1 && (
            <Button size="sm" variant="outline" disabled={busy} data-testid="button-confirm-all"
              onClick={() => { const todas = pend.data ?? []; void act(async () => { for (const p of todas) await apiRequest("POST", "/api/recurring/confirm", { key: p.key }); }, tr("recurrence.todas_confirmadas", { n: todas.length })); }}>
              {tr("recurrence.confirmar_todas", { n: (pend.data ?? []).length })}
            </Button>
          )}
        </div>
        {(pend.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground" data-testid="pending-empty">{tr("closing.sem_ocorrencias_pendentes")}</p> : (
          <ul className="space-y-1.5" data-testid="pending-list">
            {(pend.data ?? []).map((p) => (
              <li key={p.key} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{p.date} · {p.name}{p.category ? ` · ${p.category}` : ""}</span>
                <span className="tnum font-medium">{fmtEur(p.value)}</span>
                <Button size="sm" disabled={busy} onClick={() => act(() => apiRequest("POST", "/api/recurring/confirm", { key: p.key }), "Despesa criada")} data-testid={`button-confirm-${p.key}`}>{tr("closing.confirmar")}</Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(() => apiRequest("POST", "/api/recurring/skip", { key: p.key }), "Ocorrência ignorada")}>{tr("closing.ignorar")}</Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5">
        <h2 className="mb-2 text-sm font-semibold">{tr("closing.despesas_recorrentes")}</h2>
        <div className="responsive-form" onKeyDown={(e) => e.key === "Enter" && document.getElementById("btn-add-rec")?.click()}>
          <Field label={tr("budget.nome")}><Input placeholder={tr("budget.nome")} aria-label={tr("budget.nome")} value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} className="h-9 text-sm" data-testid="input-rec-name" /></Field>
          <Field label={tr("closing.valor")}><Input placeholder={tr("expenses.valor_2")} aria-label={tr("expenses.valor_2")} inputMode="decimal" value={r.value} onChange={(e) => setR({ ...r, value: e.target.value })} className="tnum h-9 text-sm" data-testid="input-rec-value" /></Field>
          <Field label={tr("expenses.categoria")}><Input placeholder={tr("expenses.categoria")} aria-label={tr("expenses.categoria")} value={r.category} onChange={(e) => setR({ ...r, category: e.target.value })} className="h-9 text-sm" /></Field>
          <Field label={tr("closing.dia_do_mes")}><Input placeholder={tr("closing.dia")} aria-label={tr("closing.dia_do_mes")} inputMode="numeric" value={r.day} onChange={(e) => setR({ ...r, day: e.target.value })} className="h-9 text-sm" /></Field>
          <Field label={tr("closing.comeca_em")}><MonthInput aria-label={tr("closing.inicio")} value={r.start} onChange={(x) => setR({ ...r, start: x })} className="h-9 text-sm" data-testid="input-rec-start" /></Field>
          <Field label={tr("closing.acaba_em_opcional")}><MonthInput clearable aria-label={tr("closing.fim_opcional")} value={r.end} onChange={(x) => setR({ ...r, end: x })} className="h-9 text-sm" /></Field>
          <Button id="btn-add-rec" size="sm" className="self-end" disabled={busy} data-testid="button-add-rec" onClick={() => {
            const value = num(r.value);
            if (!r.name.trim() || value == null || value <= 0 || !r.start) return toast({ title: tr("closing.preenche_nome_valor_e_mes_de_inicio"), variant: "destructive" });
            act(async () => { await apiRequest("POST", "/api/recurring", { name: r.name, value, category: r.category, dayOfMonth: Number(r.day) || 1, startMonth: r.start, endMonth: r.end || null }); setR({ name: "", value: "", category: "", day: "1", start: r.start, end: "" }); }, tr("closing.recorrencia_criada"));
          }}>{tr("budget.adicionar")}</Button>
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {(recs.data ?? []).map((x) => (
            <li key={x.id} className="flex items-center gap-2 border-b border-border/50 py-1">
              <span className="min-w-0 flex-1 truncate">{x.name} · {recurrenceSummary(x)}</span>
              <span className="tnum">{fmtEur(x.value)}</span>
              <Button size="sm" variant="ghost" className="hover:text-destructive" onClick={async () => (await ask(tr("closing.eliminar_a_recorrencia_name_os_movimen", { name: x.name }))) && act(() => apiRequest("DELETE", `/api/recurring/${x.id}`), "Recorrência eliminada")}>{tr("organize_movements.eliminar")}</Button>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5">
        <h2 className="mb-1 text-sm font-semibold">{tr("closing.reservas_para_despesas_futuras")}</h2>
        <p className="mb-2 text-xs text-muted-foreground">{tr("closing.uma_reserva_nao_e_uma_despesa_paga_so_")}</p>
        <div className="responsive-form" onKeyDown={(e) => e.key === "Enter" && document.getElementById("btn-add-res")?.click()}>
          <Field label={tr("budget.nome")}><Input placeholder={tr("closing.nome_ex_seguro_anual")} aria-label={tr("closing.nome_da_reserva")} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className="h-9 text-sm" data-testid="input-res-name" /></Field>
          <Field label={tr("closing.valor_alvo")}><Input placeholder={tr("closing.valor_alvo_2")} aria-label={tr("closing.valor_alvo_2")} inputMode="decimal" value={v.target} onChange={(e) => setV({ ...v, target: e.target.value })} className="tnum h-9 text-sm" data-testid="input-res-target" /></Field>
          <Field label={tr("closing.prazo")}><MonthInput aria-label={tr("closing.prazo")} value={v.due} onChange={(x) => setV({ ...v, due: x })} className="h-9 text-sm" data-testid="input-res-due" /></Field>
          <Field label={tr("closing.ja_reservado")}><Input placeholder={tr("closing.ja_reservado_2")} aria-label={tr("closing.ja_reservado_2")} inputMode="decimal" value={v.reserved} onChange={(e) => setV({ ...v, reserved: e.target.value })} className="tnum h-9 text-sm" /></Field>
          <Button id="btn-add-res" size="sm" className="self-end" disabled={busy} data-testid="button-add-res" onClick={() => {
            const target = num(v.target); const reserved = num(v.reserved || "0");
            if (!v.name.trim() || target == null || target <= 0 || !v.due || reserved == null || reserved < 0) return toast({ title: tr("closing.preenche_nome_valor_alvo_e_prazo"), variant: "destructive" });
            act(async () => { await apiRequest("POST", "/api/reserves", { name: v.name, target, dueMonth: v.due, reserved }); setV({ name: "", target: "", due: v.due, reserved: "0" }); }, "Reserva criada");
          }}>{tr("budget.adicionar")}</Button>
        </div>
        <ul className="mt-3 space-y-2 text-sm" data-testid="reserve-list">
          {(res.data ?? []).map((x) => {
            const sg = suggestedContribution(x, nowYm);
            return (
              <li key={x.id} className="rounded-md border border-border/60 p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium">{tr("closing.reserva_linha", { nome: x.name, mes: x.dueMonth, estado: x.status })}</span>
                  <span className="tnum">{fmtEur(x.reserved)} / {fmtEur(x.target)}</span>
                </div>
                {x.status === "ativa" && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span data-testid={`reserve-suggest-${x.id}`}>{sg.overdue ? tr("closing.prazo_ultrapassado", { valor: fmtEur(sg.missing) }) : tr("closing.faltam_em", { valor: fmtEur(sg.missing), meses: tr("unit.meses", { n: sg.monthsLeft }), sugestao: fmtEur(sg.perMonth) })}</span>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => {
                      const first = [...data.months].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month)).find((m) => m.status !== "fechado");
                      if (!first) return toast({ title: tr("closing.nao_ha_mes_aberto_para_registar_o_paga"), variant: "destructive" });
                      act(() => apiRequest("POST", `/api/reserves/${x.id}/pay`, { monthId: first.id, date: `${ymOf(first.year, first.month)}-01` }), "Reserva paga e despesa criada");
                    }}>{tr("closing.marcar_como_paga")}</Button>
                    <Button size="sm" variant="ghost" className="hover:text-destructive" onClick={async () => (await ask(tr("closing.eliminar_a_reserva_name", { name: x.name }))) && act(() => apiRequest("DELETE", `/api/reserves/${x.id}`), "Reserva eliminada")}>{tr("organize_movements.eliminar")}</Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ simulador */
export function Simulator() {
  const { data } = useAppState();
  const d = useDerived(data);
  const [pid, setPid] = useState("");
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
    <div className="space-y-1"><Label className="text-xs text-muted-foreground">{label}</Label><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={ph} inputMode="decimal" className="tnum h-9 text-sm" data-testid={`sim-${k}`} /></div>
  );
  return (
    <div className="space-y-4" data-testid="simulator">
      <p className="text-xs text-muted-foreground">{tr("closing.simulacao_sem_alterar_dados_reais_pres")}</p>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">{tr("budget.meta")}</Label>
        <Select value={String(p.id)} onValueChange={setPid}><SelectTrigger className="h-9 w-64 text-sm" aria-label={tr("budget.meta")}><SelectValue /></SelectTrigger><SelectContent>{goals.map((g) => <SelectItem key={g.id} value={String(g.id)}>{g.name}</SelectItem>)}</SelectContent></Select>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {fld("monthly", tr("sim.contribuicao"), "100")}
        {fld("extraAt", tr("sim.reforco_mes"), tr("sim.exemplo_3"))}
        {fld("extraAmt", tr("sim.valor_reforco"))}
        {fld("pauseFrom", tr("sim.pausa_desde"))}
        {fld("pauseLen", tr("sim.pausa_duracao"))}
        {fld("deadline", tr("sim.prazo"))}
      </div>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5 text-sm" data-testid="sim-result">
        <p>{tr("closing.acumulado_atual", { valor: fmtEur(current), alvo: fmtEur(p.targetAmount ?? 0) })}</p>
        <p className="mt-1" data-testid="sim-outcome">{res.reachable ? tr("closing.meta_atingida_em_monthstoreach_mes_es", { monthsToReach: res.monthsToReach ?? 0 }) : tr("closing.a_meta_nao_e_atingivel_com_estes_press")}{res.reason ? ` ${res.reason}` : ""}</p>
        {res.finalAtDeadline != null && <p className="mt-1">{tr("closing.no_prazo", { valor: fmtEur(res.finalAtDeadline) })}{res.shortfallAtDeadline ? tr("closing.faltam_valor", { valor: fmtEur(res.shortfallAtDeadline) }) : ""}.</p>}
        {res.requiredMonthly != null && <p className="mt-1">{tr("closing.contribuicao_mensal_necessaria_para_cu")} <span className="tnum font-medium">{fmtEur(res.requiredMonthly)}</span>.</p>}
        <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">{res.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ composição */
export function Composition() {
  const { data } = useAppState();
  const d = useDerived(data);
  const [open, setOpen] = useState<number | null>(null);
  if (!data || !d) return <Skeleton className="h-64 rounded-lg" />;
  const periodLabels = new Set(d.computed.map((c) => `${String(c.month.month).padStart(2, "0")}/${c.month.year}`));
  return (
    <div className="space-y-3" data-testid="composition">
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
