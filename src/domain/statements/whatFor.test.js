import test from "node:test";
import assert from "node:assert/strict";
import { itemsOf, whatFor, mergeWhat, whatLines } from "./whatFor.js";

const lines = [{ id: "l1", label: "Milk 1 L", qty: 1, unitPrice: 70 }, { id: "l2", label: "Bread", qty: 1, unitPrice: 45 }, { id: "l3", label: "Eggs (12)", qty: 1, unitPrice: 90 }];
const subLabel = id => ({ dairy: "Groceries › Dairy" }[id] || "");
const catName = id => ({ groc: "Groceries", home: "Home & Kitchen" }[id] || "");
const opt = { subLabel, catName };

test("W1 an itemised expense lists its items, with amounts when they add up to the part", () => {
  const w = whatFor({ lineItems: lines, amount: 205, catId: "groc" }, { partAmount: 205, ...opt });
  assert.equal(w.kind, "items");
  assert.deepEqual(w.items, [{ label: "Milk 1 L", amount: 70 }, { label: "Bread", amount: 45 }, { label: "Eggs (12)", amount: 90 }]);
});
test("W2 a half-share is never made to look like the whole price: names only when the amounts do not add up to the part", () => {
  const w = whatFor({ lineItems: lines, amount: 205 }, { partAmount: 102.5, ...opt });
  assert.deepEqual(w.items.map(i => i.amount), [null, null, null]);
});
test("W3 items given to people: a person sees only their own items, with their charges share", () => {
  const t = { lineItems: lines, allocations: [{ targetId: "x", items: [{ sourceItemId: "l1", qty: 1, amount: 70 }, { sourceItemId: "l3", qty: 1, amount: 90 }], chargeAmount: 10 }, { targetId: "y", items: [{ sourceItemId: "l2", qty: 1, amount: 45 }] }] };
  const w = whatFor(t, { personId: "x", partAmount: 170, ...opt });
  assert.deepEqual(w.items, [{ label: "Milk 1 L", amount: 70 }, { label: "Eggs (12)", amount: 90 }, { label: "Charges", amount: 10 }]);
  const none = whatFor(t, { personId: "z", partAmount: 5, ...opt });
  assert.notEqual(none.kind, "items");                       // z has none of the items: never shown someone else's
});
test("W4 no items: the sub-category, joined when there are several; then the category; then nothing", () => {
  assert.equal(whatFor({ subIds: ["dairy"], catId: "groc" }, opt).text, "Groceries › Dairy");
  assert.equal(whatFor({ subIds: ["dairy", "dairy"] }, opt).text, "Groceries › Dairy");
  const c = whatFor({ catIds: ["groc", "home"] }, opt); assert.deepEqual([c.kind, c.text], ["cat", "Groceries, Home & Kitchen"]);
  assert.equal(whatFor({ catId: "home" }, opt).kind, "cat");
  assert.equal(whatFor({}, opt).kind, "none"); assert.equal(whatFor(null, opt).kind, "none");
});
test("W5 delivery, GST and other charges are one extra item; an item with no name is left out", () => {
  const t = { lineItems: [...lines, { id: "c1", kind: "charge", chargeType: "delivery", label: "Delivery", qty: 1, unitPrice: 15 }, { id: "n", label: "", qty: 1, unitPrice: 9 }] };
  assert.equal(itemsOf(t).at(-1).label, "Charges"); assert.equal(itemsOf(t).at(-1).paise, 1500); assert.equal(itemsOf(t).length, 4);
});
test("W6 several people's parts merge into one description", () => {
  const a = { kind: "items", items: [{ label: "Milk", amount: 70 }], text: "Milk" }, b = { kind: "items", items: [{ label: "Bread", amount: 45 }], text: "Bread" };
  assert.deepEqual(mergeWhat([a, b]).items.map(i => i.label), ["Milk", "Bread"]);
  assert.equal(mergeWhat([{ kind: "none", items: [], text: "" }, { kind: "cat", items: [], text: "Groceries" }]).text, "Groceries");
  assert.equal(mergeWhat([]).kind, "none");
});
test("W7 message lines: items go under the line, indented; a sub-category or category goes inline", () => {
  const items = whatLines({ kind: "items", items: [{ label: "Milk", amount: 70 }, { label: "Bread", amount: null }], text: "Milk, Bread" });
  assert.deepEqual(items, { inline: "", under: ["   Milk - 70", "   Bread"] });
  assert.deepEqual(whatLines({ kind: "sub", items: [], text: "Groceries › Dairy" }), { inline: " (Groceries › Dairy)", under: [] });
  assert.deepEqual(whatLines({ kind: "none", items: [], text: "" }), { inline: "", under: [] });
  assert.deepEqual(whatLines(null), { inline: "", under: [] });
});
