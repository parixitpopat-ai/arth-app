import test from "node:test";
import assert from "node:assert/strict";
import { categoryShares, NO_CATEGORY } from "./categoryShares.js";

const bill = { id: "b", type: "expense", amount: 2400, catIds: ["g", "h", "b"], catId: "g", lineItems: [
  { label: "Milk", qty: 1, unitPrice: 60, amount: 60, catId: "g" }, { label: "Atta", qty: 1, unitPrice: 240, amount: 240, catId: "g" }, { label: "Oil", qty: 1, unitPrice: 1100, amount: 1100, catId: "g" },
  { label: "Floor cleaner", qty: 1, unitPrice: 200, amount: 200, catId: "h" }, { label: "Garbage bags", qty: 1, unitPrice: 400, amount: 400, catId: "h" }, { label: "Diapers", qty: 1, unitPrice: 400, amount: 400, catId: "b" } ] };

test("CS1: a mixed supermarket bill lands in each category by its items, not evenly", () => {
  assert.deepEqual(categoryShares(bill, 2400, ["g", "h", "b"]), { g: 1400, h: 600, b: 400 });
});
test("CS2: saved category amounts win over the item lines", () => {
  assert.deepEqual(categoryShares({ ...bill, catAllocations: { g: 1000, h: 1000, b: 400 } }, 2400, ["g", "h", "b"]), { g: 1000, h: 1000, b: 400 });
});
test("CS3: nothing better than the category list: an even split, as before", () => {
  assert.deepEqual(categoryShares({ id: "x", amount: 300, catIds: ["a", "b", "c"] }, 300, ["a", "b", "c"]), { a: 100, b: 100, c: 100 });
});
test("CS4: only your part counts, in the same proportions", () => {
  assert.deepEqual(categoryShares(bill, 1200, ["g", "h", "b"]), { g: 700, h: 300, b: 200 });
});
test("CS5: one category, no lines: the whole of it", () => {
  assert.deepEqual(categoryShares({ id: "y", amount: 90, catId: "a" }, 90, ["a"]), { a: 90 });
});
test("CS6: lines with no category are reported as uncategorised, so the shares still add up to what was spent", () => {
  const s = categoryShares({ id: "z", amount: 100, catIds: ["a"], lineItems: [{ qty: 1, unitPrice: 60, amount: 60, catId: "a" }, { qty: 1, unitPrice: 40, amount: 40, catId: "" }] }, 100, ["a"]);
  assert.deepEqual(s, { a: 60, [NO_CATEGORY]: 40 });
});
test("CS7: no amount or no category gives nothing", () => {
  assert.deepEqual(categoryShares({ id: "q", amount: 0 }, 0, []), {});
  assert.deepEqual(categoryShares({ id: "q", amount: 50 }, 50, []), {});
});
