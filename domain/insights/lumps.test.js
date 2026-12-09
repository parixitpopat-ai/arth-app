import test from "node:test";
import assert from "node:assert/strict";
import { categoryInsight, bestInsight, findLumps, periodOf, monthTotals, median, addMonths } from "./lumps.js";

let n = 0; const row = (date, amount, desc, catId = "edu") => ({ id: "r" + ++n, date, amount, desc, catId });
// five ordinary months of ₹15,000, a half-yearly school fee in June and again in December
const base = () => [
  row("2026-07-10", 15000, "Tuition and activities"), row("2026-08-10", 15000, "Tuition and activities"), row("2026-09-10", 15000, "Tuition and activities"),
  row("2026-10-10", 15000, "Tuition and activities"), row("2026-11-10", 15000, "Tuition and activities"),
  row("2026-06-02", 33000, "School fee"), row("2026-06-10", 15000, "Tuition and activities"),
];
const dec = () => [...base(), row("2026-12-01", 33000, "School fee"), row("2026-12-10", 15300, "Tuition and activities")];

test("LU1: a half-yearly fee is a lump, not a 222% rise: the message says so and is not flagged", () => {
  const i = categoryInsight({ name: "Education", catId: "edu", monthKey: "2026-12", rows: dec() });
  assert.equal(i.kind, "lump"); assert.equal(i.ok, true); assert.equal(i.period, "half-yearly");
  assert.match(i.text, /Education ₹48,300 includes School fee ₹33,000 \(half-yearly\)\. Without it you spent ₹15,300, in line with your usual ₹15,000\./);
});
test("LU2: normal is the median, so last month's lump does not make this month look low", () => {
  const rows = [...base(), row("2026-12-10", 15500, "Tuition and activities")];
  assert.equal(categoryInsight({ name: "Education", catId: "edu", monthKey: "2026-12", rows }), null, "an ordinary month says nothing");
  assert.equal(median([15000, 15000, 48000, 15000, 15000]), 15000);
});
test("LU3: a real rise with no lump is reported against the usual, in rupees and percent", () => {
  const rows = [row("2026-08-05", 8000, "x", "g"), row("2026-09-05", 8200, "x", "g"), row("2026-10-05", 7900, "x", "g"), row("2026-11-05", 8100, "x", "g"),
    row("2026-12-03", 6000, "x", "g"), row("2026-12-09", 6000, "y", "g")];
  const i = categoryInsight({ name: "Groceries", catId: "g", monthKey: "2026-12", rows });
  assert.equal(i.kind, "above"); assert.equal(i.ok, false); assert.match(i.text, /Groceries ₹12,000 is 49% above your usual ₹8,050\./);
});
test("LU4: spending below usual is reported as fine", () => {
  const rows = [row("2026-09-05", 10000, "x", "g"), row("2026-10-05", 10000, "x", "g"), row("2026-11-05", 10000, "x", "g"), row("2026-12-05", 4000, "x", "g")];
  const i = categoryInsight({ name: "Groceries", catId: "g", monthKey: "2026-12", rows });
  assert.equal(i.kind, "below"); assert.equal(i.ok, true);
});
test("LU5: with fewer than 3 months of history nothing is said", () => {
  const rows = [row("2026-10-05", 10000, "x", "g"), row("2026-11-05", 10000, "x", "g"), row("2026-12-05", 30000, "x", "g")];
  assert.equal(categoryInsight({ name: "Groceries", catId: "g", monthKey: "2026-12", rows }), null);
});
test("LU6: a lump seen for the first time has no period; a repeat a year apart is yearly", () => {
  const first = [row("2026-08-05", 5000, "x", "ins"), row("2026-09-05", 5000, "x", "ins"), row("2026-10-05", 5000, "x", "ins"), row("2026-12-01", 20000, "Car insurance", "ins")];
  const i = categoryInsight({ name: "Insurance", catId: "ins", monthKey: "2026-12", rows: first });
  assert.equal(i.period, null); assert.doesNotMatch(i.text, /yearly/);
  const lump = row("2026-12-01", 20000, "Car insurance", "ins");
  assert.equal(periodOf([row("2025-12-02", 19500, "Car insurance", "ins"), lump], lump), "yearly");
});
test("LU7: lumps need to be most of the month and well above a usual month; small categories do not shout", () => {
  assert.deepEqual(findLumps([row("2026-12-01", 100, "a", "c"), row("2026-12-02", 120, "b", "c")], "c", "2026-12", 100), []);
  const rows = [row("2026-09-05", 300, "x", "c"), row("2026-10-05", 300, "x", "c"), row("2026-11-05", 300, "x", "c"), row("2026-12-05", 600, "x", "c")];
  assert.equal(categoryInsight({ name: "Misc", catId: "c", monthKey: "2026-12", rows }), null, "a ₹300 difference is under the ₹500 floor");
});
test("LU8: bestInsight picks the biggest gap in rupees across categories", () => {
  const rows = [...dec(), row("2026-09-05", 8000, "x", "g"), row("2026-10-05", 8000, "x", "g"), row("2026-11-05", 8000, "x", "g"), row("2026-12-05", 12000, "x", "g")];
  const b = bestInsight({ cats: [{ id: "edu", name: "Education" }, { id: "g", name: "Groceries" }], monthKey: "2026-12", rows });
  assert.equal(b.catId, "edu");
});
test("LU9: month helpers", () => { assert.equal(addMonths("2026-01", -1), "2025-12"); assert.deepEqual(monthTotals([row("2026-11-01", 5, "a")], "edu", ["2026-11", "2026-10"]), { "2026-11": 5, "2026-10": 0 }); });
