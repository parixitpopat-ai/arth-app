import test from "node:test";
import assert from "node:assert/strict";
import { gymMonth, gymSentence, monthlyVisits } from "./gymUsage.js";

const visits = (month, n, id = "g1") => Array.from({ length: n }, (_, i) => ({ id: `${month}-${i}`, billerAccountId: id, date: `${month}-${String(i + 1).padStart(2, "0")}`, attended: true }));
const slip = [...visits("2026-07", 14), ...visits("2026-08", 12), ...visits("2026-09", 15), ...visits("2026-10", 11), ...visits("2026-11", 10), ...visits("2026-12", 9)];

test("GU1: cost per visit this month is the monthly fee over this month's visits", () => {
  const g = gymMonth({ checkIns: slip, billerAccountId: "g1", monthKey: "2026-12", monthlyCost: 1000 });
  assert.equal(g.visits, 9); assert.equal(g.costPerVisit, 111); assert.equal(g.atBest, 67);
});
test("GU2: three months in a row going down by at least 15% is 'slipping', and the sentence says what the best month would cost", () => {
  const g = gymMonth({ checkIns: slip, billerAccountId: "g1", monthKey: "2026-12", monthlyCost: 1000 });
  assert.equal(g.slipping, true);
  assert.equal(gymSentence(g), "Visits have slipped for 3 months. At 9 visits this month the fee costs ₹111 a visit. At 15 it would be ₹67.");
});
test("GU3: steady or rising visits are not called slipping", () => {
  const steady = [...visits("2026-10", 10), ...visits("2026-11", 10), ...visits("2026-12", 11)];
  const g = gymMonth({ checkIns: steady, billerAccountId: "g1", monthKey: "2026-12", monthlyCost: 1000 });
  assert.equal(g.slipping, false); assert.doesNotMatch(gymSentence(g), /slipped/);
});
test("GU4: no visits ever, or no cost, gives nothing; no visits this month is not 'free'", () => {
  assert.equal(gymMonth({ checkIns: [], billerAccountId: "g1", monthKey: "2026-12", monthlyCost: 1000 }), null);
  assert.equal(gymMonth({ checkIns: slip, billerAccountId: "g1", monthKey: "2026-12", monthlyCost: 0 }), null);
  const g = gymMonth({ checkIns: visits("2026-10", 8), billerAccountId: "g1", monthKey: "2026-12", monthlyCost: 1000 });
  assert.equal(g.costPerVisit, null); assert.equal(gymSentence(g), "No visits logged this month yet.");
});
test("GU5: only this gym's attended check-ins count", () => {
  const mix = [...visits("2026-12", 3), ...visits("2026-12", 5, "other"), { id: "x", billerAccountId: "g1", date: "2026-12-20", attended: false }];
  assert.deepEqual(monthlyVisits(mix, "g1", ["2026-12"]), { "2026-12": 3 });
});
