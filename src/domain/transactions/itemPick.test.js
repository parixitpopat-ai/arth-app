import { test } from "node:test";
import assert from "node:assert/strict";
import { toggleItemQty, pickAllItems, quickAmount, itemChecked } from "./itemPick.js";

const li = (id, qty = 1, extra = {}) => ({ id, label: id, qty, unitPrice: 10, ...extra });

test("ticking an item gives the person the whole bought quantity; unticking takes it away", () => {
  const on = toggleItemQty([], li("a", 3));
  assert.deepEqual(on, [{ sourceItemId: "a", qty: "3" }]);
  assert.deepEqual(toggleItemQty(on, li("a", 3)), []);
});

test("other items on the row are left as they are, and an item without a quantity counts as 1", () => {
  const rows = [{ sourceItemId: "x", qty: "2" }];
  assert.deepEqual(toggleItemQty(rows, li("b", undefined)), [{ sourceItemId: "x", qty: "2" }, { sourceItemId: "b", qty: "1" }]);
});

test("a ticked item is one with a quantity above zero", () => {
  assert.equal(itemChecked([{ sourceItemId: "a", qty: "2" }], "a"), true);
  assert.equal(itemChecked([{ sourceItemId: "a", qty: "0" }], "a"), false);
  assert.equal(itemChecked([], "a"), false);
});

test("select all gives every item (not charges) its whole quantity", () => {
  const items = pickAllItems([li("a", 2), li("c", 1, { kind: "charge", chargeType: "delivery" }), li("b", 1)]);
  assert.deepEqual(items, [{ sourceItemId: "a", qty: "2" }, { sourceItemId: "b", qty: "1" }]);
});

test("whole and half amounts: half rounds to the paisa and the rest stays with the other half", () => {
  assert.equal(quickAmount("whole", 2000), "2000");
  assert.equal(quickAmount("half", 2000), "1000");
  assert.equal(quickAmount("half", 333), "166.5");
  assert.equal(quickAmount("half", 0), "");
  assert.equal(quickAmount("other", 100), "");
});
