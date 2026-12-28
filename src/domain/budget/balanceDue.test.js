import { test } from "node:test";
import assert from "node:assert/strict";
import { openBalance, fullCost, balanceEvents } from "./balanceDue.js";
import { placementAdjustment, placementMonthShare, placementReasons } from "./datedPlacement.js";

const hotel = (over = {}) => ({ id: "h1", type: "expense", desc: "Taj Goa", merchant: "Taj Goa", amount: 3000, date: "2026-12-22", accId: "bank1", catId: "travel", subId: "tr3",
  stay: { checkIn: "2027-03-14", checkOut: "2027-03-17" }, balanceDue: { amount: 7000, dueDate: "2027-03-14" }, ...over });
const paidBalance = { id: "h2", type: "expense", desc: "Taj Goa", amount: 7000, date: "2027-03-14", balanceOfTxnId: "h1", stay: { checkIn: "2027-03-14", checkOut: "2027-03-17" } };
const whole = t => Number(t.amount);

test("a balance is open until an expense is recorded against it", () => {
  assert.equal(openBalance(hotel(), [hotel()]), 7000);
  assert.equal(openBalance(hotel(), [hotel(), paidBalance]), 0);
  assert.equal(openBalance({ id: "x", type: "expense", amount: 10 }, []), 0);
  assert.equal(openBalance(hotel({ balanceDue: { amount: 0, dueDate: "2027-03-14" } }), []), 0);
});

test("deleting the balance expense opens the balance again", () => {
  assert.equal(openBalance(hotel(), [hotel()]), 7000);
});

test("full cost is what was paid plus the open balance, in the same proportion for a share", () => {
  assert.equal(fullCost(3000, hotel(), [hotel()]), 10000);
  assert.equal(fullCost(1500, hotel(), [hotel()]), 5000);   // half of the household's share: half of the total
  assert.equal(fullCost(3000, hotel(), [hotel(), paidBalance]), 3000);
});

test("expected balance events for Money required: one per open balance, on the due date", () => {
  const ev = balanceEvents([hotel(), paidBalance]);
  assert.equal(ev.length, 0);
  const open = balanceEvents([hotel()]);
  assert.deepEqual(open, [{ sourceType: "expectedBalance", sourceId: "h1", category: "committedSpending", subCategory: "scheduledObligation", name: "Taj Goa · balance", amount: 7000, date: "2027-03-14", status: "unpaid", skipped: false, recurs: false }]);
});

test("the budget counts the whole price in the stay month before the balance is paid", () => {
  const txns = [hotel()];
  const full = t => fullCost(whole(t), t, txns);
  assert.equal(placementAdjustment(txns, "2026-12", whole, new Set(), full), -3000);
  assert.equal(placementAdjustment(txns, "2027-03", whole, new Set(), full), 10000);
  assert.equal(placementMonthShare(txns, "2027-03", whole, new Set(), full), 10000);
});

test("a stay in the same month as the payment still takes the balance into the budget", () => {
  const t = hotel({ date: "2027-03-05", stay: { checkIn: "2027-03-14", checkOut: "2027-03-17" } });
  const txns = [t];
  const full = x => fullCost(whole(x), x, txns);
  assert.equal(placementAdjustment(txns, "2027-03", whole, new Set(), full), 7000);
});

test("after the balance is recorded each payment counts on its own: 3,000 and 7,000 by the stay dates, totals unchanged", () => {
  const txns = [hotel(), paidBalance];
  const full = t => fullCost(whole(t), t, txns);
  assert.equal(placementAdjustment(txns, "2027-03", whole, new Set(), full), 10000 - 7000);
  assert.equal(placementAdjustment(txns, "2026-12", whole, new Set(), full), -3000);
});

test("reasons say what the open balance is", () => {
  const txns = [hotel()];
  const full = t => fullCost(whole(t), t, txns);
  const r = placementReasons(txns, "2027-03", whole, new Set(), d => d, full);
  assert.equal(r.length, 1);
  assert.equal(r[0].share, 10000);
  assert.match(r[0].text, /₹7,000 still to pay/);
});
