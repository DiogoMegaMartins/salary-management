import { useState } from "react";
import { monthLabelOf } from "@shared/calc";
import { tr, currentLocale, localDecimal } from "@/i18n/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MonthPicker } from "@/components/month-picker";
import { SEG_TRACK, segButton } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { SectionCard } from "@/components/kpi";
import { useConfirm } from "@/components/confirm";
import { Input } from "@/components/ui/input";
import { parseValue } from "@/components/chips";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NumberField } from "@/components/months/number-field";
import { useToast } from "@/hooks/use-toast";
import { Ellipsis, Pencil, Save, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAppState, useSave, type AppState } from "@/lib/app";
import { apiRequest } from "@/lib/queryClient";
import { recurrenceSummary } from "@/components/recurrence-field";
import { errMsg } from "@/components/catalogs";
import { fmtEur } from "@shared/calc";
import { monthTemplateJson, parseMonthTemplate, type MonthTemplate } from "@shared/month-template";
import { blankMonth } from "@/lib/new-month";

/**
 * Modelos: o sítio onde se vêem e gerem todos os «pontos de partida» da app: o recibo dos meses novos, a divisão pelas
 * parcelas, as despesas que se repetem, a disposição das páginas e os valores por omissão do recibo.
 */

const sortedMonths = (s: AppState) => [...s.months].sort((a, b) => b.year - a.year || b.month - a.month);
const monthName = (m: { label: string; month: number; year: number }) => `${monthLabelOf(m)} ${m.year}`;

/** Botão pequeno: visual baixo, com área de toque maior à volta. */
const MINI = "relative h-7 min-h-0! gap-1 rounded-[7px] px-2 text-xs! after:absolute after:inset-x-0 after:-inset-y-2 [&_svg]:size-3.5";

type MenuItem = { label: string; icon: typeof Save; testId: string; onSelect: () => void; destructive?: boolean; disabled?: boolean };

