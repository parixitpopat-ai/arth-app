import test from "node:test";
import assert from "node:assert/strict";
import { buildGroupExpenseList, unpaidOnly } from "../group/expenseList.js";
import { buildGroupExpenseMessage } from "../group/expenseMessage.js";
import { buildPersonStatement } from "../person/personStatement.js";
import { statementLines, buildSimpleMessage } from "../person/statementMessage.js";
import { categoryLookups } from "./whatFor.js";

const cats = [{ id: "groc", name: "Groceries", subs: [{ id: "dairy", name: "Dairy" }] }, { id: "home", name: "Home & Kitchen", subs: [] }];
const lk = categoryLookups(cats);
const nameOf = id => ({ x: "Xena", me: "Me" }[id] || id);
const owes = (amount, settledAmt = 0) => ({ amount, mode: "owes", settled: settledAmt >= amount, settledAmt, remainingAmt: Math.max(0, amount - settledAmt) });
const lineItems = [{ id: "l1", label: "Milk 1 L", qty: 1, unitPrice: 70 }, { id: "l2", label: "Bread", qty: 1, unitPrice: 45 }, { id: "l3", label: "Paneer", qty: 1, unitPrice: 110 }, { id: "l4", label: "Soap", qty: 1, unitPrice: 730 }];
const TXNS = [
  // Blinkit: a 955 shop, Xena was given Milk, Bread and Paneer (225); the rest is the payer's own
  { id: "t1", type: "expense", merchant: "Blinkit", date: "2026-11-12", amount: 955, catId: "groc", lineItems, groupId: "g1", people: { x: owes(225) },
    allocations: [{ id: "a1", targetType: "person", targetId: "x", amount: 225, mode: "owes", items: [{ sourceItemId: "l1", qty: 1, amount: 70 }, { sourceItemId: "l2", qty: 1, amount: 45 }, { sourceItemId: "l3", qty: 1, amount: 110 }] }] },
  { id: "t2", type: "expense", merchant: "Blinkit", date: "2026-11-14", amount: 260, catId: "groc", subIds: ["dairy"], groupId: "g1", people: { x: owes(260) } },
  { id: "t3", type: "expense", merchant: "Amazon", date: "2026-11-17", amount: 678, catId: "home", groupId: "g1", people: { x: owes(678) } },
  { id: "t4", type: "expense", merchant: "Cash to vendor", date: "2026-11-20", amount: 300, groupId: "g1", people: { x: owes(300) } },
];
const gl = (extra = {}) => buildGroupExpenseList({ groupId: "g1", memberIds: ["x"], meId: null, from: "2026-11-01", to: "2026-11-30", nameOf, txns: TXNS, bills: [], ...lk, ...extra });

test("SW1 group list: each part says what it was for: items (only theirs), sub-category, category, or nothing", () => {
  const byId = Object.fromEntries(gl().items.map(i => [i.id, i]));
  assert.deepEqual(byId.t1.parts[0].what.items, [{ label: "Milk 1 L", amount: 70 }, { label: "Bread", amount: 45 }, { label: "Paneer", amount: 110 }]);   // not the Soap
  assert.equal(byId.t2.parts[0].what.text, "Groceries › Dairy");
  assert.equal(byId.t3.parts[0].what.text, "Home & Kitchen");
  assert.equal(byId.t4.what, undefined); assert.equal(byId.t4.parts[0].what, undefined);
});
test("SW2 group message: items listed under their line with amounts, sub-category and category inline, vendor-only keeps the short message", () => {
  const items = gl().items.map(i => ({ ...i, on: true }));
  const smart = buildGroupExpenseMessage(items, { groupName: "Galaxy", from: "2026-11-01", to: "2026-11-30", showNames: false });
  assert.match(smart, /Blinkit - 225\n   Milk 1 L - 70\n   Bread - 45\n   Paneer - 110\n/);
  assert.match(smart, /Blinkit \(Groceries › Dairy\) - 260/);
  assert.match(smart, /Amazon \(Home & Kitchen\) - 678/);
  assert.match(smart, /Cash to vendor - 300/);
  assert.match(smart, /Sum - 1463/);
  const short = buildGroupExpenseMessage(items, { groupName: "Galaxy", from: "2026-11-01", to: "2026-11-30", showNames: false, detail: "vendor" });
  assert.doesNotMatch(short, /Milk|Groceries|Home/); assert.match(short, /Blinkit - 225\nXena - Blinkit - 260/);
  const named = buildGroupExpenseMessage(items, { groupName: "Galaxy", from: "2026-11-01", to: "2026-11-30", showNames: true });
  assert.match(named, /Blinkit - 225\n   Milk 1 L - 70/);
});
test("SW3 only-unpaid: a part that is partly paid hides the item amounts, as they no longer add up", () => {
  const t = TXNS.map(x => x.id === "t1" ? { ...x, people: { x: owes(225, 100) } } : x);
  const open = unpaidOnly(gl({ txns: t }).items).find(i => i.id === "t1");
  assert.equal(open.total, 125);
  assert.deepEqual(open.parts[0].what.items.map(i => i.amount), [null, null, null]);
});
test("SW4 person statement: the line says what it was for; the simple message follows, and a part-paid charge shows names only", () => {
  const st = buildPersonStatement({ personId: "x", txns: TXNS, bills: [], from: "2026-11-01", to: "2026-11-30", nameOf, ...lk });
  const lines = statementLines(st).map(l => ({ ...l, on: true }));
  const msg = buildSimpleMessage(lines);
  assert.match(msg, /Blinkit - 225\n   Milk 1 L - 70\n   Bread - 45\n   Paneer - 110\n/);
  assert.match(msg, /Blinkit \(Groceries › Dairy\) - 260/);
  assert.match(msg, /Total = 1463/);
  assert.doesNotMatch(buildSimpleMessage(lines, { detail: "vendor" }), /Milk|Dairy/);
  const paid = TXNS.map(x => x.id === "t1" ? { ...x, people: { x: owes(225, 100) } } : x);
  const st2 = buildPersonStatement({ personId: "x", txns: paid, bills: [], from: "2026-11-01", to: "2026-11-30", nameOf, ...lk });
  assert.equal(st2.sections[0].items[0].what.kind, "items");
});
test("SW5 without name lookups nothing breaks: entries with no items simply have nothing extra", () => {
  const items = buildGroupExpenseList({ groupId: "g1", memberIds: ["x"], meId: null, from: "2026-11-01", to: "2026-11-30", nameOf, txns: TXNS, bills: [] }).items;
  assert.equal(items.find(i => i.id === "t3").what, undefined);
});
