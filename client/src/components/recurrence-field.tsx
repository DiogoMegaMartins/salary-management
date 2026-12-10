import { Repeat } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { MonthInput } from "@/components/month-input";
import { monthName } from "@shared/calc";
import { parseWeekdays, weekdayOf, type Frequency } from "@shared/evo08";

/** O que a pessoa escolhe em «Repetir». */
export type Repeat = {
  on: boolean;
  preset: Frequency | "custom";
  n: number;
  unit: Frequency;
  weekdays: number[]; // 0 = segunda … 6 = domingo
  end: "nunca" | "n" | "data";
  endN: number;
  endMonth: string; // AAAA-MM
};
export const NO_REPEAT: Repeat = { on: false, preset: "mes", n: 1, unit: "mes", weekdays: [], end: "nunca", endN: 12, endMonth: "" };

const EVERY = (f: Frequency) => (f === "dia" ? tr("recurrence.todos_dia") : f === "semana" ? tr("recurrence.todos_semana") : f === "mes" ? tr("recurrence.todos_mes") : tr("recurrence.todos_ano"));
const PRESETS: { key: Frequency; label: () => string }[] = (["dia", "semana", "mes", "ano"] as const).map((key) => ({ key, label: () => EVERY(key) }));
const UNITS: Frequency[] = ["dia", "semana", "mes", "ano"];
const unitLabel = (u: Frequency, n: number) => (u === "dia" ? tr("recurrence.unidade_dia", { n }) : u === "semana" ? tr("recurrence.unidade_semana", { n }) : u === "mes" ? tr("recurrence.unidade_mes", { n }) : tr("recurrence.unidade_ano", { n }));
const WD_SHORT = () => [tr("recurrence.wd_0"), tr("recurrence.wd_1"), tr("recurrence.wd_2"), tr("recurrence.wd_3"), tr("recurrence.wd_4"), tr("recurrence.wd_5"), tr("recurrence.wd_6")];
const wdName = (i: number) => [tr("recurrence.wdn_0"), tr("recurrence.wdn_1"), tr("recurrence.wdn_2"), tr("recurrence.wdn_3"), tr("recurrence.wdn_4"), tr("recurrence.wdn_5"), tr("recurrence.wdn_6")][i];

/** Os dias da semana efetivos: os escolhidos ou, se não houver, o da data da despesa. */
const effectiveDays = (r: Repeat, date: string) => (r.weekdays.length ? [...r.weekdays].sort() : /^\d{4}-\d{2}-\d{2}$/.test(date) ? [weekdayOf(date)] : []);

