import { test } from "node:test";
import assert from "node:assert/strict";
import { pt } from "../client/src/i18n/pt";
import { en } from "../client/src/i18n/en";
import { TOUR_MAX_SCALE, TOUR_MIN_SCALE, TOUR_STEPS, tourScale, validateLogin } from "../client/src/lib/login-tour";

test("visita guiada: cinco passos, cada um com separador e frase", () => {
  assert.equal(TOUR_STEPS.length, 5);
  for (const s of TOUR_STEPS) {
    assert.ok(s.tab in pt && s.sub in pt);
    assert.ok(pt[s.sub as keyof typeof pt].endsWith(".") && en[s.sub as keyof typeof en].endsWith("."));
  }
});
test("visita guiada: a escala ajusta-se ao espaço, com limites", () => {
  assert.equal(tourScale(720, 440), 1);
  assert.equal(tourScale(100, 100), TOUR_MIN_SCALE);
  assert.equal(tourScale(5000, 5000), TOUR_MAX_SCALE);
  assert.equal(tourScale(0, 300), 1);
});
test("entrada: pede email e palavra-passe", () => {
  assert.deepEqual(validateLogin("", ""), { email: "login.val.emailVazio", password: "login.val.senhaVazia" });
});
test("entrada: recusa email incompleto e aceita um completo", () => {
  assert.equal(validateLogin("ana", "x").email, "login.val.emailInvalido");
  assert.deepEqual(validateLogin(" ana@exemplo.pt ", "x"), {});
});
