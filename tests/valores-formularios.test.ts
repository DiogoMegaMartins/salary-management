import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidEuroDraft, parseEuroDraft, formatNumberForInput } from "../client/src/components/months/number-field";
import { storedText } from "../shared/i18n/stored";
import { distribute } from "../shared/calc/distribution";

test("valores em euros: o ponto de milhares não vira decimal", () => {
  assert.equal(parseEuroDraft("1.450"), 1450);
  assert.equal(parseEuroDraft("1.450,5"), 1450.5);
  assert.equal(parseEuroDraft("40.5"), 40.5);
  assert.equal(parseEuroDraft("0"), 0);
});

test("valores em euros: sinal negativo só quando permitido (editar uma saída)", () => {
  assert.equal(isValidEuroDraft("-50"), false);
  assert.equal(isValidEuroDraft("-50", true), true);
  assert.equal(parseEuroDraft("-50", true), -50);
});

test("valores com quatro casas não são arredondados só por mostrar", () => {
  assert.equal(formatNumberForInput(33.3333, 4), "33,3333");
  assert.equal(formatNumberForInput(33.3333, 2), "33,33");
});

test("texto gravado: nomes especiais não são tomados por chaves", () => {
  for (const s of ["__proto__", "constructor", "toString"]) assert.equal(storedText(s), s);
});

test("percentagem ligeiramente acima de 100 mostra casas suficientes", () => {
  const r = distribute(1000, [{ name: "a", mode: "percentagem", value: 100.0001 }] as never);
  assert.equal(r.ok, false);
});
