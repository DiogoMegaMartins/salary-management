// Um «trinco»: o número de `any` no código só pode descer. Quem tira um `any`, baixa o limite aqui; quem precisa de um novo tem de tirar outro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const LIMITE = 136;
const pastas = ["client/src", "server", "shared", "worker"];
function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

test(`não há mais de ${LIMITE} usos de any (só pode descer)`, () => {
  let total = 0;
  for (const dir of pastas) for (const f of ficheiros(dir)) total += (readFileSync(f, "utf8").match(/: any\b|as any\b|<any>|any\[\]/g) ?? []).length;
  assert.ok(total <= LIMITE, `há ${total} usos de any; o limite é ${LIMITE}. Tipa o que acrescentaste, ou tira outro any.`);
  if (total < LIMITE) console.log(`(há ${total}: podes baixar o LIMITE para ${total})`);
});
