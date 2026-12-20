import test from "node:test";
import assert from "node:assert/strict";
import { itemsOf, whatFor, mergeWhat, messageLines, hideAmounts, categoryLookups } from "./whatFor.js";

const lines = [{ id: "l1", label: "Milk 1 L", qty: 1, unitPrice: 70 }, { id: "l2", label: "Bread", qty: 1, unitPrice: 45 }, { id: "l3", label: "Eggs (12)", qty: 1, unitPrice: 90 }];
const subLabel = id => ({ dairy: "Dairy" }[id] || "");
const catName = id => ({ groc: "Groceries", home: "Home & Kitchen" }[id] || "");
const opt = { subLabel, catName };

test("W1 the whole expense is theirs: all its items, with amounts that add up", () => {
  const w = whatFor({ lineItems: lines, amount: 205, catId: "groc" }, { partAmount: 205, ...opt });
  assert.equal(w.kind, "items");
  assert.deepEqual(w.items, [{ label: "Milk 1 L", amount: 70 }, { label: "Bread", amount: 45 }, { label: "Eggs (12)", amount: 90 }]);
});
test("W2 a share of a shared shop (no items given to anyone) lists NO items: Arth cannot say which are theirs; it falls back to the category", () => {
  const w = whatFor({ lineItems: lines, amount: 205, catId: "groc" }, { partAmount: 102.5, ...opt });
  assert.deepEqual([w.kind, w.text], ["cat", "Groceries"]);
});
test("W3 items given to people: a person sees only their own, with their share of the charges; someone with none sees none of the others'", () => {
  const t = { lineItems: lines, catId: "groc", allocations: [{ targetId: "x", items: [{ sourceItemId: "l1", qty: 1, amount: 70 }, { sourceItemId: "l3", qty: 1, amount: 90 }], chargeAmount: 10 }, { targetId: "y", items: [{ sourceItemId: "l2", qty: 1, amount: 45 }] }] };
  const w = whatFor(t, { personId: "x", partAmount: 170, ...opt });
  assert.deepEqual(w.items, [{ label: "Milk 1 L", amount: 70 }, { label: "Eggs (12)", amount: 90 }, { label: "Charges", amount: 10 }]);
  assert.notEqual(whatFor(t, { personId: "z", partAmount: 5, ...opt }).kind, "items");
});
test("W4 no items: the sub-category (joined, no repeats), then the category, then nothing", () => {
  assert.equal(whatFor({ subIds: ["dairy"], catId: "groc" }, opt).text, "Dairy");
  assert.equal(whatFor({ subIds: ["dairy", "dairy"] }, opt).text, "Dairy");
  const c = whatFor({ catIds: ["groc", "home"] }, opt); assert.deepEqual([c.kind, c.text], ["cat", "Groceries, Home & Kitchen"]);
  assert.equal(whatFor({}, opt).kind, "none"); assert.equal(whatFor(null, opt).kind, "none");
});
test("W5 a gap between the item amounts and their part is one line 'Charges and rounding', so the lines add up; delivery and GST count as Charges", () => {
  const t = { lineItems: [...lines, { id: "c1", kind: "charge", chargeType: "delivery", label: "Delivery", qty: 1, unitPrice: 15 }], amount: 222 };
  assert.equal(itemsOf(t).items.at(-1).label, "Charges"); assert.equal(itemsOf(t).items.at(-1).paise, 1500);
  const w = whatFor(t, { partAmount: 222, ...opt });                       // 2 rupees of rounding more than the lines
  assert.deepEqual(w.items.at(-1), { label: "Charges and rounding", amount: 17 });
  assert.equal(w.items.reduce((s, x) => s + x.amount, 0), 222);
  const plain = whatFor({ lineItems: lines, amount: 210 }, { partAmount: 210, ...opt });   // no charges line: the gap is its own line
  assert.deepEqual(plain.items.at(-1), { label: "Charges and rounding", amount: 5 });
});
test("W6 items that add up to MORE than the part cannot be trusted: category instead; an item with no price gives names only", () => {
  assert.equal(whatFor({ lineItems: lines, amount: 100, catId: "groc" }, { partAmount: 100, ...opt }).kind, "cat");
  const noPrice = whatFor({ lineItems: [{ id: "a", label: "Milk", qty: 1, unitPrice: 70 }, { id: "b", label: "Curd", qty: 1, unitPrice: 0 }], amount: 70 }, { partAmount: 70, ...opt });
  assert.deepEqual([noPrice.kind, noPrice.items.map(i => i.amount)], ["items", [null, null]]);
});
test("W7 merging several parts: items together when every part has items, otherwise one text", () => {
  const a = { kind: "items", items: [{ label: "Milk", amount: 70 }], text: "Milk" }, b = { kind: "items", items: [{ label: "Bread", amount: 45 }], text: "Bread" };
  assert.deepEqual(mergeWhat([a, b]).items.map(i => i.label), ["Milk", "Bread"]);
  const mixed = mergeWhat([a, { kind: "cat", items: [], text: "Groceries" }]); assert.deepEqual([mixed.kind, mixed.text], ["text", "Milk, Groceries"]);
  assert.equal(mergeWhat([{ kind: "none", items: [], text: "" }, { kind: "cat", items: [], text: "Groceries" }]).text, "Groceries");
  assert.equal(mergeWhat([]).kind, "none");
});
test("W8 message lines: one per item with its amount; names only is one line with the entry's amount; no vendor when something is known; the title when nothing is", () => {
  const items = { kind: "items", items: [{ label: "Milk", amount: 70 }, { label: "Bread", amount: 45 }], text: "Milk, Bread" };
  assert.deepEqual(messageLines(items, { title: "Blinkit", amount: 115 }), ["Milk - 70", "Bread - 45"]);
  assert.deepEqual(messageLines(hideAmounts(items), { title: "Blinkit", amount: 60 }), ["Milk, Bread - 60"]);
  assert.deepEqual(messageLines({ kind: "sub", items: [], text: "Dairy" }, { title: "Blinkit", amount: 260 }), ["Dairy - 260"]);
  assert.deepEqual(messageLines({ kind: "none", items: [], text: "" }, { title: "Cash to vendor", amount: 300 }), ["Cash to vendor - 300"]);
  assert.deepEqual(messageLines(null, { title: "Blinkit", amount: 5, prefix: "Xena - " }), ["Xena - Blinkit - 5"]);
});

