// Histórico e textos guardados: ficam em português nos dados e traduzem-se ao mostrar (registos novos e antigos).
import { test } from "node:test";
import assert from "node:assert/strict";
import { describeChange } from "../shared/i18n/change-log";
import { storedText } from "../shared/i18n/stored";
import { setCurrentLanguage } from "../shared/i18n/core";

const linhas: [string, string, string][] = [
  ["movimento", "criar", "expense 42.3 € em 2026-08-12"],
  ["mês", "fechar", "restante 55 € → transportar"],
  ["alocação", "alterar", "mês 3, parcela 7: 150 €"],
  ["recorrência", "criar", "Seguro 30 €"],
  ["importação", "importar", "12 movimentos (extrato.csv)"],
  ["submeta", "criar", '{"kind":"inicial","amount":500,"name":"Casa"}'],
];

test("histórico em português: o texto fica como estava", () => {
  setCurrentLanguage("pt");
  const [mov, fecho] = [describeChange({ entity: linhas[0][0], action: linhas[0][1], summary: linhas[0][2] }), describeChange({ entity: linhas[1][0], action: linhas[1][1], summary: linhas[1][2] })];
  assert.equal(mov.entity, "movimento");
  assert.equal(mov.action, "criar");
  assert.match(mov.summary, /^Despesa .*42,30.* em 2026-08-12$/);
  assert.match(fecho.summary, /^restante .*55,00.* → transportar para o mês seguinte$/);
});

test("histórico em inglês: entidade, ação e resumo traduzem-se", () => {
  setCurrentLanguage("en");
  try {
    const [mov, fecho, aloc, rec, imp, sub] = linhas.map(([entity, action, summary]) => describeChange({ entity, action, summary }));
    assert.equal(mov.entity, "transaction");
    assert.equal(mov.action, "create");
    assert.equal(mov.summary, "Expense €42.30 on 2026-08-12");
    assert.equal(fecho.summary, "remainder €55.00 → carry over to the next month");
    assert.equal(aloc.summary, "month 3, parcel 7: €150.00");
    assert.equal(rec.summary, "Seguro · €30.00");
    assert.equal(imp.summary, "12 transactions (extrato.csv)");
    assert.equal(sub.summary, "starting balance · €500.00 · Casa");
    // texto que a pessoa escreveu (nome) nunca se traduz; formato desconhecido fica como está
    assert.equal(describeChange({ entity: "mês", action: "reabrir", summary: "Corrigir o recibo" }).summary, "Corrigir o recibo");
    // registos gravados por engano com a entidade em inglês continuam a mostrar-se bem
    assert.equal(describeChange({ entity: "month", action: "fechar", summary: "mês 4" }).entity, "month");
  } finally {
    setCurrentLanguage("pt");
  }
});

test("textos que a app grava nos movimentos traduzem-se ao mostrar; o resto não", () => {
  setCurrentLanguage("en");
  try {
    assert.equal(storedText("Distribuição de excedente"), "Surplus distribution");
    assert.equal(storedText("Pagamento de reserva: Seguro"), "Reserve payment: Seguro");
    assert.equal(storedText("Supermercado"), "Supermercado");
    assert.equal(storedText(""), "");
  } finally {
    setCurrentLanguage("pt");
  }
});
