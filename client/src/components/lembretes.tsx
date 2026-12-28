import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { tr } from "@/i18n/core";
import { useAppState, useDerived } from "@/lib/app";
import type { Aviso } from "@/components/avisos";
import { useFeatures } from "@/lib/features";
import { setPendingDividirTab, type DividirTab } from "@/lib/dividir-tab";
import { fmtEur, monthLabelOf } from "@shared/calc";
import { lembretes, type FixaPendente, type Lembrete } from "@shared/lembretes";
import { parseUiMode } from "@shared/ui-mode";

/** Os lembretes do Início; cada um liga-se e desliga-se em Definições › Funcionalidades. */
export function useLembretes(): Aviso[] {
  const { data } = useAppState();
  const d = useDerived(data);
  const features = useFeatures();
  const [, navigate] = useLocation();
  // a ferramenta «Recorrências e reservas», onde se confirma, só existe no modo Detalhado
  const comFixas = features.lembreteFixas && !!data && parseUiMode(data.settings.uiMode) === "detalhado";
  const pend = useQuery<(FixaPendente & { rec: { name: string; value: number } })[]>({ queryKey: ["/api/recurring/pending"], enabled: comFixas });
  if (!data || !d) return [];

  const avisos = lembretes({
    hoje: new Date().toLocaleDateString("sv-SE"),
    meses: d.allComputed.map((c) => ({ id: c.month.id, year: c.month.year, month: c.month.month, closed: c.month.status === "fechado", available: c.available, remaining: c.remaining })),
    fixas: (pend.data ?? []) as FixaPendente[],
    antecedencia: data.settings.reminderDays,
    ligados: { distribuir: features.lembreteDistribuir && features.divisao, fechar: features.lembreteFechar && features.divisao, fixas: comFixas },
  }).slice(0, 4);

  const abrir = (monthId: number | null, tab: DividirTab) => { setPendingDividirTab(tab); navigate(monthId ? `/divisao/${monthId}` : "/divisao"); };
  const nomeMes = (id: number) => { const m = d.allComputed.find((c) => c.month.id === id)!.month; return `${monthLabelOf(m)} ${m.year}`; };
  const texto = (a: Lembrete) =>
    a.tipo === "distribuir" ? tr("lembretes.distribuir", { valor: fmtEur(a.value), mes: nomeMes(a.monthId) })
    : a.tipo === "fechar" ? (a.dias > 0 ? tr("lembretes.fechar_em", { mes: nomeMes(a.monthId), dias: a.dias }) : tr("lembretes.fechar", { mes: nomeMes(a.monthId) }))
    : a.dias === 0 ? tr("lembretes.fixa_hoje", { nome: a.name, valor: fmtEur(a.value) }) : tr("lembretes.fixa", { nome: a.name, valor: fmtEur(a.value), dias: a.dias });

  return avisos.map((a) => ({
    // a chave leva o que o aviso diz: fechado, só volta quando isso muda
    key: a.tipo === "fixa" ? `fixa:${a.key}` : a.tipo === "distribuir" ? `distribuir:${a.monthId}:${a.value.toFixed(2)}` : `fechar:${a.monthId}:${a.dias > 0 ? "antes" : "agora"}`,
    testId: `lembrete-${a.tipo}`,
    tom: "aviso",
    texto: texto(a),
    acao: {
      rotulo: a.tipo === "distribuir" ? tr("lembretes.distribuir_agora") : a.tipo === "fechar" ? tr("lembretes.ver_fecho") : tr("lembretes.confirmar"),
      fazer: () => (a.tipo === "distribuir" ? abrir(a.monthId, "divisao") : a.tipo === "fechar" ? abrir(a.monthId, "fecho") : abrir(null, "recorrencias")),
    },
  }));
}
