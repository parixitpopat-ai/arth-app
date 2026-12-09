import test from "node:test";
import assert from "node:assert/strict";
import { moveCategory, countUsing } from "./categoryMove.js";

const txn = (o = {}) => ({ id: "t", type: "expense", amount: 100, catId: "a", catIds: ["a"], subId: "s1", subIds: ["s1"], ...o });
test("CM1: moving puts every expense and bill in the new category, keeps amounts and dates, and clears the sub-category", () => {
  const r = moveCategory({ txns: [txn({ id: "1", date: "2026-12-01" }), txn({ id: "2", catId: "z", catIds: ["z"] })], bills: [{ id: "b", catId: "a", catIds: ["a"], subId: "s9", amount: 50 }] }, "a", "n");
  assert.deepEqual([r.txns[0].catId, r.txns[0].catIds, r.txns[0].subId, r.txns[0].amount, r.txns[0].date], ["n", ["n"], null, 100, "2026-12-01"]);
  assert.equal(r.txns[1].catId, "z", "other categories are untouched");
  assert.deepEqual([r.bills[0].catId, r.bills[0].subId, r.bills[0].amount], ["n", null, 50]);
  assert.deepEqual([r.movedTxns, r.movedBills], [1, 1]);
});
test("CM2: a mixed bill keeps its other categories; saved category amounts and item lines are merged into the new category", () => {
  const mixed = txn({ catId: "a", catIds: ["a", "n", "q"], catAllocations: { a: 600, n: 400, q: 200 }, lineItems: [{ catId: "a", subId: "s", amount: 600 }, { catId: "q", amount: 200 }] });
  const t = moveCategory({ txns: [mixed], bills: [] }, "a", "n").txns[0];
  assert.deepEqual(t.catIds, ["n", "q"]); assert.deepEqual(t.catAllocations, { n: 1000, q: 200 });
  assert.equal(t.lineItems[0].catId, "n"); assert.equal(t.lineItems[0].subId, null); assert.equal(t.lineItems[1].catId, "q");
});
test("CM3: with no target, or the same one, nothing changes", () => {
  const list = [txn()];
  assert.equal(moveCategory({ txns: list, bills: [] }, "a", "").txns, list);
  assert.equal(moveCategory({ txns: list, bills: [] }, "a", "a").txns, list);
});
test("CM4: countUsing counts a category used only by an item line or a saved amount", () => {
  assert.equal(countUsing([txn({ catId: "z", catIds: ["z"], lineItems: [{ catId: "a" }] }), txn({ catId: "z", catIds: ["z"], catAllocations: { a: 5 } }), txn({ catId: "z", catIds: ["z"] })], "a"), 2);
});
