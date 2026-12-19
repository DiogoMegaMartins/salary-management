import { useFilters, type Derived } from "@/lib/app";
import { tr } from "@/i18n/core";
import { monthNames, KINDS } from "@shared/calc";
import { focusSelection } from "@shared/legend-filter";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronDown, RotateCcw } from "lucide-react";
import { forwardRef, type ComponentProps, type ReactNode } from "react";

/** Linha de filtro: etiqueta pequena em cima e o valor escolhido por baixo; todas do mesmo tamanho. */
const FilterRow = forwardRef<HTMLButtonElement, { label: string; value: ReactNode; active?: boolean; testId: string; count?: number } & Omit<ComponentProps<typeof Button>, "value">>(
  function FilterRow({ label, value, active, testId, count, ...rest }, ref) {
    return (
      <Button
        {...rest}
        ref={ref}
        variant="outline"
        className="h-auto min-h-12 w-full justify-between gap-3 px-3.5 py-1.5 text-left font-normal"
        data-testid={testId}
        data-count={count}
      >
        <span className="min-w-0">
          <span className="block text-xs text-muted-foreground">{label}</span>
          <span className={`block truncate text-sm font-semibold ${active ? "text-primary" : ""}`}>{value}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
      </Button>
    );
  },
);

/**
 * Filtros do período: três linhas iguais (Período, Tipo, Parcelas), cada uma a mostrar o que está escolhido.
 * Tocar numa linha abre uma lista simples. No Período há atalhos (3, 6, 12 meses, este ano) e os meses lado a lado.
 */
export function FilterBar({ d, showParcels = true }: { d: Derived; showParcels?: boolean }) {
  const f = useFilters();
  const thisYear = new Date().getFullYear();
  const activeParcels = d.allParcels.filter((p) => !p.archived);
  const wholeYear = f.preset === "custom" && f.year === thisYear && f.fromMonth === 1 && f.toMonth === 12;
  const periodDirty = !wholeYear;
  const dirty = periodDirty || f.parcelIds !== null || f.kinds !== null;
  const atalho = (n: number) => f.preset === `ultimos_${n}`;
  const nParcels = f.parcelIds === null ? activeParcels.length : f.parcelIds.length;
  const kindsValue = f.kinds === null ? tr("filter_bar.todos") : f.kinds.length === 1 ? (KINDS.find((k) => k.value === f.kinds![0])?.label ?? "") : tr("filter_bar.tipos_n", { n: f.kinds.length });
  const parcelsValue = f.parcelIds === null ? tr("filter_bar.todas") : f.parcelIds.length === 1 ? (activeParcels.find((p) => p.id === f.parcelIds![0])?.name ?? "") : tr("filter_bar.parcelas_n", { n: f.parcelIds.length, total: activeParcels.length });
  const shortcuts: { key: string; label: string; on: boolean; apply: () => void }[] = [
    ...([3, 6, 12] as const).map((n) => ({ key: String(n), label: tr("unit.meses", { n }), on: atalho(n), apply: () => f.setPreset(`ultimos_${n}` as const) })),
    { key: "ano", label: tr("filter_bar.este_ano"), on: wholeYear, apply: () => { f.setPreset("custom"); f.setYear(thisYear); f.setRange(1, 12); } },
  ];
  const custom = f.preset === "custom";

  return (
    <div className="space-y-2">
      <div className="grid gap-2 md:grid-cols-3">
        <Popover>
          <PopoverTrigger asChild>
            <FilterRow label={tr("filter_bar.periodo")} value={`${d.periodLabel} · ${tr("unit.meses", { n: d.months.length })}`} active={periodDirty} testId="button-filter-period" />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] space-y-3 p-3">
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={tr("filter_bar.atalhos_de_periodo")}>
              {shortcuts.map((s) => (
                <Button key={s.key} type="button" size="sm" variant={s.on ? "default" : "outline"} aria-pressed={s.on} className="h-10 px-1 text-sm" onClick={s.apply} data-testid={`period-shortcut-${s.key}`}>
                  {s.label}
                </Button>
              ))}
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">{tr("filter_bar.meses_do_ano")}</p>
              <Select value={String(f.year)} onValueChange={(v) => f.setYear(v === "todos" ? "todos" : Number(v))} disabled={!custom}>
                <SelectTrigger aria-label={tr("filter_bar.ano")} className="h-10 w-full text-sm" data-testid="select-year"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">{tr("filter_bar.todos_os_anos")}</SelectItem>
                  {d.years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <Select value={String(f.fromMonth)} onValueChange={(v) => f.setRange(Number(v), Math.max(f.toMonth, Number(v)))} disabled={!custom}>
                  <SelectTrigger aria-label={tr("filter_bar.mes_inicial")} className="h-10 text-sm" data-testid="select-from-month"><SelectValue /></SelectTrigger>
                  <SelectContent>{monthNames().map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                </Select>
                <span className="text-xs text-muted-foreground">{tr("filter_bar.ate")}</span>
                <Select value={String(f.toMonth)} onValueChange={(v) => f.setRange(Math.min(f.fromMonth, Number(v)), Number(v))} disabled={!custom}>
                  <SelectTrigger aria-label={tr("filter_bar.mes_final")} className="h-10 text-sm" data-testid="select-to-month"><SelectValue /></SelectTrigger>
                  <SelectContent>{monthNames().map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {!custom && <p className="text-xs text-muted-foreground">{tr("filter_bar.escolhe_este_ano_para_mudar_os_meses")}</p>}
            </div>
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <FilterRow label={tr("filter_bar.tipo")} value={kindsValue} active={f.kinds !== null} testId="button-filter-kinds" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56 p-2">
            <p className="px-2 pb-1.5 text-[11px] leading-snug text-muted-foreground">{tr("filter_bar.carrega_num_tipo_para_ver_so_esse")}</p>
            {KINDS.map((k) => {
              const checked = f.kinds === null || f.kinds.includes(k.value);
              return (
                <DropdownMenuCheckboxItem key={k.value} checked={checked} onSelect={(e) => e.preventDefault()}
                  onCheckedChange={() => f.setKinds(focusSelection(f.kinds, k.value as string, KINDS.map((x) => x.value as string)))}>
                  {k.label}
                </DropdownMenuCheckboxItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {showParcels && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <FilterRow label={tr("filter_bar.parcelas")} value={parcelsValue} active={f.parcelIds !== null} testId="button-filter-parcels" count={nParcels} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64 p-2">
              <p className="px-2 pb-1.5 text-[11px] leading-snug text-muted-foreground">{tr("filter_bar.carrega_numa_parcela_para_ver_so_essa")}</p>
              {activeParcels.map((p) => {
                const checked = f.parcelIds === null || f.parcelIds.includes(p.id);
                return (
                  <DropdownMenuCheckboxItem key={p.id} checked={checked} onSelect={(e) => e.preventDefault()}
                    onCheckedChange={() => f.setParcelIds(focusSelection(f.parcelIds, p.id, activeParcels.map((x) => x.id)))}>
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </DropdownMenuCheckboxItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {dirty && (
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 px-1 text-xs text-muted-foreground" onClick={f.reset} data-testid="button-reset-filters">
          <RotateCcw className="h-3.5 w-3.5" />
          {tr("filter_bar.limpar")}
        </Button>
      )}
    </div>
  );
}
