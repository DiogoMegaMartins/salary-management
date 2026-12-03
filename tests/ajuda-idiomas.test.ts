// Ajuda: a versão em inglês tem os mesmos artigos (endereço, ordem e grupo) que a portuguesa.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";

// os ficheiros da Ajuda usam JSX sem importar o React: nos testes, põe-se à disposição antes de os carregar
(globalThis as unknown as { React: typeof React }).React = React;
const { HELP_SECTIONS } = await import("../client/src/lib/help-content");
const { HELP_SECTIONS_EN } = await import("../client/src/lib/help-content-en");

test("ajuda: inglês e português têm os mesmos artigos, na mesma ordem e nos mesmos grupos", () => {
  assert.deepEqual(HELP_SECTIONS_EN.map((s) => [s.slug, s.group]), HELP_SECTIONS.map((s) => [s.slug, s.group]));
});
test("ajuda: cada artigo em inglês tem título, palavras de pesquisa e corpo", () => {
  for (const s of HELP_SECTIONS_EN) {
    assert.ok(s.title.trim(), s.slug);
    assert.ok((s.keywords ?? []).length > 0, `${s.slug}: sem palavras de pesquisa`);
    assert.ok(s.body, `${s.slug}: sem corpo`);
  }
});
