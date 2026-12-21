import { test } from "node:test";
import assert from "node:assert/strict";
import { spreadShares, createSpread, spreadInMonth, spreadMonths, spreadBudgetAdjustment } from "./spread.js";

let n = 0; const genId = () => `s${++n}`;

test("PA14: ₹9,000 over 3 months is ₹3,000 a month", () => {
  assert.deepEqual(spreadShares(9000, 3), [3000, 3000, 3000]);
});

test("shares always add up exactly - the remainder goes to the last month", () => {
  const s = spreadShares(1000, 3);
  assert.deepEqual(s, [333.33, 333.33, 333.34]);
  assert.equal(Math.round(s.reduce((a, b) => a + b, 0) * 100) / 100, 1000);
  assert.deepEqual(spreadShares(24600, 12).reduce((a, b) => a + b, 0).toFixed(2), "24600.00");
});

test("a spread needs an amount, a sensible month count and a starting month", () => {
  assert.equal(createSpread({ amount: 0, startMonth: "2026-11", months: 3, genId }).ok, false);
  assert.equal(createSpread({ amount: 9000, startMonth: "2026-11", months: 0, genId }).ok, false);
  assert.equal(createSpread({ amount: 9000, startMonth: "2026-11", months: 61, genId }).ok, false);
  assert.equal(createSpread({ amount: 9000, startMonth: "", months: 3, genId }).ok, false);
  const r = createSpread({ key: "membership:m1", label: "Gym XYZ", amount: 9000, startMonth: "2026-11", months: 3, cashDate: "2026-11-15", genId });
  assert.equal(r.ok, true);
  assert.equal(r.spread.months, 3);
});

test("PA15: position of each month inside the spread, and nothing outside it", () => {
  const sp = createSpread({ amount: 9000, startMonth: "2026-11", months: 3, genId }).spread;
  assert.deepEqual(spreadInMonth(sp, "2026-11"), { index: 0, of: 3, share: 3000 });
  assert.deepEqual(spreadInMonth(sp, "2026-12"), { index: 1, of: 3, share: 3000 });
  assert.equal(spreadInMonth(sp, "2026-10"), null);
  assert.equal(spreadInMonth(sp, "2027-02"), null);
  // crosses a year boundary
  assert.equal(spreadInMonth(sp, "2027-01").index, 2);
  assert.deepEqual(spreadMonths(sp).map(m => m.monthKey), ["2026-11", "2026-12", "2027-01"]);
});

// ---- the month's budget view: spread shares count in each month they cover; the paid lump comes out of the month it was paid
const gym = { id: "s1", key: "txn:g1", label: "Gym", amount: 12000, startMonth: "2027-01", months: 12, cashDate: "2026-12-05" };

test("a month the spread covers is charged its share even though nothing was paid in it", () => {
  assert.equal(spreadBudgetAdjustment([gym], "2027-01", "2027-01-10"), 1000);
  assert.equal(spreadBudgetAdjustment([gym], "2027-12", "2027-01-10"), 1000);
});

test("the month the cash left comes down by the lump that was paid, and is charged nothing if it is outside the spread", () => {
  assert.equal(spreadBudgetAdjustment([gym], "2026-12", "2027-01-10"), -12000);
  assert.equal(spreadBudgetAdjustment([gym], "2026-11", "2027-01-10"), 0);
  assert.equal(spreadBudgetAdjustment([gym], "2028-01", "2028-02-01"), 0);
});

test("when the spread starts in the month it was paid, that month nets to its share minus the lump", () => {
  const same = { ...gym, startMonth: "2026-12", cashDate: "2026-12-05" };
  assert.equal(spreadBudgetAdjustment([same], "2026-12", "2026-12-20"), 1000 - 12000);
});

test("a payment that has not happened yet is not taken out of any month; only the shares count", () => {
  const later = { ...gym, cashDate: "2027-03-01" };
  assert.equal(spreadBudgetAdjustment([later], "2027-03", "2027-01-10"), 1000);
  assert.equal(spreadBudgetAdjustment([later], "2027-03", "2027-03-02"), 1000 - 12000);
});