test("W9 a sub-category is shown by its own name; only a vague one keeps its category in front", () => {
  const { subLabel: sl } = categoryLookups([{ id: "groc", name: "Groceries", subs: [{ id: "g1", name: "Coffee Powder" }, { id: "g2", name: "Other" }] }, { id: "tr", name: "Transport", subs: [{ id: "t1", name: "Servicing & Repairs" }] }]);
  assert.equal(sl("g1", "groc"), "Coffee Powder"); assert.equal(sl("t1", "tr"), "Servicing & Repairs");
  assert.equal(sl("g2", "groc"), "Groceries › Other"); assert.equal(sl("nope", "groc"), "");
});

test("an entry spread over more than two sub-categories reads 'Blinkit · 6 items', not a list of four names", () => {
  const lines = ["a", "b", "c", "d", "e", "f"].map((id, i) => ({ id, label: "Item " + id, qty: 1, unitPrice: 10 + i }));
  const t = { merchant: "Blinkit", lineItems: lines, amount: 100, catId: "groc", subIds: ["s1", "s2", "s3", "s4"] };
  const w = whatFor(t, { partAmount: 50, subLabel: id => ({ s1: "Dairy", s2: "Snacks", s3: "Fruit", s4: "Cleaning" })[id], catName: () => "Groceries" });
  assert.deepEqual([w.kind, w.text], ["text", "Blinkit · 6 items"]);
});

test("two sub-categories or fewer still read as the names; with no items to count the names stay", () => {
  const two = whatFor({ merchant: "Blinkit", lineItems: [{ id: "a", label: "x", qty: 1, unitPrice: 5 }], amount: 9, subIds: ["s1", "s2"] }, { partAmount: 4, subLabel: id => id === "s1" ? "Dairy" : "Snacks" });
  assert.deepEqual([two.kind, two.text], ["sub", "Dairy, Snacks"]);
  const four = whatFor({ merchant: "Blinkit", amount: 9, subIds: ["s1", "s2", "s3"] }, { subLabel: id => id });
  assert.equal(four.kind, "sub");
});

test("more than two categories with no sub-categories also collapses; one item is 'item'", () => {
  const t = { desc: "Big Basket", lineItems: [{ id: "a", label: "x", qty: 1, unitPrice: 5 }], amount: 5, catIds: ["a", "b", "c"] };
  const w = whatFor(t, { partAmount: 2, catName: id => id.toUpperCase() });
  assert.deepEqual([w.kind, w.text], ["text", "Big Basket · 1 item"]);
});
