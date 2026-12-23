import { test } from "node:test";
import assert from "node:assert/strict";
import { carriedBy, transportePendente } from "@shared/closing";

const meses = [{ id: 1, year: 2026, month: 12, status: "fechado" }, { id: 2, year: 2026, month: 11, status: "aberto" }];
const fecho = (id: number, extra = {}) => ({ id, monthId: 1, action: "fecho", destination: "transportar", remainder: 214.3, carryToMonthId: null as number | null, ...extra });

test("transporte pendente: espera pelo mês seguinte, mesmo na mudança de ano", () => {
  assert.deepEqual(transportePendente([fecho(1)], meses, 2027, 1), { total: 214.3, ids: [1] });
  assert.equal(transportePendente([fecho(1)], meses, 2027, 2).total, 0);
});

test("transporte pendente: conta só o último fecho, de um mês ainda fechado e não entregue", () => {
  assert.deepEqual(transportePendente([fecho(1), fecho(2, { remainder: 10 })], meses, 2027, 1), { total: 10, ids: [2] });
  assert.equal(transportePendente([fecho(1, { carryToMonthId: 9 })], meses, 2027, 1).total, 0);
  assert.equal(transportePendente([fecho(1, { destination: "manter" })], meses, 2027, 1).total, 0);
  assert.equal(transportePendente([fecho(1)], [{ ...meses[0], status: "aberto" }], 2027, 1).total, 0);
});

test("o que se leva dos gastos espera pelo mês seguinte, mesmo sem restante", () => {
  const gastos = { id: 7, monthId: 1, action: "fecho", destination: "manter", remainder: -800, carryToMonthId: null, spendingCarry: 120.5 };
  const dezembro = [{ id: 1, year: 2026, month: 12, status: "fechado" }];
  assert.deepEqual(transportePendente([gastos], dezembro, 2027, 1), { total: 120.5, ids: [7] });
  assert.equal(carriedBy({ destination: "transportar", remainder: 214.3, spendingCarry: 100 }), 314.3);
});
