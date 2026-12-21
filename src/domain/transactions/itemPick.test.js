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

import { assignItemsToRow, releaseItems, ownerRowOf } from "./itemPick.js";

const rowsOf = () => [
  { id: "r1", targetType: "person", targetId: "sp", items: [{ sourceItemId: "a", qty: "2" }] },
  { id: "r2", targetType: "person", targetId: "mom", items: [{ sourceItemId: "b", qty: "1" }] },
];
const items9 = [li("a", 2), li("b", 1), li("c", 1), li("d", 1)];

test("select several, assign once: the chosen items go to that person with their whole quantity", () => {
  const out = assignItemsToRow(rowsOf(), ["c", "d"], "r1", items9);
  assert.deepEqual(out.find(r => r.id === "r1").items, [{ sourceItemId: "a", qty: "2" }, { sourceItemId: "c", qty: "1" }, { sourceItemId: "d", qty: "1" }]);
  assert.equal(out.find(r => r.id === "r1").byItems, true);
  assert.equal(out.find(r => r.id === "r1").amount, "");
});

test("an item moved to one person leaves the other person it was with", () => {
  const out = assignItemsToRow(rowsOf(), ["b"], "r1", items9);
  assert.deepEqual(out.find(r => r.id === "r2").items, []);
  assert.ok(itemChecked(out.find(r => r.id === "r1").items, "b"));
});

test("a charge in the selection is ignored, and an unknown row changes nothing", () => {
  const withCharge = [...items9, li("z", 1, { kind: "charge", chargeType: "delivery" })];
  const out = assignItemsToRow(rowsOf(), ["z"], "r1", withCharge);
  assert.deepEqual(out.find(r => r.id === "r1").items, [{ sourceItemId: "a", qty: "2" }]);
  assert.deepEqual(assignItemsToRow(rowsOf(), ["c"], "nope", items9), rowsOf());
});

test("mine: releasing items takes them off every person", () => {
  const out = releaseItems(rowsOf(), ["a", "b"]);
  assert.deepEqual(out.map(r => r.items), [[], []]);
});

test("who an item is with, for showing next to it", () => {
  assert.equal(ownerRowOf(rowsOf(), "b").id, "r2");
  assert.equal(ownerRowOf(rowsOf(), "c"), null);
});
