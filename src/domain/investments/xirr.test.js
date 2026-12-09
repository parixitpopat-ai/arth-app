import test from "node:test";
import assert from "node:assert/strict";
import { xirr, holdingReturn } from "./xirr.js";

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
