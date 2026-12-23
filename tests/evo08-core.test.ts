import { test } from "node:test";
import assert from "node:assert/strict";
import { sumEuros, round2, executionOfMonth, checkConsistency, monthRemainder, NOTA_REFORCO, nextMonthKey, pendingOccurrences, suggestedContribution, occurrenceDates, occurrencesIn, monthsLeft, simulateGoal, parseAmount, parseDatePT, parseCsv, validateCsvRows, fingerprint, daysInMonth } from "../shared/evo08";
import { goalBreakdown, monthKeyOf } from "../shared/calc";

test("precisão: somas em cêntimos evitam deriva de vírgula flutuante", () => {
  assert.equal(0.1 + 0.2 === 0.3, false);
  assert.equal(sumEuros([0.1, 0.2]), 0.3);
  assert.equal(round2(1.005), 1.01);
  assert.equal(sumEuros(Array(10).fill(0.1)), 1);
});

const tx = (o: any) => ({ id: 1, monthId: 1, date: "2026-03-05", type: "expense", value: 10, parcelId: 1, targetParcelId: null, category: "x", ...o });

test("planeado/alocado/executado: transferências e aportes não são despesas", () => {
  const al = [{ id: 1, monthId: 1, parcelId: 1, mode: "fixo", value: 500 }, { id: 2, monthId: 1, parcelId: 2, mode: "fixo", value: 300 }];
  const v = executionOfMonth(1000, al, [tx({ value: 120 }), tx({ id: 2, type: "transfer", value: 200, parcelId: 1, targetParcelId: 2 }), tx({ id: 3, type: "contribution", value: 50, parcelId: 2 })], new Set([1]));
  assert.equal(v.planeado, 800);
  assert.equal(v.executado, 120);
  assert.equal(v.transferenciasInternas, 200);
  assert.equal(v.alocado, 850);
  assert.equal(v.porExecutar, 380); // 500 - 120, só parcela de gastos
});

test("por executar nunca é negativo (despesa acima do planeado)", () => {
  const v = executionOfMonth(1000, [{ id: 1, monthId: 1, parcelId: 1, mode: "fixo", value: 100 }], [tx({ value: 250 })], new Set([1]));
  assert.equal(v.porExecutar, 0);
});

const base: any = { months: [{ id: 1, year: 2026, month: 3 }], parcels: [{ id: 1, name: "A" }, { id: 2, name: "B" }], allocations: [], transactions: [], allocationPlatforms: [], allocationAssets: [], platforms: [{ id: 1 }], subgoals: [], goalEntries: [], availableByMonth: { 1: 1000 } };
const codes = (d: any) => checkConsistency(d).map((i) => `${i.severity}:${i.code}`);

test("verificação: distribuição acima do disponível e percentagens inválidas são erros", () => {
  const c = codes({ ...base, allocations: [{ id: 1, monthId: 1, parcelId: 1, mode: "fixo", value: 800 }, { id: 2, monthId: 1, parcelId: 2, mode: "fixo", value: 300 }] });
  assert.ok(c.includes("erro:dist_excede"));
  const p = codes({ ...base, allocations: [{ id: 1, monthId: 1, parcelId: 1, mode: "percentagem", value: 70 }, { id: 2, monthId: 1, parcelId: 2, mode: "percentagem", value: 40 }] });
  assert.ok(p.includes("erro:pct_excede"));
  assert.ok(codes({ ...base, allocations: [{ id: 1, monthId: 1, parcelId: 1, mode: "percentagem", value: 150 }] }).includes("erro:pct_invalida"));
});

test("verificação: por distribuir e duplicados são avisos; referências inválidas são erros", () => {
  const c = codes({ ...base, allocations: [{ id: 1, monthId: 1, parcelId: 1, mode: "fixo", value: 400 }], transactions: [tx({}), tx({ id: 2 }), tx({ id: 3, parcelId: 99, date: "2026-03-06" })] });
  assert.ok(c.includes("aviso:por_distribuir"));
  assert.ok(c.includes("aviso:duplicado"));
  assert.ok(c.includes("erro:ref_parcela"));
  assert.deepEqual(codes({ ...base, allocations: [{ id: 1, monthId: 1, parcelId: 1, mode: "fixo", value: 1000 }] }), []);
});

