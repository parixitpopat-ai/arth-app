import test from "node:test";
import assert from "node:assert/strict";
import { categoryStanding, allStandings, drivers, comingUp, quantile } from "./standing.js";

let n = 0; const row = (date, amount, desc, catId = "edu") => ({ id: "r" + ++n, date, amount, desc, catId });
const months = (cat, key0, amounts) => amounts.map((a, i) => { const [y, m] = key0.split("-").map(Number); const t = y * 12 + (m - 1) + i; return row(`${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}-10`, a, "x", cat); });

test("ST1: steady category: the band is the middle half of the last 6 months, and this month is judged against it", () => {
  const rows = [...months("g", "2026-06", [8000, 8400, 9000, 9900, 8200, 8800]), row("2026-12-05", 9100, "x", "g")];
  const s = categoryStanding({ name: "Groceries", catId: "g", monthKey: "2026-12", rows });
  assert.equal(s.lumpy, false); assert.equal(s.status, "inside"); assert.equal(s.thisMonth, 9100);
  assert.ok(s.low > 8000 && s.high < 9900, JSON.stringify([s.low, s.high]));
  assert.equal(s.yearlyAvg, null);
});
test("ST2: above and below the band", () => {
  const base = months("g", "2026-06", [8000, 8400, 9000, 9900, 8200, 8800]);
  assert.equal(categoryStanding({ name: "G", catId: "g", monthKey: "2026-12", rows: [...base, row("2026-12-05", 7000, "x", "g"), row("2026-12-06", 7000, "y", "g")] }).status, "above");
  assert.equal(categoryStanding({ name: "G", catId: "g", monthKey: "2026-12", rows: [...base, row("2026-12-05", 4000, "x", "g")] }).status, "below");
});
test("ST2b: a month that is one big entry is shown as a lump, never as 'below'", () => {
  const base = months("g", "2026-06", [8000, 8400, 9000, 9900, 8200, 8800]);
  const s = categoryStanding({ name: "G", catId: "g", monthKey: "2026-12", rows: [...base, row("2026-12-05", 14000, "x", "g")] });
  assert.equal(s.lumps.length, 1); assert.equal(s.status, "inside");
});
test("ST3: a half-yearly lump is taken out: this month is judged without it, the category is lumpy, and the 12-month average counts it", () => {
  const rows = [...months("edu", "2025-12", Array(12).fill(15000)), row("2026-06-02", 33000, "School fee"), row("2026-12-01", 33000, "School fee"), row("2026-12-10", 15300, "Tuition")];
  const s = categoryStanding({ name: "Education", catId: "edu", monthKey: "2026-12", rows });
  assert.equal(s.lumpy, true); assert.equal(s.thisMonth, 48300); assert.equal(s.thisBase, 15300); assert.equal(s.status, "inside");
  assert.equal(s.lumps[0].desc, "School fee");
  assert.equal(s.yearlyAvg, Math.round(((15000 * 12 + 33000) / 12) * 100) / 100, "the 12 months before December hold one fee and twelve ordinary months");
});
test("ST4: under 3 months of history: nothing", () => {
  assert.equal(categoryStanding({ name: "G", catId: "g", monthKey: "2026-12", rows: months("g", "2026-10", [8000, 8000]) }), null);
});
test("ST5: allStandings keeps categories worth showing and puts the biggest gap first", () => {
  const rows = [...months("g", "2026-06", [8000, 8400, 9000, 9900, 8200, 8800]), row("2026-12-05", 20000, "x", "g"), ...months("t", "2026-06", [300, 300, 300, 300, 300, 300]), row("2026-12-05", 500, "x", "t")];
  const r = allStandings({ cats: [{ id: "g", name: "G" }, { id: "t", name: "Tiny" }], rows, monthKey: "2026-12" });
  assert.deepEqual(r.map(x => x.catId), ["g"], "a ₹300 category is not shown");
});
test("ST6: drivers lists the biggest entries and the rest", () => {
  const rows = [row("2026-12-01", 100, "a", "c"), row("2026-12-02", 900, "b", "c"), row("2026-12-03", 500, "c", "c"), row("2026-12-04", 50, "d", "c"), row("2026-12-05", 50, "e", "c"), row("2026-11-05", 9999, "old", "c")];
  const d = drivers(rows, "c", "2026-12", 3);
  assert.deepEqual(d.top.map(x => x.desc), ["b", "c", "a"]); assert.equal(d.rest, 100); assert.equal(d.restCount, 2);
});
test("ST7: coming up lists unpaid bills of at least ₹5,000 due in the next 90 days, soonest first", () => {
  const bills = [{ id: 1, name: "Insurance", amount: 18400, dueDate: "2027-01-14", status: "unpaid" }, { id: 2, name: "Tax", amount: 9600, dueDate: "2027-03-01", status: "unpaid" }, { id: 3, name: "Far", amount: 9000, dueDate: "2027-09-01" },
    { id: 4, name: "Small", amount: 300, dueDate: "2027-01-01" }, { id: 5, name: "Paid", amount: 7000, dueDate: "2027-01-02", status: "paid" }, { id: 6, name: "Past", amount: 7000, dueDate: "2026-11-01" }];
  assert.deepEqual(comingUp(bills, "2026-12-12").map(b => b.name), ["Insurance", "Tax"]);
});
test("ST8: quantile", () => { assert.equal(quantile([1, 2, 3, 4, 5], 0.5), 3); assert.equal(quantile([10, 20], 0.25), 12.5); });
