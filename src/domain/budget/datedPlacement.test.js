import { test } from "node:test";
import assert from "node:assert/strict";
import { stayNights, placementShares, placementAdjustment, placementMonthShare, placementReasons, travelLegs } from "./datedPlacement.js";

const flight = (over = {}) => ({ id: "f1", type: "expense", desc: "IndiGo", amount: 30000, date: "2026-12-21", travel: { kind: "oneway", dates: ["2027-03-14"] }, ...over });
const hotel = (over = {}) => ({ id: "h1", type: "expense", desc: "Taj", amount: 18000, date: "2026-12-21", stay: { checkIn: "2027-03-14", checkOut: "2027-03-17" }, ...over });
const whole = t => Number(t.amount);

test("nights are the days from check-in to check-out; an inverted or missing stay has none", () => {
  assert.equal(stayNights("2027-03-14", "2027-03-17"), 3);
  assert.equal(stayNights("2027-03-29", "2027-04-02"), 4);
  assert.equal(stayNights("2027-03-17", "2027-03-14"), 0);
  assert.equal(stayNights("2027-03-14", "2027-03-14"), 0);
  assert.equal(stayNights("", "2027-03-14"), 0);
});

test("a flight counts in the month of its first travel date, whatever the type: one way, round trip, multi-city", () => {
  assert.deepEqual(placementShares(flight(), 30000), [{ monthKey: "2027-03", share: 30000 }]);
  const round = flight({ travel: { kind: "round", dates: ["2027-03-30", "2027-04-04"] } });
  assert.deepEqual(placementShares(round, 30000), [{ monthKey: "2027-03", share: 30000 }]);
  const multi = flight({ travel: { kind: "multi", dates: ["2027-03-14", "2027-03-20", "2027-04-02"] } });
  assert.deepEqual(placementShares(multi, 30000), [{ monthKey: "2027-03", share: 30000 }]);
});

test("travel legs: blank and malformed dates are dropped, in the order given", () => {
  assert.deepEqual(travelLegs({ dates: ["2027-03-14", "", "x", "2027-03-20"] }), ["2027-03-14", "2027-03-20"]);
  assert.deepEqual(travelLegs(null), []);
});

test("a hotel stay inside one month counts there; across a month end it is split by night, to the paisa", () => {
  assert.deepEqual(placementShares(hotel(), 18000), [{ monthKey: "2027-03", share: 18000 }]);
  const cross = hotel({ stay: { checkIn: "2027-03-29", checkOut: "2027-04-02" } });
  assert.deepEqual(placementShares(cross, 18000), [{ monthKey: "2027-03", share: 13500 }, { monthKey: "2027-04", share: 4500 }]);
  const odd = placementShares(hotel({ stay: { checkIn: "2027-03-30", checkOut: "2027-04-02" } }), 100);
  assert.equal(Math.round(odd.reduce((s, x) => s + x.share, 0) * 100), 10000);
});

test("no plan, no amount, or not an expense: no placement", () => {
  assert.equal(placementShares({ id: "x", type: "expense", amount: 10, date: "2026-12-21" }, 10), null);
  assert.equal(placementShares(flight(), 0), null);
  assert.equal(placementShares(flight({ type: "income" }), 100), null);
  assert.equal(placementShares(flight({ travel: { kind: "oneway", dates: [] } }), 100), null);
});

test("the month adjustment: the paid month loses the amount, the travel month gains it", () => {
  const t = [flight()];
  assert.equal(placementAdjustment(t, "2026-12", whole), -30000);
  assert.equal(placementAdjustment(t, "2027-03", whole), 30000);
  assert.equal(placementAdjustment(t, "2027-01", whole), 0);
});

test("when the trip is in the month it was paid there is nothing to move", () => {
  const t = [flight({ travel: { kind: "oneway", dates: ["2026-12-28"] } })];
  assert.equal(placementAdjustment(t, "2026-12", whole), 0);
  assert.deepEqual(placementReasons(t, "2026-12", whole), []);
});

test("a stay across two months moves by night, and the adjustments add up to zero over all months", () => {
  const t = [hotel({ stay: { checkIn: "2027-03-29", checkOut: "2027-04-02" } })];
  const months = ["2026-12", "2027-03", "2027-04"].map(m => placementAdjustment(t, m, whole));
  assert.deepEqual(months, [-18000, 13500, 4500]);
  assert.equal(months.reduce((a, b) => a + b, 0), 0);
});

test("the amount counted is the person's or the household's share, not always the whole bill", () => {
  const half = t => t.amount / 2;
  assert.equal(placementAdjustment([flight()], "2027-03", half), 15000);
  assert.equal(placementAdjustment([flight()], "2026-12", half), -15000);
});

test("an entry that already has a spread plan is left to that plan", () => {
  assert.equal(placementAdjustment([flight()], "2027-03", whole, new Set(["f1"])), 0);
});

test("month share is only what lands in the month, never the amount moved out", () => {
  assert.equal(placementMonthShare([flight()], "2027-03", whole), 30000);
  assert.equal(placementMonthShare([flight()], "2026-12", whole), 0);
});

test("reasons: one line per entry that changes the month, with words for the list", () => {
  const fmt = d => d;
  const mar = placementReasons([flight()], "2027-03", whole, new Set(), fmt);
  assert.equal(mar.length, 1);
  assert.deepEqual([mar[0].share, mar[0].movedOut], [30000, 0]);
  assert.match(mar[0].text, /travel 2027-03-14/);
  const dec = placementReasons([flight()], "2026-12", whole, new Set(), fmt);
  assert.deepEqual([dec[0].share, dec[0].movedOut], [0, 30000]);
  assert.match(dec[0].text, /counted in 2027-03/);
});
