import { test } from "node:test";
import assert from "node:assert/strict";
import { pageCount, pageWindow, paginate } from "../shared/pagination";

test("paginação: fatia a lista, conta as páginas e corrige páginas fora do intervalo", () => {
  const l = Array.from({ length: 23 }, (_, i) => i + 1);
  assert.equal(pageCount(23, 10), 3);
  assert.equal(pageCount(0, 10), 1);
  const p0 = paginate(l, 0, 10);
  assert.deepEqual([p0.from, p0.to, p0.pages, p0.items.length], [1, 10, 3, 10]);
  const p2 = paginate(l, 2, 10);
  assert.deepEqual([p2.from, p2.to, p2.items.length], [21, 23, 3]);
  assert.equal(paginate(l, 9, 10).page, 2);
  assert.equal(paginate(l, -4, 10).page, 0);
  assert.deepEqual(paginate([], 0, 10), { items: [], page: 0, pages: 1, from: 0, to: 0 });
});

test("paginação: números de página com reticências", () => {
  assert.deepEqual(pageWindow(0, 3), [0, 1, 2]);
  assert.deepEqual(pageWindow(0, 10), [0, 1, null, 9]);
  assert.deepEqual(pageWindow(5, 10), [0, null, 4, 5, 6, null, 9]);
  assert.deepEqual(pageWindow(9, 10), [0, null, 8, 9]);
  assert.deepEqual(pageWindow(0, 1), [0]);
});
