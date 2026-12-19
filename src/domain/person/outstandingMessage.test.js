import test from "node:test";
import assert from "node:assert/strict";
import { outstandingItems, buildOutstandingMessage } from "./outstandingMessage.js";

const owes = (a, set = 0) => ({ amount: a, mode: "owes", settled: set >= a, settledAmt: set, remainingAmt: Math.max(0, a - set) });
// 4 expenses Sachin owes on (9,324.20) and 4 PAID bills whose payment carries no split (2,576.82): the page balance counts all of them
const TXNS = [
  { id: "t1", type: "expense", desc: "Public Works Department (Goa)", date: "2026-11-23", amount: 1180.8, people: { s: owes(1180.8) } },
  { id: "t2", type: "expense", desc: "Goa Electricity Dept", date: "2026-08-10", amount: 6322.4, people: { s: owes(6322.4) } },
  { id: "t3", type: "expense", desc: "Public Works Department (Goa)", date: "2026-10-22", amount: 982.6, people: { s: owes(982.6) } },
  { id: "t4", type: "expense", desc: "Public Works Department (Goa)", date: "2026-07-09", amount: 838.4, people: { s: owes(838.4) } },
  ...["b1", "b2", "b3", "b4"].map(id => ({ id: "p" + id, type: "expense", desc: "Bill payment", date: "2026-08-01", amount: 3000, paidBillId: id, isBillPayment: true })),
];
const bill = (id, name, amt, due) => ({ id, name, amount: amt * 2, billDate: due.slice(0, 7) + "-01", dueDate: due, status: "paid", paidByTxnId: "p" + id, splitPeople: { s: owes(amt) } });
const BILLS = [bill("b1", "Public Works Department (Goa)", 858.4, "2026-08-02"), bill("b2", "Public Works Department (Goa)", 1065.6, "2026-09-16"), bill("b3", "Common Meter", 300.85, "2026-10-12"), bill("b4", "Common Meter", 351.97, "2026-11-13")];

test("OM1 the message lists every item the balance counts, including paid bills whose share is still owed, and the lines add up to the total", () => {
  const items = outstandingItems("s", TXNS, BILLS, "me");
  assert.equal(items.length, 8);
  const sum = Math.round(items.reduce((a, i) => a + i.amount * 100, 0)) / 100;
  assert.equal(sum, 11901.02);
  const msg = buildOutstandingMessage({ name: "Sachin", items, owesMe: 11901.02 });
  assert.match(msg, /Your total outstanding is ₹11901\.02 against 8 items/);
  assert.match(msg, /Total - ₹11901\.02/);
  assert.equal((msg.match(/Your Share - /g) || []).length, 8);
});
test("OM2 a gap between the items and the balance (a payback or petty cash already taken off) is one line, so the lines still add up", () => {
  const items = outstandingItems("s", TXNS, [], "me");
  const msg = buildOutstandingMessage({ name: "Sachin", items, owesMe: 9000 });
  assert.match(msg, /Already paid or adjusted\n {3}Your Share - −₹324\.20/);
  assert.match(msg, /against 5 items/); assert.match(msg, /Total - ₹9000\.00/);
});
test("OM3 oldest first; a bill carries its bill and due dates; nothing owed gives a single-line total, never a crash", () => {
  const items = outstandingItems("s", TXNS, BILLS, "me");
  assert.deepEqual(items.map(i => i.date).slice(0, 3), ["2026-07-09", "2026-08-02", "2026-08-10"]);
  assert.match(buildOutstandingMessage({ name: "S", items: items.slice(0, 2), owesMe: 1696.8, fmtDate: d => d }), /Due Date - 2026-08-02/);
  assert.match(buildOutstandingMessage({ name: "S", items: [], owesMe: 0 }), /Total - ₹0\.00/);
  assert.match(buildOutstandingMessage({ name: "S", items, owesMe: 11901.02 }), /Kindly pay before 2026-08-02/);
});
