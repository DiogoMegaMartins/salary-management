import { test } from "node:test";
import assert from "node:assert/strict";
import { eSe } from "@shared/ese";

const metas = [
  { id: 1, name: "Fundo", current: 1000, target: 2000, monthly: 150 },
  { id: 2, name: "Viagem", current: 0, target: 500, monthly: 50 },
];

test("e se: sem mudanças, fica tudo igual a hoje", () => {
  const r = eSe({ net: 1000, sobra: 100, metas, aumento: 0, despesa: 0 });
  assert.equal(r.sobra, 100);
  assert.deepEqual(r.metas.map((m) => [m.hoje, m.simulado]), [[7, 7], [10, 10]]);
});

test("e se: aumento e despesa mudam a sobra e os meses, na proporção de hoje", () => {
  const r = eSe({ net: 1000, sobra: 100, metas, aumento: 10, despesa: 0 });
  assert.equal(r.diferenca, 100);
  assert.deepEqual(r.metas.map((m) => m.porMes), [225, 75]);
  const pior = eSe({ net: 1000, sobra: 100, metas, aumento: 0, despesa: 300 });
  assert.equal(pior.sobra, -200);
  assert.deepEqual(pior.metas.map((m) => m.simulado), [null, null]);
});
