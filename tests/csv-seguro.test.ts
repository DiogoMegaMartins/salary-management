import { test } from "node:test";
import assert from "node:assert/strict";
import { csvTexto } from "../shared/csv-safe";

test("CSV: texto que o Excel leria como fórmula fica como texto; números e texto normal ficam iguais", () => {
  for (const mau of ["=HYPERLINK(\"http://x\")", "+1+1", "-cmd|' /C calc'!A0", "@SUM(A1)", "\t=1+1", "\r=1"]) assert.ok(csvTexto(mau).startsWith("'"), mau);
  for (const bom of ["Supermercado", "Renda de dezembro", "", "-12,50", "+3.5", "100", "a=b"]) assert.equal(csvTexto(bom), bom);
  assert.equal(csvTexto(null), "");
});
