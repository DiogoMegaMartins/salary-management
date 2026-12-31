import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { MonthClosure } from "@shared/schema";
import { tr, localDecimal } from "@/i18n/core";
import { useLocation } from "wouter";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
import { AppShell } from "@/components/layout";
import { FilterBar } from "@/components/filter-bar";
import { Kpi, SectionCard } from "@/components/kpi";
import { visibleShares } from "@shared/legend-filter";
import { ChartTooltip, LegendDots, axisProps, barCursorProps, cursorProps, useCompare, useTouchDetail, eurAxis, gridProps, useLegendFilter, useMonthHighlight, useSquareFit } from "@/components/charts";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAppState, useDerived } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import { GoalsCard } from "@/components/goals-card";
import { fmtEur, fmtPct, monthLabelShort } from "@shared/calc";
import { EditableSectionGrid, type SectionSpec } from "@/components/editable-section-grid";
import { usePageLayout } from "@/lib/page-layout";
import { buildDashboardModel } from "@/lib/dashboard-model";
import { YearOverYearCard, useYoYEmpty } from "@/components/yoy";
import { InicioSummary } from "@/components/inicio-summary";
import { InicioBasico } from "@/components/inicio-basico";
import { useLembretes } from "@/components/lembretes";
import { SinoAvisos, useAvisos, type Aviso } from "@/components/avisos";
import { ProximosPagamentos } from "@/components/calendario";
import { parseUiMode } from "@shared/ui-mode";

