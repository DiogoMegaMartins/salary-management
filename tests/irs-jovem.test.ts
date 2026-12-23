import { test } from "node:test";
import assert from "node:assert/strict";
import { descontosOf, irsJovemDe } from "../shared/calc";

const mes = (irsJovem: string, base: number, descontosMode = "auto") =>
  ({ year: 2026, irsJovem, base, outrosIrs: 0, outrosIrsSs: 0, taxaIrsBase: 0.2, taxaIrsExtra: 0, taxaSs: 0, descontosMode, descontosManual: 50 }) as never;

test("IRS Jovem: isenta a percentagem do ano escolhido", () => {
  assert.equal(descontosOf(mes("", 1000)), 200);
  assert.equal(descontosOf(mes("1º ano", 1000)), 0);
  assert.equal(descontosOf(mes("2º ano", 1000)), 50);
  assert.equal(descontosOf(mes("5º ano", 1000)), 100);
  assert.equal(descontosOf(mes("10º ano", 1000)), 150);
});

test("IRS Jovem: o teto mensal limita a isenção e o valor do recibo não muda", () => {
  assert.equal(irsJovemDe(mes("1º ano", 1))!.tetoMensal, 2110.15);
  assert.ok(Math.abs(descontosOf(mes("1º ano", 4000)) - (4000 - 2110.15) * 0.2) < 1e-9);
  assert.equal(descontosOf(mes("1º ano", 1000, "manual")), 50);
});
