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
  assert.equal(byId.t2.parts[0].what.text, "Dairy");
  assert.equal(byId.t3.parts[0].what.text, "Home & Kitchen");
  assert.equal(byId.t4.what, undefined); assert.equal(byId.t4.parts[0].what, undefined);
});
test("SW2 group message: items first (one line each, with amount), else the sub-category, else the category; the vendor only when nothing is known", () => {
  const items = gl().items.map(i => ({ ...i, on: true }));
  const smart = buildGroupExpenseMessage(items, { groupName: "Galaxy", from: "2026-11-01", to: "2026-11-30", showNames: false });
  assert.match(smart, /Xena - Milk 1 L - 70\nXena - Bread - 45\nXena - Paneer - 110\n/);
  assert.match(smart, /Xena - Dairy - 260/);
  assert.match(smart, /Xena - Home & Kitchen - 678/);
  assert.match(smart, /Xena - Cash to vendor - 300/);
  assert.doesNotMatch(smart, /Blinkit|Amazon|Soap/);
  assert.match(smart, /Sum - 1463/);
  const short = buildGroupExpenseMessage(items, { groupName: "Galaxy", from: "2026-11-01", to: "2026-11-30", showNames: false, detail: "vendor" });
  assert.doesNotMatch(short, /Milk|Groceries|Home/); assert.match(short, /Blinkit - 225\nXena - Blinkit - 260/);
  const named = buildGroupExpenseMessage(items, { groupName: "Galaxy", from: "2026-11-01", to: "2026-11-30", showNames: true });
  assert.match(named, /Xena - expenses\nMilk 1 L - 70\nBread - 45\nPaneer - 110\n/);
});
test("SW3 only-unpaid: a part that is partly paid hides the item amounts, as they no longer add up", () => {
  const t = TXNS.map(x => x.id === "t1" ? { ...x, people: { x: owes(225, 100) } } : x);
  const open = unpaidOnly(gl({ txns: t }).items).find(i => i.id === "t1");
  assert.equal(open.total, 125);
  assert.deepEqual(open.parts[0].what.items.map(i => i.amount), [null, null, null]);
  const msg = buildGroupExpenseMessage(unpaidOnly(gl({ txns: t }).items).map(i => ({ ...i, on: true })), { groupName: "G", from: "2026-11-01", to: "2026-11-30", showNames: false });
  assert.match(msg, /Xena - Milk 1 L, Bread, Paneer - 125/);   // names only on one line, at what is still owed
});
test("SW4 person statement: the simple message follows the same rule, and a part-paid charge shows names only at what is due", () => {
  const st = buildPersonStatement({ personId: "x", txns: TXNS, bills: [], from: "2026-11-01", to: "2026-11-30", nameOf, ...lk });
  const lines = statementLines(st).map(l => ({ ...l, on: true }));
  const msg = buildSimpleMessage(lines);
  assert.match(msg, /Milk 1 L - 70\nBread - 45\nPaneer - 110\nDairy - 260\nHome & Kitchen - 678\nCash to vendor - 300\n/);
  assert.doesNotMatch(msg, /Blinkit|Amazon|Soap/); assert.match(msg, /Total = 1463/);
  assert.match(buildSimpleMessage(lines, { detail: "vendor" }), /Blinkit - 225\nBlinkit - 260/);
  const paid = [...TXNS, { id: "pay1", type: "settlement_in", date: "2026-11-25", amount: 100, fromPersonId: "x", settlementLinks: [{ kind: "txn", id: "t1", personId: "x", amount: 100 }] }];
  const st2 = buildPersonStatement({ personId: "x", txns: paid, bills: [], from: "2026-11-01", to: "2026-11-30", nameOf, ...lk });
  assert.match(buildSimpleMessage(statementLines(st2).map(l => ({ ...l, on: true }))), /Milk 1 L, Bread, Paneer - 125\n/);
});
test("SW6 a bill keeps its own name and gets nothing added", () => {
  const bt = [{ id: "p1", type: "expense", merchant: "PWD", desc: "Water", date: "2026-11-15", amount: 600, catId: "groc", groupId: "g1", isBillPayment: true, paidBillId: "b1", paidBillName: "Water bill", people: { x: owes(200) } }];
  const bl = [{ id: "b1", name: "Water bill", amount: 600, billDate: "2026-11-14", groupId: "g1", status: "paid", paidByTxnId: "p1" }];
  const it = buildGroupExpenseList({ groupId: "g1", memberIds: ["x"], meId: null, from: "2026-11-01", to: "2026-11-30", nameOf, txns: bt, bills: bl, ...lk }).items[0];
  assert.equal(it.what, undefined); assert.equal(it.parts[0].what, undefined);
});
test("SW5 without name lookups nothing breaks: entries with no items simply have nothing extra", () => {
  const items = buildGroupExpenseList({ groupId: "g1", memberIds: ["x"], meId: null, from: "2026-11-01", to: "2026-11-30", nameOf, txns: TXNS, bills: [] }).items;
  assert.equal(items.find(i => i.id === "t3").what, undefined);
});

