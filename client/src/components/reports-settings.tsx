import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Category, Month, MonthClosure } from "@shared/schema";
import { computeMonth, monthLabelOf, monthName, sortMonths, type ParcelBase } from "@shared/calc";
import { buildReport, REPORT_PARTS, REPORT_TYPES, type ReportPart, type ReportType } from "@shared/report";
import { SectionCard } from "@/components/kpi";
import { goalBaseAt } from "@/components/goal-panel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/components/catalogs";
import { useAppState, type Derived } from "@/lib/app";
import { downloadReport, REPORT_FORMATS, type ReportFormat } from "@/lib/report-files";
import { tr, currentLocale } from "@/i18n/core";
import { cn } from "@/lib/utils";

const PERIODS = ["mes", "ano", "intervalo", "tudo"] as const;
type Period = (typeof PERIODS)[number];
const FORMAT_NAMES: Record<ReportFormat, string> = { pdf: "PDF", xlsx: "Excel", csv: "CSV" };

/** Relatórios em três passos: o quê e de quando, que dados, exportar. Só lê dados. */
export function ReportsSettings({ d }: { d: Derived }) {
  const { data } = useAppState();
  const { toast } = useToast();
  const closures = useQuery<MonthClosure[]>({ queryKey: ["/api/closures"], staleTime: 0 });
  const months = d.allMonths;
  const years = [...d.years].sort((a, b) => b - a);

  const [step, setStep] = useState(1);
  const [type, setType] = useState<ReportType>("resumo");
  const [period, setPeriod] = useState<Period>("ano");
  const [monthId, setMonthId] = useState<number | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const [parts, setParts] = useState<Set<ReportPart>>(() => new Set(REPORT_TYPES.resumo));
  const [format, setFormat] = useState<ReportFormat>("pdf");
  const [hideAmounts, setHideAmounts] = useState(false);

  // por omissão: o mês de hoje (ou o último), o ano desse mês e desde o primeiro mês desse ano
  const now = new Date();
  const current = months.find((m) => m.year === now.getFullYear() && m.month === now.getMonth() + 1) ?? months[months.length - 1];
  const theMonth = months.find((m) => m.id === monthId) ?? current;
  const theYear = year ?? current?.year ?? now.getFullYear();
  const toMonth = months.find((m) => m.id === to) ?? current;
  const fromMonth = months.find((m) => m.id === from) ?? months.find((m) => m.year === toMonth?.year) ?? toMonth;

  const selected = useMemo<Month[]>(() => {
    if (period === "mes") return theMonth ? [theMonth] : [];
    if (period === "ano") return months.filter((m) => m.year === theYear);
    if (period === "tudo") return months;
    if (!fromMonth || !toMonth) return [];
    const [a, b] = [months.indexOf(fromMonth), months.indexOf(toMonth)].sort((x, y) => x - y);
    return months.slice(a, b + 1);
  }, [period, theMonth, theYear, fromMonth, toMonth, months]);

  const periodLabel =
    period === "ano" ? String(theYear)
    : period === "tudo" ? tr("reports.periodo_tudo")
    : period === "mes" ? (theMonth ? `${monthName(theMonth.month)} ${theMonth.year}` : "")
    : selected.length ? `${monthLabelOf(selected[0])} ${selected[0].year} – ${monthLabelOf(selected[selected.length - 1])} ${selected[selected.length - 1].year}` : "";

  const pickType = (v: ReportType) => {
    setType(v);
    setParts(new Set(REPORT_TYPES[v]));
    if (v === "anual") setPeriod("ano");
  };
  const togglePart = (k: ReportPart, on: boolean) => {
    const next = new Set(parts);
    if (on) next.add(k); else next.delete(k);
    setParts(next);
  };

  const ready = !!data && selected.length > 0 && parts.size > 0;

  const exportReport = async () => {
    if (!data) return;
    try {
      // compara com o ano anterior, ou com os mesmos N meses antes do período
      const first = months.indexOf(selected[0]);
      const previous = period === "ano" ? months.filter((m) => m.year === theYear - 1) : months.slice(Math.max(0, first - selected.length), first);
      const compute = (list: Month[]) => sortMonths(list).map((m) => computeMonth(m, data.allocations, data.parcels, data.settings));
      const base: Record<number, ParcelBase> = {};
      for (const p of d.allParcels) base[p.id] = (asOf) => goalBaseAt(d.state, p, d.allComputed, asOf);
      const report = buildReport({
        type,
        parts: Array.from(parts),
        periodLabel,
        computed: compute(selected),
        previous: compute(previous),
        allComputed: d.allComputed,
        parcels: d.allParcels,
        transactions: d.allTransactions,
        categories: data.categories as Category[],
        closures: closures.data ?? [],
        valuations: d.state.valuations ?? [],
        base,
        generatedAt: new Date().toLocaleString(currentLocale(), { dateStyle: "long", timeStyle: "short" }),
        hideAmounts,
      });
      await downloadReport(report, format, hideAmounts, `relatorio-${type}-${new Date().toISOString().slice(0, 10)}`);
    } catch (e) {
      toast({ title: tr("data.nao_foi_possivel_exportar"), description: errMsg(e), variant: "destructive" });
    }
  };

  const chip = (on: boolean, label: string, onClick: () => void, testId: string) => (
    <Button key={testId} type="button" variant="outline" size="sm" aria-pressed={on} onClick={onClick} data-testid={testId} className={cn("rounded-full", on && "border-primary bg-primary/10 font-semibold")}>
      {label}
    </Button>
  );
  const monthSelect = (value: Month | undefined, onChange: (id: number) => void, label: string, testId: string) => (
    <Select value={value ? String(value.id) : ""} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger aria-label={label} className="h-9 w-48 text-sm" data-testid={testId}><SelectValue /></SelectTrigger>
      <SelectContent>{[...months].reverse().map((m) => <SelectItem key={m.id} value={String(m.id)}>{monthLabelOf(m)} {m.year}</SelectItem>)}</SelectContent>
    </Select>
  );

  const steps = [tr("reports.passo_oque"), tr("reports.passo_dados"), tr("reports.passo_exportar")];

  return (
    <SectionCard title={tr("reports.titulo")} description={tr("reports.descricao")}>
      <div className="space-y-4" data-testid="reports">
        <ol className="flex gap-1.5">
          {steps.map((s, i) => (
            <li key={s} className="flex-1">
              <button type="button" onClick={() => setStep(i + 1)} aria-current={step === i + 1 ? "step" : undefined} data-testid={`report-step-${i + 1}`}
                className={cn("w-full border-t-[3px] pt-1.5 text-left text-xs sm:text-sm", i < step ? "border-primary" : "border-border", step === i + 1 ? "font-semibold" : "text-muted-foreground")}>
                {i + 1}. {s}
              </button>
            </li>
          ))}
        </ol>

        {step === 1 && (
          <>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-semibold">{tr("reports.que_relatorio")}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(REPORT_TYPES) as ReportType[]).map((k) => (
                  <button key={k} type="button" aria-pressed={type === k} onClick={() => pickType(k)} data-testid={`report-type-${k}`}
                    className={cn("rounded-lg border px-3 py-2.5 text-left hover:bg-muted/50", type === k ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border")}>
                    <span className="block text-sm font-medium">{tr(`reports.tipo_${k}`)}</span>
                    <span className="block text-xs text-muted-foreground">{tr(`reports.tipo_${k}_desc`)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{tr("reports.de_quando")}</legend>
              <div className="flex flex-wrap items-center gap-2">
                {(type === "anual" ? (["ano"] as const) : PERIODS).map((p) => chip(period === p, tr(`reports.periodo_${p}`), () => setPeriod(p), `report-period-${p}`))}
                {period === "mes" && monthSelect(theMonth, setMonthId, tr("reports.periodo_mes"), "report-month")}
                {period === "ano" && (
                  <Select value={String(theYear)} onValueChange={(v) => setYear(Number(v))}>
                    <SelectTrigger aria-label={tr("reports.periodo_ano")} className="h-9 w-28 text-sm" data-testid="report-year"><SelectValue /></SelectTrigger>
                    <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                  </Select>
                )}
                {period === "intervalo" && (
                  <>
                    {monthSelect(fromMonth, setFrom, tr("reports.desde"), "report-from")}
                    {monthSelect(toMonth, setTo, tr("reports.ate"), "report-to")}
                  </>
                )}
              </div>
            </fieldset>
          </>
        )}

        {step === 2 && (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{tr("reports.o_que_entra")}</legend>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {REPORT_PARTS.map((k) => (
                <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm sm:min-h-9">
                  <Checkbox checked={parts.has(k)} onCheckedChange={(v) => togglePart(k, v === true)} data-testid={`report-part-${k}`} />
                  {tr(`reports.parte_${k}`)}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {step === 3 && (
          <>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{tr("reports.formato")}</legend>
              <div className="flex flex-wrap gap-2">
                {REPORT_FORMATS.map((f) => chip(format === f, FORMAT_NAMES[f], () => setFormat(f), `report-format-${f}`))}
              </div>
            </fieldset>
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox checked={hideAmounts} onCheckedChange={(v) => setHideAmounts(v === true)} data-testid="report-hide-amounts" />
              {tr("reports.ocultar")}
            </label>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground" data-testid="report-summary">
            {ready ? tr("reports.resumo", { tipo: tr(`reports.tipo_${type}`), periodo: periodLabel, partes: tr("reports.partes", { n: parts.size }) }) : parts.size ? tr("reports.sem_meses") : tr("reports.escolhe_parte")}
          </p>
          <div className="flex gap-2">
            {step > 1 && <Button type="button" variant="outline" size="sm" onClick={() => setStep(step - 1)} data-testid="report-back">{tr("reports.voltar")}</Button>}
            {step < 3
              ? <Button type="button" size="sm" onClick={() => setStep(step + 1)} data-testid="report-next">{tr("reports.continuar")}</Button>
              : <Button type="button" size="sm" onClick={exportReport} disabled={!ready} data-testid="report-export">{tr("reports.exportar", { formato: FORMAT_NAMES[format] })}</Button>}
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