test("several spreads add up; none gives zero", () => {
  assert.equal(spreadBudgetAdjustment([gym, { ...gym, id: "s2", key: "txn:g2", amount: 600, months: 6 }], "2027-02", "2027-02-10"), 1100);
  assert.equal(spreadBudgetAdjustment([], "2027-02", "2027-02-10"), 0);
  assert.equal(spreadBudgetAdjustment(null, "2027-02", "2027-02-10"), 0);
});

import { spreadReasons } from "./spread.js";

test("the reasons a month's budget is counted differently: one line per spread, with its share and where it is in the plan", () => {
  const r = spreadReasons([gym], "2027-03", "2027-03-10");
  assert.deepEqual(r, [{ id: "s1", label: "Gym", share: 1000, index: 3, of: 12, amount: 12000, cashDate: "2026-12-05", movedOut: 0 }]);
});

test("in the month the cash left, the lump that was moved out of that month is listed too", () => {
  const r = spreadReasons([gym], "2026-12", "2027-01-10");
  assert.deepEqual(r, [{ id: "s1", label: "Gym", share: 0, index: null, of: 12, amount: 12000, cashDate: "2026-12-05", movedOut: 12000 }]);
});

test("a spread that does not touch the month is not listed, and the lines add up to the adjustment", () => {
  assert.deepEqual(spreadReasons([gym], "2028-06", "2028-06-10"), []);
  const two = [gym, { ...gym, id: "s2", label: "Insurance", amount: 600, months: 6 }];
  const lines = spreadReasons(two, "2027-02", "2027-02-10");
  assert.equal(lines.reduce((s, l) => s + l.share - l.movedOut, 0), spreadBudgetAdjustment(two, "2027-02", "2027-02-10"));
});

import { spreadSourceWeight } from "./spread.js";

test("a person's budget takes their fraction of the spread: weight scales the shares and the moved-out lump", () => {
  const half = () => 0.5;
  assert.equal(spreadBudgetAdjustment([gym], "2027-01", "2027-01-10", half), 500);
  assert.equal(spreadBudgetAdjustment([gym], "2026-12", "2027-01-10", half), -6000);
  assert.equal(spreadBudgetAdjustment([gym], "2027-01", "2027-01-10", () => 0), 0);
  const r = spreadReasons([gym], "2027-01", "2027-01-10", half);
  assert.deepEqual([r[0].share, r[0].amount], [500, 6000]);
  assert.deepEqual(spreadReasons([gym], "2027-01", "2027-01-10", () => 0), []);
});

test("the source of a spread: the payment's fraction for a person, from the entry it was made from", () => {
  const txns = [{ id: "g1", amount: 12000 }, { id: "g2", amount: 1000 }];
  const bills = [{ id: "b1", paidByTxnId: "g2" }, { id: "b2" }];
  const attributed = (t) => (t.id === "g1" ? 3000 : 1000);
  assert.equal(spreadSourceWeight({ key: "txn:g1" }, { txns, bills, attributed }), 0.25);
  assert.equal(spreadSourceWeight({ key: "bill:b1" }, { txns, bills, attributed }), 1);
  assert.equal(spreadSourceWeight({ key: "bill:b2" }, { txns, bills, attributed }), 0);
  assert.equal(spreadSourceWeight({ key: null }, { txns, bills, attributed }), 0);
  assert.equal(spreadSourceWeight({ key: "txn:missing" }, { txns, bills, attributed }), 0);
  assert.equal(spreadSourceWeight({ key: "txn:g1" }, { txns, bills, attributed: () => 99999 }), 1);
});

import { spreadMonthShare } from "./spread.js";

test("the amount of a month's budget already taken by spread payments: the shares only, never the moved-out lump", () => {
  assert.equal(spreadMonthShare([gym], "2027-01"), 1000);
  assert.equal(spreadMonthShare([gym], "2026-12"), 0);
  assert.equal(spreadMonthShare([gym, { ...gym, id: "s2", amount: 600, months: 6 }], "2027-02"), 1100);
  assert.equal(spreadMonthShare([gym], "2027-01", () => 0.5), 500);
  assert.equal(spreadMonthShare(null, "2027-01"), 0);
});
