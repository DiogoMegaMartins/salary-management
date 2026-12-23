import { test } from "node:test";
import assert from "node:assert/strict";
import { computeMonth } from "../shared/calc";
import { checkConsistency } from "../shared/evo08";

const mes = { id: 1, year: 2026, month: 12, base: 1000, extraordinaria: 0, outrosIrsSs: 0, outrosIrs: 0, isentos: 0, taxaSs: 0, taxaIrsBase: 0, taxaIrsExtra: 0, descontosMode: "auto", descontosManual: 0, mealDaily: 0, mealDays: 0, carryIn: 200 } as never;
const settings = { excludeOutrosIrsFromNet: 0, includeMeal: false } as never;
const alloc = [{ id: 1, monthId: 1, parcelId: 1, mode: "fixo", value: 1200, included: 1 }] as never[];

test("distribuir também o que veio de outro mês não conta como exceder", () => {
  const c = computeMonth(mes, alloc, [], settings);
  assert.equal(c.available, 1000);
  assert.equal(c.remaining, 0);
  const issues = checkConsistency({ months: [mes], allocations: alloc, parcels: [], platforms: [], allocationPlatforms: [], assetAllocations: [], allocationAssets: [], subgoals: [], subgoalEntries: [], assets: [], goals: [], categories: [], snapshots: [], entries: [], goalEntries: [], transactions: [], availableByMonth: { 1: 1000 } } as never);
  assert.ok(!issues.some((i) => i.code === "dist_excede" || i.code === "por_distribuir"));
});
