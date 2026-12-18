import { tr } from "./i18n/core";
/** Escolha e estado visual das metas no Início: a etiqueta de cada meta. */
export type PaceStatus = "sem_objetivo" | "atingida" | "sem_prazo" | "prazo_passado" | "sem_ritmo" | "no_ritmo" | "atrasada";
export type GoalLike = { id: number; status: PaceStatus | string; pct: number };

export type GoalChip = { text: string; tone: "ok" | "warn" | "bad" } | null;

/** Etiqueta curta do estado da meta; sem etiqueta quando não há objetivo ou prazo para comparar. */
export function goalChip(status: string): GoalChip {
  switch (status) {
    case "no_ritmo": return { text: tr("srv_goals_view.no_ritmo"), tone: "ok" };
    case "atingida": return { text: tr("srv_goals_view.concluida"), tone: "ok" };
    case "atrasada": return { text: "Atrasada", tone: "warn" };
    case "sem_ritmo": return { text: tr("srv_goals_view.sem_ritmo"), tone: "bad" };
    case "prazo_passado": return { text: tr("srv_goals_view.prazo_passado"), tone: "bad" };
    default: return null;
  }
}
