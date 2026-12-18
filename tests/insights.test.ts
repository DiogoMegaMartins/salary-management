// Ritmo das metas, comparação com o ano anterior e despesas fora do padrão (funções puras).
import { test } from "node:test";
import assert from "node:assert/strict";
import { goalPace, parseYearMonth, yearOverYear, compareMonthSets, categoryYearOverYear, parcelYearOverYear, spendAnomalies, expenseByCategory, categoryComparison } from "../shared/calc";

const now = { year: 2026, month: 6 };

test("goalPace: estados sem objetivo, atingida e sem prazo", () => {
  assert.equal(goalPace({ targetAmount: null, targetDate: "2027-01", accumulated: 0, pacePerMonth: 10, now }).status, "sem_objetivo");
  assert.equal(goalPace({ targetAmount: 1000, targetDate: "2027-01", accumulated: 1000, pacePerMonth: 0, now }).status, "atingida");
  const sp = goalPace({ targetAmount: 1000, targetDate: null, accumulated: 400, pacePerMonth: 100, now });
  assert.equal(sp.status, "sem_prazo");
  assert.equal(sp.monthsNeeded, 6);
  assert.equal(sp.projectedMonth, "2026-12");
});

test("goalPace: no ritmo, atrasada, sem ritmo e prazo passado", () => {
  // faltam 600; ritmo 100/mês → 6 meses; prazo 2026-12 está a 6 meses de 2026-06
  const ok = goalPace({ targetAmount: 1000, targetDate: "2026-12", accumulated: 400, pacePerMonth: 100, now });
  assert.equal(ok.status, "no_ritmo");
  assert.equal(ok.monthsToDeadline, 6);
  assert.equal(ok.requiredMonthly, 100);
  // ritmo 50/mês → 12 meses; prazo a 6 → atraso de 6
  const late = goalPace({ targetAmount: 1000, targetDate: "2026-12", accumulated: 400, pacePerMonth: 50, now });
  assert.equal(late.status, "atrasada");
  assert.equal(late.delayMonths, 6);
  assert.equal(late.projectedMonth, "2027-06");
  assert.equal(goalPace({ targetAmount: 1000, targetDate: "2026-12", accumulated: 400, pacePerMonth: 0, now }).status, "sem_ritmo");
  const past = goalPace({ targetAmount: 1000, targetDate: "2026-03", accumulated: 400, pacePerMonth: 100, now });
  assert.equal(past.status, "prazo_passado");
  assert.equal(past.monthsToDeadline, -3);
});

test("goalPace: prazo no próprio mês e datas AAAA-MM-DD", () => {
  const same = goalPace({ targetAmount: 1000, targetDate: "2026-06-30", accumulated: 950, pacePerMonth: 100, now });
  assert.equal(same.monthsToDeadline, 0);
  assert.equal(same.status, "atrasada"); // 1 mês necessário, 0 disponíveis
  assert.equal(same.requiredMonthly, 50);
  assert.deepEqual(parseYearMonth("2027-02-10"), { year: 2027, month: 2 });
  assert.equal(parseYearMonth("2027-13"), null);
  assert.equal(parseYearMonth(""), null);
});

// ---- dados sintéticos para os testes de comparação e anomalias
const mk = (id: number, year: number, month: number) => ({ id, year, month, label: `${month}/${year}` }) as any;
const comp = (net: number, gastos: number, poupanca: number, investimento: number, available: number, extra: Record<string, unknown> = {}) =>
  ({ net, gross: net * 1.25, descontos: net * 0.25, available, byKind: { gastos, poupanca, investimento }, byParcel: {}, ...extra }) as any;
const tx = (id: number, monthId: number, value: number, category: string, type = "expense") => ({ id, monthId, value, category, type }) as any;

