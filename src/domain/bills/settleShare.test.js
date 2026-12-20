import { test } from "node:test";
import assert from "node:assert/strict";
import { canSettleShare } from "./settleShare.js";

const src = { kind: "txn", id: "t1" };
const link = (amount, personId = "p1", over = {}) => ({ type: "settlement_in", settlementLinks: [{ kind: "txn", id: "t1", personId, amount, ...over }] });
const owes = (amount, extra = {}) => ({ mode: "owes", amount, settled: false, ...extra });

test("nobody has paid yet: Settle is offered", () => {
  assert.equal(canSettleShare({ info: owes(500), left: 500, source: src, personId: "p1", txns: [] }), true);
});

test("a partial payment leaves Settle on, so the rest can be collected", () => {
  assert.equal(canSettleShare({ info: owes(500, { settledAmt: 200 }), left: 300, source: src, personId: "p1", txns: [link(200)] }), true);
});

test("a payment that covers the whole share hides Settle even if the share was never marked settled", () => {
  assert.equal(canSettleShare({ info: owes(500), left: 500, source: src, personId: "p1", txns: [link(500)] }), false);
});

test("a payment from someone else, or for another bill, does not hide it", () => {
  assert.equal(canSettleShare({ info: owes(500), left: 500, source: src, personId: "p1", txns: [link(500, "p2"), link(500, "p1", { id: "t9" })] }), true);
});

test("settled, nothing left, or not an owes share: no button", () => {
  assert.equal(canSettleShare({ info: owes(500, { settled: true }), left: 0, source: src, personId: "p1", txns: [] }), false);
  assert.equal(canSettleShare({ info: owes(500), left: 0, source: src, personId: "p1", txns: [] }), false);
  assert.equal(canSettleShare({ info: { mode: "paid", amount: 500 }, left: 500, source: src, personId: "p1", txns: [] }), false);
});
