// Idiomas: o inglês tem exatamente as mesmas chaves e variáveis do português; a escolha e a substituição funcionam.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pt } from "../client/src/i18n/pt";
import { en } from "../client/src/i18n/en";
import { LANGUAGES, interpolate, parseLanguage, translate } from "../shared/language";

const vars = (s: string) => Array.from(s.matchAll(/\{(\w+)\}/g)).map((m) => m[1]).sort().join(",");
const P = pt as Record<string, string>;
const E = en as Record<string, string>;

test("idiomas: inglês e português têm as mesmas chaves, sem textos vazios", () => {
  assert.deepEqual(Object.keys(E).sort(), Object.keys(P).sort());
  for (const [k, v] of Object.entries(P)) { assert.ok(v.trim(), `pt vazio: ${k}`); assert.ok(E[k].trim(), `en vazio: ${k}`); }
});

test("idiomas: as variáveis {x} são as mesmas nos dois idiomas", () => {
  for (const k of Object.keys(P)) assert.equal(vars(E[k]), vars(P[k]), `variáveis diferentes em ${k}`);
});

test("idiomas: cada plural tem as formas um e outros nos dois idiomas", () => {
  for (const k of Object.keys(P).filter((x) => x.endsWith("_one"))) assert.ok(`${k.slice(0, -4)}_other` in P, `falta _other de ${k}`);
});

test("idiomas: escolha e substituição", () => {
  assert.equal(parseLanguage("en"), "en");
  assert.equal(parseLanguage("fr"), "pt");
  assert.equal(parseLanguage(undefined), "pt");
  assert.deepEqual([...LANGUAGES], ["pt", "en"]);
  assert.equal(interpolate("Olá {nome}", { nome: "Ana" }), "Olá Ana");
  assert.equal(interpolate("Olá {nome}"), "Olá {nome}");
});

test("idiomas: plural certo, queda para o português e, no fim, a própria chave", () => {
  const d = { pt: { x_one: "{n} dia", x_other: "{n} dias", so_pt: "só pt" }, en: { x_one: "{n} day", x_other: "{n} days" } } as Record<"pt" | "en", Record<string, string>>;
  assert.equal(translate(d, "en", "x", { n: 1 }), "1 day");
  assert.equal(translate(d, "en", "x", { n: 3 }), "3 days");
  assert.equal(translate(d, "pt", "x", { n: 1 }), "1 dia");
  assert.equal(translate(d, "en", "so_pt"), "só pt");
  assert.equal(translate(d, "en", "nao.existe"), "nao.existe");
});
