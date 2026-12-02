// Legendas clicáveis: carregar num item mostra só esse; os outros ficam de parte, sem nunca esvaziar o gráfico.
import { test } from "node:test";
import assert from "node:assert/strict";
import { focusSelection, focusSeries, legendAction, legendActionText } from "../shared/legend-filter";

const todas = ["Líquido", "Subsídio", "Taxa"];

test("legenda: com tudo à vista, carregar num item mostra só esse", () => {
  assert.deepEqual(focusSeries([], "Subsídio", todas), ["Líquido", "Taxa"]);
});

test("legenda: carregar noutro item junta-o à escolha; carregar num item da escolha tira-o", () => {
  const soSubsidio = focusSeries([], "Subsídio", todas); // fora: Líquido, Taxa
  const comTaxa = focusSeries(soSubsidio, "Taxa", todas);
  assert.deepEqual(comTaxa, ["Líquido"]);
  assert.deepEqual(focusSeries(comTaxa, "Taxa", todas), ["Líquido", "Taxa"], "tira a Taxa outra vez");
});

test("legenda: carregar no único item que sobra volta a mostrar tudo", () => {
  assert.deepEqual(focusSeries(["Líquido", "Taxa"], "Subsídio", todas), []);
  assert.deepEqual(focusSeries([], "A", ["A"]), [], "com uma só série não há nada a esconder");
});

test("legenda: nunca deixa o gráfico vazio e não altera a lista recebida", () => {
  const h = ["Líquido", "Taxa"];
  for (const nome of todas) {
    const r = focusSeries(h, nome, todas);
    assert.ok(todas.some((n) => !r.includes(n)), "há sempre algo à vista");
  }
  assert.deepEqual(h, ["Líquido", "Taxa"]);
});

test("legenda: o texto de ajuda diz o que o próximo clique faz", () => {
  assert.equal(legendAction([], "Taxa", todas), "so");
  assert.equal(legendAction(["Líquido", "Taxa"], "Taxa", todas), "juntar");
  assert.equal(legendAction(["Líquido"], "Taxa", todas), "tirar");
  assert.equal(legendAction(["Líquido", "Taxa"], "Subsídio", todas), "tudo");
  assert.equal(legendActionText("so", "Taxa"), "Ver só Taxa");
  assert.equal(legendActionText("juntar", "Taxa"), "Juntar Taxa");
  assert.equal(legendActionText("tudo", "Taxa"), "Mostrar tudo");
});

import { visibleShares } from "../shared/legend-filter";
test("legendas: o peso de cada item entre os visíveis soma 100 % e os escondidos ficam sem peso", () => {
  const itens = [{ key: "A", value: 50 }, { key: "B", value: 30 }, { key: "C", value: 20 }];
  const todos = visibleShares(itens, () => false);
  assert.deepEqual(todos, { A: 0.5, B: 0.3, C: 0.2 });
  const semA = visibleShares(itens, (k) => k === "A");
  assert.deepEqual(semA, { A: null, B: 0.6, C: 0.4 });
  assert.equal(Object.values(semA).reduce<number>((a, v) => a + (v ?? 0), 0), 1);
  assert.deepEqual(visibleShares([{ key: "A", value: 0 }], () => false), { A: null });
});

test("filtros de escolha: carregar num item mostra só esse, juntar, tirar, e o último volta a mostrar tudo (null)", () => {
  const todos = [1, 2, 3];
  assert.deepEqual(focusSelection(null, 2, todos), [2]);
  assert.deepEqual(focusSelection([2], 3, todos), [2, 3]);
  assert.deepEqual(focusSelection([2, 3], 3, todos), [2]);
  assert.equal(focusSelection([2], 2, todos), null);
  assert.deepEqual(focusSelection(null, "b", ["a", "b"]), ["b"]);
  assert.equal(focusSelection(null, 1, [1]), null, "com um só item não há filtro");
});