import { plainAmount } from "../person/statementMessage.js";
test("SY1 amounts in a message carry the ₹ when asked, grouped the Indian way; without a symbol they are as before", () => {
  assert.equal(plainAmount(1687, { symbol: "₹", group: true }), "₹1,687");
  assert.equal(plainAmount(118080, { symbol: "₹", group: true }), "₹1,18,080");
  assert.equal(plainAmount(19347.4, { symbol: "₹", group: true }), "₹19,347.40");
  assert.equal(plainAmount(0.5, { symbol: "₹", group: true }), "₹0.50");
  assert.equal(plainAmount(1687), "1687"); assert.equal(plainAmount(838.4), "838.40");
});
test("SY2 the group message and the simple message put ₹ on every amount: lines, Sum, totals and the category break-up", () => {
  const items = gl().items.map(i => ({ ...i, on: true }));
  const msg = buildGroupExpenseMessage(items, { groupName: "G", from: "2026-11-01", to: "2026-11-30", showNames: false, symbol: "₹", breakup: { rows: [{ name: "Groceries", amount: 485, pct: 33.2 }] } });
  assert.match(msg, /Xena - Milk 1 L - ₹70\nXena - Bread - ₹45\nXena - Paneer - ₹110\n/);
  assert.match(msg, /Sum - ₹1,463/); assert.match(msg, /Groceries - ₹485 \(33\.2%\)/);
  assert.doesNotMatch(msg, / - \d/);                                         // no amount without the symbol
  const st = buildPersonStatement({ personId: "x", txns: TXNS, bills: [], from: "2026-11-01", to: "2026-11-30", nameOf, ...lk });
  const simple = buildSimpleMessage(statementLines(st).map(l => ({ ...l, on: true })), { symbol: "₹" });
  assert.match(simple, /Milk 1 L - ₹70\n/); assert.match(simple, /Total = ₹1,463/);
  assert.doesNotMatch(buildSimpleMessage(statementLines(st).map(l => ({ ...l, on: true }))), /₹/);
});

test("GI1 items given to the GROUP on an expense (a group row, not a person row) are what the group's part says: its items with amounts, not the category", () => {
  const li = [{ id: "a", label: "Body Wash", qty: 1, unitPrice: 120 }, { id: "b", label: "Hand Wash", qty: 1, unitPrice: 90 }, { id: "c", label: "Chakki Atta", qty: 1, unitPrice: 250 }, { id: "d", label: "Own shampoo", qty: 1, unitPrice: 300 }];
  const t = { id: "bl", type: "expense", merchant: "Blinkit", date: "2026-11-10", amount: 780, groupId: "g1", catId: "groc", catIds: ["groc"], lineItems: li,
    groupCollectiveAmount: 470, groupAllocations: [{ groupId: "g1", amount: 470, mode: "owes" }],
    allocations: [{ id: "r1", targetType: "group", targetId: "g1", amount: 470, mode: "owes", items: [{ sourceItemId: "a", qty: 1, amount: 120 }, { sourceItemId: "b", qty: 1, amount: 90 }, { sourceItemId: "c", qty: 1, amount: 250 }], chargeAmount: 10 }] };
  const list = buildGroupExpenseList({ groupId: "g1", memberIds: ["x"], meId: null, from: "2026-11-01", to: "2026-11-30", nameOf, txns: [t], bills: [], ...lk });
  const w = list.items[0].parts[0].what;
  assert.equal(w.kind, "items");
  assert.deepEqual(w.items, [{ label: "Body Wash", amount: 120 }, { label: "Hand Wash", amount: 90 }, { label: "Chakki Atta", amount: 250 }, { label: "Charges", amount: 10 }]);   // not the "Own shampoo": that is not the group's
  const msg = buildGroupExpenseMessage(list.items.map(i => ({ ...i, on: true })), { groupName: "G", from: "2026-11-01", to: "2026-11-30", showNames: false, symbol: "₹" });
  assert.match(msg, /Body Wash - ₹120\nHand Wash - ₹90\nChakki Atta - ₹250\nCharges - ₹10\n/);
  assert.doesNotMatch(msg, /Blinkit|Own shampoo|Groceries/);
});