test("yearOverYear: só compara meses com par e calcula variações", () => {
  const allMonths = [mk(1, 2025, 5), mk(2, 2025, 6), mk(3, 2026, 5), mk(4, 2026, 6), mk(5, 2026, 7)];
  const allComputed = [comp(1000, 400, 100, 100, 800), comp(1000, 500, 100, 0, 800), comp(1100, 440, 150, 50, 900), comp(1000, 500, 200, 0, 900), comp(1000, 300, 0, 0, 900)];
  const months = [allMonths[2], allMonths[3], allMonths[4]]; // jul/2026 não tem par
  const computed = [allComputed[2], allComputed[3], allComputed[4]];
  const y = yearOverYear(months, computed, allMonths, allComputed)!;
  assert.equal(y.pairs.length, 2);
  assert.equal(y.current.net, 2100);
  assert.equal(y.previous.net, 2000);
  assert.equal(Math.round(y.delta.net! * 1000) / 1000, 0.05);
  assert.equal(y.current.spent, 940);
  assert.equal(y.previous.spent, 900);
  assert.equal(y.current.saved, 400);
  assert.equal(y.previous.saved, 300);
  assert.ok(Math.abs(y.savingsRateDeltaPP - (400 / 1800 - 300 / 1600)) < 1e-9);
});

test("yearOverYear: sem par devolve null; base zero dá variação nula", () => {
  const allMonths = [mk(1, 2026, 1), mk(2, 2026, 2)];
  const allComputed = [comp(1000, 0, 0, 0, 800), comp(1000, 0, 0, 0, 800)];
  assert.equal(yearOverYear(allMonths, allComputed, allMonths, allComputed), null);
  const m2 = [mk(1, 2025, 1), mk(2, 2026, 1)];
  const c2 = [comp(0, 0, 0, 0, 0), comp(500, 100, 0, 0, 500)];
  const y = yearOverYear([m2[1]], [c2[1]], m2, c2)!;
  assert.equal(y.delta.net, null);
});

test("categoryYearOverYear: ordena pelo maior desvio e ignora tipos que não são despesa", () => {
  const months = [mk(1, 2025, 6), mk(2, 2026, 6)];
  const computed = [comp(1, 0, 0, 0, 1), comp(1, 0, 0, 0, 1)];
  const txs = [tx(1, 1, 100, "Casa"), tx(2, 2, 150, "casa "), tx(3, 1, 50, "Lazer"), tx(4, 2, 20, "Lazer"), tx(5, 2, 999, "Casa", "contribution")];
  const y = yearOverYear([months[1]], [computed[1]], months, computed)!;
  const rows = categoryYearOverYear(txs, y);
  assert.deepEqual(rows.map((r) => [r.name.toLowerCase(), r.current, r.previous, r.delta]), [["casa", 150, 100, 50], ["lazer", 20, 50, -30]]);
  assert.equal(rows[0].delta, 50);
  assert.equal(Math.round(rows[1].deltaPct! * 100), -60);
});

test("spendAnomalies: marca gasto muito acima do habitual e ignora ruído", () => {
  const months = [1, 2, 3, 4, 5].map((i) => mk(i, 2026, i));
  const base = [1, 2, 3, 4].flatMap((m) => [tx(m * 10, m, 100, "Casa"), tx(m * 10 + 1, m, 40 + (m % 2) * 4, "Lazer")]);
  const txs = [...base, tx(100, 5, 400, "Casa"), tx(101, 5, 44, "Lazer"), tx(102, 5, 15, "Café")];
  const a = spendAnomalies(txs, months, 5);
  assert.equal(a.length, 1);
  assert.equal(a[0].category, "Casa");
  assert.equal(a[0].kind, "acima_do_habitual");
  assert.equal(a[0].current, 400);
  assert.equal(a[0].mean, 100);
  assert.equal(a[0].excess, 300);
  assert.equal(a[0].baselineMonths, 4);
});

test("spendAnomalies: sem histórico suficiente não há alertas; categoria nova só acima do dobro do mínimo", () => {
  const months = [1, 2, 3, 4].map((i) => mk(i, 2026, i));
  const few = [tx(1, 1, 100, "Casa"), tx(2, 2, 100, "Casa"), tx(3, 3, 900, "Casa")];
  assert.deepEqual(spendAnomalies(few, months, 3), []); // só 2 meses anteriores
  const hist = [tx(1, 1, 10, "Casa"), tx(2, 2, 10, "Casa"), tx(3, 3, 10, "Casa")];
  const novo = spendAnomalies([...hist, tx(4, 4, 45, "Viagem"), tx(5, 4, 30, "Livros")], months, 4);
  assert.deepEqual(novo.map((x) => [x.category, x.kind]), [["Viagem", "novo"]]); // 30 < 2×20
  assert.equal(spendAnomalies(hist, months, 999).length, 0);
});

