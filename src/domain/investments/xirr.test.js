import test from "node:test";
import assert from "node:assert/strict";
import { xirr, holdingReturn, portfolioReturn, allocation, reasonText, cleanTargets, targetRows, gapSentence, targetsTotal } from "./xirr.js";

test("XI1: the worked example: three SIPs of 10,000, worth 31,800 on 1 July, is about 15.1% a year", () => {
  const r = xirr([{ date: "2026-01-01", amount: -10000 }, { date: "2026-02-01", amount: -10000 }, { date: "2026-03-01", amount: -10000 }, { date: "2026-07-01", amount: 31800 }]);
  assert.ok(Math.abs(r.rate - 0.1511) < 0.0005, String(r.rate));
});
test("XI2: matches the spreadsheet example I recall from Microsoft's XIRR help (about 37.3%)", () => {
  // I am not certain of this figure from memory; verify against the XIRR help page or a spreadsheet before trusting this test as an external check
  const r = xirr([{ date: "2008-01-01", amount: -10000 }, { date: "2008-03-01", amount: 2750 }, { date: "2008-10-30", amount: 4250 }, { date: "2009-02-15", amount: 3250 }, { date: "2009-04-01", amount: 2750 }]);
  assert.ok(Math.abs(r.rate - 0.37336) < 0.0005, String(r.rate));
});
test("XI3: a loss gives a negative rate", () => {
  const r = xirr([{ date: "2026-01-01", amount: -10000 }, { date: "2026-12-31", amount: 9000 }]);
  assert.ok(r.rate < -0.09 && r.rate > -0.11, String(r.rate));
});
test("XI4: it refuses: too few flows, no money in, no value now, or under 90 days", () => {
  assert.equal(xirr([{ date: "2026-01-01", amount: -1 }]).reason, "too-few");
  assert.equal(xirr([{ date: "2026-01-01", amount: 5 }, { date: "2026-06-01", amount: 6 }]).reason, "no-sign-change");
  assert.equal(xirr([{ date: "2026-01-01", amount: -100 }, { date: "2026-02-15", amount: 101 }]).reason, "too-short");
  assert.equal(xirr([{ date: "bad", amount: -100 }, { date: "2026-02-15", amount: 101 }]).reason, "too-few");
});
test("XI5: the order of the flows does not matter", () => {
  const a = xirr([{ date: "2026-01-01", amount: -10000 }, { date: "2026-07-01", amount: 10800 }]);
  const b = xirr([{ date: "2026-07-01", amount: 10800 }, { date: "2026-01-01", amount: -10000 }]);
  assert.equal(a.rate, b.rate);
});

const val = (o = {}) => ({ valued: true, value: 31800, priceDate: "2026-07-01", unitsSource: "yours", partialUnits: false, ...o });
test("XI6: a holding of dated one-off entries gives its return, not assumed", () => {
  const items = [{ amount: 10000, startDate: "2026-01-01" }, { amount: 10000, startDate: "2026-02-01" }, { amount: 10000, startDate: "2026-03-01" }];
  const r = holdingReturn({ items, valuation: val(), today: "2026-07-02" });
  assert.ok(Math.abs(r.rate - 0.1511) < 0.0005); assert.equal(r.assumed, false); assert.equal(r.asOf, "2026-07-01");
});
test("XI7: a monthly SIP is read as one instalment every month from its start, and says that is assumed", () => {
  const r = holdingReturn({ items: [{ amount: 10000, startDate: "2026-01-01", freq: "monthly" }], valuation: val({ value: 75000 }), today: "2026-07-02" });
  assert.equal(r.assumed, true); assert.ok(r.rate > 0, JSON.stringify(r));
});
test("XI8: no return when the value is not trustworthy: not valued, SIP with units only worked out, partly worked out", () => {
  const sip = [{ amount: 10000, startDate: "2026-01-01", freq: "monthly" }];
  assert.equal(holdingReturn({ items: sip, valuation: { valued: false }, today: "2026-07-02" }).reason, "not-valued");
  assert.equal(holdingReturn({ items: sip, valuation: val({ unitsSource: "worked-out" }), today: "2026-07-02" }).reason, "units-unknown");
  assert.equal(holdingReturn({ items: [{ amount: 1, startDate: "2026-01-01" }], valuation: val({ partialUnits: true }), today: "2026-07-02" }).reason, "partial-units");
  assert.equal(holdingReturn({ items: [{ amount: 100 }], valuation: val(), today: "2026-07-02" }).reason, "no-dated-entries");
});

