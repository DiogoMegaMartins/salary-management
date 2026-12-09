import { test } from "node:test";
import assert from "node:assert/strict";
import { addMonthsYm, emergencyIdsWith, sharePct } from "../shared/parcel-form";

test("addMonthsYm: soma meses e muda de ano", () => {
  assert.equal(addMonthsYm("2026-12", 1), "2027-01");
  assert.equal(addMonthsYm("2026-01", 24), "2028-01");
  assert.equal(addMonthsYm("2026-03", 6), "2026-09");
  assert.equal(addMonthsYm("2026-01", -1), "2025-12");
});

test("sharePct: % direta, euros sobre o disponível, com limites", () => {
  assert.equal(sharePct("percentagem", 10, 0), 10);
  assert.equal(sharePct("percentagem", 150, 0), 100);
  assert.equal(sharePct("fixo", 250, 1000), 25);
  assert.equal(sharePct("fixo", 2000, 1000), 100);
  assert.equal(sharePct("fixo", 250, 0), null);
  assert.equal(sharePct("fixo", -1, 1000), null);
  assert.equal(sharePct("percentagem", NaN, 1000), null);
});

test("emergencyIdsWith: acrescenta sem repetir", () => {
  assert.equal(emergencyIdsWith("", 4), "4");
  assert.equal(emergencyIdsWith("1, 2", 4), "1,2,4");
  assert.equal(emergencyIdsWith("1,4", 4), "1,4");
});
