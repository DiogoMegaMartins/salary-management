// Correções da auditoria do cliente: total alocado, sessão por código e leitura de valores.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allocatedTotal } from "../shared/calc";
import { sessionIdleExpired, SESSION_IDLE_MS } from "../client/src/lib/session-idle";
import { parseEuroDraft, parseDecimalDraft } from "../client/src/components/months/number-field";

test("total alocado conta as alocações de parcelas arquivadas e as arredonda uma só vez", () => {
  const allocs = [
    { mode: "fixo", value: 300 },
    { mode: "percentagem", value: 50 },
    { mode: "percentagem", value: 50 },
  ] as any;
  assert.equal(allocatedTotal(allocs, 1000.01), 1300.01);
  assert.equal(allocatedTotal([{ mode: "fixo", value: 300, included: 0 }] as any, 1000), 0);
});

test("sessão por código: expira ao fim de 30 minutos parado, não antes", () => {
  const t0 = 1_000_000;
  assert.equal(sessionIdleExpired(t0, t0 + SESSION_IDLE_MS - 1), false);
  assert.equal(sessionIdleExpired(t0, t0 + SESSION_IDLE_MS), true);
  assert.equal(sessionIdleExpired(t0, t0 + 5 * 3600_000), true);
});

test("valores em euros: o ponto separa milhares; em percentagem é decimal", () => {
  assert.equal(parseEuroDraft("1.450"), 1450);
  assert.equal(parseEuroDraft("1.450,5"), 1450.5);
  assert.equal(parseEuroDraft("40.5"), 40.5);
  assert.equal(parseEuroDraft("0"), 0);
  assert.equal(parseDecimalDraft("12,345"), 12.345);
});
