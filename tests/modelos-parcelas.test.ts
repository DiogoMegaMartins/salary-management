import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.chdir(mkdtempSync(join(tmpdir(), "sm-modelos-")));
const { storage, db } = await import("../server/storage");
const { rulePlatforms, platforms } = await import("@shared/schema");

test("limpar o modelo de uma parcela volta a fixo/0/entra e apaga as plataformas guardadas; as outras ficam", () => {
  const a = storage.createParcel({ name: "A", kind: "investimento" } as any);
  const b = storage.createParcel({ name: "B", kind: "investimento" } as any);
  const plat = db.insert(platforms).values({ name: "P" } as any).returning().get();
  for (const p of [a, b]) {
    storage.updateParcel(p.id, { defaultMode: "percentagem", defaultValue: 20, defaultIncluded: 0 });
    db.insert(rulePlatforms).values({ parcelId: p.id, platformId: plat.id, mode: "fixo", value: 5 }).run();
  }
  storage.clearParcelModel(a.id);
  const st = storage.getState();
  const pa = st.parcels.find((p) => p.id === a.id)!;
  const pb = st.parcels.find((p) => p.id === b.id)!;
  assert.deepEqual([pa.defaultMode, pa.defaultValue, pa.defaultIncluded], ["fixo", 0, 1]);
  assert.equal(st.rulePlatforms.filter((r) => r.parcelId === a.id).length, 0);
  assert.deepEqual([pb.defaultMode, pb.defaultValue, pb.defaultIncluded], ["percentagem", 20, 0], "a outra não mudou");
  assert.equal(st.rulePlatforms.filter((r) => r.parcelId === b.id).length, 1);
  assert.equal(storage.parcelHasModel(pa), false);
  storage.clearParcelModel();
  assert.equal(storage.parcelHasModel(storage.getState().parcels.find((p) => p.id === b.id)!), false, "limpar todos");
});
