import { test } from "node:test";
import assert from "node:assert/strict";
import { commitmentPaid } from "./commitmentPaid.js";

test("spent at least the amount: paid", () => {
  assert.deepEqual(commitmentPaid({ amount: 5000, spent: 5000 }), { state: "paid", spent: 5000, left: 0 });
  assert.equal(commitmentPaid({ amount: 5000, spent: 6200 }).state, "paid");
});

test("something spent but not all: part paid, with what is left", () => {
  assert.deepEqual(commitmentPaid({ amount: 5000, spent: 1500 }), { state: "part", spent: 1500, left: 3500 });
});

test("nothing spent yet: due", () => {
  assert.equal(commitmentPaid({ amount: 5000, spent: 0 }).state, "due");
  assert.equal(commitmentPaid({ amount: 5000, spent: null }).state, "due");
});

test("a skipped month or a commitment with no amount has no paid state", () => {
  assert.equal(commitmentPaid({ amount: 5000, spent: 5000, skipped: true }).state, "none");
  assert.equal(commitmentPaid({ amount: 0, spent: 10 }).state, "none");
});

test("a rupee of rounding does not leave it part paid", () => {
  assert.equal(commitmentPaid({ amount: 1000, spent: 999.5 }).state, "paid");
});
