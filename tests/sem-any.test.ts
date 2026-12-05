// Um «trinco»: não há `any` no código. Quem precisar de um tem de o justificar e subir o limite aqui, de propósito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const LIMITE = 0;
const pastas = ["client/src", "server", "shared", "worker"];
function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

test(`não há mais de ${LIMITE} usos de any`, () => {
  let total = 0;
  for (const dir of pastas) for (const f of ficheiros(dir)) total += (readFileSync(f, "utf8").match(/: any\b|as any\b|<any>|any\[\]|<any \||, any>/g) ?? []).length;
  assert.ok(total <= LIMITE, `há ${total} usos de any; o limite é ${LIMITE}. Tipa o que acrescentaste (usa unknown e verifica, ou o tipo exato).`);
  if (total < LIMITE) console.log(`(há ${total}: podes baixar o LIMITE para ${total})`);
});
