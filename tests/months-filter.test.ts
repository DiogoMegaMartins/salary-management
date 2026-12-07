import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyFilter, isFiltered, matchesFilter, sameTag, sortRows, suggest, yearsFor, type FilterRow, type MonthFilter } from "../shared/months-filter";

const NAMES = ["", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const name = (n: number) => NAMES[n];
const row = (year: number, month: number, over: Partial<FilterRow> = {}, status = "aberto"): FilterRow => ({ month: { year, month, status }, remaining: 0, net: 1000, savingsRate: 0.5, ...over });
const rows = [
  row(2025, 11, { remaining: 40 }, "fechado"),
  row(2025, 12, { net: 1100, savingsRate: 0.6 }, "fechado"),
  row(2026, 3, { remaining: 55, net: 1300, savingsRate: 0.4 }),
  row(2026, 5, { net: 900, savingsRate: 0.7 }),
];
const keep = (f: Partial<MonthFilter>) => rows.filter((r) => matchesFilter(r, { ...emptyFilter(), ...f }, name)).map((r) => `${r.month.year}-${r.month.month}`);

test("meses: sem filtros passam todos, e o texto procura pelo nome do mês sem ligar a acentos nem maiúsculas", () => {
  assert.equal(isFiltered(emptyFilter()), false);
  assert.deepEqual(keep({}), ["2025-11", "2025-12", "2026-3", "2026-5"]);
  assert.deepEqual(keep({ text: "marco" }), ["2026-3"]);
  assert.deepEqual(keep({ text: "MAR" }), ["2026-3"]);
  assert.deepEqual(keep({ text: "2025" }), ["2025-11", "2025-12"]);
  assert.equal(isFiltered({ ...emptyFilter(), text: "mar" }), true);
});

test("meses: período por anos e meses, e etiquetas de mês, ano e situação", () => {
  assert.deepEqual(keep({ ys: [2026] }), ["2026-3", "2026-5"]);
  assert.deepEqual(keep({ ys: [2025, 2026], ms: [3, 12] }), ["2025-12", "2026-3"]);
  assert.deepEqual(keep({ tags: [{ k: "m", v: 3 }, { k: "m", v: 5 }] }), ["2026-3", "2026-5"]);
  assert.deepEqual(keep({ tags: [{ k: "y", v: 2025 }] }), ["2025-11", "2025-12"]);
  assert.deepEqual(keep({ tags: [{ k: "s", v: "fechado" }] }), ["2025-11", "2025-12"]);
  assert.deepEqual(keep({ tags: [{ k: "s", v: "aberto" }] }), ["2026-3", "2026-5"]);
  assert.deepEqual(keep({ tags: [{ k: "s", v: "por" }] }), ["2025-11", "2026-3"]);
  assert.deepEqual(keep({ tags: [{ k: "y", v: 2026 }, { k: "s", v: "por" }] }), ["2026-3"]);
});

test("meses: ordenação por data e por valor, sem mexer na lista original", () => {
  const ids = (l: FilterRow[]) => l.map((r) => `${r.month.year}-${r.month.month}`);
  assert.deepEqual(ids(sortRows(rows, "recente")), ["2026-5", "2026-3", "2025-12", "2025-11"]);
  assert.deepEqual(ids(sortRows(rows, "antigo")), ["2025-11", "2025-12", "2026-3", "2026-5"]);
  assert.deepEqual(ids(sortRows(rows, "poup")), ["2026-5", "2025-12", "2025-11", "2026-3"]);
  assert.deepEqual(ids(sortRows(rows, "rest")), ["2026-3", "2025-11", "2026-5", "2025-12"]);
  assert.deepEqual(ids(sortRows(rows, "liq")), ["2026-3", "2025-12", "2025-11", "2026-5"]);
  assert.equal(ids(rows)[0], "2025-11");
  assert.deepEqual(yearsFor(rows, "recente"), [2026, 2025]);
  assert.deepEqual(yearsFor(rows, "antigo"), [2025, 2026]);
});

test("meses: sugestões para meses, anos e situações", () => {
  const sit = (s: string) => ({ aberto: "Aberto", fechado: "Fechado", por: "Por distribuir" })[s as "aberto"];
  const s = (t: string) => suggest(t, [2025, 2026], name, sit).map((x) => x.text);
  assert.deepEqual(s(""), []);
  assert.deepEqual(s("mar"), ["Março"]);
  assert.deepEqual(s("ma"), ["Março", "Maio"]);
  assert.deepEqual(s("202"), ["2025", "2026"]);
  assert.deepEqual(s("fech"), ["Fechado"]);
  assert.deepEqual(s("distri"), ["Por distribuir"]);
  assert.equal(sameTag({ k: "m", v: 3 }, { k: "m", v: 3 }), true);
  assert.equal(sameTag({ k: "m", v: 3 }, { k: "y", v: 3 }), false);
});
