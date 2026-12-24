import { SEG_TRACK, segButton } from "@/components/ui/segmented";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { errMsg } from "@/components/catalogs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { refresh } from "@/pages/closing";
import { tr, currentLocale } from "@/i18n/core";
import { SectionCard } from "@/components/kpi";
import { useAppState } from "@/lib/app";
import { cn } from "@/lib/utils";
import { fmtEur } from "@shared/calc";
import type { Rec } from "@shared/evo08";
import { pagamentosDoMes, type Pagamento } from "@shared/calendario";

const hoje = () => new Date().toLocaleDateString("sv-SE");

/** Pagamentos fixos de um mês; sem mês indicado, o mês de hoje. */
export function usePagamentos(year: number, month: number) {
  const { data } = useAppState();
  const recs = useQuery<Rec[]>({ queryKey: ["/api/recurring"], staleTime: 0 });
  const pend = useQuery<{ key: string }[]>({ queryKey: ["/api/recurring/pending"], staleTime: 0 });
  if (!data || !recs.data || !pend.data) return null;
  return pagamentosDoMes({
    recs: recs.data, year, month, today: hoje(),
    pagos: new Map(data.transactions.filter((t) => t.occurrenceKey).map((t) => [t.occurrenceKey!, t.value])),
    pendentes: new Set(pend.data.map((p) => p.key)),
    mesAberto: data.months.some((m) => m.year === year && m.month === month && m.status !== "fechado"),
  });
}