/** Topo do cartão: o mês de origem à vista e as ações em «⋯». */
const TopBar = ({ month, items, testId }: { month?: React.ReactNode; items: MenuItem[]; testId: string }) => (
  <div className="flex items-center gap-2">
    <div className="min-w-0 flex-1">{month}</div>
    {items.length > 0 && (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 pointer-coarse:h-11 pointer-coarse:w-11" aria-label={tr("models_manager.mais_opcoes")} data-testid={testId}><Ellipsis className="h-4 w-4" aria-hidden /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {items.map((i) => (
            <DropdownMenuItem key={i.testId} data-testid={i.testId} disabled={i.disabled} onSelect={i.onSelect} className={cn("gap-2 pointer-coarse:min-h-11", i.destructive && "text-destructive focus:text-destructive")}>
              <i.icon className="h-4 w-4" aria-hidden />{i.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )}
  </div>
);

const FormButtons = ({ busy, onSave, onCancel, testId }: { busy: boolean; onSave: () => void; onCancel: () => void; testId: string }) => (
  <div className="flex gap-2">
    <Button size="sm" disabled={busy} onClick={onSave} data-testid={testId}>{tr("expenses.guardar")}</Button>
    <Button size="sm" variant="ghost" onClick={onCancel}>{tr("budget.cancelar")}</Button>
  </div>
);

/** Mês de onde se copia: começa no mais recente e escolhe-se num calendário (mês e ano). */
function useSourceMonth(state: AppState) {
  const [chosen, setFrom] = useState("");
  const from = chosen && state.months.some((m) => String(m.id) === chosen) ? chosen : String(sortedMonths(state)[0]?.id ?? "");
  return [from, setFrom] as const;
}

function SourceMonth({ state, value, onChange, testId }: { state: AppState; value: string; onChange: (v: string) => void; testId: string }) {
  if (state.months.length === 0) return <p className="text-xs text-muted-foreground">{tr("models_manager.ainda_nao_ha_meses")}</p>;
  return (
    <MonthPicker variant="origem" triggerTestId={testId} value={Number(value)} onChange={(id) => onChange(String(id))}
      months={state.months.map((m) => ({ id: m.id, year: m.year, month: m.month, label: m.label, status: m.status, remaining: 0 }))} />
  );
}

const Empty = ({ children, testId }: { children: React.ReactNode; testId?: string }) => (
  <p className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground" data-testid={testId}>{children}</p>
);

/* ------------------------------------------------------------------ recibo do mês */
const RECIBO_ROWS: { key: keyof MonthTemplate; label: string; kind: "eur" | "pct" | "dias" | "texto" }[] = [
  { key: "base", get label() { return tr("month_editor.vencimento_base"); }, kind: "eur" },
  { key: "extraordinaria", get label() { return tr("month_editor.retribuicao_extraordinaria"); }, kind: "eur" },
  { key: "outrosIrsSs", get label() { return tr("month_editor.outros_rend_suj_irs_e_ss"); }, kind: "eur" },
  { key: "outrosIrs", get label() { return tr("month_editor.outros_rend_suj_irs"); }, kind: "eur" },
  { key: "isentos", get label() { return tr("month_editor.rendimentos_isentos"); }, kind: "eur" },
  { key: "taxaSs", get label() { return tr("data.taxa_seguranca_social"); }, kind: "pct" },
  { key: "taxaIrsBase", get label() { return tr("data.taxa_irs_base"); }, kind: "pct" },
  { key: "taxaIrsExtra", get label() { return tr("data.taxa_irs_extra"); }, kind: "pct" },
  { key: "mealDaily", get label() { return tr("models_manager.subsidio_valor_diario"); }, kind: "eur" },
  { key: "mealDays", get label() { return tr("models_manager.subsidio_dias_no_mes"); }, kind: "dias" },
];
const pct = (n: number) => `${(Math.round(n * 1e6) / 1e4).toLocaleString(currentLocale())} %`;
const fmtRow = (kind: string, v: unknown) => (kind === "eur" ? fmtEur(Number(v ?? 0)) : kind === "pct" ? pct(Number(v ?? 0)) : kind === "dias" ? `${Number(v ?? 0)} dias` : String(v ?? ""));

function ReciboModel({ state }: { state: AppState }) {
  const save = useSave();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const template = parseMonthTemplate(state.settings.monthTemplate);
  const [from, setFrom] = useSourceMonth(state);
  const [editing, setEditing] = useState<MonthTemplate | null>(null);

  const store = (json: string, title: string) =>
    save.settings.mutate({ monthTemplate: json }, { onSuccess: () => { toast({ title }); setEditing(null); }, onError: (e: unknown) => toast({ title: tr("month_editor.nao_foi_possivel_guardar_o_modelo"), description: errMsg(e), variant: "destructive" }) });

  const fromMonth = async () => {
    const m = state.months.find((x) => String(x.id) === from);
    if (!m) return;
    if (template && !(await ask(tr("models_manager.substituir_o_modelo"), tr("models_manager.o_modelo_passa_a_ter_os_valores_de_v1", { v1: monthName(m) })))) return;
    store(monthTemplateJson(m), tr("models_manager.modelo_guardado_de", { mes: monthName(m) }));
  };

  return (
    <SectionCard title={tr("models_manager.recibo_dos_meses_novos")} description={tr("models_manager.os_valores_com_que_um_mes_novo_ja_vem_")}>
      {dialog}
      <div className="space-y-3" data-testid="model-recibo">
        {!editing && (
          <TopBar
            testId="model-recibo-menu"
            month={<SourceMonth state={state} value={from} onChange={setFrom} testId="model-recibo-month" />}
            items={[
              ...(state.months.length > 0 ? [{ label: tr("models_manager.guardar_a_partir_deste_mes"), icon: Save, testId: "model-recibo-from-month", disabled: !from || save.settings.isPending, onSelect: () => void fromMonth() }] : []),
              { label: template ? tr("models_manager.editar") : tr("models_manager.criar_a_mao"), icon: Pencil, testId: "model-recibo-edit", onSelect: () => setEditing(template ?? parseMonthTemplate(monthTemplateJson(blankMonth({ ...state.settings, monthTemplate: "" }, 2026, 1)))) },
              ...(template ? [{ label: tr("expenses.remover"), icon: Trash2, testId: "model-recibo-remove", destructive: true, disabled: save.settings.isPending, onSelect: async () => { if (await ask(tr("models_manager.remover_o_modelo"), tr("models_manager.os_meses_novos_voltam_a_comecar_com_os"), tr("expenses.remover"))) store("", "Modelo removido."); } }] : []),
            ]}
          />
        )}
        {template && !editing ? (
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2" data-testid="model-recibo-values">
            {RECIBO_ROWS.filter((r) => template[r.key] !== undefined).map((r) => (
              <div key={r.key} className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1.5 text-sm">
                <dt className="text-muted-foreground">{r.label}</dt>
                <dd className="tnum font-medium">{fmtRow(r.kind, template[r.key])}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {!template && <Empty testId="model-recibo-empty">{tr("models_manager.ainda_nao_ha_modelo_guarda_o_a_partir_")}</Empty>}

        {editing && (
          <div className="grid gap-3 sm:grid-cols-2" data-testid="model-recibo-form">
            {RECIBO_ROWS.map((r) => (
              <NumberField
                key={r.key} label={r.label} testId={`model-input-${r.key}`}
                value={r.kind === "pct" ? Number(editing[r.key] ?? 0) * 100 : Number(editing[r.key] ?? 0)}
                suffix={r.kind === "pct" ? "%" : r.kind === "dias" ? "dias" : "€"}
                step={r.kind === "pct" ? 0.0001 : 0.01}
                onChange={(v) => setEditing({ ...editing, [r.key]: r.kind === "pct" ? v / 100 : v })}
              />
            ))}
            <div className="flex gap-2 sm:col-span-2">
              <Button size="sm" disabled={save.settings.isPending} onClick={() => store(monthTemplateJson(editing), "Modelo guardado.")} data-testid="model-recibo-save">{tr("expenses.guardar")}</Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>{tr("budget.cancelar")}</Button>
            </div>
          </div>
        )}

      </div>
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ divisão pelas parcelas */
type ParcelDraft = { mode: "fixo" | "percentagem" | "fora"; value: string };
function ParcelModels({ state }: { state: AppState }) {
  const save = useSave();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const [from, setFrom] = useSourceMonth(state);
  const [busy, setBusy] = useState(false);
  const rule = state.rulePlatforms;
  const editable = state.parcels.filter((p) => !p.archived);
  const [editing, setEditing] = useState<Record<number, ParcelDraft> | null>(null);
  const draftOf = (p: AppState["parcels"][number]): ParcelDraft => ({ mode: p.defaultIncluded === 0 ? "fora" : p.defaultMode === "percentagem" ? "percentagem" : "fixo", value: localDecimal(String(p.defaultValue)) });
  const withModel = state.parcels.filter((p) => !p.archived && (p.defaultValue !== 0 || p.defaultIncluded === 0 || (rule ?? []).some((r) => r.parcelId === p.id)));

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); await qc.invalidateQueries({ queryKey: ["/api/state"] }); toast({ title: done }); }
    catch (e) { toast({ title: tr("models_manager.nao_foi_possivel"), description: errMsg(e), variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const fromMonth = async () => {
    const m = state.months.find((x) => String(x.id) === from);
    if (!m) return;
    if (!(await ask("Guardar a divisão de " + monthName(m) + " como modelo?", tr("models_manager.substitui_o_modelo_das_parcelas_que_te")))) return;
    save.saveAsRules.mutate(m.id, { onSuccess: () => toast({ title: tr("login.card.modelo_guardado"), description: tr("models_manager.a_divisao_de_v1_e_agora_o_modelo", { v1: monthName(m) }) }), onError: (e: unknown) => toast({ title: tr("models_manager.nao_foi_possivel"), description: errMsg(e), variant: "destructive" }) });
  };

  const saveEdit = () => {
    if (!editing) return;
    const changed = editable.filter((p) => editing[p.id] && (editing[p.id].mode !== draftOf(p).mode || editing[p.id].value !== draftOf(p).value));
    const patches = changed.map((p) => {
      const d = editing[p.id];
      const value = d.value.trim() === "" ? 0 : parseValue(d.value);
      if (d.mode === "fora") return { id: p.id, patch: { defaultIncluded: 0, defaultValue: 0 } };
      return value === null || (d.mode === "percentagem" && value > 100) ? null : { id: p.id, patch: { defaultIncluded: 1, defaultMode: d.mode, defaultValue: value } };
    });
    if (patches.includes(null)) return void toast({ title: tr("models_manager.valor_invalido"), variant: "destructive" });
    void run(async () => { for (const x of patches) if (x) await save.parcel.mutateAsync(x); setEditing(null); }, tr("models_manager.modelo_guardado"));
  };

  return (
    <SectionCard title={tr("models_manager.divisao_pelas_parcelas")} description={tr("models_manager.quanto_vai_para_cada_parcela")}>
      {dialog}
      <div className="space-y-3" data-testid="model-parcels">
        {!editing && (
          <TopBar
            testId="model-parcels-menu"
            month={<SourceMonth state={state} value={from} onChange={setFrom} testId="model-parcels-month" />}
            items={[
              ...(state.months.length > 0 ? [{ label: tr("models_manager.guardar_a_partir_deste_mes"), icon: Save, testId: "model-parcels-from-month", disabled: !from || busy, onSelect: () => void fromMonth() }] : []),
              ...(editable.length > 0 ? [{ label: tr("models_manager.editar"), icon: Pencil, testId: "model-parcels-edit", onSelect: () => setEditing({}) }] : []),
              ...(withModel.length > 0 ? [{ label: tr("models_manager.limpar_todos"), icon: Trash2, testId: "model-parcels-clear-all", destructive: true, disabled: busy, onSelect: async () => { if (await ask(tr("models_manager.limpar_todos_os_modelos_das_parcelas"), tr("models_manager.os_meses_ja_feitos_nao_mudam"), tr("models_manager.limpar"))) void run(() => apiRequest("DELETE", "/api/parcel-models"), "Modelos das parcelas removidos."); } }] : []),
            ]}
          />
        )}
        {editing ? (
          <>
            <ul className="divide-y divide-border rounded-md border border-border" data-testid="model-parcels-form">
              {editable.map((p) => {
                const d = editing[p.id] ?? draftOf(p);
                const set = (next: Partial<ParcelDraft>) => setEditing({ ...editing, [p.id]: { ...d, ...next } });
                return (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3" data-testid={`model-parcel-edit-${p.id}`}>
                    <p className="min-w-0 basis-full truncate text-sm font-medium sm:basis-40 sm:flex-1">{p.name}</p>
                    <div className="flex max-w-full items-center gap-2">
                      <Select value={d.mode} onValueChange={(mode) => set({ mode: mode as ParcelDraft["mode"] })}>
                        <SelectTrigger className="h-9 w-56 min-w-0 shrink" aria-label={tr("models_manager.como_entra_name", { name: p.name })} data-testid={`model-mode-${p.id}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fixo">{tr("models_manager.recebe_valor_fixo")}</SelectItem>
                          <SelectItem value="percentagem">{tr("models_manager.recebe_percentagem")}</SelectItem>
                          <SelectItem value="fora">{tr("models_manager.nao_recebe_nada")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="flex w-28 items-center gap-1.5">
                        <Input inputMode="decimal" className="tnum h-9 w-24 text-right" disabled={d.mode === "fora"} value={d.mode === "fora" ? "0" : d.value} onChange={(e) => set({ value: e.target.value })} aria-label={tr("models_manager.valor_name", { name: p.name })} data-testid={`model-value-${p.id}`} />
                        <span className="text-sm text-muted-foreground" aria-hidden="true">{d.mode === "percentagem" ? "%" : "€"}</span>
                      </div>
                    </div>
                    <p className="basis-full text-xs text-muted-foreground" data-testid={`model-phrase-${p.id}`}>
                      {d.mode === "fora" ? tr("models_manager.frase_nada") : tr(d.mode === "fixo" ? "models_manager.frase_fixo" : "models_manager.frase_percentagem", { v: d.value.trim() || "0" })}
                    </p>
                  </li>
                );
              })}
            </ul>
            <FormButtons busy={busy} onSave={saveEdit} onCancel={() => setEditing(null)} testId="model-parcels-save" />
          </>
        ) : withModel.length === 0 ? (
          <Empty testId="model-parcels-empty">{tr("models_manager.nenhuma_parcela_tem_modelo_guarda_a_di")}</Empty>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border" data-testid="model-parcels-list">
            {withModel.map((p) => {
              const platforms = (rule ?? []).filter((r) => r.parcelId === p.id).length;
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3" data-testid={`model-parcel-${p.id}`}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.defaultIncluded === 0 ? tr("models_manager.fica_de_fora") : p.defaultMode === "percentagem" ? `${localDecimal(String(p.defaultValue))} % do disponível` : fmtEur(p.defaultValue)}
                      {platforms > 0 ? ` · ${platforms} ${platforms === 1 ? "plataforma" : "plataformas"}` : ""}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" className={cn(MINI, "text-destructive")} disabled={busy} data-testid={`model-parcel-clear-${p.id}`}
                    onClick={async () => { if (await ask(tr("models_manager.limpar_o_modelo_de_name", { name: p.name }), tr("models_manager.os_meses_ja_feitos_nao_mudam"), tr("models_manager.limpar"))) void run(() => apiRequest("DELETE", `/api/parcels/${p.id}/model`), `Modelo de ${p.name} removido.`); }}>{tr("models_manager.limpar")}</Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ despesas recorrentes */
type RecurringDraft = { name: string; value: string; day: string; category: string };
type Recurring = { id: number; name: string; value: number; category: string; parcelId: number | null; dayOfMonth: number; startMonth: string; endMonth: string | null; active: boolean; frequency?: string; intervalN?: number; weekdays?: string; startDate?: string; endAfter?: number | null };

function RecurringModels() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const list = useQuery<Recurring[]>({ queryKey: ["/api/recurring"], staleTime: 0 });
  const [busy, setBusy] = useState(false);
  const refresh = async () => { await qc.invalidateQueries({ queryKey: ["/api/recurring"] }); await qc.invalidateQueries({ queryKey: ["/api/state"] }); };
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); await refresh(); toast({ title: done }); }
    catch (e) { toast({ title: tr("models_manager.nao_foi_possivel"), description: errMsg(e), variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const patch = (r: Recurring, change: Partial<Recurring>) => {
    const n = { ...r, ...change };
    return apiRequest("PATCH", `/api/recurring/${r.id}`, { name: n.name, value: n.value, category: n.category, parcelId: n.parcelId, dayOfMonth: n.dayOfMonth, startMonth: n.startMonth, endMonth: n.endMonth, active: n.active, frequency: n.frequency ?? "mes", intervalN: n.intervalN ?? 1, weekdays: n.weekdays ?? "", ...(n.startDate ? { startDate: n.startDate } : {}), endAfter: n.endAfter ?? null });
  };
  const toggle = (r: Recurring) =>
    run(() => patch(r, { active: !r.active }), r.active ? tr("models_manager.despesa_pausada") : tr("models_manager.despesa_ativada"));

  const [editing, setEditing] = useState<Record<number, RecurringDraft> | null>(null);
  const draftOf = (r: Recurring): RecurringDraft => ({ name: r.name, value: localDecimal(String(r.value)), day: String(r.dayOfMonth), category: r.category });
  const saveEdit = () => {
    if (!editing) return;
    const changes = (list.data ?? []).filter((r) => editing[r.id] && JSON.stringify(editing[r.id]) !== JSON.stringify(draftOf(r))).map((r) => {
      const d = editing[r.id];
      const value = parseValue(d.value);
      const day = Number(d.day);
      return !d.name.trim() || !value || !Number.isInteger(day) || day < 1 || day > 31 ? null : { r, change: { name: d.name.trim(), value, dayOfMonth: day, category: d.category.trim() } };
    });
    if (changes.includes(null)) return void toast({ title: tr("models_manager.valor_invalido"), variant: "destructive" });
    void run(async () => { for (const x of changes) if (x) await patch(x.r, x.change); setEditing(null); }, tr("models_manager.modelo_guardado"));
  };
  const clearAll = async () => {
    if (!(await ask(tr("models_manager.limpar_todas_as_despesas_que_se_repetem"), tr("models_manager.deixa_de_gerar_despesas_as_que_ja_conf"), tr("models_manager.limpar")))) return;
    void run(async () => { try { for (const r of list.data ?? []) await apiRequest("DELETE", `/api/recurring/${r.id}`); } finally { await refresh(); } }, tr("models_manager.despesas_que_se_repetem_removidas"));
  };

  return (
    <SectionCard title={tr("models_manager.despesas_que_se_repetem")} description={tr("models_manager.cada_uma_gera_uma_despesa_por_mes_para")}>
      {dialog}
      <div className="space-y-3" data-testid="model-recurring">
        {!editing && list.isSuccess && list.data.length > 0 && (
          <TopBar testId="model-recurring-menu" items={[
            { label: tr("models_manager.editar"), icon: Pencil, testId: "model-recurring-edit", onSelect: () => setEditing({}) },
            { label: tr("models_manager.limpar_todos"), icon: Trash2, testId: "model-recurring-clear-all", destructive: true, disabled: busy, onSelect: () => void clearAll() },
          ]} />
        )}
        {list.isSuccess && list.data.length === 0 && <Empty testId="model-recurring-empty">{tr("models_manager.ainda_nao_ha_despesas_que_se_repetem_c")}</Empty>}
        {editing && (
          <>
            <ul className="divide-y divide-border rounded-md border border-border" data-testid="model-recurring-form">
              {(list.data ?? []).map((r) => {
                const d = editing[r.id] ?? draftOf(r);
                const field = (key: keyof RecurringDraft, label: string, mode?: "decimal" | "numeric") => (
                  <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">{label}
                    <Input className="h-9 text-sm text-foreground" inputMode={mode} value={d[key]} onChange={(e) => setEditing({ ...editing, [r.id]: { ...d, [key]: e.target.value } })} data-testid={`model-recurring-${key}-${r.id}`} />
                  </label>
                );
                return (
                  <li key={r.id} className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
                    {field("name", tr("budget.nome"))}
                    {field("value", tr("models_manager.valor"), "decimal")}
                    {(r.frequency ?? "mes") === "mes" && field("day", tr("models_manager.dia_do_mes"), "numeric")}
                    {field("category", tr("models_manager.categoria"))}
                  </li>
                );
              })}
            </ul>
            <FormButtons busy={busy} onSave={saveEdit} onCancel={() => setEditing(null)} testId="model-recurring-save" />
          </>
        )}
        {!editing && list.isSuccess && list.data.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border" data-testid="model-recurring-list">
            {list.data.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3" data-testid={`model-recurring-${r.id}`}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.name}</p>
                  <p className="text-xs text-muted-foreground">{fmtEur(r.value)} · {recurrenceSummary(r)}{r.category ? ` · ${r.category}` : ""}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={r.active ? "secondary" : "outline"}>{r.active ? tr("models_manager.ativa") : tr("models_manager.pausada")}</Badge>
                  <Button size="sm" variant="outline" className={MINI} disabled={busy} onClick={() => toggle(r)} data-testid={`model-recurring-toggle-${r.id}`}>{r.active ? tr("models_manager.pausar") : tr("models_manager.ativar")}</Button>
                  <Button size="sm" variant="outline" className={cn(MINI, "text-destructive")} disabled={busy} data-testid={`model-recurring-delete-${r.id}`}
                    onClick={async () => { if (await ask(tr("models_manager.eliminar_name", { name: r.name }), tr("models_manager.deixa_de_gerar_despesas_as_que_ja_conf"), tr("organize_movements.eliminar"))) void run(() => apiRequest("DELETE", `/api/recurring/${r.id}`), "Despesa eliminada."); }}>{tr("organize_movements.eliminar")}</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ disposição das páginas */
const PAGE_NAMES: Record<string, string> = {
  get painel() { return tr("models_manager.pg_painel"); },
  get "painel-basico"() { return tr("models_manager.pg_painel_basico"); },
  get carteira() { return tr("models_manager.pg_carteira"); },
  get orcamento() { return tr("models_manager.pg_orcamento"); },
  get parcelas() { return tr("models_manager.pg_parcelas"); },
};

function LayoutModels({ state }: { state: AppState }) {
  const save = useSave();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  let all: Record<string, unknown> = {};
  try { const o = JSON.parse(state.settings.pageLayouts || "{}"); if (o && typeof o === "object" && !Array.isArray(o)) all = o; } catch { /* sem layouts */ }
  const keys = Object.keys(all).filter((k) => all[k] && typeof all[k] === "object" && Object.keys(all[k] as object).length > 0);
  const store = (next: Record<string, unknown>, title: string) => save.settings.mutate({ pageLayouts: JSON.stringify(next) }, { onSuccess: () => toast({ title }) });

  return (
    <SectionCard title={tr("models_manager.disposicao_das_paginas")} description={tr("models_manager.as_seccoes_que_arrastaste_ou_redimensi")}>
      {dialog}
      <div className="space-y-3" data-testid="model-layouts">
        {keys.length === 0 ? (
          <Empty testId="model-layouts-empty">{tr("models_manager.todas_as_paginas_estao_na_disposicao_o")}</Empty>
        ) : (
          <>
            <ul className="divide-y divide-border rounded-md border border-border" data-testid="model-layouts-list">
              {keys.map((k) => (
                <li key={k} className="flex items-center justify-between gap-2 p-3" data-testid={`model-layout-${k}`}>
                  <p className="text-sm font-medium">{PAGE_NAMES[k] ?? k}</p>
                  <Button size="sm" variant="outline" className={cn(MINI, "w-32")} disabled={save.settings.isPending} data-testid={`model-layout-reset-${k}`}
                    onClick={() => { const { [k]: _, ...rest } = all; store(rest, tr("models_manager.disposicao_original", { pagina: PAGE_NAMES[k] ?? k })); }}>{tr("models_manager.repor_o_original")}</Button>
                </li>
              ))}
              <li className="flex items-center justify-between gap-2 p-3">
                <p className="text-sm text-muted-foreground">{tr("models_manager.todas_as_paginas")}</p>
                <Button size="sm" variant="outline" className={cn(MINI, "w-32")} disabled={save.settings.isPending} data-testid="model-layouts-reset-all"
                  onClick={async () => { if (await ask(tr("models_manager.repor_todas_as_paginas"), tr("models_manager.voltam_todas_a_disposicao_original"))) store({}, "Todas as páginas voltaram ao original."); }}>
                  {tr("models_manager.repor_todas")}
                </Button>
              </li>
            </ul>
          </>
        )}
      </div>
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ valores por omissão */
function Defaults({ state, onOpenCalculo }: { state: AppState; onOpenCalculo: () => void }) {
  const s = state.settings;
  return (
    <SectionCard title={tr("models_manager.valores_de_partida_do_recibo")} description={tr("models_manager.usados_num_mes_novo_quando_nao_ha_mode")}>
      <div className="space-y-3" data-testid="model-defaults">
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {[[tr("models_manager.taxa_ss"), pct(s.defaultTaxaSs)], [tr("models_manager.taxa_irs_base"), pct(s.defaultTaxaIrsBase)], [tr("models_manager.taxa_irs_extra"), pct(s.defaultTaxaIrsExtra)], [tr("models_manager.subsidio_diario"), fmtEur(s.defaultMealDaily)]].map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1.5 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="tnum font-medium">{v}</dd></div>
          ))}
        </dl>
        <Button size="sm" variant="outline" onClick={onOpenCalculo} data-testid="model-defaults-edit">{tr("models_manager.alterar_em_calculo")}</Button>
      </div>
    </SectionCard>
  );
}

const TABS = ["recibo", "parcelas", "despesas", "paginas"] as const;
type Tab = (typeof TABS)[number];

export function ModelsManager({ onOpenCalculo }: { onOpenCalculo: () => void }) {
  const { data } = useAppState();
  const [tab, setTab] = useState<Tab>("recibo");
  if (!data) return null;
  return (
    <>
      <div role="group" aria-label={tr("models_manager.separadores")} className={cn(SEG_TRACK, "grid w-full grid-cols-4 gap-0.5 sm:max-w-md")}>
        {TABS.map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={segButton(tab === t, "min-w-0 px-1")} data-testid={`models-tab-${t}`}>{tr(`models_manager.tab_${t}`)}</button>
        ))}
      </div>
      {tab === "recibo" && <><ReciboModel state={data} /><Defaults state={data} onOpenCalculo={onOpenCalculo} /></>}
      {tab === "parcelas" && <ParcelModels state={data} />}
      {tab === "despesas" && <RecurringModels />}
      {tab === "paginas" && <LayoutModels state={data} />}
    </>
  );
}
