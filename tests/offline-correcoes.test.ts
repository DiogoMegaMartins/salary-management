// Cópia offline: a fila não pode ficar presa por causa de valores que o servidor recusa, de uma resposta perdida ou do idioma.
import { test } from "node:test";
import assert from "node:assert/strict";
import { projectOffline } from "../shared/offline";
import { monthPatchProblem } from "../shared/month-patch";
import { monthPatchSchema } from "../server/validation";

const estado = () => ({
  months: [{ id: 1, year: 2031, month: 4, status: "aberto" }],
  parcels: [{ id: 5 }], allocations: [], allocationPlatforms: [], allocationAssets: [], transactions: [],
});
const op = (method: string, url: string, data: Record<string, unknown>) => ({ method, url, data, localId: -1 });

test("offline: percentagem acima de 100 e valores absurdos são recusados já na projeção", () => {
  const dados = { monthId: 1, parcelId: 5 };
  assert.throws(() => projectOffline(estado(), op("PUT", "/api/allocations", { ...dados, mode: "percentagem", value: 150 })));
  assert.throws(() => projectOffline(estado(), op("PUT", "/api/allocations", { ...dados, mode: "fixo", value: 2e12 })));
  assert.doesNotThrow(() => projectOffline(estado(), op("PUT", "/api/allocations", { ...dados, mode: "percentagem", value: 100 })));
});

test("offline: campos do mês fora dos limites (dias do mês, ano) são recusados já na projeção", () => {
  assert.throws(() => projectOffline(estado(), op("PATCH", "/api/months/1", { mealDays: 220 })));
  assert.throws(() => projectOffline(estado(), op("PATCH", "/api/months/1", { year: 3000 })));
  assert.doesNotThrow(() => projectOffline(estado(), op("PATCH", "/api/months/1", { mealDays: 21, notes: "ok" })));
});

test("offline: as regras do mês no cliente dão a mesma resposta que o servidor", () => {
  const casos: Record<string, unknown>[] = [
    { mealDays: 220 }, { mealDays: 31 }, { year: 1899 }, { year: 2200 }, { month: 13 }, { month: 12 }, { label: "" }, { label: "  " }, { label: "x".repeat(101) },
    { base: -1 }, { base: 1e10 }, { base: 1500.5 }, { taxaSs: 1.1 }, { taxaSs: 0.11 }, { descontosMode: "outro" }, { descontosMode: "manual" },
    { mealDaily: 1001 }, { mealDaily: 9.5 }, { notes: "x".repeat(5001) }, { irsJovem: "x".repeat(51) }, { sortOrder: 1.5 }, { sortOrder: 3 },
  ];
  for (const c of casos) assert.equal(!monthPatchProblem(c), monthPatchSchema.safeParse(c).success, JSON.stringify(c));
});

test("offline: desligar uma parcela do mês guarda included como 0, como o servidor", () => {
  const s = estado();
  const a = projectOffline(s, op("PUT", "/api/allocations", { monthId: 1, parcelId: 5, mode: "fixo", value: 200, included: false })) as { included: number };
  assert.equal(a.included, 0);
  const b = projectOffline(s, op("PUT", "/api/allocations", { monthId: 1, parcelId: 5, mode: "fixo", value: 200, included: true })) as { included: number };
  assert.equal(b.included, 1);
});
