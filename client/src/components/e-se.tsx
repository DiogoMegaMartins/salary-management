import { Target } from "lucide-react";
import { ToolSummary } from "@/components/tool-summary";
import { cn } from "@/lib/utils";
import { SEG_TRACK, segButton } from "@/components/ui/segmented";
import { useState } from "react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { goalCtx } from "@/components/goal-panel";
import { Simulator } from "@/pages/closing";
import { useAppState, useDerived } from "@/lib/app";
import { fmtEur, goalBreakdown, monthKeyOf } from "@shared/calc";
import { eSe } from "@shared/ese";

/** «Simulador de metas» com duas vistas: o simulador por meta e o «E se…». */
export function SimuladorComESe({ monthId }: { monthId: number }) {
  const [vista, setVista] = useState<"metas" | "ese">("metas");
  return (
    <div className="space-y-4">
      <SimuladorSummary monthId={monthId} />
      <div className={cn(SEG_TRACK, "flex-wrap")}>
        {(["metas", "ese"] as const).map((v) => (
          <button key={v} type="button" className={segButton(vista === v)} aria-pressed={vista === v} onClick={() => setVista(v)} data-testid={`simulador-vista-${v}`}>{tr(`ese.vista_${v}`)}</button>
        ))}
      </div>
      {vista === "metas" ? <Simulator /> : <ESe monthId={monthId} />}
    </div>
  );
}

function SimuladorSummary({ monthId }: { monthId: number }) {
  const { data } = useAppState();
  const d = useDerived(data);
  if (!data || !d) return null;
  const mes = d.allComputed.find((x) => x.month.id === monthId);
  const metas = d.allParcels.filter((p) => !p.archived && (p.targetAmount ?? 0) > 0).map((p) => {
    const monthly = d.allComputed.map((x) => ({ key: monthKeyOf(x.month.year, x.month.month), amount: x.byParcel[p.id] ?? 0 }));
    const current = goalBreakdown(goalCtx(data, p, monthly), p.id).total;
    return { current, missing: Math.max(0, (p.targetAmount ?? 0) - current), monthly: mes?.byParcel[p.id] ?? 0 };
  });
  const sum = (k: "current" | "missing" | "monthly") => fmtEur(metas.reduce((a, m) => a + m[k], 0));
  return (
    <ToolSummary
      icon={Target}
      title={tr("division.simulador_de_metas")}
      label={tr("tool.ja_tens_metas")}
      value={sum("current")}
      stats={[{ label: tr("tool.falta_metas"), value: sum("missing") }, { label: tr("tool.por_mes"), value: sum("monthly") }, { label: tr("tool.metas"), value: String(metas.length) }]}
    />
  );
}

const textoMeses = (n: number | null) => (n === null ? tr("ese.nunca") : tr("ese.meses", { n }));

function ESe({ monthId }: { monthId: number }) {
  const { data } = useAppState();
  const d = useDerived(data);
  const [aumento, setAumento] = useState(0);
  const [despesa, setDespesa] = useState(0);
  const mes = d?.allComputed.find((x) => x.month.id === monthId);
  if (!data || !d || !mes) return null;

  const metas = d.allParcels.filter((p) => !p.archived && (p.targetAmount ?? 0) > 0).map((p) => {
    const monthly = d.allComputed.map((x) => ({ key: monthKeyOf(x.month.year, x.month.month), amount: x.byParcel[p.id] ?? 0 }));
    return { id: p.id, name: p.name, target: p.targetAmount ?? 0, current: goalBreakdown(goalCtx(data, p, monthly), p.id).total, monthly: mes.byParcel[p.id] ?? 0 };
  });
  const r = eSe({ net: mes.net, sobra: mes.remaining, metas, aumento, despesa });
  const cursor = (id: string, label: string, valor: number, mostra: string, max: number, passo: number, muda: (v: number) => void) => (
    <div className="space-y-1">
      <div className="flex justify-between gap-3 text-sm"><label htmlFor={id}>{label}</label><span className="tnum font-semibold">{mostra}</span></div>
      <input id={id} type="range" min={0} max={max} step={passo} value={valor} onChange={(e) => muda(Number(e.target.value))} className="w-full accent-primary" data-testid={id} />
    </div>
  );

  return (
    <div className="space-y-4" data-testid="ese">
      <p className="text-xs text-muted-foreground">{tr("ese.nota")}</p>
      <section className="space-y-3 rounded-2xl border border-card-border bg-card p-4">
        {cursor("ese-aumento", tr("ese.aumento"), aumento, `${aumento}%`, 15, 1, setAumento)}
        {cursor("ese-despesa", tr("ese.despesa"), despesa, fmtEur(despesa), 300, 10, setDespesa)}
        <Button size="sm" variant="outline" onClick={() => { setAumento(0); setDespesa(0); }} data-testid="ese-repor">{tr("ese.repor")}</Button>
      </section>
      <section className="rounded-2xl border border-card-border bg-card p-4" data-testid="ese-sobra">
        <p className="text-sm">{tr("ese.sobra", { valor: fmtEur(r.sobra), hoje: fmtEur(mes.remaining) })}</p>
      </section>
      {r.metas.length === 0 ? (
        <p className="text-sm text-muted-foreground">{tr("closing.define_uma_meta_em_parcelas_e_metas_pa")}</p>
      ) : (
        <ul className="space-y-2">
          {r.metas.map((m) => (
            <li key={m.id} className="rounded-xl border border-card-border bg-card p-3 text-sm" data-testid={`ese-meta-${m.id}`}>
              <div className="flex flex-wrap justify-between gap-x-3"><span className="font-medium">{m.name}</span><span className="tnum text-muted-foreground">{tr("ese.de", { tem: fmtEur(m.current), alvo: fmtEur(m.target) })}</span></div>
              <div className="flex flex-wrap justify-between gap-x-3"><span className="text-muted-foreground">{tr("ese.hoje", { meses: textoMeses(m.hoje) })}</span><span className="font-semibold">{tr("ese.simulado", { meses: textoMeses(m.simulado) })}</span></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