test("verificação não altera os dados recebidos", () => {
  const d = { ...base, allocations: [{ id: 1, monthId: 1, parcelId: 1, mode: "fixo", value: 5000 }] };
  const snap = JSON.stringify(d);
  checkConsistency(d);
  assert.equal(JSON.stringify(d), snap);
});

test("restante do mês: transporte recebido não conta como rendimento", () => {
  const r = monthRemainder(1000, 200, 700, [tx({ value: 100 })]);
  assert.equal(r, 400); // 1000 + 200 - 100 - 700
  assert.equal(monthRemainder(1000, 0, 700, [tx({ value: 100 })]), 200);
});

test("transporte entre meses passa de dezembro para janeiro do ano seguinte", () => {
  assert.deepEqual(nextMonthKey(2026, 12), { year: 2027, month: 1 });
  assert.deepEqual(nextMonthKey(2026, 5), { year: 2026, month: 6 });
});

const rec = { id: 7, name: "Renda", value: 400, category: "Casa", parcelId: 1, dayOfMonth: 31, startMonth: "2026-01", endMonth: "2026-12", active: true };

test("recorrências: dia 31 ajusta-se a meses curtos e a anos bissextos", () => {
  assert.equal(occurrencesIn(rec, 2026, 2)[0].date, "2026-02-28");
  assert.equal(occurrencesIn({ ...rec, startMonth: "2024-01", endMonth: null }, 2024, 2)[0].date, "2024-02-29");
  assert.equal(occurrencesIn(rec, 2026, 4)[0].date, "2026-04-30");
  assert.equal(occurrencesIn(rec, 2027, 1).length, 0); // depois do fim
  assert.equal(occurrencesIn(rec, 2025, 12).length, 0); // antes do início
  assert.equal(daysInMonth(2026, 2), 28);
});

test("recorrências: ocorrência confirmada ou ignorada não volta a ficar pendente", () => {
  const months = [{ year: 2026, month: 2 }, { year: 2026, month: 3 }, { year: 2026, month: 4 }];
  assert.equal(pendingOccurrences([rec], months, new Set(), new Set()).length, 3);
  const p = pendingOccurrences([rec], months, new Set(["7:2026-02"]), new Set(["7:2026-04"]));
  assert.deepEqual(p.map((x) => x.key), ["7:2026-03"]);
});

test("recorrências: por dia, semana, mês (a cada N) e ano, com fim", () => {
  const base = { id: 9, name: "X", value: 5, category: "", parcelId: null, dayOfMonth: 10, startMonth: "2026-12", endMonth: null, active: true, startDate: "2026-12-10" };
  // diária: de 10 a 14 de dezembro, uma por dia; a chave leva o dia
  const dia = { ...base, frequency: "dia", intervalN: 1 };
  assert.equal(occurrenceDates(dia, "2026-12").length, 22);
  assert.equal(occurrencesIn(dia, 2026, 12)[0].key, "9:2026-12-10");
  assert.equal(occurrenceDates({ ...dia, intervalN: 3 }, "2026-12")[1], "2026-12-13");
  // semanal: 10 dez 2026 é quinta (3); com quinta e domingo (6), semana sim, semana não
  const sem = { ...base, frequency: "semana", weekdays: "3,6", intervalN: 2 };
  assert.deepEqual(occurrenceDates(sem, "2026-12"), ["2026-12-10", "2026-12-13", "2026-12-24", "2026-12-27"]);
  assert.deepEqual(occurrenceDates({ ...base, frequency: "semana", intervalN: 1 }, "2026-12").slice(0, 2), ["2026-12-10", "2026-12-17"]); // sem dias: o da data de início
  // mensal a cada 2 meses, dia 31 ajustado
  const mes = { ...base, frequency: "mes", intervalN: 2, dayOfMonth: 31, startDate: "2026-12-31" };
  assert.deepEqual(occurrenceDates(mes, "2027-04"), ["2026-12-31", "2027-02-28", "2027-04-30"]);
  // anual: só no mês e dia de início; chave AAAA-MM
  const ano = { ...base, frequency: "ano", intervalN: 1 };
  assert.deepEqual(occurrenceDates(ano, "2028-12"), ["2026-12-10", "2027-12-10", "2028-12-10"]);
  assert.equal(occurrencesIn(ano, 2027, 12)[0].key, "9:2027-12");
  assert.equal(occurrencesIn(ano, 2027, 11).length, 0);
  // fim: após 3 vezes e por data
  assert.equal(occurrenceDates({ ...dia, endAfter: 3 }, "2027-12").length, 3);
  assert.equal(occurrenceDates({ ...mes, endMonth: "2027-02" }, "2027-12").length, 2);
  // pendentes diárias não passam de «hoje»
  assert.equal(pendingOccurrences([dia], [{ year: 2026, month: 12 }], new Set(), new Set(), "2026-12-12").length, 3);
});

