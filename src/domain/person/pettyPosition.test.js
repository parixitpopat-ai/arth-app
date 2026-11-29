import test from "node:test";
import assert from "node:assert/strict";
import { personPosition } from "./pettyPosition.js";
import { applyPettyCash } from "./pettyCash.js";
import { applyPaybacks } from "./payback.js";

// the way it was worked out before: petty cash first, then paybacks on what was left
const before = ({ receivables = 0, payables = 0, paidBack = 0, petty = 0 }) => {
  const ap = applyPettyCash(Math.max(0, payables), petty);
  const s = applyPaybacks({ owesMe: receivables, iOwe: ap.iOwe }, paidBack);
  return { owesMe: s.owesMe, iOwe: s.iOwe, pettyHeld: ap.withHer, pettyUsed: ap.used };
};

test("with no petty cash it is exactly what it was", () => {
  for (const c of [{ payables: 0 }, { payables: 220 }, { payables: 220, paidBack: 100 }, { payables: 220, paidBack: 220 }, { payables: 220, paidBack: 500 }, { receivables: 300, payables: 220, paidBack: 50 }]) {
    const n = personPosition(c), o = before(c);
    assert.deepEqual([n.owesMe, n.iOwe, n.pettyHeld, n.pettyUsed], [o.owesMe, o.iOwe, o.pettyHeld, o.pettyUsed], JSON.stringify(c));
  }
});
test("petty cash that covers what I owe: nothing is owed after it, but the Settle button still has something to settle", () => {
  const p = personPosition({ payables: 220, petty: 5000 });
  assert.equal(p.iOwe, 0); assert.equal(p.iOweGross, 220); assert.equal(p.pettyHeld, 4780); assert.equal(p.pettyUsed, 220);
});
test("settling 220 in money leaves the petty cash alone, and is not an overpayment", () => {
  const p = personPosition({ payables: 220, petty: 5000, paidBack: 220 });
  assert.equal(p.iOwe, 0); assert.equal(p.iOweGross, 0); assert.equal(p.pettyHeld, 5000); assert.equal(p.pettyUsed, 0); assert.equal(p.owesMe, 0);   // before: they would have owed me 220
});
test("paying back more than I owe still makes the rest what they owe me", () => {
  const p = personPosition({ payables: 220, petty: 5000, paidBack: 300 });
  assert.equal(p.owesMe, 80); assert.equal(p.iOweGross, 0); assert.equal(p.pettyHeld, 5000);
});
test("petty cash smaller than what I owe: it is used up, the rest is owed, and paying that rest leaves nothing", () => {
  const a = personPosition({ payables: 1000, petty: 300 });
  assert.equal(a.iOwe, 700); assert.equal(a.pettyHeld, 0); assert.equal(a.pettyUsed, 300);
  const b = personPosition({ payables: 1000, petty: 300, paidBack: 700 });
  assert.equal(b.iOwe, 0); assert.equal(b.iOweGross, 300); assert.equal(b.pettyHeld, 0);
});
test("strange input gives zeros", () => {
  assert.deepEqual(personPosition(), { owesMe: 0, iOwe: 0, iOweGross: 0, pettyHeld: 0, pettyUsed: 0 });
  assert.equal(personPosition({ payables: -5, petty: -1 }).iOwe, 0);
});
