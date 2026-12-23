import { test } from "node:test";
import assert from "node:assert/strict";
import { pagamentosDoMes } from "@shared/calendario";

const base = { category: "", parcelId: null, startMonth: "2027-01", endMonth: null, active: true };
const recs = [
  { ...base, id: 1, name: "Renda", value: 650, dayOfMonth: 1 },
  { ...base, id: 2, name: "Seguro", value: 42, dayOfMonth: 31 },
  { ...base, id: 3, name: "Ignorada", value: 5, dayOfMonth: 10 },
];

test("calendário: pago, por confirmar, ignorado e dia ajustado ao fim do mês", () => {
  const r = pagamentosDoMes({ recs, year: 2027, month: 2, pagos: new Map([["1:2027-02", 655]]), pendentes: new Set(["2:2027-02"]), mesAberto: true, today: "2027-02-15" });
  assert.deepEqual(r.map((p) => [p.name, p.day, p.value, p.status]), [["Renda", 1, 655, "pago"], ["Seguro", 28, 42, "por_confirmar"]]);
});

test("calendário: num mês ainda por criar, tudo é previsto", () => {
  const r = pagamentosDoMes({ recs, year: 2027, month: 6, pagos: new Map(), pendentes: new Set(), mesAberto: false, today: "2027-02-15" });
  assert.deepEqual(r.map((p) => p.status), ["previsto", "previsto", "previsto"]);
});
