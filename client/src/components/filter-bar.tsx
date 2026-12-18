import  { type PeriodPreset, useFilters, PERIOD_PRESETS, type Derived } from "@/lib/app";
import { tr } from "@/i18n/core";
import { monthNames, KINDS } from "@shared/calc";
import { focusSelection } from "@shared/legend-filter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChevronDown, RotateCcw, X } from "lucide-react";
import { useState } from "react";

export function FilterBar({ d, showParcels = true }: { d: Derived; showParcels?: boolean }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const f = useFilters();
  const activeParcels = f.parcelIds === null ? d.allParcels.filter((p) => !p.archived).length : f.parcelIds.length;
  const dirty =
    f.preset !== "custom" ||
    f.year !== new Date().getFullYear() ||
    f.fromMonth !== 1 ||
    f.toMonth !== 12 ||
    f.parcelIds !== null ||
    f.kinds !== null;

  const periodDirty = f.preset !== "custom" || f.year !== new Date().getFullYear() || f.fromMonth !== 1 || f.toMonth !== 12;
  const kindsLabel = f.kinds === null ? "" : f.kinds.length === 1 ? (KINDS.find((k) => k.value === f.kinds![0])?.label ?? "") : tr("filter_bar.tipos_n", { n: f.kinds.length });
  const parcelsLabel = f.parcelIds === null ? "" : f.parcelIds.length === 1 ? (d.allParcels.find((p) => p.id === f.parcelIds![0])?.name ?? "") : tr("filter_bar.parcelas_n", { n: f.parcelIds.length, total: d.allParcels.filter((p) => !p.archived).length });
  const chips: { key: string; label: string; remove: () => void; aria: string }[] = [];
  if (periodDirty) chips.push({ key: "periodo", label: d.periodLabel, remove: () => { f.setPreset("custom"); f.setYear(new Date().getFullYear()); f.setRange(1, 12); }, aria: tr("filter_bar.remover_periodo") });
  if (f.kinds !== null) chips.push({ key: "tipo", label: `${tr("filter_bar.tipo")}: ${kindsLabel}`, remove: () => f.setKinds(null), aria: tr("filter_bar.remover_tipo") });
  if (showParcels && f.parcelIds !== null) chips.push({ key: "parcelas", label: `${tr("filter_bar.parcelas")}: ${parcelsLabel}`, remove: () => f.setParcelIds(null), aria: tr("filter_bar.remover_parcelas") });
  const nAtivos = chips.length;

  return (
    <div>
    <Button variant="outline" size="sm" className="mb-2 w-full justify-between md:hidden" aria-expanded={mobileOpen} onClick={() => setMobileOpen(v => !v)} data-testid="button-mobile-filters">
      <span className="truncate">{d.periodLabel} · {tr("unit.meses", { n: d.months.length })}{nAtivos > 0 && <span className="text-primary"> · {tr("filter_bar.filtros_ativos", { n: nAtivos })}</span>}</span><ChevronDown className={`ml-2 h-4 w-4 shrink-0 transition-transform ${mobileOpen ? "rotate-180" : ""}`} />
    </Button>
    <div className={`${mobileOpen ? "flex" : "hidden"} flex-wrap items-center gap-2 md:flex`}>
      <Select value={f.preset} onValueChange={(v) => f.setPreset(v as PeriodPreset)}>
        <SelectTrigger aria-label={tr("filter_bar.periodo")} className="h-8 w-[196px] text-xs" data-testid="select-period-preset">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PERIOD_PRESETS.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={String(f.year)}
        onValueChange={(v) => f.setYear(v === "todos" ? "todos" : Number(v))}
        disabled={f.preset !== "custom"}
      >
        <SelectTrigger aria-label={tr("filter_bar.ano")} className="h-8 w-[116px] text-xs" data-testid="select-year">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">{tr("filter_bar.todos_os_anos")}</SelectItem>
          {d.years.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex items-center gap-1.5">
        <Select
          value={String(f.fromMonth)}
          onValueChange={(v) => f.setRange(Number(v), Math.max(f.toMonth, Number(v)))}
          disabled={f.preset !== "custom"}
        >
          <SelectTrigger aria-label={tr("filter_bar.mes_inicial")} className="h-8 w-[112px] text-xs" data-testid="select-from-month">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {monthNames().map((m, i) => (
              <SelectItem key={m} value={String(i + 1)}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground">{tr("filter_bar.ate")}</span>
        <Select
          value={String(f.toMonth)}
          onValueChange={(v) => f.setRange(Math.min(f.fromMonth, Number(v)), Number(v))}
          disabled={f.preset !== "custom"}
        >
          <SelectTrigger aria-label={tr("filter_bar.mes_final")} className="h-8 w-[112px] text-xs" data-testid="select-to-month">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {monthNames().map((m, i) => (
              <SelectItem key={m} value={String(i + 1)}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" data-testid="button-filter-kinds">
            {tr("filter_bar.tipo")}
            {f.kinds && <Badge variant="secondary" className="h-4 px-1 text-[11px]">{f.kinds.length}</Badge>}
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44 p-2">
          <p className="px-2 pb-1.5 text-[11px] leading-snug text-muted-foreground">{tr("filter_bar.carrega_num_tipo_para_ver_so_esse")}</p>
          {KINDS.map((k) => {
            const checked = f.kinds === null || f.kinds.includes(k.value);
            return (
              <DropdownMenuCheckboxItem
                key={k.value}
                checked={checked}
                onSelect={(e) => e.preventDefault()}
                onCheckedChange={() => f.setKinds(focusSelection(f.kinds, k.value as string, KINDS.map((x) => x.value as string)))}
              >
                {k.label}
              </DropdownMenuCheckboxItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      {showParcels && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" data-testid="button-filter-parcels">
              {tr("filter_bar.parcelas")}
              <Badge variant="secondary" className="h-4 px-1 text-[11px]">{activeParcels}</Badge>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60 p-2">
            <p className="px-2 pb-1.5 text-[11px] leading-snug text-muted-foreground">{tr("filter_bar.carrega_numa_parcela_para_ver_so_essa")}</p>
            {d.allParcels
              .filter((p) => !p.archived)
              .map((p) => {
                const checked = f.parcelIds === null || f.parcelIds.includes(p.id);
                return (
                  <DropdownMenuCheckboxItem
                    key={p.id}
                    checked={checked}
                    onSelect={(e) => e.preventDefault()}
                    onCheckedChange={() => f.setParcelIds(focusSelection(f.parcelIds, p.id, d.allParcels.filter((x) => !x.archived).map((x) => x.id)))}
                  >
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </DropdownMenuCheckboxItem>
                );
              })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {dirty && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 text-xs text-muted-foreground"
          onClick={f.reset}
          data-testid="button-reset-filters"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {tr("filter_bar.limpar")}
        </Button>
      )}

      <span
        className="ml-auto flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium tnum"
        data-testid="text-applied-period"
      >
        {d.periodLabel}
        <span className="text-muted-foreground font-normal">
          · {tr("unit.meses", { n: d.months.length })}
        </span>
      </span>
    </div>
    {nAtivos > 0 && (
      <div className="mt-2 flex flex-wrap items-center gap-1.5" data-testid="filter-chips">
        {chips.map((c) => (
          <span key={c.key} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 py-0.5 pl-2.5 pr-1 text-xs font-medium text-primary">
            {c.label}
            <button type="button" aria-label={c.aria} onClick={c.remove} className="flex min-h-0! h-5 w-5 items-center justify-center rounded-full hover:bg-primary/20">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <button type="button" onClick={f.reset} className="min-h-0! px-1 text-xs font-semibold text-primary hover:underline" data-testid="button-clear-chips">{tr("filter_bar.limpar_tudo")}</button>
      </div>
    )}
    </div>
  );
}
