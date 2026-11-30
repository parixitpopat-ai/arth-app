import test from "node:test";
import assert from "node:assert/strict";
import { splitAllocation, freeTileView } from "./commitmentSplit.js";

const c = (amount, skipped = false) => ({ id: "c1", amount, skippedMonths: skipped ? ["2026-11"] : [] });
const split = (alloc, spent, commitments) => splitAllocation({ allocation: alloc, commitments, monthKey: "2026-11", totalSpent: spent, spentByCommitment: {} });

test("FT1 spent more than the budget (commitment skipped): Free to spend reads 0, never an 'over' figure", () => {
  const v = freeTileView(split(10000, 11292.14, [c(5000, true)]));
  assert.equal(v.kind, "over"); assert.equal(v.amount, 0); assert.equal(v.left, null);
});
test("FT2 still under budget: the free part and what is left, as before", () => {
  const v = freeTileView(split(10000, 3000, [c(2000)]));
  assert.deepEqual([v.kind, v.amount, v.spent, v.left], ["left", 8000, 3000, 5000]);
});
test("FT3 spend not known: just the free part; exactly on budget is not over", () => {
  assert.deepEqual(freeTileView(split(10000, null, [c(2000)])).kind, "plain");
  assert.equal(freeTileView(split(10000, 8000, [c(2000)])).kind, "left");
});
test("FT4 no split given does not throw", () => { assert.equal(freeTileView(null).kind, "plain"); });
