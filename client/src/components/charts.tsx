import type React from "react";
import { Button } from "@/components/ui/button";
import { useEffect, useState, useRef } from "react";
import { tr, localDecimal } from "@/i18n/core";
import { fmtEur, fmtPct } from "@shared/calc";
import { focusSeries, legendAction, legendActionText } from "@shared/legend-filter";
import { cn } from "@/lib/utils";
import { Rectangle, ReferenceArea, type RectangleProps } from "recharts";

/**
 * Mede o container pai e devolve o maior lado quadrado que cabe nele,
 * respeitando tanto a largura como a altura disponíveis (ex.: donut que
 * partilha espaço horizontal com uma legenda, mas deve crescer com a
 * altura do widget ao ser redimensionado na grelha editável).
 */
export function useSquareFit(maxWidthRatio = 1) {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState(0);
  const ref = (el: HTMLDivElement | null) => setNode(el);
  useEffect(() => {
    const parent = node?.parentElement;
    if (!parent) return;
    const measure = () => {
      const rect = parent.getBoundingClientRect();
      const availableWidth = rect.width * maxWidthRatio;
      const availableHeight = rect.height;
      setSize(Math.max(0, Math.min(availableWidth, availableHeight)));
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(parent);
    return () => obs.disconnect();
  }, [node, maxWidthRatio]);
  return { ref, size };
}

export const axisProps = {
  stroke: "hsl(var(--muted-foreground))",
  tick: { fill: "hsl(var(--muted-foreground))", fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const;

export const gridProps = {
  stroke: "hsl(var(--border))",
  strokeDasharray: "3 3",
  vertical: false,
} as const;

export function eurAxis(v: number) {
  if (Math.abs(v) >= 1000) return `${localDecimal((v / 1000).toFixed(1))}k`;
  return String(Math.round(v));
}

type TooltipLinha = { dataKey?: string | number; name?: string | number; value?: number | string | null; color?: string; fill?: string; unit?: string | number };
type ChartTooltipProps = { active?: boolean; payload?: readonly TooltipLinha[]; label?: string | number; kind?: "eur" | "pct"; total?: boolean };

export function ChartTooltip({
  active,
  payload,
  label,
  kind = "eur",
  total = false,
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value !== 0 && p.value != null);
  const sum = rows.reduce((a, p) => a + (Number(p.value) || 0), 0);
  return (
    <div className="max-w-[calc(100vw-2rem)] rounded-md border border-popover-border bg-popover/95 px-3 py-2 text-xs shadow-lg backdrop-blur-sm">
      <p className="mb-1.5 font-semibold text-popover-foreground">{label}</p>
      <div className="space-y-1">
        {rows.map((p) => (
          <div key={p.dataKey} className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color ?? p.fill }} />
            <span className="mr-3 text-muted-foreground">{p.name}</span>
            <span className="tnum ml-auto font-medium text-popover-foreground">
              {p.unit === "%" || kind === "pct" ? fmtPct(Number(p.value)) : fmtEur(Number(p.value))}
            </span>
          </div>
        ))}
        {total && rows.length > 1 && (
          <div className="mt-1 flex items-center gap-2 border-t border-border pt-1">
            <span className="text-muted-foreground">{tr("dashboard.total")}</span>
            <span className="tnum ml-auto font-semibold text-popover-foreground">{fmtEur(sum)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Séries que ficam de fora por gráfico (a legenda é o filtro): carregar num item mostra só esse (ver `focusSeries`).
 * `chart` identifica o gráfico; `all` são os nomes das suas séries.
 */
export function useLegendFilter() {
  const [hidden, setHidden] = useState<Record<string, string[]>>({});
  const isHidden = (chart: string, name: string) => !!hidden[chart]?.includes(name);
  const toggle = (chart: string, name: string, all: readonly string[]) =>
    setHidden((h) => ({ ...h, [chart]: focusSeries(h[chart] ?? [], name, all) }));
  /** Texto do que o próximo clique faz neste item. */
  const hint = (chart: string, name: string, all: readonly string[]) => legendActionText(legendAction(hidden[chart] ?? [], name, all), name);
  return { isHidden, toggle, hint };
}
export type LegendFilter = ReturnType<typeof useLegendFilter>;

/**
 * Legenda do gráfico. Com `filter` e `chart`, cada item é um botão que mostra só essa série (a legenda é o filtro);
 * sem eles, é só texto.
 */
export function LegendDots({ items, chart, filter }: { items: { name: string; color: string }[]; chart?: string; filter?: LegendFilter }) {
  const all = items.map((i) => i.name);
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1" role={filter ? "group" : undefined} aria-label={filter ? tr("charts.legenda_do_grafico_carrega_num_item_pa") : undefined}>
      {items.map((i) => {
        const off = !!(filter && chart && filter.isHidden(chart, i.name));
        const inner = (
          <>
            <span className="h-2 w-2 rounded-full" style={{ background: off ? "transparent" : i.color, boxShadow: off ? `inset 0 0 0 1.5px ${i.color}` : undefined }} />
            <span>{i.name}</span>
          </>
        );
        return filter && chart ? (
          <button
            key={i.name} type="button" aria-pressed={!off} title={filter && chart ? filter.hint(chart, i.name, all) : undefined}
            data-testid={`legend-${i.name}`} data-hidden={off}
            onClick={() => filter.toggle(chart, i.name, all)}
            className={cn("flex min-h-8 items-center gap-1.5 rounded-md px-2 text-xs transition-opacity hover:bg-muted pointer-coarse:min-h-11", off ? "text-muted-foreground opacity-60" : "text-muted-foreground")}
          >
            {inner}
          </button>
        ) : (
          <span key={i.name} className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">{inner}</span>
        );
      })}
    </div>
  );
}

/** Aspeto da guia que segue o rato ou o dedo nos gráficos. */
export const cursorProps = { stroke: "hsl(var(--foreground))", strokeDasharray: "3 3", strokeOpacity: 0.6 } as const;
/** Em gráficos de barras, a coluna sob o dedo ganha destaque. */
export const barCursorProps = { fill: "hsl(var(--muted))", fillOpacity: 0.5 } as const;

/**
 * Destaque do mês sob o rato (ou o dedo): as barras desse mês acendem e as dos outros meses esbatem.
 * `handlers` vão no gráfico; `bar(opacidade)` vai em cada `<Bar>` como `shape`, com `activeBar={false}`.
 */
export function useMonthHighlight() {
  const [month, setMonth] = useState<number | null>(null);
  const pick = (s: { activeTooltipIndex?: number | string | null } | undefined) => {
    const i = s?.activeTooltipIndex;
    setMonth(i == null || !Number.isFinite(Number(i)) ? null : Number(i));
  };
  const handlers = { onMouseMove: pick, onTouchStart: pick, onTouchMove: pick, onClick: pick, onMouseLeave: () => setMonth(null) };
  const bar = (opacity = 1) => function MonthBar(props: RectangleProps & { index?: number }) {
    const fillOpacity = month == null ? opacity : props.index === month ? 1 : opacity * 0.35;
    return <Rectangle {...props} fillOpacity={fillOpacity} style={{ transition: "fill-opacity .15s" }} />;
  };
  return { handlers, bar };
}

/**
 * Comparar dois pontos de um gráfico de linhas: arrasta-se o dedo de um ponto a outro (só por toque).
 * `valueOf` dá o valor de cada ponto; os rótulos vêm de `name`.
 */
export function useCompare<T extends { name: string }>(data: T[], valueOf: (row: T) => number, mobile = false) {
  const [range, setRange] = useState<[number, number | null] | null>(null);
  // no telemóvel arrastar mostra os detalhes; comparar dois pontos liga-se no botão «Comparar»
  const [comparing, setComparing] = useState(false);
  const idx = (s: { activeTooltipIndex?: number | string | null } | undefined) => { const n = Number(s?.activeTooltipIndex); return Number.isFinite(n) && n >= 0 && n < data.length ? n : null; };
  const handlers = mobile && !comparing ? {} : {
    onTouchStart: (s: { activeTooltipIndex?: number | string | null }) => { const i = idx(s); if (i != null) setRange([i, null]); },
    onTouchMove: (s: { activeTooltipIndex?: number | string | null }) => { const i = idx(s); if (i != null) setRange((r) => (r ? [r[0], i] : r)); },
  };
  const lo = range && range[1] != null ? Math.min(range[0], range[1]) : -1;
  const hi = range && range[1] != null ? Math.max(range[0], range[1]) : -1;
  const area = lo >= 0 && hi > lo ? <ReferenceArea x1={data[lo].name} x2={data[hi].name} fill="hsl(var(--primary))" fillOpacity={0.14} /> : null;
  const toggle = mobile ? (
    <div className="flex justify-end">
      <Button type="button" size="sm" variant={comparing ? "default" : "outline"} className="h-9" aria-pressed={comparing} data-testid="button-compare"
        onClick={() => { setComparing(!comparing); setRange(null); }}>{tr("charts.comparar")}</Button>
    </div>
  ) : null;
  const readout = (
    <>
    {toggle}
    <p className="min-h-5 text-xs text-muted-foreground" data-testid="compare-readout" aria-live="polite">
      {lo >= 0 && hi > lo ? (() => {
        const a = valueOf(data[lo]), b = valueOf(data[hi]), d = b - a;
        return (
          <>
            <span className="font-medium text-foreground">{data[lo].name} → {data[hi].name}</span>
            {": "}<span className="tnum font-medium text-foreground">{d >= 0 ? "+" : "−"}{fmtEur(Math.abs(d))}</span>
            {a !== 0 ? <span className="tnum"> ({d >= 0 ? "+" : "−"}{fmtPct(Math.abs(d / a))})</span> : null}
            {" "}<button type="button" className="underline" onClick={() => setRange(null)}>{tr("charts.limpar_comparacao")}</button>
          </>
        );
      })() : <span className={cn("hidden", (!mobile || comparing) && "pointer-coarse:inline")}>{tr("charts.comparar_dica")}</span>}
    </p>
    </>
  );
  return { handlers, area, readout };
}

/**
 * Telemóvel: os detalhes do ponto sob o dedo aparecem numa caixa fixa por cima do gráfico (não o tapam).
 * `box` vai antes do gráfico; `tooltip` vai no `<Tooltip>`.
 */
export function useTouchDetail(mobile: boolean, rows: number) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const box = mobile ? (
    <div className="mb-2" style={{ minHeight: 48 + rows * 20 }} data-testid="chart-detail">
      <div ref={setEl} className="peer [&_.recharts-tooltip-wrapper]:static! [&_.recharts-tooltip-wrapper]:transform-none!" />
      <p className="text-xs text-muted-foreground peer-has-[.recharts-tooltip-wrapper>*]:hidden">{tr("charts.passa_o_dedo")}</p>
    </div>
  ) : null;
  const tooltip = mobile ? { trigger: "hover" as const, portal: el, isAnimationActive: false } : {};
  // um toque sem arrastar também mostra os detalhes. O gráfico só reage ao movimento do dedo (e no Android o rato
  // simulado a seguir ao toque limpa-os), por isso no fim do toque repete-se a última posição como movimento.
  const last = useRef<Touch[]>([]);
  const remember = (e: React.TouchEvent) => { last.current = Array.from(e.nativeEvent.touches); };
  const touch = mobile ? {
    style: { touchAction: "pan-y" },
    onTouchStart: remember,
    onTouchMove: remember,
    onClick: (e: React.MouseEvent) => {
      const target = e.target, touches = last.current;
      if (!touches.length) return;
      const replay = () => target.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches, targetTouches: touches, changedTouches: touches }));
      setTimeout(replay, 50);
    },
  } : {};
  return { box, tooltip, touch };
}