test("reservas: sugestão considera o já reservado e o prazo restante", () => {
  assert.equal(monthsLeft("2026-12", "2026-07"), 6);
  const s = suggestedContribution({ target: 600, reserved: 150, dueMonth: "2026-12", status: "ativa" }, "2026-07");
  assert.equal(s.missing, 450);
  assert.equal(s.perMonth, 75);
  const o = suggestedContribution({ target: 600, reserved: 100, dueMonth: "2026-01", status: "ativa" }, "2026-07");
  assert.equal(o.overdue, true);
  assert.equal(suggestedContribution({ target: 100, reserved: 100, dueMonth: "2026-12", status: "ativa" }, "2026-07").perMonth, 0);
  assert.equal(suggestedContribution({ target: 100, reserved: 0, dueMonth: "2026-09", status: "ativa" }, "2026-07").perMonth, 33.34); // arredonda para cima ao cêntimo
});

test("simulador: contribuição, reforço, pausa e prazo, sem rentabilidade", () => {
  const a = simulateGoal({ current: 0, target: 1000, monthlyContribution: 100 });
  assert.equal(a.monthsToReach, 10);
  const b = simulateGoal({ current: 0, target: 1000, monthlyContribution: 100, extra: [{ atMonth: 2, amount: 300 }] });
  assert.equal(b.monthsToReach, 7);
  const c = simulateGoal({ current: 0, target: 1000, monthlyContribution: 100, pause: { from: 3, months: 2 } });
  assert.equal(c.monthsToReach, 12);
  const d = simulateGoal({ current: 200, target: 1000, monthlyContribution: 50, deadlineMonths: 6 });
  assert.equal(d.finalAtDeadline, 500);
  assert.equal(d.shortfallAtDeadline, 500);
  assert.equal(d.requiredMonthly, 133.34); // ceil(80000/6) cêntimos
  assert.ok(d.reason);
  assert.ok(d.assumptions.some((x) => /rentabilidade/.test(x)));
});

test("simulador: meta inatingível sem contribuição; já atingida; não altera entrada", () => {
  const e = simulateGoal({ current: 0, target: 100, monthlyContribution: 0 });
  assert.equal(e.reachable, false);
  assert.ok(e.reason);
  assert.equal(simulateGoal({ current: 100, target: 100, monthlyContribution: 0 }).monthsToReach, 0);
  const input = { current: 5, target: 50, monthlyContribution: 5 };
  const snap = JSON.stringify(input);
  simulateGoal(input);
  assert.equal(JSON.stringify(input), snap);
});

test("CSV: montantes em formato PT e internacional", () => {
  assert.equal(parseAmount("1.234,56"), 1234.56);
  assert.equal(parseAmount("-12,50 €"), -12.5);
  assert.equal(parseAmount("1234.56"), 1234.56);
  assert.equal(parseAmount("1,234.56"), 1234.56);
  assert.equal(parseAmount("(45,00)"), -45);
  assert.equal(parseAmount("12,5"), 12.5);
  assert.equal(parseAmount("abc"), null);
  assert.equal(parseAmount(""), null);
});

test("CSV: datas PT e ISO, com validação de dias", () => {
  assert.equal(parseDatePT("05/03/2026"), "2026-03-05");
  assert.equal(parseDatePT("2026-03-05"), "2026-03-05");
  assert.equal(parseDatePT("5-3-2026"), "2026-03-05");
  assert.equal(parseDatePT("31/02/2026"), null);
  assert.equal(parseDatePT("29/02/2024"), "2024-02-29");
  assert.equal(parseDatePT("29/02/2026"), null);
  assert.equal(parseDatePT("xx"), null);
});

