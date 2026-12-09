import { test } from "node:test";
import assert from "node:assert/strict";
import { splitDifference, splitEqually, splitRest, validSplit } from "../shared/expense-split";

test("splitEqually: partes iguais ao cêntimo, sem perder nenhum", () => {
  assert.deepEqual(splitEqually(70, 2), [35, 35]);
  assert.deepEqual(splitEqually(10, 3), [3.34, 3.33, 3.33]);
  assert.equal(splitEqually(0.01, 3).reduce((a, b) => a + Math.round(b * 100), 0), 1);
  assert.deepEqual(splitEqually(5, 0), []);
});

test("splitDifference e splitRest: o que falta e o resto para uma parte", () => {
  assert.equal(splitDifference(70, [52.3, 17.7]), 0);
  assert.equal(splitDifference(70, [50]), 20);
  assert.equal(splitDifference(70, [50, 30]), -10);
  assert.equal(splitRest(70, [52.3, 0], 1), 17.7);
  assert.equal(splitRest(70, [80, 0], 1), 0);
});

test("validSplit: pelo menos duas partes positivas que somam o total", () => {
  assert.equal(validSplit(70, [52.3, 17.7]), true);
  assert.equal(validSplit(70, [70]), false);
  assert.equal(validSplit(70, [70, 0]), false);
  assert.equal(validSplit(70, [50, 19.99]), false);
  assert.equal(validSplit(0.3, [0.1, 0.2]), true);
});
