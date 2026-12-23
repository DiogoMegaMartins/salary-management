import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Bell } from "lucide-react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { useAppState, useDerived } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import { setPendingDividirTab, type DividirTab } from "@/lib/dividir-tab";
import { fmtEur, monthLabelOf } from "@shared/calc";
import { lembretes, type FixaPendente, type Lembrete } from "@shared/lembretes";
import { parseUiMode } from "@shared/ui-mode";

/** Avisos no topo do Início; cada um liga-se e desliga-se em Definições › Funcionalidades. */
export function Lembretes() {
  const { data } = useAppState();
  const d = useDerived(data);
  const features = useFeatures();
  const [, navigate] = useLocation();
  // a ferramenta «Recorrências e reservas», onde se confirma, só existe no modo Detalhado
  const comFixas = features.lembreteFixas && !!data && parseUiMode(data.settings.uiMode) === "detalhado";
  const pend = useQuery<(FixaPendente & { rec: { name: string; value: number } })[]>({ queryKey: ["/api/recurring/pending"], enabled: comFixas });
  if (!data || !d) return null;

  const avisos = lembretes({
    hoje: new Date().toLocaleDateString("sv-SE"),
    meses: d.allComputed.map((c) => ({ id: c.month.id, year: c.month.year, month: c.month.month, closed: c.month.status === "fechado", available: c.available, remaining: c.remaining })),
    fixas: (pend.data ?? []) as FixaPendente[],
    antecedencia: data.settings.reminderDays,
    ligados: { distribuir: features.lembreteDistribuir && features.divisao, fechar: features.lembreteFechar && features.divisao, fixas: comFixas },
  }).slice(0, 4);
  if (avisos.length === 0) return null;

  const abrir = (monthId: number | null, tab: DividirTab) => { setPendingDividirTab(tab); navigate(monthId ? `/divisao/${monthId}` : "/divisao"); };
  const nomeMes = (id: number) => { const m = d.allComputed.find((c) => c.month.id === id)!.month; return `${monthLabelOf(m)} ${m.year}`; };
  const texto = (a: Lembrete) =>
    a.tipo === "distribuir" ? tr("lembretes.distribuir", { valor: fmtEur(a.value), mes: nomeMes(a.monthId) })
    : a.tipo === "fechar" ? (a.dias > 0 ? tr("lembretes.fechar_em", { mes: nomeMes(a.monthId), dias: a.dias }) : tr("lembretes.fechar", { mes: nomeMes(a.monthId) }))
    : a.dias === 0 ? tr("lembretes.fixa_hoje", { nome: a.name, valor: fmtEur(a.value) }) : tr("lembretes.fixa", { nome: a.name, valor: fmtEur(a.value), dias: a.dias });

  return (
    <ul className="mb-4 space-y-2" aria-label={tr("lembretes.titulo")} data-testid="lembretes">
      {avisos.map((a) => (
        <li key={a.tipo === "fixa" ? a.key : a.tipo} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/50 bg-warning/10 px-4 py-2.5 text-sm" data-testid={`lembrete-${a.tipo}`}>
          <span className="flex min-w-0 flex-1 basis-56 items-center gap-2"><Bell className="h-4 w-4 shrink-0" aria-hidden="true" />{texto(a)}</span>
          <Button size="sm" variant="outline" onClick={() => (a.tipo === "distribuir" ? abrir(a.monthId, "divisao") : a.tipo === "fechar" ? abrir(a.monthId, "fecho") : abrir(null, "recorrencias"))}>
            {a.tipo === "distribuir" ? tr("lembretes.distribuir_agora") : a.tipo === "fechar" ? tr("lembretes.ver_fecho") : tr("lembretes.confirmar")}
          </Button>
        </li>
      ))}
    </ul>
  );
}
