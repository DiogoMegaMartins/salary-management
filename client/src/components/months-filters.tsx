import { useId, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FilterChips, FiltersButton, type ActiveFilter } from "@/components/filters-button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { monthName } from "@shared/calc";
import { SORT_KEYS, emptyFilter, isFiltered, sameTag, suggest, type MonthFilter, type Situation, type SortKey, type Tag } from "@shared/months-filter";

const sitLabel = (s: Situation) => (s === "aberto" ? tr("months.aberto") : s === "fechado" ? tr("months.fechado") : tr("months.sit_por"));
const sortLabel = (k: SortKey) => tr(`months.ord_${k}` as "months.ord_recente");
const tagText = (t: Tag) => (t.k === "m" ? monthName(t.v) : t.k === "y" ? String(t.v) : sitLabel(t.v));

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Período (anos e meses em caixas), dentro da janela «Filtros»; aplica-se logo. */
function PeriodFields({ years, ys, ms, onChange }: { years: number[]; ys: number[]; ms: number[]; onChange: (ys: number[], ms: number[]) => void }) {
  const [sec, setSec] = useState<"ys" | "ms" | "">("ys");
  const section = (k: "ys" | "ms", title: string, count: number, children: React.ReactNode) => (
    <div className="rounded-lg border border-border">
      <button type="button" aria-expanded={sec === k} onClick={() => setSec(sec === k ? "" : k)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm pointer-coarse:min-h-11" data-testid={`period-section-${k}`}>
        <span className="font-semibold">{title}</span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">{count ? tr("months.periodo_escolhidos", { n: count }) : tr("months.periodo_todos")}{sec === k ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}</span>
      </button>
      {sec === k && <div className="px-2 pb-2">{children}</div>}
    </div>
  );
  const row = (id: string, label: string, checked: boolean, change: () => void, testId: string) => (
    <label key={id} htmlFor={id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm hover:bg-muted pointer-coarse:min-h-11">
      <Checkbox id={id} checked={checked} onCheckedChange={change} data-testid={testId} />
      {label}
    </label>
  );
  return (
    <>
      {section("ys", tr("months.periodo_anos"), ys.length, years.map((y) => row(`py-${y}`, String(y), ys.includes(y), () => onChange(toggle(ys, y), ms), `period-year-${y}`)))}
      {section("ms", tr("months.periodo_meses"), ms.length, (
        <div className="grid max-h-56 grid-cols-2 gap-x-2 overflow-auto" tabIndex={0}>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => row(`pm-${n}`, monthName(n), ms.includes(n), () => onChange(ys, toggle(ms, n)), `period-month-${n}`))}
        </div>
      ))}
    </>
  );
}

/** Pesquisa com etiquetas (mês, ano, situação) e, ao lado, o botão «Filtros» com o período e a ordenação. */
export function MonthFilters({ filter, onChange, years, shown, total }: { filter: MonthFilter; onChange: (f: MonthFilter) => void; years: number[]; shown: number; total: number }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [focus, setFocus] = useState(false);
  const sugg = useMemo(() => suggest(filter.text, years, monthName, sitLabel).filter((s) => !filter.tags.some((t) => sameTag(t, s.tag))), [filter.text, filter.tags, years]);
  const add = (tag: Tag) => { onChange({ ...filter, tags: [...filter.tags, tag], text: "" }); inputRef.current?.focus(); };
  const remove = (i: number) => onChange({ ...filter, tags: filter.tags.filter((_, k) => k !== i) });
  const defaultSort = emptyFilter().sort;
  const active: ActiveFilter[] = [
    ...filter.ys.map((y) => ({ key: `y${y}`, label: String(y), clear: () => onChange({ ...filter, ys: filter.ys.filter((v) => v !== y) }) })),
    ...filter.ms.map((m) => ({ key: `m${m}`, label: monthName(m), clear: () => onChange({ ...filter, ms: filter.ms.filter((v) => v !== m) }) })),
    ...(filter.sort !== defaultSort ? [{ key: "sort", label: sortLabel(filter.sort), clear: () => onChange({ ...filter, sort: defaultSort }) }] : []),
  ];
  return (
    <div className="space-y-2" data-testid="months-filters">
      <div className="flex items-start gap-2">
        <div className="relative min-w-0 flex-1">
          <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2.5 focus-within:ring-1 focus-within:ring-ring max-lg:min-h-11 pointer-coarse:min-h-11">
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
              className="min-h-0! min-w-[6rem] flex-1 self-stretch bg-transparent text-sm outline-hidden" data-testid="months-search"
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
        <FiltersButton testPrefix="months-more" active={active} onClear={() => onChange({ ...filter, ys: [], ms: [], sort: defaultSort })}>
          <p className="text-sm font-semibold">{tr("months.periodo")}</p>
          <PeriodFields years={years} ys={filter.ys} ms={filter.ms} onChange={(ys, ms) => onChange({ ...filter, ys, ms })} />
          <p className="text-sm font-semibold">{tr("months.ordenar")}</p>
          <Select value={filter.sort} onValueChange={(v) => onChange({ ...filter, sort: v as SortKey })}>
            <SelectTrigger aria-label={tr("months.ordenar")} className="h-10 w-full text-sm" data-testid="months-sort"><SelectValue /></SelectTrigger>
            <SelectContent>{SORT_KEYS.map((k) => <SelectItem key={k} value={k}>{sortLabel(k)}</SelectItem>)}</SelectContent>
          </Select>
        </FiltersButton>
      </div>
      <FilterChips active={active} />
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span data-testid="months-count" aria-live="polite">{tr("months.n_de_m", { n: shown, m: total })}</span>
        {isFiltered(filter) && <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => onChange({ ...emptyFilter(), sort: filter.sort })} data-testid="months-clear">{tr("months.limpar")}</Button>}
      </div>
    </div>
  );
}