test("CSV: separador ; com aspas, BOM e linhas vazias", () => {
  const { delimiter, rows } = parseCsv('\uFEFFData;Montante;Nota\n05/03/2026;-12,50;"Café; bolo"\n\n06/03/2026;-3,00;"diz ""olá"""\n');
  assert.equal(delimiter, ";");
  assert.equal(rows.length, 3);
  assert.equal(rows[1][2], "Café; bolo");
  assert.equal(rows[2][2], 'diz "olá"');
});

test("CSV: erros por linha e duplicados (no ficheiro e existentes)", () => {
  const { rows } = parseCsv("Data;Montante;Categoria\n05/03/2026;-10,00;Café\n05/03/2026;-10,00;Café\n99/99/2026;-5;X\n06/03/2026;abc;X\n07/03/2026;20,00;X\n08/03/2026;-7,00;Mercado");
  const r = validateCsvRows(rows, { date: 0, amount: 1, category: 2 }, [{ date: "2026-03-08", value: 7, category: "Mercado" }], { hasHeader: true });
  assert.equal(r[0].ok, true);
  assert.equal(r[1].duplicate, "ficheiro");
  assert.equal(r[2].ok, false);
  assert.match(r[2].errors[0], /Data inválida/);
  assert.match(r[3].errors[0], /Montante inválido/);
  assert.equal(r[4].ok, false); // positivo
  assert.equal(r[5].duplicate, "existente");
  assert.equal(r[2].line, 4);
});

test("impressão digital: igual para o mesmo conteúdo, diferente para outro", () => {
  assert.equal(fingerprint("a;b\n1;2"), fingerprint("a;b\r\n1;2\n"));
  assert.notEqual(fingerprint("a;b\n1;2"), fingerprint("a;b\n1;3"));
});

test("sem dupla contagem: saldo inicial, ajustes (+/-) e submetas somam uma só vez", () => {
  const mk = (entries: any[]) => ({ monthly: [{ key: monthKeyOf(2026, 1), amount: 100 }, { key: monthKeyOf(2026, 2), amount: 100 }], entries, subgoals: [{ id: 1, parcelId: 1, name: "S", currency: "EUR", target: null }], links: [], rates: [], transactions: [], refCurrency: "EUR" } as any);
  const adj = (id: number, amount: number, subgoalId: number | null) => ({ id, parcelId: 1, subgoalId, kind: "ajuste", amount, date: "2026-02-01" });
  assert.equal(goalBreakdown(mk([adj(1, -30, null), adj(2, 50, 1)]), 1).total, 220); // 200 - 30 + 50
  // com saldo inicial em fevereiro: janeiro (já incluído) não volta a contar
  const open = { id: 9, parcelId: 1, subgoalId: null, kind: "inicial", amount: 500, date: "2026-02-01" };
  assert.equal(goalBreakdown(mk([open, adj(1, 20, null)]), 1).total, 620); // 500 + 100 (fev) + 20
});

import { composeTotal } from "../shared/evo08";
test("composição: as linhas somam o acumulado (check = 0) e o fluxo do período é separado", () => {
  const ctx: any = { monthly: [{ key: monthKeyOf(2026, 1), amount: 100.1 }, { key: monthKeyOf(2026, 2), amount: 100.2 }], entries: [{ id: 1, parcelId: 1, subgoalId: null, kind: "inicial", amount: 500.05, date: "2026-01-01" }, { id: 2, parcelId: 1, subgoalId: null, kind: "ajuste", amount: -20.15, date: "2026-02-10" }, { id: 3, parcelId: 1, subgoalId: 1, kind: "ajuste", amount: 40, date: "2026-02-10" }], subgoals: [{ id: 1, parcelId: 1, name: "Viagem", currency: "EUR", target: null }], links: [], rates: [], transactions: [], refCurrency: "EUR" };
  const b = goalBreakdown(ctx, 1);
  const c = composeTotal(b, [{ label: "01/2026", amount: 100.1 }, { label: "02/2026", amount: 100.2 }], new Set(["02/2026"]), ctx.entries);
  assert.equal(c.check, 0);
  assert.equal(c.accumulated, 720.2); // 500,05 + 100,10 + 100,20 - 20,15 + 40
  assert.equal(c.periodFlow, 100.2); // movimentos do período != acumulado
  assert.ok(c.lines.some((l) => l.kind === "submetas" && l.amount === 40));
  assert.ok(c.lines.find((l) => l.kind === "ajustes")!.sources.length === 1);
});