const listOf = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${tr("recurrence.e")} ${xs[xs.length - 1]}`);

/** A frase que diz exatamente o que vai acontecer. */
export function describeRepeat(r: Repeat, date: string): string {
  const f = r.unit;
  const n = Math.max(1, r.n);
  let quando = n === 1 ? EVERY(f) : tr("recurrence.a_cada_n", { n, unidade: unitLabel(f, n) });
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (f === "semana") quando += `, ${listOf(effectiveDays(r, date).map(wdName))}`;
  if (f === "mes" && m) quando += `, ${tr("recurrence.no_dia", { dia: Number(m[3]) })}`;
  if (f === "ano" && m) quando += `, ${tr("recurrence.a_dia_de_mes", { dia: Number(m[3]), mes: monthName(Number(m[2])).toLowerCase() })}`;
  const fim =
    r.end === "nunca" ? tr("recurrence.sem_fim") : r.end === "n" ? tr("recurrence.termina_apos_n", { n: r.endN }) : r.endMonth ? tr("recurrence.termina_em", { mes: `${monthName(Number(r.endMonth.slice(5, 7))).toLowerCase()} ${r.endMonth.slice(0, 4)}` }) : tr("recurrence.escolhe_o_mes_de_fim");
  const data = m ? `${m[3]}/${m[2]}/${m[1]}` : "";
  return tr("recurrence.resumo", { quando, data, fim });
}

/** Resumo curto de uma recorrência já guardada, para as listas. */
export function recurrenceSummary(r: { frequency?: string; intervalN?: number; weekdays?: string; dayOfMonth: number; startMonth: string; startDate?: string; endMonth: string | null; endAfter?: number | null }): string {
  const f = (r.frequency ?? "mes") as Frequency;
  const n = Math.max(1, r.intervalN ?? 1);
  let quando = n === 1 ? EVERY(f) : tr("recurrence.a_cada_n", { n, unidade: unitLabel(f, n) });
  if (f === "semana") quando += `, ${listOf((parseWeekdays(r.weekdays).length ? parseWeekdays(r.weekdays) : r.startDate ? [weekdayOf(r.startDate)] : []).map(wdName))}`;
  if (f === "mes") quando += `, ${tr("recurrence.no_dia", { dia: r.dayOfMonth })}`;
  if (f === "ano") quando += `, ${tr("recurrence.a_dia_de_mes", { dia: r.dayOfMonth, mes: monthName(Number(r.startMonth.slice(5, 7))).toLowerCase() })}`;
  const partes = [quando, tr("recurrence.desde", { inicio: r.startDate ? r.startDate : r.startMonth })];
  if (r.endMonth) partes.push(tr("recurrence.ate", { mes: r.endMonth }));
  if (r.endAfter) partes.push(tr("recurrence.apos_n", { n: r.endAfter }));
  return partes.join(" · ");
}

/** Erro a mostrar antes de guardar, ou null se a repetição está bem. */
export function repeatError(r: Repeat, date: string): string | null {
  if (!r.on) return null;
  if (r.end === "data" && (!/^\d{4}-\d{2}$/.test(r.endMonth) || r.endMonth < date.slice(0, 7))) return tr("recurrence.o_fim_tem_de_ser_depois_do_inicio");
  if (r.end === "n" && !(r.endN >= 2)) return tr("recurrence.indica_pelo_menos_2_vezes");
  return null;
}

/** O corpo do pedido que cria a recorrência (a despesa guardada fica ligada à primeira ocorrência). */
export function repeatPayload(r: Repeat, d: { date: string; name: string; value: number; category: string; parcelId: number | null; transactionId: number }) {
  return {
    name: d.name, value: d.value, category: d.category, parcelId: d.parcelId,
    startMonth: d.date.slice(0, 7), startDate: d.date,
    frequency: r.unit, intervalN: Math.max(1, r.n),
    ...(r.unit === "semana" ? { weekdays: effectiveDays(r, d.date).join(",") } : {}),
    endMonth: r.end === "data" ? r.endMonth : null,
    endAfter: r.end === "n" ? r.endN : null,
    linkTransactionId: d.transactionId,
  };
}

const seg = (on: boolean) => cn("rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors pointer-coarse:min-h-10", on ? "bg-card text-primary shadow-xs" : "text-muted-foreground hover:text-foreground");
const chip = (on: boolean) => cn("rounded-full border px-3 py-1 text-xs font-medium pointer-coarse:min-h-9", on ? "border-primary bg-primary/10 text-primary" : "border-border");

export function RecurrenceField({ value, onChange, date }: { value: Repeat; onChange: (v: Repeat) => void; date: string }) {
  const set = (p: Partial<Repeat>) => onChange({ ...value, ...p });
  const pick = (key: Repeat["preset"]) => (key === "custom" ? set({ preset: "custom" }) : set({ preset: key, unit: key, n: 1 }));
  const step = (field: "n" | "endN", d: number, min: number) => set({ [field]: Math.max(min, Math.min(99, value[field] + d)) } as Partial<Repeat>);
  const days = effectiveDays(value, date);
  const toggleDay = (i: number) => {
    const cur = days.includes(i) ? days.filter((x) => x !== i) : [...days, i];
    if (cur.length > 0) set({ weekdays: cur.sort() });
  };
  const stepper = (field: "n" | "endN", min: number, label: string) => (
    <span className="inline-flex h-9 items-center overflow-hidden rounded-lg border border-input bg-card pointer-coarse:h-11">
      <button type="button" className="h-full w-9 text-base hover:bg-muted" aria-label={`${label}: −`} onClick={() => step(field, -1, min)}>−</button>
      <b className="tnum min-w-8 text-center text-sm" data-testid={`repeat-${field}`}>{value[field]}</b>
      <button type="button" className="h-full w-9 text-base hover:bg-muted" aria-label={`${label}: +`} onClick={() => step(field, 1, min)}>+</button>
    </span>
  );

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card", value.on ? "border-primary" : "border-border")} data-testid="register-repeat">
      <div className="relative flex items-center gap-3 px-3 py-2.5 pointer-coarse:min-h-14">
        <Repeat className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="register-repeat-switch" className="min-w-0 flex-1 cursor-pointer">
          <span className="block text-sm font-semibold">{tr("recurrence.repetir")}</span>
          <span className="block text-xs text-muted-foreground">{value.on ? tr("recurrence.dica_ligado") : tr("recurrence.dica_desligado")}</span>
        </label>
        <Switch id="register-repeat-switch" checked={value.on} onCheckedChange={(on) => set({ on })} data-testid="register-repeat-switch" />
      </div>
      {value.on && (
        <div className="space-y-3 border-t border-border bg-primary/5 p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={tr("recurrence.repetir")}>
            {PRESETS.map((p) => <button key={p.key} type="button" aria-pressed={value.preset === p.key} onClick={() => pick(p.key)} className={chip(value.preset === p.key)} data-testid={`repeat-preset-${p.key}`}>{p.label()}</button>)}
            <button type="button" aria-pressed={value.preset === "custom"} onClick={() => pick("custom")} className={chip(value.preset === "custom")} data-testid="repeat-preset-custom">{tr("recurrence.personalizar")}</button>
          </div>
          {value.preset === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">{tr("recurrence.a_cada")}</span>
              {stepper("n", 1, tr("recurrence.a_cada"))}
              <span className="inline-flex rounded-lg bg-muted p-0.5" role="group" aria-label={tr("recurrence.unidade")}>
                {UNITS.map((u) => <button key={u} type="button" aria-pressed={value.unit === u} onClick={() => set({ unit: u })} className={seg(value.unit === u)} data-testid={`repeat-unit-${u}`}>{unitLabel(u, value.n)}</button>)}
              </span>
            </div>
          )}
          {value.unit === "semana" && (
            <div className="space-y-1.5">
              <span className="text-sm text-muted-foreground">{tr("recurrence.dias_da_semana")}</span>
              <span className="grid max-w-80 grid-cols-7 gap-1" role="group" aria-label={tr("recurrence.dias_da_semana")}>
                {WD_SHORT().map((d, i) => (
                  <button key={i} type="button" aria-pressed={days.includes(i)} aria-label={wdName(i)} onClick={() => toggleDay(i)} data-testid={`repeat-wd-${i}`}
                    className={cn("aspect-square w-full min-w-0 rounded-full border text-xs font-semibold min-h-0! text-xs", days.includes(i) ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>{d}</button>
                ))}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">{tr("recurrence.termina")}</span>
            <span className="inline-flex rounded-lg bg-muted p-0.5" role="group" aria-label={tr("recurrence.termina")}>
              {([["nunca", tr("recurrence.nunca")], ["n", tr("recurrence.apos_n_vezes")], ["data", tr("recurrence.numa_data")]] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={value.end === k} onClick={() => set({ end: k, ...(k === "data" && !value.endMonth ? { endMonth: date.slice(0, 7) } : {}) })} className={seg(value.end === k)} data-testid={`repeat-end-${k}`}>{l}</button>
              ))}
            </span>
            {value.end === "n" && stepper("endN", 2, tr("recurrence.apos_n_vezes"))}
            {value.end === "data" && <MonthInput aria-label={tr("recurrence.mes_de_fim")} value={value.endMonth} onChange={(x) => set({ endMonth: x })} className="h-9 w-40 text-sm" data-testid="repeat-end-month" />}
          </div>
          <p className="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm" data-testid="repeat-summary" aria-live="polite">
            <Repeat className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>{describeRepeat(value, date)}</span>
          </p>
        </div>
      )}
    </div>
  );
}
