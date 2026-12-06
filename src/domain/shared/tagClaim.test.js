import test from "node:test";
import assert from "node:assert/strict";
import { tagClaimsFull, tagClaimsRemaining, applyTagPayment } from "./tagClaim.js";

const tagged = (extra = {}) => ({ id: "e1", type: "expense", amount: 300, forPerson: "x", tagMode: "person", tagPersonAmount: 300, ...extra });

test("TC1 the full claim: tagPersonAmount, else the whole amount for a 'they owe me back' tag; items given to them; nobody else's", () => {
  assert.deepEqual(tagClaimsFull(tagged(), "x"), { forPerson: 300, items: 0 });
  assert.deepEqual(tagClaimsFull({ amount: 500, forPerson: "x", tagMode: "person" }, "x"), { forPerson: 500, items: 0 });
  assert.deepEqual(tagClaimsFull({ amount: 500, forPerson: "x", tagMode: "spent_on" }, "x"), { forPerson: 0, items: 0 });
  assert.deepEqual(tagClaimsFull({ amount: 500, tagItems: [{ targetType: "person", targetId: "x", amount: 120 }, { targetType: "person", targetId: "y", amount: 80 }] }, "x"), { forPerson: 0, items: 120 });
  assert.deepEqual(tagClaimsFull(tagged(), "y"), { forPerson: 0, items: 0 }); assert.deepEqual(tagClaimsFull(null, "x"), { forPerson: 0, items: 0 });
});
test("TC2 what is paid back comes off what is owed: part payment, full payment, never below zero", () => {
  assert.equal(tagClaimsRemaining(tagged({ tagSettled: { x: 100 } }), "x").total, 200);
  assert.equal(tagClaimsRemaining(tagged({ tagSettled: { x: 300 } }), "x").total, 0);
  assert.equal(tagClaimsRemaining(tagged({ tagSettled: { x: 999 } }), "x").total, 0);
  assert.equal(tagClaimsRemaining(tagged(), "x").total, 300);
  assert.equal(tagClaimsRemaining(tagged({ tagSettled: { y: 300 } }), "x").total, 300);          // paid by someone else: not x's
});
test("TC3 the paid part comes off the 'for them' claim first, then their items", () => {
  const t = { amount: 500, forPerson: "x", tagMode: "person", tagPersonAmount: 200, tagItems: [{ targetType: "person", targetId: "x", amount: 100 }], tagSettled: { x: 250 } };
  assert.deepEqual([tagClaimsRemaining(t, "x").forPerson, tagClaimsRemaining(t, "x").items, tagClaimsRemaining(t, "x").total], [0, 50, 50]);
});
test("TC4 applying a payment records it on the expense, capped at what is owed; paisa are exact", () => {
  const a = applyTagPayment(tagged(), "x", 100.1); assert.deepEqual([a.applied, a.tagSettled], [100.1, { x: 100.1 }]);
  const b = applyTagPayment(tagged({ tagSettled: { x: 250 } }), "x", 100); assert.deepEqual([b.applied, b.tagSettled], [50, { x: 300 }]);   // only 50 was left
  const c = applyTagPayment(tagged({ tagSettled: { x: 300 } }), "x", 100); assert.deepEqual([c.applied, c.tagSettled], [0, { x: 300 }]);
  const d = applyTagPayment(tagged(), "y", 100); assert.equal(d.applied, 0);
});
