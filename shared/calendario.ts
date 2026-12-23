/** Pagamentos fixos de um mês (despesas recorrentes), para o calendário e o cartão «Próximos pagamentos». */
import { occurrencesIn, type Rec } from "./evo08";

export type Pagamento = { key: string; date: string; day: number; name: string; value: number; status: "pago" | "por_confirmar" | "previsto" };

export function pagamentosDoMes(input: {
  recs: Rec[];
  year: number;
  month: number;
  /** chave da ocorrência → valor do movimento já registado */
  pagos: Map<string, number>;
  /** chaves que o servidor considera pendentes de confirmação */
  pendentes: Set<string>;
  /** o mês existe e está aberto: só aí o servidor sabe quais foram ignoradas */
  mesAberto: boolean;
  today: string;
}): Pagamento[] {
  const out: Pagamento[] = [];
  for (const r of input.recs) {
    const curta = r.frequency === "dia" || r.frequency === "semana";
    for (const o of occurrencesIn(r, input.year, input.month)) {
      const pago = input.pagos.get(o.key);
      const pendente = input.pendentes.has(o.key);
      // fora das pendentes e sem movimento, num mês aberto, é uma ocorrência ignorada (nas diárias e semanais, só as passadas)
      if (pago === undefined && !pendente && input.mesAberto && (!curta || o.date <= input.today)) continue;
      // um mês fechado mostra só o que foi registado
      if (pago === undefined && !input.mesAberto && o.date < input.today) continue;
      out.push({ key: o.key, date: o.date, day: Number(o.date.slice(8, 10)), name: r.name, value: pago ?? r.value, status: pago !== undefined ? "pago" : pendente ? "por_confirmar" : "previsto" });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}