test("XI9: a holding's result carries its dated amounts, what went in and what it is worth", () => {
  const r = holdingReturn({ items: [{ amount: 10000, startDate: "2026-01-01" }, { amount: 10000, startDate: "2026-02-01" }, { amount: 10000, startDate: "2026-03-01" }], valuation: val(), today: "2026-07-02" });
  assert.equal(r.flows.length, 4); assert.equal(r.invested, 30000); assert.equal(r.value, 31800);
});
test("XI10: the portfolio return pools the holdings that have one and counts the ones left out", () => {
  const a = { items: [{ amount: 10000, startDate: "2026-01-01" }, { amount: 10000, startDate: "2026-02-01" }, { amount: 10000, startDate: "2026-03-01" }], valuation: val() };
  const b = { items: [{ amount: 5000, startDate: "2026-01-15" }], valuation: val({ value: 5300 }) };
  const sipUnknown = { items: [{ amount: 100, startDate: "2025-01-01", freq: "monthly" }], valuation: val({ unitsSource: "worked-out" }) };
  const notValued = { items: [{ amount: 1, startDate: "2025-01-01" }], valuation: { valued: false } };
  const p = portfolioReturn([a, b, sipUnknown, notValued], "2026-07-02");
  assert.equal(p.count, 2); assert.equal(p.left, 1, "the SIP with unknown units is left out; a holding that is not valued is not counted at all");
  assert.equal(p.invested, 35000); assert.equal(p.value, 37100); assert.ok(p.rate > 0.1 && p.rate < 0.2, String(p.rate));
  assert.equal(portfolioReturn([notValued], "2026-07-02").rate, null);
});
test("XI11: allocation shares add to 100 and are biggest first; reasons are plain words", () => {
  const a = allocation([{ typeName: "Mutual Funds", total: 6000 }, { typeName: "Gold", total: 1000 }, { typeName: "Mutual Funds", total: 3000 }]);
  assert.deepEqual(a.map(x => [x.name, x.pct]), [["Mutual Funds", 90], ["Gold", 10]]);
  assert.deepEqual(allocation([]), []);
  assert.equal(reasonText("too-short"), "under 3 months of history"); assert.equal(reasonText("not-valued"), "");
});

test("XI12: targets are cleaned: only 0 to 100, rounded to a tenth; anything else is dropped", () => {
  assert.deepEqual(cleanTargets({ "Mutual Funds": "60", Gold: 10.04, Bad: -5, Big: 140, Nan: "x", "": 3 }), { "Mutual Funds": 60, Gold: 10 });
  assert.deepEqual(cleanTargets(null), {}); assert.deepEqual(cleanTargets([1, 2]), {});
  assert.equal(targetsTotal({ A: 60, B: 30, C: 10 }), 100);
});
test("XI13: rows cover what is held and what has a target, with the gap in points", () => {
  const alloc = [{ name: "Mutual Funds", pct: 62 }, { name: "Gold", pct: 9 }];
  const rows = targetRows(alloc, { "Mutual Funds": 60, Gold: 10, Stocks: 30 });
  assert.deepEqual(rows.map(r => [r.name, r.pct, r.target, r.diff]), [["Mutual Funds", 62, 60, 2], ["Gold", 9, 10, -1], ["Stocks", 0, 30, -30]]);
  assert.deepEqual(targetRows(alloc, {}).map(r => r.target), [null, null], "no targets: nothing is assumed");
});
test("XI14: the sentence says above, below or on target; nothing without a target", () => {
  assert.equal(gapSentence({ target: 60, diff: 2 }), "2 points above your 60% target");
  assert.equal(gapSentence({ target: 10, diff: -1.5 }), "1.5 points below your 10% target");
  assert.equal(gapSentence({ target: 10, diff: 0.2 }), "On target (10%)");
  assert.equal(gapSentence({ target: null, diff: null }), "");
});
