import { test } from "node:test";
import assert from "node:assert/strict";
import { sugerirCategoria } from "@shared/category-suggest";
import { validateCsvRows } from "@shared/evo08";

const cats = ["Supermercado", "Transportes", "Casa"];

test("sugestão de categoria: primeiro o histórico, depois palavras conhecidas, senão nada", () => {
  const historico = [{ note: "CONTINENTE MATOSINHOS", category: "Casa" }];
  assert.equal(sugerirCategoria("Compra Continente Matosinhos 1234", historico, cats), "Casa");
  assert.equal(sugerirCategoria("PINGO DOCE BOAVISTA", historico, cats), "Supermercado");
  assert.equal(sugerirCategoria("UBER *TRIP", [], cats), "Transportes");
  assert.equal(sugerirCategoria("PAG SERV 4412", historico, cats), "");
  assert.equal(sugerirCategoria("", historico, cats), "");
  // uma categoria que já não está ativa não é sugerida
  assert.equal(sugerirCategoria("LOJA XPTO", [{ note: "LOJA XPTO", category: "Antiga" }], cats), "");
});

test("CSV sem categoria no ficheiro: deteta o que já foi importado com categoria sugerida", () => {
  const rows = [["2027-03-06", "-7,25", "Continente"]];
  const existing = [{ date: "2027-03-06", value: 7.25, category: "Supermercado", note: "continente" }];
  assert.equal(validateCsvRows(rows, { date: 0, amount: 1, note: 2 }, existing, { hasHeader: false })[0].duplicate, "existente");
});