test("expenseByCategory: junta maiúsculas/minúsculas e usa 'Sem categoria'", () => {
  const m = expenseByCategory([tx(1, 1, 1.1, "Casa"), tx(2, 1, 2.2, " casa"), tx(3, 1, 5, ""), tx(4, 2, 9, "Casa")], new Set([1]));
  assert.equal(m.get("casa")!.total, 3.3);
  assert.equal(m.get("sem categoria")!.total, 5);
  assert.equal(m.size, 2);
});

test("yearOverYear: ano de referência fixo, escolha de meses e nunca com o próprio ano", () => {
  const allMonths = [mk(1, 2024, 6), mk(2, 2025, 6), mk(3, 2026, 6), mk(4, 2026, 7)];
  const allComputed = [comp(800, 300, 50, 0, 700), comp(1000, 400, 100, 0, 800), comp(1200, 500, 200, 0, 900), comp(1300, 500, 100, 0, 900)];
  const jun26 = [allMonths[2]], c26 = [allComputed[2]];
  const auto = yearOverYear(jun26, c26, allMonths, allComputed)!; // ano anterior = 2025
  assert.equal(auto.previous.net, 1000);
  const fixo = yearOverYear(jun26, c26, allMonths, allComputed, 2024)!; // comparar com 2024
  assert.equal(fixo.previous.net, 800);
  assert.equal(yearOverYear(jun26, c26, allMonths, allComputed, 2026), null); // o mês não se compara com ele próprio
  assert.equal(yearOverYear([allMonths[3]], [allComputed[3]], allMonths, allComputed, 2025), null); // jul/2025 não existe
  // vários meses escolhidos: só o que tem par entra
  const dois = yearOverYear([allMonths[2], allMonths[3]], [allComputed[2], allComputed[3]], allMonths, allComputed, 2025)!;
  assert.equal(dois.pairs.length, 1);
  assert.equal(dois.current.net, 1200);
});

test("yearOverYear: bruto, descontos, carga fiscal e meses repetidos (dois dezembros) somam-se", () => {
  const allMonths = [mk(1, 2025, 12), mk(2, 2025, 12), mk(3, 2026, 12)];
  const allComputed = [comp(400, 0, 0, 0, 400), comp(600, 0, 0, 0, 600), comp(1500, 0, 0, 0, 1500)];
  const y = yearOverYear([allMonths[2]], [allComputed[2]], allMonths, allComputed)!;
  assert.equal(y.pairs.length, 1);
  assert.equal(y.pairs[0].previous.length, 2);
  assert.equal(y.previous.net, 1000); // 400 + 600
  assert.equal(y.previous.gross, 1250);
  assert.equal(y.previous.descontos, 250);
  assert.equal(y.previous.taxRate, 0.2);
  assert.equal(y.current.taxRate, 0.2);
  assert.equal(y.taxRateDeltaPP, 0);
  assert.equal(Math.round(y.delta.gross! * 100), 50);
  assert.equal(y.delta.descontos! > 0, true);
  // os dois meses atuais com o mesmo ano e mês contam como um par e não duplicam o anterior
  const dup = yearOverYear([allMonths[0], allMonths[1]], [allComputed[0], allComputed[1]], [mk(0, 2024, 12), ...allMonths], [comp(100, 0, 0, 0, 100), ...allComputed])!;
  assert.equal(dup.pairs.length, 1);
  assert.equal(dup.previous.net, 100);
  assert.equal(dup.current.net, 1000);
});

