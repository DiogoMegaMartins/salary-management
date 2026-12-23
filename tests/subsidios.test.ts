import { test } from "node:test";
import assert from "node:assert/strict";
import { availableOf, subsidioPrevisto } from "@shared/calc";

const mes = (month: number, extra = {}) => ({ month, base: 1000, extraordinaria: 0, outrosIrsSs: 0, outrosIrs: 0, isentos: 0, descontosMode: "manual", descontosManual: 100, mealDaily: 0, mealDays: 0, subsidy: 0, ...extra }) as never;
const cfg = (extra = {}) => ({ subsidyMode: "inteiro", subsidyValue: 0, subsidyHolidayMonth: 6, subsidyXmasMonth: 11, includeMeal: 0, excludeOutrosIrsFromNet: 0, ...extra }) as never;

test("subsídios: desligados, num só mês e em duodécimos", () => {
  assert.equal(subsidioPrevisto(mes(6), cfg({ subsidyMode: "nenhum" })), 0);
  assert.equal(subsidioPrevisto(mes(6), cfg()), 900);
  assert.equal(subsidioPrevisto(mes(5), cfg()), 0);
  assert.equal(subsidioPrevisto(mes(11), cfg({ subsidyValue: 750 })), 750);
  assert.equal(subsidioPrevisto(mes(3), cfg({ subsidyMode: "duodecimos" })), 150);
});

test("subsídios: entram no disponível do mês", () => {
  assert.equal(availableOf(mes(6, { subsidy: 900 }), cfg()), 1800);
});