test("composição: a linha «movimentos» só lista os movimentos que soma (sem os anteriores ao saldo inicial nem a parte das submetas)", () => {
  const ctx: any = {
    monthly: [{ key: monthKeyOf(2026, 3), amount: 100 }],
    entries: [{ id: 1, parcelId: 1, subgoalId: null, kind: "inicial", amount: 1000, date: "2026-03-01" }],
    subgoals: [{ id: 1, parcelId: 1, name: "Viagem", currency: "EUR", target: null }],
    links: [{ transactionId: 3, subgoalId: 1, amount: 60 }],
    rates: [],
    transactions: [
      { id: 1, parcelId: 1, type: "contribution", date: "2026-02-10", value: 500, note: "antigo" }, // já no saldo inicial
      { id: 2, parcelId: 1, type: "contribution", date: "2026-03-05", value: 200, note: "novo" },
      { id: 3, parcelId: 1, type: "contribution", date: "2026-03-20", value: 100, note: "viagem" }, // 60 vão para a submeta
    ],
    refCurrency: "EUR",
  };
  const b = goalBreakdown(ctx, 1);
  const c = composeTotal(b, [{ label: "03/2026", amount: 100 }], new Set(["03/2026"]), ctx.entries);
  assert.equal(c.check, 0);
  assert.equal(c.accumulated, 1400); // 1000 + 100 + 200 + 100 (40 por distribuir + 60 na submeta)
  const mov = c.lines.find((l) => l.kind === "movimentos")!;
  assert.equal(mov.amount, 240);
  assert.deepEqual(mov.sources.map((s) => s.amount), [200, 40]);
  assert.equal(mov.sources.reduce((a, s) => a + s.amount, 0), mov.amount);
});

test("CSV: duas compras iguais no mesmo dia com descrições diferentes não são duplicadas", async () => {
  const { validateCsvRows } = await import("../shared/evo08");
  const rows = [["data", "valor", "nota"], ["2026-03-01", "-5,00", "Café"], ["2026-03-01", "-5,00", "Pastel"], ["2026-03-01", "-5,00", "café"]];
  const r = validateCsvRows(rows, { date: 0, amount: 1, note: 2 }, [], { hasHeader: true });
  assert.equal(r[0].duplicate, undefined);
  assert.equal(r[1].duplicate, undefined);
  assert.equal(r[2].duplicate, "ficheiro");
  const ex = validateCsvRows(rows.slice(0, 2), { date: 0, amount: 1, note: 2 }, [{ date: "2026-03-01", value: 5, category: "", note: "Café" }], { hasHeader: true });
  assert.equal(ex[0].duplicate, "existente");
});

test("verificação de dados: percentagens de parcelas fora do mês não contam para os 100 %", () => {
  const d = { ...base, parcels: [{ id: 1, name: "A" }, { id: 2, name: "B" }, { id: 3, name: "C" }], allocations: [
    { id: 1, monthId: 1, parcelId: 1, mode: "percentagem", value: 60 },
    { id: 2, monthId: 1, parcelId: 2, mode: "percentagem", value: 40 },
    { id: 3, monthId: 1, parcelId: 3, mode: "percentagem", value: 50, included: 0 },
  ], availableByMonth: { 1: 1000 } };
  assert.ok(!codes(d).includes("erro:pct_excede"));
});

test("restante do mês: gastar dentro do que foi distribuído não cria défice", () => {
  const planned = new Map([[1, 700], [2, 300]]);
  const gasto = tx({ value: 800, parcelId: 2 }); // 500 além dos 300 da parcela
  assert.equal(monthRemainder(1000, 0, 1000, [tx({ value: 650, parcelId: 1 })], planned), 0);
  assert.equal(monthRemainder(1000, 0, 1000, [gasto], planned), -500);
  assert.equal(monthRemainder(1200, 0, 1000, [tx({ value: 200, parcelId: 1, type: "contribution", note: NOTA_REFORCO })], planned), 0);
});
