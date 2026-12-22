/** Simulador «E se…»: efeito de um aumento ou de uma despesa nova na sobra do mês e nas metas. */
export type MetaHoje = { id: number; name: string; current: number; target: number; monthly: number };

const cent = (v: number) => Math.round(v * 100) / 100;

export function eSe(input: { net: number; sobra: number; metas: MetaHoje[]; aumento: number; despesa: number }) {
  const diferenca = cent((input.net * input.aumento) / 100 - input.despesa);
  const total = input.metas.reduce((a, m) => a + Math.max(0, m.monthly), 0);
  const meses = (m: MetaHoje, porMes: number) => {
    const falta = m.target - m.current;
    if (falta <= 0) return 0;
    return porMes > 0 ? Math.ceil(cent(falta) / porMes) : null;
  };
  return {
    diferenca,
    sobra: cent(input.sobra + diferenca),
    // a diferença é distribuída pelas metas na proporção do que cada uma recebe hoje
    metas: input.metas.map((m) => {
      const parte = total > 0 ? Math.max(0, m.monthly) / total : 1 / input.metas.length;
      const porMes = cent(Math.max(0, m.monthly + diferenca * parte));
      return { ...m, porMes, hoje: meses(m, m.monthly), simulado: meses(m, porMes) };
    }),
  };
}
