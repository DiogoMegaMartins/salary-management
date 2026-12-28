import { useState, type ReactNode } from "react";
import { useFilters, type Derived } from "@/lib/app";
import { tr } from "@/i18n/core";
import { monthNames, KINDS } from "@shared/calc";
import { focusSelection } from "@shared/legend-filter";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Check, ChevronDown, RotateCcw } from "lucide-react";

type Section = "periodo" | "tipo" | "parcelas";

/** Linha do painel: etiqueta pequena e o valor escolhido; ao tocar, abre a lista por baixo. */
function SectionHeader({ label, value, active, open, onClick, testId, count }: { label: string; value: ReactNode; active: boolean; open: boolean; onClick: () => void; testId: string; count?: number }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open} data-testid={testId} data-count={count}
      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left hover:bg-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring">
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className={`block truncate text-sm font-semibold ${active ? "text-primary" : ""}`}>{value}</span>
      </span>
      <ChevronDown className={`h-4 w-4 shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
  );
}

function CheckItem({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitemcheckbox" aria-checked={checked} onClick={onClick}
      className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm hover:bg-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring md:min-h-9">
      {children}
      <Check className={`ml-auto h-4 w-4 text-primary ${checked ? "" : "invisible"}`} aria-hidden />
    </button>
  );
}

/**
 * Filtros do período num só botão: uma linha curta que resume o que está escolhido («Este ano», «Últimos 6 meses · Lazer»).
 * Ao tocar abre o painel com Período, Tipo e Parcelas; cada linha abre a sua lista.
 */
export function FilterBar({ d, showParcels = true }: { d: Derived; showParcels?: boolean }) {
  const f = useFilters();
  const [section, setSection] = useState<Section | null>("periodo");
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(120);
  const toggle = (s: Section) => setSection((cur) => (cur === s ? null : s));
  const thisYear = new Date().getFullYear();
  const activeParcels = d.allParcels.filter((p) => !p.archived);
  const wholeYear = f.preset === "custom" && f.year === thisYear && f.fromMonth === 1 && f.toMonth === 12;
  const dirty = !wholeYear || f.parcelIds !== null || f.kinds !== null;
  const isShortcut = f.preset !== "custom";
  const custom = f.preset === "custom";
  const nParcels = f.parcelIds === null ? activeParcels.length : f.parcelIds.length;
  const kindsValue = f.kinds === null ? tr("filter_bar.todos") : f.kinds.length === 1 ? (KINDS.find((k) => k.value === f.kinds![0])?.label ?? "") : tr("filter_bar.tipos_n", { n: f.kinds.length });
  const parcelsValue = f.parcelIds === null ? tr("filter_bar.todas") : f.parcelIds.length === 1 ? (activeParcels.find((p) => p.id === f.parcelIds![0])?.name ?? "") : tr("filter_bar.parcelas_n", { n: f.parcelIds.length, total: activeParcels.length });
  // Resumo curto: o período e, só se mudaram, o Tipo e as Parcelas.
  const periodShort = wholeYear ? tr("filter_bar.este_ano") : d.periodLabel;
  const periodFull = isShortcut ? d.periodLabel : `${d.periodLabel} · ${tr("unit.meses", { n: d.months.length })}`;
  const summary = [periodShort, f.kinds !== null ? kindsValue : null, showParcels && f.parcelIds !== null ? parcelsValue : null].filter(Boolean).join(" · ");
  const shortcuts: { key: string; label: string; on: boolean; apply: () => void }[] = [
    ...([3, 6, 12] as const).map((n) => ({ key: String(n), label: tr("unit.meses", { n }), on: f.preset === `ultimos_${n}`, apply: () => f.setPreset(`ultimos_${n}` as const) })),
    { key: "ano", label: tr("filter_bar.este_ano"), on: wholeYear, apply: () => { f.setPreset("custom"); f.setYear(thisYear); f.setRange(1, 12); } },
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="flex min-w-0 max-w-full">
        <DialogTrigger asChild onClick={(e) => setTop(Math.min(e.currentTarget.getBoundingClientRect().bottom + 8, window.innerHeight * 0.35))}>
          <Button variant="outline" className="h-auto min-h-11 min-w-0 max-w-full gap-2 px-3 py-1.5 font-normal md:min-h-9 md:min-w-40 md:max-w-xs md:justify-between" data-testid="button-filters" aria-label={`${tr("filter_bar.filtros")}: ${summary}`}>
            <span className="min-w-0 truncate text-sm font-semibold">{summary}</span>
            <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
          </Button>
        </DialogTrigger>
      </div>
      {/* janela centrada, logo por baixo do botão que a abre */}
      <DialogContent className="block w-[min(26rem,calc(100vw-2rem))] translate-y-0 space-y-1 overflow-y-auto rounded-lg p-1.5 pt-12 data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2" style={{ top, maxHeight: `calc(100dvh - ${top}px - 1rem)` }} data-testid="filters-dialog">
        <DialogTitle className="absolute left-4 top-3.5 text-sm font-semibold">{tr("filter_bar.filtros")}</DialogTitle>
        <DialogDescription className="sr-only">{tr("filter_bar.periodo")}</DialogDescription>
        <div>
          <SectionHeader label={tr("filter_bar.periodo")} value={periodFull} active={!wholeYear} open={section === "periodo"} onClick={() => toggle("periodo")} testId="button-filter-period" />
          {section === "periodo" && (
            <div className="space-y-2 px-2.5 pb-3 pt-1">
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={tr("filter_bar.atalhos_de_periodo")}>
                {shortcuts.map((s) => (
                  <Button key={s.key} type="button" size="sm" variant={s.on ? "default" : "outline"} aria-pressed={s.on} className="h-10 px-1 text-sm" onClick={s.apply} data-testid={`period-shortcut-${s.key}`}>
                    {s.label}
                  </Button>
                ))}
              </div>
              <p className="pt-1 text-xs font-medium text-muted-foreground">{tr("filter_bar.meses_do_ano")}</p>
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
          )}
        </div>

        <div>
          <SectionHeader label={tr("filter_bar.tipo")} value={kindsValue} active={f.kinds !== null} open={section === "tipo"} onClick={() => toggle("tipo")} testId="button-filter-kinds" />
          {section === "tipo" && (
            <div className="px-1 pb-2">
              <p className="px-2.5 pb-1 text-[11px] leading-snug text-muted-foreground">{tr("filter_bar.carrega_num_tipo_para_ver_so_esse")}</p>
              {KINDS.map((k) => (
                <CheckItem key={k.value} checked={f.kinds === null || f.kinds.includes(k.value)} onClick={() => f.setKinds(focusSelection(f.kinds, k.value as string, KINDS.map((x) => x.value as string)))}>
                  {k.label}
                </CheckItem>
              ))}
            </div>
          )}
        </div>

        {showParcels && (
          <div>
            <SectionHeader label={tr("filter_bar.parcelas")} value={parcelsValue} active={f.parcelIds !== null} open={section === "parcelas"} onClick={() => toggle("parcelas")} testId="button-filter-parcels" count={nParcels} />
            {section === "parcelas" && (
              <div className="px-1 pb-2">
                <p className="px-2.5 pb-1 text-[11px] leading-snug text-muted-foreground">{tr("filter_bar.carrega_numa_parcela_para_ver_so_essa")}</p>
                {activeParcels.map((p) => (
                  <CheckItem key={p.id} checked={f.parcelIds === null || f.parcelIds.includes(p.id)} onClick={() => f.setParcelIds(focusSelection(f.parcelIds, p.id, activeParcels.map((x) => x.id)))}>
                    <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </CheckItem>
                ))}
              </div>
            )}
          </div>
        )}

        {dirty && (
          <div className="border-t border-border px-1 pt-1.5">
            <Button variant="ghost" size="sm" className="h-9 gap-1.5 px-2 text-sm text-muted-foreground" onClick={f.reset} data-testid="button-reset-filters">
              <RotateCcw className="h-3.5 w-3.5" />
              {tr("filter_bar.limpar")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
