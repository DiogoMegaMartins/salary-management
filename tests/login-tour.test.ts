import { test } from "node:test";
import assert from "node:assert/strict";
import { TOUR_MAX_SCALE, TOUR_MIN_SCALE, TOUR_STEPS, tourScale, validateLogin } from "../client/src/lib/login-tour";

test("visita guiada: cinco passos, cada um com separador e frase", () => {
  assert.equal(TOUR_STEPS.length, 5);
  for (const s of TOUR_STEPS) { assert.ok(s.tab.length > 2); assert.ok(s.sub.endsWith(".")); }
});
test("visita guiada: a escala ajusta-se ao espaço, com limites", () => {
  assert.equal(tourScale(720, 440), 1);
  assert.equal(tourScale(100, 100), TOUR_MIN_SCALE);
  assert.equal(tourScale(5000, 5000), TOUR_MAX_SCALE);
  assert.equal(tourScale(0, 300), 1);
});
test("entrada: pede email e palavra-passe", () => {
  assert.deepEqual(validateLogin("", ""), { email: "Indica o teu email.", password: "Indica a palavra-passe." });
});
test("entrada: recusa email incompleto e aceita um completo", () => {
  assert.match(validateLogin("ana", "x").email ?? "", /email completo/);
  assert.deepEqual(validateLogin(" ana@exemplo.pt ", "x"), {});
});
