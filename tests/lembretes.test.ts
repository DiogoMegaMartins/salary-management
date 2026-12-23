import { test } from "node:test";
import assert from "node:assert/strict";
import { lembretes } from "@shared/lembretes";

const todos = { distribuir: true, fechar: true, fixas: true };
const mes = (id: number, month: number, extra = {}) => ({ id, year: 2027, month, closed: false, available: 1000, remaining: 0, ...extra });

test("lembretes: distribuir o que falta, fechar nos últimos dias e fixas dentro da antecedência", () => {
  const meses = [mes(2, 3, { remaining: 250 })];
  const fixas = [{ key: "a", date: "2027-03-30", name: "Seguro", value: 42 }, { key: "b", date: "2027-04-15", name: "Longe", value: 1 }, { key: "c", date: "2027-03-01", name: "Passada", value: 1 }];
  const r = lembretes({ hoje: "2027-03-28", meses, fixas, antecedencia: 3, ligados: todos });
  assert.deepEqual(r.map((x) => x.tipo), ["distribuir", "fechar", "fixa"]);
  assert.equal(r[2].tipo === "fixa" && r[2].dias, 2);
  assert.deepEqual(lembretes({ hoje: "2027-03-10", meses: [mes(2, 3)], fixas: [], antecedencia: 3, ligados: todos }), []);
});

test("lembretes: o mês anterior por fechar aparece em qualquer dia; desligados não aparecem", () => {
  const meses = [mes(1, 2), mes(2, 3, { remaining: 250 })];
  const r = lembretes({ hoje: "2027-03-02", meses, fixas: [], antecedencia: 3, ligados: todos });
  assert.deepEqual(r.map((x) => [x.tipo, "month" in x && x.month]), [["distribuir", 3], ["fechar", 2]]);
  assert.deepEqual(lembretes({ hoje: "2027-03-02", meses, fixas: [], antecedencia: 3, ligados: { distribuir: false, fechar: false, fixas: false } }), []);
});
