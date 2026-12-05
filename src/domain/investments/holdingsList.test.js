import test from "node:test";
import assert from "node:assert/strict";
import { holdingRow, searchHoldings, groupHoldings, isAmountQuery, sameAmount } from "./holdingsList.js";

const MF = { id: "mf", name: "Mutual Funds / SIP", icon: "📈", color: "#3b82f6" }, FD = { id: "fd", name: "Fixed Deposit", icon: "🏦", color: "#f59e0b" }, PPF = { id: "ppf", name: "PPF", icon: "🏛️", color: "#8b5cf6" };
const fmt = n => Number(n).toLocaleString("en-IN");
const folios = [
  { id: "f1", type: "mf", folioNo: "12345", primaryName: "Axis Bluechip Fund", total: 42000, items: [{ name: "Axis Bluechip Fund", amount: 3000, freq: "monthly", startDate: "2023-06-05" }] },
  { id: "f2", type: "mf", folioNo: "67890", primaryName: "Parag Parikh Flexi Cap", total: 25000, items: [{ name: "Parag Parikh Flexi Cap", amount: 2000, freq: "monthly", startDate: "2023-08-05" }] },
  { id: "f3", type: "fd", folioNo: "FD-1122", primaryName: "HDFC Bank FD", total: 108000, items: [{ name: "HDFC Bank FD", amount: 100000, freq: "", startDate: "2025-01-10" }] },
  { id: "f4", type: "ppf", folioNo: "PPF-8899", primaryName: "SBI PPF", total: 60000, items: [{ name: "SBI PPF", amount: 5000, freq: "monthly", startDate: "2024-04-01" }] },
];
const meta = { mf: MF, fd: FD, ppf: PPF };
const rows = folios.map(f => holdingRow(f, meta[f.type], { fmt }));

test("H1 the fund's name leads; the folio or account number and the SIP are the small line", () => {
  assert.equal(rows[0].name, "Axis Bluechip Fund");
  assert.equal(rows[0].sub, "Folio 12345 · SIP ₹3,000 a month");
  assert.equal(rows[2].sub, "Account FD-1122");                       // a one-time deposit has no SIP
  assert.equal(rows[3].sub, "Account PPF-8899 · ₹5,000 a month");
  assert.equal(rows[0].typeName, "Mutual Funds");
});
test("H2 search by fund name, folio or account number, or kind; digits of a folio match a short query too", () => {
  assert.deepEqual(searchHoldings(rows, "parag").map(r => r.id), ["f2"]);
  assert.deepEqual(searchHoldings(rows, "12345").map(r => r.id), ["f1"]);
  assert.deepEqual(searchHoldings(rows, "ppf").map(r => r.id), ["f4"]);
  assert.deepEqual(searchHoldings(rows, "mutual").map(r => r.id), ["f1", "f2"]);
  assert.deepEqual(searchHoldings(rows, "  ").map(r => r.id), ["f1", "f2", "f3", "f4"]);
  assert.deepEqual(searchHoldings(rows, "nothing here"), []);
});
test("H3 an AMOUNT finds the holding with that SIP or entry: ₹2,000 debited is the ₹2,000 SIP, and 42000 (a value) does not match by accident", () => {
  assert.deepEqual(searchHoldings(rows, "2000").map(r => r.id), ["f2"]);
  assert.deepEqual(searchHoldings(rows, "2,000").map(r => r.id), ["f2"]);
  assert.deepEqual(searchHoldings(rows, "3000").map(r => r.id), ["f1"]);
  assert.deepEqual(searchHoldings(rows, "100000").map(r => r.id), ["f3"]);
  assert.deepEqual(searchHoldings(rows, "42000").map(r => r.id), []);   // what it is worth is not what was put in
  assert.equal(isAmountQuery("2000"), true); assert.equal(isAmountQuery("12"), false); assert.equal(isAmountQuery("axis"), false);
});
test("H4 two holdings with the same SIP amount are both found, in list order; a folio number that is also an amount still matches by text", () => {
  const twin = holdingRow({ id: "f9", type: "mf", folioNo: "2000", primaryName: "Twin Fund", total: 1, items: [{ name: "Twin Fund", amount: 2000, freq: "monthly", startDate: "2024-01-01" }] }, MF, { fmt });
  assert.deepEqual(searchHoldings([...rows, twin], "2000").map(r => r.id), ["f2", "f9"]);
});
test("H5 grouped by kind in the order they appear, with the total of what is shown", () => {
  const g = groupHoldings(rows);
  assert.deepEqual(g.map(x => [x.typeId, x.total, x.rows.length]), [["mf", 67000, 2], ["fd", 108000, 1], ["ppf", 60000, 1]]);
  assert.deepEqual(groupHoldings([]), []);
});
test("H6 odd input does not throw: no items, no name, several entries, account-only holdings", () => {
  const odd = holdingRow({ id: "x" }, null);
  assert.equal(odd.name, "x".length ? "Investment" : ""); assert.equal(odd.sub, "");
  const many = holdingRow({ id: "m", type: "stocks", primaryName: "Basket", total: 5, items: [{ name: "A", amount: 1 }, { name: "B", amount: 2 }] }, { id: "stocks", name: "Stocks" }, { fmt });
  assert.equal(many.sub, "2 entries");
  const acc = holdingRow({ id: "a", type: "fd", title: "Savings FD", accountCount: 1, items: [], total: 9 }, FD, { fmt });
  assert.equal(acc.sub, "1 account · tracked in Wealth"); assert.equal(acc.name, "Savings FD");
  assert.doesNotThrow(() => searchHoldings([odd, many, acc], "x"));
});

test("H7 several words find a fund in any order, and every word must match", () => {
  assert.deepEqual(searchHoldings(rows, "parikh cap").map(r => r.id), ["f2"]);
  assert.deepEqual(searchHoldings(rows, "cap parag").map(r => r.id), ["f2"]);
  assert.deepEqual(searchHoldings(rows, "axis fund").map(r => r.id), ["f1"]);
  assert.deepEqual(searchHoldings(rows, "parag zzz"), []);
  assert.deepEqual(searchHoldings(rows, "AXIS").map(r => r.id), ["f1"]);       // capitals do not matter
});

test("H8 sameAmount compares to the paisa and ignores commas", () => {
  assert.equal(sameAmount(2000, "2,000"), true); assert.equal(sameAmount("2000.00", 2000), true); assert.equal(sameAmount(2000, 2000.01), false); assert.equal(sameAmount(0, ""), true);
});
