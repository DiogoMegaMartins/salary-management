/** Lembretes mostrados no Início: distribuir o salário, fechar o mês e despesas fixas a vencer. */

export type MesLembrete = { id: number; year: number; month: number; closed: boolean; available: number; remaining: number };
export type FixaPendente = { key: string; date: string; name: string; value: number };

export type Lembrete =
  | { tipo: "distribuir"; monthId: number; year: number; month: number; value: number }
  | { tipo: "fechar"; monthId: number; year: number; month: number; dias: number }
  | { tipo: "fixa"; key: string; name: string; value: number; dias: number };

const DIAS_PARA_FECHAR = 4;
const diaUtc = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };

export function lembretes(input: {
  hoje: string; // AAAA-MM-DD
  meses: MesLembrete[];
  fixas: FixaPendente[];
  antecedencia: number;
  ligados: { distribuir: boolean; fechar: boolean; fixas: boolean };
}): Lembrete[] {
  const [ano, mes, dia] = input.hoje.split("-").map(Number);
  const atual = input.meses.find((m) => m.year === ano && m.month === mes && !m.closed);
  const out: Lembrete[] = [];
  if (input.ligados.distribuir && atual && atual.available > 0 && atual.remaining > 0.005) {
    out.push({ tipo: "distribuir", monthId: atual.id, year: ano, month: mes, value: atual.remaining });
  }
  if (input.ligados.fechar) {
    // o mês anterior ainda aberto conta sempre; o atual só nos últimos dias
    const anterior = input.meses.find((m) => m.year * 12 + m.month === ano * 12 + mes - 1 && !m.closed && m.available > 0);
    const dias = new Date(Date.UTC(ano, mes, 0)).getUTCDate() - dia;
    if (anterior) out.push({ tipo: "fechar", monthId: anterior.id, year: anterior.year, month: anterior.month, dias: 0 });
    else if (atual && atual.available > 0 && dias < DIAS_PARA_FECHAR) out.push({ tipo: "fechar", monthId: atual.id, year: ano, month: mes, dias });
  }
  if (input.ligados.fixas) {
    for (const f of [...input.fixas].sort((a, b) => a.date.localeCompare(b.date))) {
      const dias = Math.round((diaUtc(f.date) - diaUtc(input.hoje)) / 86400000);
      if (dias >= 0 && dias <= input.antecedencia) out.push({ tipo: "fixa", key: f.key, name: f.name, value: f.value, dias });
    }
  }
  return out;
}