test("parcelYearOverYear: total por parcela, ordenado pelo maior desvio, sem parcelas vazias", () => {
  const allMonths = [mk(1, 2025, 3), mk(2, 2026, 3)];
  const allComputed = [comp(1, 0, 0, 0, 1, { byParcel: { 1: 100, 2: 50, 3: 0 } }), comp(1, 0, 0, 0, 1, { byParcel: { 1: 130, 2: 20, 4: 10 } })];
  const y = yearOverYear([allMonths[1]], [allComputed[1]], allMonths, allComputed)!;
  const rows = parcelYearOverYear([{ id: 1, name: "A" }, { id: 2, name: "B" }, { id: 3, name: "C" }, { id: 4, name: "D" }], y);
  assert.deepEqual(rows.map((r) => [r.name, r.current, r.previous, r.delta]), [["A", 130, 100, 30], ["B", 20, 50, -30], ["D", 10, 0, 10]]);
  assert.equal(rows[2].deltaPct, null);
  assert.equal(Math.round(rows[0].deltaPct! * 100), 30);
});

test("compareMonthSets: meses do mesmo ano, médias quando os tamanhos diferem", () => {
  const mk = (id: number, month: number) => ({ id, year: 2026, month } as any);
  const cm = (net: number) => ({ net, gross: net, descontos: 0, available: net, byKind: { gastos: 0, poupanca: 0, investimento: 0 }, byParcel: {} } as any);
  assert.equal(compareMonthSets([], [], [mk(1, 1)], [cm(100)]), null);
  const igual = compareMonthSets([mk(2, 2)], [cm(120)], [mk(1, 1)], [cm(100)])!;
  assert.ok(Math.abs(igual.delta.net! - 0.2) < 1e-9);
  assert.equal(igual.divisor, undefined);
  const media = compareMonthSets([mk(2, 2), mk(3, 3)], [cm(100), cm(100)], [mk(1, 1)], [cm(100)])!;
  assert.equal(media.current.net, 100);
  assert.ok(Math.abs(media.delta.net!) < 1e-9);
  assert.deepEqual(media.divisor, { current: 2, previous: 1 });
});

test("categoryComparison: cada categoria contra a média dos meses anteriores, com marca de fora do padrão", () => {
  const meses = [mk(1, 2026, 1), mk(2, 2026, 2), mk(3, 2026, 3), mk(4, 2026, 4)];
  const txs = [
    tx(1, 1, 100, "Casa"), tx(2, 2, 100, "Casa"), tx(3, 3, 100, "Casa"), tx(4, 4, 105, "Casa"),
    tx(5, 1, 30, "Café"), tx(6, 2, 30, "Café"), tx(7, 3, 30, "Café"),
    tx(8, 1, 40, "Restaurantes"), tx(9, 2, 40, "Restaurantes"), tx(10, 3, 40, "Restaurantes"), tx(11, 4, 200, "Restaurantes"),
    tx(12, 4, 60, "Novidade"),
  ];
  const r = categoryComparison(txs, meses, 4);
  assert.equal(r.hasHistory, true);
  const by = Object.fromEntries(r.rows.map((x) => [x.category, x]));
  assert.equal(by["Restaurantes"].flagged, true);
  assert.equal(by["Restaurantes"].mean, 40);
  assert.equal(by["Casa"].flagged, false);
  assert.equal(by["Novidade"].novo, true);
  assert.equal(by["Café"].current, 0); // habitual 30 sem gasto este mês: aparece para comparar
  assert.equal(r.habitualTotal, 170);
  assert.deepEqual(r.rows.map((x) => x.category), ["Restaurantes", "Casa", "Novidade", "Café"]);
  const poucos = categoryComparison(txs, meses.slice(2), 4);
  assert.equal(poucos.hasHistory, false);
  assert.ok(poucos.rows.every((x) => !x.flagged && x.mean === 0));
});

test("expenseByCategory: retirada com categoria não conta e categorias iguais juntam-se", () => {
  const tx = (id: number, type: string, category: string, value: number) => ({ id, monthId: 1, type, category, value }) as any;
  const r = expenseByCategory([tx(1, "expense", "Super", 10), tx(2, "expense", " super ", 5), tx(3, "withdrawal", "Seguro", 200)], new Set([1]));
  assert.equal(r.size, 1);
  assert.equal([...r.values()][0].total, 15);
});