export function ListaPagamentos({ pagamentos, vazio, onConfirm }: { pagamentos: Pagamento[]; vazio: string; onConfirm?: (key: string) => void }) {
  if (pagamentos.length === 0) return <p className="text-sm text-muted-foreground">{vazio}</p>;
  return (
    <ul className="divide-y divide-border">
      {pagamentos.map((p) => (
        <li key={p.key} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span className="min-w-0">
            <span className="block wrap-break-word font-medium">{p.name}</span>
            <span className={cn("block text-xs", p.status === "por_confirmar" ? "text-warning" : "text-muted-foreground")}>{tr("calendario.dia_estado", { dia: p.day, estado: tr(`calendario.${p.status}`) })}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="tnum font-semibold">{fmtEur(p.value)}</span>
            {onConfirm && p.status === "por_confirmar" && <Button size="sm" variant="outline" onClick={() => onConfirm(p.key)} data-testid={`calendario-confirmar-${p.key}`}>{tr("cal.confirmar")}</Button>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Calendario({ year, month }: { year: number; month: number }) {
  const pagamentos = usePagamentos(year, month);
  const [vista, setVista] = useState<"calendario" | "lista">("calendario");
  const [dia, setDia] = useState<number | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();
  const confirmar = async (key: string) => {
    try { await apiRequest("POST", "/api/recurring/confirm", { key }); refresh(qc); }
    catch (e) { toast({ title: tr("closing.nao_foi_possivel_concluir"), description: errMsg(e), variant: "destructive" }); }
  };
  if (!pagamentos) return null;

  const porSair = pagamentos.filter((p) => p.status !== "pago");
  const total = porSair.reduce((a, p) => a + p.value, 0);
  const pago = pagamentos.filter((p) => p.status === "pago").reduce((a, p) => a + p.value, 0);
  const dias = new Date(year, month, 0).getDate();
  const vazias = (new Date(year, month - 1, 1).getDay() + 6) % 7; // semana começa à segunda
  const agora = hoje();
  const diaDeHoje = agora.startsWith(`${year}-${String(month).padStart(2, "0")}`) ? Number(agora.slice(8, 10)) : null;
  const escolhido = dia ?? diaDeHoje ?? pagamentos[0]?.day ?? 1;
  const semana = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(currentLocale(), { weekday: "narrow" }));

  return (
    <div data-testid="calendario">
      <SectionCard className="h-auto min-h-0" title={tr("calendario.titulo")} description={tr("calendario.ainda_vao_sair", { valor: fmtEur(total), n: porSair.length })}>
        <div className="@container space-y-3">
          <div className="space-y-2" data-testid="calendario-resumo">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <p><span className="block text-xs text-muted-foreground">{tr("cal.falta_sair")}</span><span className="tnum text-2xl font-bold">{fmtEur(total)}</span></p>
              <p className="text-right"><span className="block text-xs text-muted-foreground">{tr("cal.ja_pago")}</span><span className="tnum font-semibold text-success">{fmtEur(pago)}</span></p>
            </div>
            <Progress value={total + pago > 0 ? (pago / (total + pago)) * 100 : 0} className="h-2" aria-label={tr("cal.ja_pago")} />
          </div>
          <div className={cn(SEG_TRACK, "flex-wrap")}>
            {(["calendario", "lista"] as const).map((v) => (
              <button key={v} type="button" className={segButton(vista === v)} aria-pressed={vista === v} onClick={() => setVista(v)} data-testid={`calendario-vista-${v}`}>{tr(`calendario.vista_${v}`)}</button>
            ))}
          </div>
          {vista === "lista" ? <ListaPagamentos pagamentos={pagamentos} vazio={tr("calendario.sem_pagamentos")} onConfirm={confirmar} /> : (
            <>
              <div className="grid grid-cols-7 gap-1">
                {semana.map((s, i) => <span key={i} className="text-center text-xs text-muted-foreground" aria-hidden="true">{s}</span>)}
                {Array.from({ length: vazias }, (_, i) => <span key={`v${i}`} />)}
                {Array.from({ length: dias }, (_, i) => i + 1).map((d) => {
                  const ps = pagamentos.filter((p) => p.day === d);
                  return (
                    <button
                      key={d} type="button" onClick={() => setDia(d)} aria-pressed={d === escolhido} data-testid={`calendario-dia-${d}`}
                      aria-label={tr("calendario.dia_n", { dia: d, n: ps.length })}
                      className={cn("flex min-h-11 min-w-0 flex-col items-start rounded-md border border-border px-1 py-0.5 text-xs hover:bg-muted/60", "@xl:min-h-16", d === diaDeHoje && "border-primary", d === escolhido && "bg-accent")}
                    >
                      <span>{d}</span>
                      <span className="flex flex-wrap gap-0.5 @xl:hidden" aria-hidden="true">{ps.slice(0, 4).map((p) => <span key={p.key} className={cn("h-1.5 w-1.5 rounded-full", p.status === "pago" ? "bg-success" : "bg-warning")} />)}</span>
                      {ps.length > 0 && <span className={cn("tnum mt-0.5 hidden w-full truncate rounded px-1 text-[11px] font-semibold @xl:block", ps.every((p) => p.status === "pago") ? "bg-success/15 text-success" : "bg-warning/15 text-warning")} aria-hidden="true">{fmtEur(ps.reduce((a, p) => a + p.value, 0), 0)}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="rounded-lg border border-border px-3 py-2" data-testid="calendario-detalhe">
                <p className="text-sm font-semibold">{tr("calendario.dia_titulo", { dia: escolhido })}</p>
                <ListaPagamentos pagamentos={pagamentos.filter((p) => p.day === escolhido)} vazio={tr("calendario.nada_neste_dia")} onConfirm={confirmar} />
              </div>
            </>
          )}
        </div>
      </SectionCard>
    </div>
  );
}

/** Os três próximos pagamentos fixos do mês de hoje, no Início. */
export function ProximosPagamentos() {
  const agora = hoje();
  const pagamentos = usePagamentos(Number(agora.slice(0, 4)), Number(agora.slice(5, 7)));
  if (!pagamentos) return null;
  return <div data-testid="proximos-pagamentos"><ListaPagamentos pagamentos={pagamentos.filter((p) => p.status !== "pago").slice(0, 3)} vazio={tr("calendario.nada_por_pagar")} /></div>;
}
