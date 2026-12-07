import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { monthName } from "@shared/calc";
import { SORT_KEYS, emptyFilter, isFiltered, sameTag, suggest, type MonthFilter, type Situation, type SortKey, type Tag } from "@shared/months-filter";

const sitLabel = (s: Situation) => (s === "aberto" ? tr("months.aberto") : s === "fechado" ? tr("months.fechado") : tr("months.sit_por"));
const sortLabel = (k: SortKey) => tr(`months.ord_${k}` as "months.ord_recente");
const tagText = (t: Tag) => (t.k === "m" ? monthName(t.v) : t.k === "y" ? String(t.v) : sitLabel(t.v));

/** Resumo do período no botão: «2026», «2 anos · 3 meses», ou só «Período». */
function periodLabel(ys: number[], ms: number[]): string {
  if (!ys.length && !ms.length) return tr("months.periodo");
  const a = ys.length === 1 ? String(ys[0]) : ys.length > 1 ? tr("months.n_anos", { n: ys.length }) : "";
  const b = ms.length === 1 ? monthName(ms[0]) : ms.length > 1 ? tr("months.n_meses", { n: ms.length }) : "";
  return [a, b].filter(Boolean).join(" · ");
}

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Botão único de período: anos e meses em listas de caixas; só se aplica ao carregar «Aplicar». */
function PeriodButton({ years, ys, ms, onApply }: { years: number[]; ys: number[]; ms: number[]; onApply: (ys: number[], ms: number[]) => void }) {
  const [open, setOpen] = useState(false);
  const [dy, setDy] = useState<number[]>(ys);
  const [dm, setDm] = useState<number[]>(ms);
  const [sec, setSec] = useState<"ys" | "ms" | "">("ys");
  useEffect(() => { if (open) { setDy(ys); setDm(ms); } }, [open, ys, ms]);
  const active = ys.length > 0 || ms.length > 0;
  const Section = ({ k, title, count, children }: { k: "ys" | "ms"; title: string; count: number; children: React.ReactNode }) => (
    <div className="rounded-lg border border-border">
      <button type="button" aria-expanded={sec === k} onClick={() => setSec(sec === k ? "" : k)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm pointer-coarse:min-h-11" data-testid={`period-section-${k}`}>
        <span className="font-semibold">{title}</span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">{count ? tr("months.periodo_escolhidos", { n: count }) : tr("months.periodo_todos")}{sec === k ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}</span>
      </button>
      {sec === k && <div className="px-2 pb-2">{children}</div>}
    </div>
  );
  const Row = ({ id, label, checked, onChange, testId }: { id: string; label: string; checked: boolean; onChange: () => void; testId: string }) => (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm hover:bg-muted pointer-coarse:min-h-11">
      <Checkbox id={id} checked={checked} onCheckedChange={onChange} data-testid={testId} />
      {label}
    </label>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={`h-9 w-full justify-between gap-2 md:w-auto md:justify-center ${active ? "border-primary text-primary" : ""}`} data-testid="months-period" aria-expanded={open}>
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          {periodLabel(ys, ms)}
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="w-[min(22rem,calc(100vw-2rem))] space-y-2 p-3" data-testid="months-period-panel">
        <Section k="ys" title={tr("months.periodo_anos")} count={dy.length}>
          {years.map((y) => <Row key={y} id={`py-${y}`} label={String(y)} checked={dy.includes(y)} onChange={() => setDy(toggle(dy, y))} testId={`period-year-${y}`} />)}
        </Section>
        <Section k="ms" title={tr("months.periodo_meses")} count={dm.length}>
          <div className="grid max-h-56 grid-cols-2 gap-x-2 overflow-auto">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <Row key={n} id={`pm-${n}`} label={monthName(n)} checked={dm.includes(n)} onChange={() => setDm(toggle(dm, n))} testId={`period-month-${n}`} />)}
          </div>
        </Section>
        <div className="flex items-center justify-between gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)} data-testid="period-cancel">{tr("platform_distribution.cancelar")}</Button>
          <Button size="sm" onClick={() => { onApply(dy, dm); setOpen(false); }} data-testid="period-apply">{tr("months.aplicar")}</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Pesquisa com etiquetas (mês, ano, situação), botão de período e ordenação. */
export function MonthFilters({ filter, onChange, years, shown, total }: { filter: MonthFilter; onChange: (f: MonthFilter) => void; years: number[]; shown: number; total: number }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [focus, setFocus] = useState(false);
  const sugg = useMemo(() => suggest(filter.text, years, monthName, sitLabel).filter((s) => !filter.tags.some((t) => sameTag(t, s.tag))), [filter.text, filter.tags, years]);
  const add = (tag: Tag) => { onChange({ ...filter, tags: [...filter.tags, tag], text: "" }); inputRef.current?.focus(); };
  const remove = (i: number) => onChange({ ...filter, tags: filter.tags.filter((_, k) => k !== i) });
  return (
    <div className="space-y-2" data-testid="months-filters">
      <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-start">
        <div className="relative col-span-2 md:min-w-[12rem] md:flex-1">
          <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 focus-within:ring-1 focus-within:ring-ring">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            {filter.tags.map((t, i) => (
              <span key={`${t.k}-${t.v}`} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium" data-testid={`months-tag-${t.k}-${t.v}`}>
                {tagText(t)}
                <button type="button" onClick={() => remove(i)} aria-label={tr("months.remover_filtro", { t: tagText(t) })} className="rounded-full p-0.5 hover:bg-background pointer-coarse:p-1.5"><X className="h-3 w-3" aria-hidden="true" /></button>
              </span>
            ))}
            <input
              ref={inputRef} value={filter.text} role="combobox" aria-expanded={focus && sugg.length > 0} aria-controls={listId} aria-autocomplete="list"
              aria-label={tr("months.pesquisar_aria")} placeholder={filter.tags.length ? tr("months.pesquisar_mais") : tr("months.pesquisar_ph")}
              onChange={(e) => onChange({ ...filter, text: e.target.value })}
              onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 120)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && sugg[0]) { e.preventDefault(); add(sugg[0].tag); }
                else if (e.key === "Backspace" && !filter.text && filter.tags.length) remove(filter.tags.length - 1);
                else if (e.key === "Escape") onChange({ ...filter, text: "" });
              }}
              className="min-w-[6rem] flex-1 bg-transparent py-1 text-sm outline-hidden" data-testid="months-search"
            />
          </div>
          {focus && sugg.length > 0 && (
            <ul id={listId} role="listbox" className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-border bg-popover p-1 shadow-md" data-testid="months-suggestions">
              {sugg.map((s) => (
                <li key={`${s.tag.k}-${s.tag.v}`} role="option" aria-selected={false}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(s.tag)} className="w-full rounded-sm px-2 py-2 text-left text-sm hover:bg-muted pointer-coarse:min-h-11" data-testid={`months-suggestion-${s.tag.k}-${s.tag.v}`}>
                    <span className="mr-1.5 text-xs text-muted-foreground">{s.tag.k === "m" ? tr("months.tag_mes") : s.tag.k === "y" ? tr("months.tag_ano") : tr("months.tag_situacao")}</span>{s.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <PeriodButton years={years} ys={filter.ys} ms={filter.ms} onApply={(ys, ms) => onChange({ ...filter, ys, ms })} />
        <Select value={filter.sort} onValueChange={(v) => onChange({ ...filter, sort: v as SortKey })}>
          <SelectTrigger aria-label={tr("months.ordenar")} className="h-9 w-full text-sm md:w-[11.5rem]" data-testid="months-sort"><SelectValue /></SelectTrigger>
          <SelectContent>{SORT_KEYS.map((k) => <SelectItem key={k} value={k}>{sortLabel(k)}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span data-testid="months-count" aria-live="polite">{tr("months.n_de_m", { n: shown, m: total })}</span>
        {isFiltered(filter) && <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => onChange({ ...emptyFilter(), sort: filter.sort })} data-testid="months-clear">{tr("months.limpar")}</Button>}
      </div>
    </div>
  );
}
