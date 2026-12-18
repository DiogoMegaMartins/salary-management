// Metas no Início: a etiqueta de cada estado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { goalChip } from "../shared/goals-view";

test("metas: etiquetas por estado", () => {
  assert.deepEqual(goalChip("no_ritmo"), { text: "No ritmo", tone: "ok" });
  assert.deepEqual(goalChip("atrasada"), { text: "Atrasada", tone: "warn" });
  assert.deepEqual(goalChip("sem_ritmo"), { text: "Sem ritmo", tone: "bad" });
  assert.equal(goalChip("sem_objetivo"), null);
  assert.equal(goalChip("sem_prazo"), null);
});
