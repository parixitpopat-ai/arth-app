import test from "node:test";
import assert from "node:assert/strict";
import { categoryRows } from "./categoryRows.js";

const mine = t => Number(t.amount) || 0, ids = t => (t.catIds || [t.catId]).filter(Boolean);
test("CR1: a mixed bill becomes one row per category with that category's own amount", () => {
  const bill = { id: "b", type: "expense", date: "2026-12-05", desc: "Supermarket", amount: 2400, catIds: ["g", "h"], lineItems: [{ qty: 1, unitPrice: 1800, amount: 1800, catId: "g" }, { qty: 1, unitPrice: 600, amount: 600, catId: "h" }] };
  assert.deepEqual(categoryRows([bill], { myAmount: mine, idsOf: ids }).map(r => [r.catId, r.amount, r.desc]), [["g", 1800, "Supermarket"], ["h", 600, "Supermarket"]]);
});
test("CR2: income, old dates and zero amounts are left out; the item with no category is not a row", () => {
  const list = [{ id: "i", type: "income", date: "2026-12-01", amount: 500, catId: "g" }, { id: "o", type: "expense", date: "2025-01-01", amount: 10, catId: "g" }, { id: "z", type: "expense", date: "2026-12-01", amount: 0, catId: "g" },
    { id: "p", type: "expense", date: "2026-12-02", amount: 100, catIds: ["g"], lineItems: [{ qty: 1, unitPrice: 60, amount: 60, catId: "g" }, { qty: 1, unitPrice: 40, amount: 40, catId: "" }] }];
  assert.deepEqual(categoryRows(list, { myAmount: mine, idsOf: ids, since: "2026-06-01" }).map(r => [r.id, r.amount]), [["p:g", 60]]);
});
