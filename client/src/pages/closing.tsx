import { useMemo, useState, type ReactNode } from "react";
import { monthLabelOf } from "@shared/calc";
import { tr } from "@/i18n/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { MonthInput } from "@/components/month-input";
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
import { fmtEur, goalBreakdown, monthKeyOf } from "@shared/calc";
import { composeTotal, executionOfMonth, nextMonthKey, simulateGoal, suggestedContribution, ymOf } from "@shared/evo08";
import { closingPlan } from "@shared/closing";
import type { ClosureRow, MonthSummary, PendingRow, RecurringRow, ReserveRow, VerifyResult } from "@/lib/api-types";

const num = (s: string) => { const t = s.trim().replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
const NONE = "__none__";
/** Campo com rótulo visível por cima (os formulários curtos desta página não tinham). */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0 space-y-1"><span className="block text-xs text-muted-foreground">{label}</span>{children}</div>;
}
const refresh = (qc: ReturnType<typeof useQueryClient>) => { qc.invalidateQueries({ queryKey: ["/api/state"] }); qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/") }); };

/* ------------------------------------------------------------------ fecho mensal */
export function MonthClosing() {
  const { data } = useAppState();
  const d = useDerived(data);
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const sorted = useMemo(() => [...(data?.months ?? [])].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month)), [data?.months]);
  const [sel, setSel] = useState("");
  const [destChoice, setDestChoice] = useState<string | null>(null); // null = o destino por defeito
  const [target, setTarget] = useState(NONE);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const month = sorted.find((m) => String(m.id) === sel) ?? sorted[0];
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
  const exec = executionOfMonth(computed.available, data.allocations.filter((a) => a.monthId === month.id) as any, txs as any, spending);
  const s = summary.data;
  const closed = month.status === "fechado";
  const nk = nextMonthKey(month.year, month.month);
  const nextMonth = data.months.find((m) => m.year === nk.year && m.month === nk.month);
  const plan = s ? closingPlan(s.remainder, !!nextMonth && nextMonth.status !== "fechado") : null;
  // sem restante positivo não há nada a escolher; com restante, transporta-se por defeito (se for possível)
  const dest = plan?.needsDestination ? destChoice ?? plan.defaultDest : "manter";
  const pendingHere = (pend.data ?? []).filter((p) => p.monthId === month.id);
  const blocking = (verify.data?.issues ?? []).filter((i) => i.severity === "erro").length;
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); toast({ title: ok }); refresh(qc); } catch (e) { toast({ title: tr("closing.nao_foi_possivel_concluir"), description: errMsg(e), variant: "destructive" }); } finally { setBusy(false); }
  };
  const close = async () => {
    const rem = s?.remainder ?? 0;
    const label = dest === "transportar" ? tr("closing.transportar_para_o_mes_seguinte") : dest === "reforcar" ? tr("closing.reforcar_a_parcela_escolhida") : tr("closing.manter_como_nao_atribuido_2");
    const quanto = plan?.needsDestination ? `Restante ${fmtEur(rem)}: ${label}.` : plan?.kind === "deficit" ? tr("closing.mes_em_defice_de_v1_fecha_sem_transpor", { v1: fmtEur(-rem) }) : tr("closing.sem_restante_por_distribuir");
    if (!(await ask(tr("closing.fechar_label_year_quanto_um_mes_fechad", { label: monthLabelOf(month), year: month.year, quanto: quanto })))) return;
    await run(() => apiRequest("POST", `/api/months/${month.id}/close`, { destination: dest, targetParcelId: target === NONE ? null : Number(target), note }), "Mês fechado");
  };
  const reopen = async () => {
    if (!note.trim()) return toast({ title: tr("closing.indica_o_motivo_da_reabertura"), variant: "destructive" });
    if (!(await ask(tr("closing.reabrir_label_year_a_decisao_de_transp", { label: month.label, year: month.year })))) return;
    await run(() => apiRequest("POST", `/api/months/${month.id}/reopen`, { note }), "Mês reaberto");
  };
  const row = (l: string, v: number, strong = false) => (
    <div className={`flex justify-between gap-3 py-1 text-sm ${strong ? "border-t border-border font-semibold" : ""}`}><span className="min-w-0">{l}</span><span className="tnum shrink-0">{fmtEur(v)}</span></div>
  );

  return (
    <div className="space-y-4" data-testid="month-closing">
      {dialog}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{tr("expenses.mes")}</Label>
          <Select value={String(month.id)} onValueChange={(v) => { setSel(v); setDestChoice(null); setTarget(NONE); }}>
            <SelectTrigger aria-label={tr("expenses.mes")} className="h-9 w-52 text-sm" data-testid="select-closing-month"><SelectValue /></SelectTrigger>
            <SelectContent>{sorted.map((m) => <SelectItem key={m.id} value={String(m.id)}>{monthLabelOf(m)} {m.year}{m.status === "fechado" ? " (fechado)" : ""}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${closed ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`} data-testid="closing-status">{closed ? tr("months.fechado") : tr("months.aberto")}</span>
      </div>

      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.1_rendimentos")}>
        <h2 className="mb-1 text-sm font-semibold">{tr("closing.1_rendimentos")}</h2>
        {row("Rendimento disponível", computed.available)}
        {s && s.carryIn > 0 && row("Transporte recebido (não é rendimento)", s.carryIn)}
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.2_despesas")}>
        <h2 className="mb-1 text-sm font-semibold">{tr("closing.2_despesas_e_movimentos")}</h2>
        {row("Executado (despesas e retiradas)", exec.executado)}
        {row("Transferências internas (não são despesas)", exec.transferenciasInternas)}
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.3_distribuicoes")}>
        <h2 className="mb-1 text-sm font-semibold">{tr("closing.3_distribuicoes")}</h2>
        {row("Planeado", exec.planeado)}
        {row("Alocado (inclui aportes)", exec.alocado)}
        {row("Por executar nas parcelas de gastos", exec.porExecutar)}
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.4_pendencias")}>
        <h2 className="mb-1 text-sm font-semibold">{tr("closing.4_pendencias")}</h2>
        <ul className="space-y-1 text-sm" data-testid="closing-pending">
          <li>{pendingHere.length === 0 ? tr("closing.sem_recorrencias_pendentes") : tr("closing.length_recorrencia_s_por_confirmar_sep", { length: pendingHere.length })}</li>
          <li>{blocking === 0 ? tr("closing.verificacao_de_dados_sem_erros_bloquea") : tr("closing.blocking_erro_s_na_verificacao_de_dado", { blocking: blocking })}</li>
          <li>{s && s.remainder > 0.004 ? tr("closing.restante_por_decidir_v1", { v1: fmtEur(s.remainder) }) : tr("closing.sem_restante_positivo")}</li>
        </ul>
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.5_fecho")}>
        <h2 className="mb-2 text-sm font-semibold">{tr("closing.5_montante_restante_e_fecho")}</h2>
        {row("Restante do mês", s?.remainder ?? 0, true)}
        {!closed ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {plan?.needsDestination ? (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">{tr("closing.destino_do_restante")}</Label>
                <Select value={dest} onValueChange={setDestChoice}>
                  <SelectTrigger aria-label={tr("closing.destino_do_restante")} className="h-9 text-sm" data-testid="select-closing-dest"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="transportar" disabled={!plan.canCarry}>{tr("closing.transportar_mes_seguinte")}{plan.canCarry ? "" : tr("closing.cria_o_mes_seguinte_primeiro")}</SelectItem>
                    <SelectItem value="reforcar">{tr("closing.reforcar_parcela_meta")}</SelectItem>
                    <SelectItem value="manter">{tr("closing.manter_como_nao_atribuido")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <p className="self-end text-sm text-muted-foreground" role="status" data-testid="closing-no-destination">
                {plan?.kind === "deficit"
                  ? `O mês está em défice de ${fmtEur(-(s?.remainder ?? 0))}: fecha-se sem transportar.`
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
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs text-muted-foreground">{tr("closing.nota_opcional")}</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} className="h-9 text-sm" aria-label={tr("closing.nota_do_fecho")} />
            </div>
            <div className="sm:col-span-2"><Button disabled={busy || !plan || (dest === "reforcar" && target === NONE)} onClick={close} data-testid="button-close-month">{busy ? tr("closing.a_fechar") : tr("closing.fechar_mes")}</Button></div>
          </div>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("closing.motivo_da_reabertura_obrigatorio")} aria-label={tr("closing.motivo_da_reabertura")} className="h-9 text-sm" data-testid="input-reopen-note" />
            <Button variant="outline" disabled={busy} onClick={reopen} data-testid="button-reopen-month">{tr("closing.reabrir_mes")}</Button>
          </div>
        )}
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4 sm:p-5" aria-label={tr("closing.historico_de_fechos")}>
        <h2 className="mb-2 text-sm font-semibold">{tr("closing.historico_de_abertura_e_fecho")}</h2>
        {(history.data ?? []).filter((c) => c.monthId === month.id).length === 0 ? <p className="text-sm text-muted-foreground">{tr("closing.sem_registos_para_este_mes")}</p> : (
          <ul className="space-y-1 text-sm" data-testid="closing-history">
            {(history.data ?? []).filter((c) => c.monthId === month.id).map((c) => (
              <li key={c.id}>{c.at.slice(0, 16).replace("T", " ")} · {c.action === "fecho" ? tr("closing.fecho_restante_v1_destination", { v1: fmtEur(c.remainder), destination: c.destination }) : tr("closing.reabertura")}{c.note ? ` · ${c.note}` : ""}</li>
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
        <h2 className="mb-2 text-sm font-semibold">{tr("closing.ocorrencias_pendentes_de_confirmacao")}</h2>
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
            act(async () => { await apiRequest("POST", "/api/recurring", { name: r.name, value, category: r.category, dayOfMonth: Number(r.day) || 1, startMonth: r.start, endMonth: r.end || null }); setR({ name: "", value: "", category: "", day: "1", start: r.start, end: "" }); }, "Recorrência criada");
          }}>{tr("budget.adicionar")}</Button>
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {(recs.data ?? []).map((x) => (
            <li key={x.id} className="flex items-center gap-2 border-b border-border/50 py-1">
              <span className="min-w-0 flex-1 truncate">{tr("closing.recorrencia_linha", { nome: x.name, dia: x.dayOfMonth, inicio: x.startMonth, fim: x.endMonth ? tr("closing.a_mes", { mes: x.endMonth }) : tr("closing.em_diante") })}</span>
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
                    <span data-testid={`reserve-suggest-${x.id}`}>{sg.overdue ? `Prazo ultrapassado: faltam ${fmtEur(sg.missing)}.` : `Faltam ${fmtEur(sg.missing)} em ${sg.monthsLeft} mês(es): sugestão ${fmtEur(sg.perMonth)} por mês.`}</span>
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
        {fld("monthly", "Contribuição mensal (€)", "100")}
        {fld("extraAt", "Reforço no mês nº", "ex.: 3")}
        {fld("extraAmt", "Valor do reforço (€)")}
        {fld("pauseFrom", "Pausa a partir do mês nº")}
        {fld("pauseLen", "Duração da pausa (meses)")}
        {fld("deadline", "Prazo (meses a partir de agora)")}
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
        const c = composeTotal(b, labels, periodLabels, (data.goalEntries ?? []).filter((e) => e.parcelId === p.id) as any, data.transactions.filter((t) => t.parcelId === p.id) as any);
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
