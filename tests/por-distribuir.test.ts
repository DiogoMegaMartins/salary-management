import { test } from "node:test";
import assert from "node:assert/strict";
import { porDistribuir } from "../shared/closing";

const mes = (id: number, remaining: number) => ({ month: { id }, remaining });
const fecho = (monthId: number, remainder: number, carryToMonthId: number | null) => ({ id: 1, monthId, action: "fecho", destination: "transportar", remainder, carryToMonthId });

test("por distribuir: o dinheiro trazido e já distribuído não fica negativo", () => {
  assert.equal(porDistribuir([mes(2, 0)], [fecho(1, 300, 2)]), 0);
});

test("por distribuir: o que passou para o mês seguinte não conta duas vezes", () => {
  assert.equal(porDistribuir([mes(1, 300), mes(2, 0)], [fecho(1, 300, 2)]), 0);
  assert.equal(porDistribuir([mes(1, 300), mes(2, 300)], [fecho(1, 300, 2)]), 300);
});

test("por distribuir: sem mês seguinte o restante continua por distribuir", () => {
  assert.equal(porDistribuir([mes(1, 300)], [fecho(1, 300, null)]), 300);
});