export default function Dashboard() {
  const features = useFeatures();
  const isMobile = useIsMobile();
  const [hotParcel, setHotParcel] = useState<string | null>(null); // fatia do círculo em destaque (passar o rato ou o dedo)
  const [, navigate] = useLocation();
  const { data, isLoading } = useAppState();
  const d = useDerived(data);
  const yoyEmpty = useYoYEmpty(d);
  const pageLayout = usePageLayout(data?.settings ?? {}, "painel");
  const legend = useLegendFilter(); // séries escondidas em cada gráfico (carregar na legenda)
  const hlNet = useMonthHighlight();
  const hlParcels = useMonthHighlight();
  const hlGross = useMonthHighlight();
  const hlKinds = useMonthHighlight();
  const { ref: donutFitRef, size: donutSize } = useSquareFit(0.45);

  const closures = useQuery<MonthClosure[]>({ queryKey: ["/api/closures"], staleTime: 0 });
  const model = useMemo(() => buildDashboardModel(d, data, new Date(), closures.data), [d, data, closures.data]);

  const cmpNet = useCompare(model?.series ?? [], (r) => Number(r.liquido) || 0, isMobile);
  const dtNet = useTouchDetail(isMobile);
  // «por dentro» do mês no telemóvel: quanto foi para cada parcela e o que ficou por distribuir
  const monthParts = (row: Record<string, unknown>) => {
    const parts = (data?.parcels ?? []).map((p) => ({ name: p.name, value: Number(row[`p${p.id}`]) || 0, color: p.color }));
    const rest = (Number(row.disponivel) || 0) - parts.reduce((a, p) => a + p.value, 0);
    return [...parts, { name: tr("division_panel.por_distribuir"), value: rest, color: "hsl(var(--muted-foreground))" }].filter((p) => p.value > 0.005);
  };
  const dtParcels = useTouchDetail(isMobile);
  const dtGross = useTouchDetail(isMobile);
  const dtKinds = useTouchDetail(isMobile);

  // avisos do topo: lembretes e, no Detalhado, meses acima do disponível e metas fora do ritmo
  const lembretes = useLembretes();
  const extra: Aviso[] = [];
  if (model && data && d?.months.length && parseUiMode(data.settings.uiMode) === "detalhado") {
    const acima = model.alerts.map((x) => `${monthLabelShort(x.month)} (${fmtEur(x.remaining)})`).join(", ");
    if (model.alerts.length > 0) extra.push({ key: `acima:${acima}`, testId: "months-over", tom: "erro", texto: `${tr("dashboard.alertas_divisao", { n: model.alerts.length })} ${acima}` });
    const fora = model.goals.filter((g) => !g.incomplete && ["atrasada", "sem_ritmo", "prazo_passado"].includes(g.paceInfo.status));
    const nomes = fora.map((g) => g.parcel.name).join(", ");
    if (fora.length > 0) extra.push({ key: `metas:${nomes}`, testId: "goals-off-pace", tom: "aviso", texto: `${tr("dashboard.metas_fora_ritmo", { n: fora.length })} ${nomes}` });
  }
  const avisos = useAvisos([...lembretes, ...extra]);

  const openParcelDrill = (parcel: { id: number; name: string }) => navigate(`/movimentos/parcela-${parcel.id}`);

  if (isLoading || !d || !model) {
    return (
      <AppShell title={tr("dashboard.inicio")} subtitle={tr("dashboard.a_carregar")}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[104px] rounded-lg" />
          ))}
        </div>
        <Skeleton className="mt-4 h-[320px] rounded-lg" />
      </AppShell>
    );
  }

  const empty = d.months.length === 0;
  const detailed = parseUiMode(data!.settings.uiMode) === "detalhado";

  return (
    <AppShell
      title={tr("dashboard.inicio")}
      subtitle={detailed ? tr("dashboard.visao_geral_do_rendimento_e_da_divisao") : tr("dashboard.o_teu_mes_de_relance")}
      filters={detailed ? <FilterBar d={d} /> : undefined}
      titleAction={<SinoAvisos {...avisos} />}
    >
      {/* No Detalhado com meses, o resumo vive na grelha, ao lado dos cartões pequenos. */}
      {!detailed && <InicioBasico state={data!} />}
      {detailed && empty && <InicioSummary state={data!} detailed />}
      {!detailed ? null : empty ? (
        <div className="flex h-[60vh] flex-col items-center justify-center gap-2 text-center">
          <TrendingUp className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium">{tr("dashboard.sem_meses_no_periodo_selecionado")}</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            {tr("dashboard.ajusta_os_filtros_no_topo_ou_adiciona_")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {(() => {
            const kpiNodes: { id: string; title: string; node: React.ReactNode }[] = [
  { id: "kpi-net", title: tr("dashboard.liquido_total"), node: (
            <Kpi
              label={tr("dashboard.liquido_total")}
              value={model.netTotal}
              delta={model.comparison.hasData ? model.comparison.netDelta : null}
              hint={
                model.comparison.hasData
                  ? tr("dashboard.vs_meses_anteriores", { n: model.comparison.n })
                  : tr("unit.meses", { n: model.n })
              }
              testId="kpi-net"
              helpSlug="formulas-e-calculos"
            />
  ) },
  { id: "kpi-avg", title: tr("dashboard.media_mensal"), node: (
            <Kpi label={tr("dashboard.media_mensal")} value={model.avgNet} hint={tr("dashboard.liquido_por_mes")} testId="kpi-avg" />
  ) },
  { id: "kpi-savings", title: tr("login.card.taxa_de_poupan_a"), node: (
            <Kpi
              label={tr("dashboard.taxa_de_poupanca")}
              value={model.savingsRate}
              kind="pct"
              delta={model.comparison.hasData ? model.comparison.savingsRateDeltaPP : null}
              hint={fmtEur(model.savedTotal)}
              testId="kpi-savings"
              helpSlug="formulas-e-calculos"
            />
  ) },
  { id: "kpi-spent", title: tr("login.card.gastos"), node: (
            <Kpi
              label={tr("dashboard.gastos")}
              deltaTone="up-bad"
              value={model.spentTotal}
              delta={model.comparison.hasData ? model.comparison.spentDelta : null}
              hint={tr("dashboard.v1_do_disponivel", { v1: fmtPct(model.availableTotal > 0 ? model.spentTotal / model.availableTotal : 0) })}
              testId="kpi-spent"
              helpSlug="formulas-e-calculos"
              onClick={() => navigate("/movimentos/gastos")}
            />
  ) },
  { id: "kpi-tax", title: tr("dashboard.carga_fiscal_efetiva"), node: (
            <Kpi
              label={tr("dashboard.carga_fiscal_efetiva")}
              value={model.effectiveTax}
              kind="pct"
              hint={tr("dashboard.valor_de_descontos", { valor: fmtEur(model.descontosTotal) })}
              testId="kpi-tax"
              helpSlug="formulas-e-calculos"
            />
  ) },
  { id: "kpi-remaining", title: tr("dashboard.por_alocar"), node: (
            <Kpi
              label={tr("dashboard.por_alocar")}
              value={model.remainingTotal}
              tone={model.remainingTotal < -0.5 ? "negative" : "neutral"}
              hint={model.remainingTotal < -0.5 ? tr("dashboard.acima_do_disponivel") : tr("dashboard.sobra_acumulada")}
              testId="kpi-remaining"
              helpSlug="formulas-e-calculos"
              onClick={() => navigate("/movimentos/todos")}
            />
  ) },
];
            const KPI_GROUP = "grid grid-cols-2 gap-3 lg:grid-cols-4";
            // resumo do mês à esquerda (meia largura) e os 6 cartões pequenos ao lado, 2 por linha
            const sections: SectionSpec[] = [
              {
                id: "inicio-resumo",
                title: tr("dashboard.resumo_do_mes"),
                group: "kpis",
                groupClass: KPI_GROUP,
                itemClass: "col-span-2 lg:row-span-3",
                minW: 4,
                minH: 8,
                defaultLayout: { x: 0, y: 0, w: 6, h: 10 },
                node: <InicioSummary state={data!} detailed={detailed} />,
              },
              ...kpiNodes.map((kn, i): SectionSpec => ({
                id: kn.id,
                title: kn.title,
                group: "kpis",
                groupClass: KPI_GROUP,
                minW: 3,
                minH: 3,
                defaultLayout: { x: 6 + (i % 2) * 3, y: Math.floor(i / 2) * 3, w: 3, h: Math.floor(i / 2) === 2 ? 4 : 3 },
                node: kn.node,
              })),
            ];
            sections.push({
              id: "rendimento-poupanca",
              title: tr("dashboard.rendimento_e_poupanca"),
              defaultLayout: { x: 0, y: 10, w: 7, h: 11 },
              node: (
            <SectionCard
              title={tr("dashboard.rendimento_e_poupanca")}
              description={tr("dashboard.liquido_subsidio_de_alimentacao_e_taxa")}
            >
            <div className="in-[.grid-widget]:flex in-[.grid-widget]:h-full in-[.grid-widget]:flex-col">
              {cmpNet.readout}
              <div {...dtNet.touch} className="relative h-[300px] touch-pan-y in-[.grid-widget]:h-auto in-[.grid-widget]:min-h-0 in-[.grid-widget]:flex-1">
                {dtNet.box}
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={model.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} {...hlNet.handlers} {...cmpNet.handlers}>
                    <defs>
                      <linearGradient id="fillNet" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="name" {...axisProps} {...dtNet.axis} />
                    <YAxis {...axisProps} tickFormatter={eurAxis} width={44} />
                    <YAxis
                      yAxisId="pct"
                      orientation="right"
                      {...axisProps}
                      tickFormatter={(v) => `${Math.round(v * 100)}%`}
                      width={40}
                      domain={[0, 1]}
                    />
                    <Tooltip {...dtNet.tooltip} content={<ChartTooltip {...dtNet.content} inside={monthParts} />} cursor={cursorProps} />
                    {cmpNet.area}
                    <Area
                      type="linear"
                      dataKey="liquido"
                      name={tr("chart.liquido")}
                      hide={legend.isHidden("rendimento", tr("chart.liquido"))}
                      stroke="hsl(var(--chart-1))"
                      strokeWidth={2}
                      fill="url(#fillNet)"
                      activeDot={{ r: 6 }}
                    />
                    <Bar dataKey="subsidio" name={tr("chart.subsidio_alimentacao")} hide={legend.isHidden("rendimento", tr("chart.subsidio_alimentacao"))} fill="hsl(var(--chart-4))" activeBar={false} shape={hlNet.bar(0.6)} radius={[3, 3, 0, 0]} barSize={14} />
                    <Line
                      yAxisId="pct"
                      type="linear"
                      dataKey="taxa"
                      name={tr("chart.taxa_de_poupanca")}
                      hide={legend.isHidden("rendimento", tr("chart.taxa_de_poupanca"))}
                      stroke="hsl(var(--chart-3))"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                      activeDot={{ r: 6 }}
                      unit="%"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 shrink-0">
                <LegendDots
                  chart="rendimento"
                  filter={legend}
                  items={[
                    { name: tr("chart.liquido"), color: "hsl(var(--chart-1))" },
                    { name: tr("chart.subsidio_alimentacao"), color: "hsl(var(--chart-4))" },
                    { name: tr("chart.taxa_de_poupanca"), color: "hsl(var(--chart-3))" },
                  ]}
                />
              </div>
            </div>
            </SectionCard>
              ),
            });
            sections.push({
              id: "distribuicao-media",
              title: tr("dashboard.distribuicao_media"),
              defaultLayout: { x: 7, y: 10, w: 5, h: 11 },
              node: (
            <SectionCard title={tr("dashboard.distribuicao_media")} description={tr("dashboard.peso_de_cada_parcela_no_periodo_filtra")}>
              <div className="donut-layout flex h-full min-h-[260px] min-w-0 items-center">
                <div ref={donutFitRef} className="donut-disc relative shrink-0" style={{ width: donutSize || undefined, height: donutSize || undefined, minWidth: donutSize ? undefined : 180, minHeight: donutSize ? undefined : 180 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={model.perParcel.filter((p) => p.total > 0 && !legend.isHidden("donut", p.parcel.name)).map((p) => ({
                          name: p.parcel.name,
                          value: p.total,
                          color: p.parcel.color,
                        }))}
                        dataKey="value"
                        nameKey="name"
                        startAngle={90}
                        endAngle={-270}
                        innerRadius="60%"
                        outerRadius="96%"
                        paddingAngle={model.perParcel.filter((p) => p.total > 0 && !legend.isHidden("donut", p.parcel.name)).length > 1 ? 2 : 0}
                        stroke="hsl(var(--card))"
                        strokeWidth={2}
                        onMouseEnter={(d: { name?: string }) => setHotParcel(d.name ?? null)}
                        onMouseLeave={() => setHotParcel(null)}
                        onClick={(d: { name?: string }) => { if (d.name) legend.toggle("donut", d.name, model.perParcel.filter((x) => x.total > 0).map((x) => x.parcel.name)); }}
                      >
                        {model.perParcel
                          .filter((p) => p.total > 0 && !legend.isHidden("donut", p.parcel.name))
                          .map((p) => (
                            <Cell key={p.parcel.id} fill={p.parcel.color} fillOpacity={hotParcel && hotParcel !== p.parcel.name ? 0.3 : 1} style={{ transition: "fill-opacity .15s" }} />
                          ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  {/* no centro: quanto as parcelas visíveis somam por mês, em média */}
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" data-testid="donut-center">
                    {(() => {
                      const vis = model.perParcel.filter((p) => p.total > 0 && !legend.isHidden("donut", p.parcel.name));
                      const hot = vis.find((p) => p.parcel.name === hotParcel);
                      const sum = vis.reduce((a, p) => a + p.total, 0);
                      return (
                        <>
                          {hot && <span className="max-w-[70%] truncate text-xs text-muted-foreground">{hot.parcel.name}</span>}
                          <span className="tnum text-base font-semibold leading-tight sm:text-lg">{fmtEur(hot ? hot.avg : vis.reduce((a, p) => a + p.avg, 0))}</span>
                          <span className="text-xs text-muted-foreground">{hot ? `${fmtPct(sum > 0 ? hot.total / sum : 0)} · ${tr("dashboard.por_mes")}` : tr("dashboard.por_mes")}</span>
                        </>
                      );
                    })()}
                  </div>
                </div>
                <div className="donut-legend flex min-w-0 flex-1 flex-col justify-center space-y-2 pl-2">
                  {(() => {
                    const rows = model.perParcel.filter((p) => p.total > 0);
                    // depois de escolher parcelas, as que ficam repartem o círculo todo (soma 100 %)
                    const shares = visibleShares(rows.map((p) => ({ key: p.parcel.name, value: p.total })), (k) => legend.isHidden("donut", k));
                    return rows.map((p, _i, all) => {
                      const off = legend.isHidden("donut", p.parcel.name);
                      return (
                        <button
                          key={p.parcel.id} type="button" aria-pressed={!off} title={legend.hint("donut", p.parcel.name, all.map((x) => x.parcel.name))}
                          data-testid={`legend-${p.parcel.name}`} data-hidden={off}
                          onMouseEnter={() => !off && setHotParcel(p.parcel.name)} onMouseLeave={() => setHotParcel(null)}
                          onClick={() => legend.toggle("donut", p.parcel.name, all.map((x) => x.parcel.name))}
                          className={`flex min-h-8 w-full items-center gap-2 rounded-md px-1.5 text-left text-xs hover:bg-muted pointer-coarse:min-h-11 ${off ? "opacity-60" : ""} ${hotParcel === p.parcel.name ? "bg-muted" : ""}`}
                        >
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: off ? "transparent" : p.parcel.color, boxShadow: off ? `inset 0 0 0 1.5px ${p.parcel.color}` : undefined }} />
                          <span className="min-w-0 wrap-break-word">{p.parcel.name}</span>
                          <span className="tnum ml-auto font-medium" data-testid={`legend-pct-${p.parcel.name}`}>{shares[p.parcel.name] == null ? "—" : fmtPct(shares[p.parcel.name]!)}</span>
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            </SectionCard>
              ),
            });
            sections.push({
              id: "divisao-por-parcela",
              title: tr("dashboard.divisao_por_parcela"),
              defaultLayout: { x: 0, y: 21, w: 12, h: 11 },
              node: (
          <SectionCard
            title={tr("dashboard.divisao_por_parcela")}
            description={tr("dashboard.como_cada_mes_foi_repartido_com_o_valo")}
          >
          <div className="in-[.grid-widget]:flex in-[.grid-widget]:h-full in-[.grid-widget]:flex-col">
            <div {...dtParcels.touch} className="relative h-[320px] in-[.grid-widget]:h-auto in-[.grid-widget]:min-h-0 in-[.grid-widget]:flex-1">
              {dtParcels.box}
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={model.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} {...hlParcels.handlers}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="name" {...axisProps} {...dtParcels.axis} />
                  <YAxis {...axisProps} tickFormatter={eurAxis} width={44} />
                  <Tooltip {...dtParcels.tooltip} content={<ChartTooltip total {...dtParcels.content} />} cursor={barCursorProps} />
                  {d.parcels.map((p, i) => (
                    <Bar
                      key={p.id}
                      dataKey={`p${p.id}`}
                      name={p.name}
                      hide={legend.isHidden("divisao", p.name)}
                      stackId="a"
                      fill={p.color}
                      activeBar={false}
                      shape={hlParcels.bar(0.85)}
                      radius={i === d.parcels.length - 1 ? [3, 3, 0, 0] : undefined}
                    />
                  ))}
                  <Line
                    type="monotone"
                    dataKey="disponivel"
                    name={tr("chart.disponivel")}
                    hide={legend.isHidden("divisao", tr("chart.disponivel"))}
                    stroke="hsl(var(--foreground))"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 shrink-0">
              <LegendDots chart="divisao" filter={legend} items={[...d.parcels.map((p) => ({ name: p.name, color: p.color })), { name: tr("chart.disponivel"), color: "hsl(var(--foreground))" }]} />
            </div>
          </div>
          </SectionCard>
              ),
            });
            sections.push({
              id: "parcelas-periodo",
              title: tr("dashboard.parcelas_no_periodo"),
              defaultLayout: { x: 0, y: 32, w: 6, h: 11 },
              node: (
            <SectionCard title={tr("dashboard.parcelas_no_periodo")} description={tr("dashboard.total_media_e_tendencia_da_segunda_met")}>
              {/* os nomes ficam parados; total, média, peso e tendência deslizam quando não cabem */}
              <div className="tabela-fixa [--primeira:9.5rem]!" tabIndex={0} data-testid="parcels-period-table">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 text-left font-medium">{tr("dashboard.parcela")}</th>
                    <th className="min-w-28 py-2 text-right font-medium">{tr("dashboard.total")}</th>
                    <th className="min-w-28 py-2 text-right font-medium">{tr("dashboard.media")}</th>
                    <th className="min-w-16 py-2 text-right font-medium">{tr("dashboard.peso")}</th>
                    <th className="min-w-24 py-2 pl-2 text-right font-medium">{tr("dashboard.tendencia")}</th>
                  </tr>
                </thead>
                <tbody>
                  {model.perParcel.map((p) => (
                    <tr
                      key={p.parcel.id}
                      role="button"
                      tabIndex={0}
                      aria-label={tr("dashboard.ver_movimentos_de_name", { name: p.parcel.name })}
                      className="cursor-pointer border-b border-border/60 last:border-0 transition-colors hover:bg-muted/40 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
                      onClick={() => openParcelDrill(p.parcel)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openParcelDrill(p.parcel);
                        }
                      }}
                      data-testid={`row-parcel-drilldown-${p.parcel.id}`}
                    >
                      <td className="py-2 pr-2">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.parcel.color }} />
                          <span className="min-w-0">{p.parcel.name}</span>
                        </span>
                      </td>
                      <td className="tnum py-2 text-right font-medium">{fmtEur(p.total)}</td>
                      <td className="tnum py-2 text-right text-muted-foreground">{fmtEur(p.avg)}</td>
                      <td className="tnum py-2 text-right text-muted-foreground">{fmtPct(p.share, 0)}</td>
                      <td className="py-2 pl-2 text-right">
                        <Badge
                          variant="secondary"
                          className={
                            p.trend > 0.02
                              ? "bg-primary/15 text-primary"
                              : p.trend < -0.02
                                ? "bg-destructive/15 text-destructive"
                                : ""
                          }
                        >
                          <span className="tnum">
                            {p.trend > 0 ? "+" : ""}
                            {fmtPct(p.trend, 0)}
                          </span>
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-semibold" data-testid="parcels-period-total">
                    <td className="py-2 pr-2">{tr("dashboard.total")}</td>
                    <td className="tnum py-2 text-right">{fmtEur(model.perParcel.reduce((a, p) => a + p.total, 0))}</td>
                    <td className="tnum py-2 text-right">{fmtEur(model.perParcel.reduce((a, p) => a + p.avg, 0))}</td>
                    <td className="tnum py-2 text-right">{fmtPct(model.perParcel.reduce((a, p) => a + p.share, 0), 0)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
              </div>
            </SectionCard>
              ),
            });
            sections.push({
              id: "metas",
              title: tr("dashboard.metas"),
              defaultLayout: { x: 6, y: 32, w: 6, h: 11 },
              node: (
            <SectionCard
              title={tr("dashboard.metas")}
              description={tr("dashboard.metas_e_submetas_com_base_em_todo_o_hi")}
            >
              <GoalsCard goals={model.goals} />
            </SectionCard>
              ),
            });
            sections.push({
              id: "bruto-descontos",
              title: tr("dashboard.bruto_vs_descontos"),
              defaultLayout: { x: 0, y: 43, w: 6, h: 9 },
              node: (
            <SectionCard title={tr("dashboard.bruto_vs_descontos")} description={tr("dashboard.quanto_do_rendimento_bruto_fica_retido")}>
            <div className="in-[.grid-widget]:flex in-[.grid-widget]:h-full in-[.grid-widget]:flex-col">
              <div {...dtGross.touch} className="relative h-[240px] in-[.grid-widget]:h-auto in-[.grid-widget]:min-h-0 in-[.grid-widget]:flex-1">
                {dtGross.box}
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={model.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} {...hlGross.handlers}>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="name" {...axisProps} {...dtGross.axis} />
                    <YAxis {...axisProps} tickFormatter={eurAxis} width={44} />
                    <Tooltip {...dtGross.tooltip} content={<ChartTooltip {...dtGross.content} />} />
                    <Bar dataKey="liquido" activeBar={false} shape={hlGross.bar()} name={tr("chart.liquido")} hide={legend.isHidden("bruto", tr("chart.liquido"))} stackId="b" fill="hsl(var(--chart-1))" />
                    <Bar dataKey="descontos" activeBar={false} shape={hlGross.bar()} name={tr("chart.descontos")} hide={legend.isHidden("bruto", tr("chart.descontos"))} stackId="b" fill="hsl(var(--chart-5))" radius={[3, 3, 0, 0]} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 shrink-0">
                <LegendDots
                  chart="bruto"
                  filter={legend}
                  items={[
                    { name: tr("chart.liquido"), color: "hsl(var(--chart-1))" },
                    { name: tr("chart.descontos"), color: "hsl(var(--chart-5))" },
                  ]}
                />
              </div>
            </div>
            </SectionCard>
              ),
            });
            sections.push({
              id: "gastos-poupanca-investimento",
              title: tr("dashboard.gastos_poupanca_e_investimento"),
              defaultLayout: { x: 6, y: 43, w: 6, h: 9 },
              node: (
            <SectionCard title={tr("dashboard.gastos_poupanca_e_investimento")} description={tr("dashboard.divisao_por_tipo_de_parcela")}>
            <div className="in-[.grid-widget]:flex in-[.grid-widget]:h-full in-[.grid-widget]:flex-col">
              <div {...dtKinds.touch} className="relative h-[240px] in-[.grid-widget]:h-auto in-[.grid-widget]:min-h-0 in-[.grid-widget]:flex-1">
                {dtKinds.box}
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={model.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} {...hlKinds.handlers}>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="name" {...axisProps} {...dtKinds.axis} />
                    <YAxis {...axisProps} tickFormatter={eurAxis} width={44} />
                    <Tooltip {...dtKinds.tooltip} content={<ChartTooltip total {...dtKinds.content} />} />
                    <Bar dataKey="gastos" activeBar={false} shape={hlKinds.bar()} name={tr("chart.gastos")} hide={legend.isHidden("tipos", tr("chart.gastos"))} stackId="c" fill="hsl(var(--chart-5))" />
                    <Bar dataKey="poupanca" activeBar={false} shape={hlKinds.bar()} name={tr("chart.poupanca")} hide={legend.isHidden("tipos", tr("chart.poupanca"))} stackId="c" fill="hsl(var(--chart-2))" />
                    <Bar dataKey="investimento" activeBar={false} shape={hlKinds.bar()} name={tr("chart.investimento")} hide={legend.isHidden("tipos", tr("chart.investimento"))} stackId="c" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-col items-stretch gap-2 shrink-0">
                <LegendDots
                  chart="tipos"
                  filter={legend}
                  items={[
                    { name: tr("chart.gastos"), color: "hsl(var(--chart-5))" },
                    { name: tr("chart.poupanca"), color: "hsl(var(--chart-2))" },
                    { name: tr("chart.investimento"), color: "hsl(var(--chart-1))" },
                  ]}
                />
                <span className="text-xs text-muted-foreground tnum">
                  {tr("dashboard.reserva_meses", { n: localDecimal(model.runway.toFixed(1)) })}
                </span>
              </div>
            </div>
            </SectionCard>
              ),
            });
            sections.push({
              id: "ano-anterior",
              title: tr("dashboard.comparacao_mensal_e_anual"),
              defaultLayout: { x: 0, y: 52, w: 12, h: 16 },
              collapsedH: yoyEmpty ? 5 : undefined,
              node: (
                <SectionCard className={yoyEmpty ? "min-h-0" : undefined} title={tr("dashboard.comparacao_mensal_e_anual")} description={tr("dashboard.compara_com_um_ano_ou_com_outros_meses")}>
                  <YearOverYearCard d={d} />
                </SectionCard>
              ),
            });
            sections.push({
              id: "proximos-pagamentos",
              title: tr("calendario.proximos"),
              defaultLayout: { x: 0, y: 68, w: 12, h: 8 },
              node: (
                <SectionCard title={tr("calendario.proximos")} description={tr("calendario.proximos_desc")}>
                  <ProximosPagamentos />
                </SectionCard>
              ),
            });
            return (
              <EditableSectionGrid
                pageKey="painel"
                sections={sections.filter((sec) => !(sec.id === "metas" || sec.id === "parcelas-periodo") || features.parcelas).filter((sec) => sec.id !== "divisao-por-parcela" || features.divisao)}
                savedLayout={pageLayout.savedLayout}
                isSaving={pageLayout.isSaving}
                onSave={pageLayout.onSave}
              />
            );
          })()}
        </div>
      )}
    </AppShell>
  );
}
