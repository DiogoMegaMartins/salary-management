import { test } from "node:test";
import assert from "node:assert/strict";
import { monthTemplateJson, parseMonthTemplate } from "../shared/month-template";
import { blankMonth } from "../client/src/lib/new-month";
import { settingsPatchSchema } from "../server/validation";

const settings = { defaultTaxaIrsBase: 0.04, defaultTaxaIrsExtra: 0, defaultTaxaSs: 0.11, defaultMealDaily: 10.2, monthTemplate: "" } as any;
const mes = { base: 1500, extraordinaria: 200, outrosIrsSs: 0, outrosIrs: 5, isentos: 10, taxaIrsBase: 0.2, taxaIrsExtra: 0.3, taxaSs: 0.11, descontosManual: 0, mealDaily: 9, mealDays: 20, irsJovem: "ano2", descontosMode: "manual", label: "Março", year: 2026, month: 3, notes: "nota", deficitReason: "x" } as any;

test("o modelo guarda só os valores do recibo, não o nome, as notas nem o ano", () => {
  const t = JSON.parse(monthTemplateJson(mes));
  assert.equal(t.base, 1500);
  assert.equal(t.irsJovem, "ano2");
  for (const k of ["label", "year", "month", "notes", "deficitReason", "id"]) assert.ok(!(k in t), k);
});

test("ler o modelo ignora lixo e campos desconhecidos", () => {
  assert.equal(parseMonthTemplate(""), null);
  assert.equal(parseMonthTemplate("não é json"), null);
  assert.equal(parseMonthTemplate("[1]"), null);
  assert.equal(parseMonthTemplate("{}"), null);
  assert.deepEqual(parseMonthTemplate('{"base":100,"id":5,"label":"x","taxaSs":"alto","mealDays":null}'), { base: 100 });
});

test("um mês novo sem modelo usa as definições; com modelo parte dele, e o nome e o mês são sempre do mês novo", () => {
  const sem = blankMonth(settings, 2026, 4);
  assert.equal(sem.base, 0);
  assert.equal(sem.taxaIrsBase, 0.04);
  const com = blankMonth({ ...settings, monthTemplate: monthTemplateJson(mes) }, 2026, 4);
  assert.equal(com.base, 1500);
  assert.equal(com.taxaIrsBase, 0.2);
  assert.equal(com.mealDays, 20);
  assert.equal(com.descontosMode, "manual");
  assert.equal(com.label, "Abril");
  assert.equal(com.month, 4);
  assert.equal(com.notes, "");
  assert.equal(com.id, -1);
  // um valor pedido de fora (o assistente) sobrepõe-se ao do modelo
  assert.equal(blankMonth({ ...settings, monthTemplate: monthTemplateJson(mes) }, 2026, 4, 2000).base, 2000);
});

test("as definições só aceitam um modelo vazio ou válido", () => {
  assert.equal(settingsPatchSchema.safeParse({ monthTemplate: "" }).success, true);
  assert.equal(settingsPatchSchema.safeParse({ monthTemplate: monthTemplateJson(mes) }).success, true);
  for (const mau of ["lixo", "[1]", "{}", "x".repeat(3000)]) assert.equal(settingsPatchSchema.safeParse({ monthTemplate: mau }).success, false, mau.slice(0, 10));
});
