import test from "node:test";
import assert from "node:assert/strict";
import { buildQuickRules, applyQuickDecisions, MAX_RULES, DECISION_MAX_AGE_MS } from "./quickRules.js";

const exp = (i, o = {}) => ({ id: "e" + i, type: "expense", merchant: "Zomato", desc: "Zomato", catId: "food", upiId: "Zomato@OKICICI", ...o });
const cats = [{ id: "food", name: "Food & Dining" }, { id: "shop", name: "Shopping" }];

test("QR1: a UPI id filed the same way twice becomes a rule, lower-cased, with the category's name", () => {
  assert.deepEqual(buildQuickRules([exp(1), exp(2)], cats), [{ upi: "zomato@okicici", catId: "food", subId: "", catName: "Food & Dining", who: "Zomato" }]);
});
test("QR2: no rule for one entry, a split between categories, a deleted category, or an entry with no UPI id", () => {
  assert.deepEqual(buildQuickRules([exp(1)], cats), []);
  assert.deepEqual(buildQuickRules([exp(1), exp(2), exp(3, { catId: "shop" })], cats), [], "2 of 3 is under 80%");
  assert.deepEqual(buildQuickRules([exp(1, { catId: "gone" }), exp(2, { catId: "gone" })], cats), [], "the category no longer exists");
  assert.deepEqual(buildQuickRules([exp(1, { upiId: "" }), exp(2, { upiId: "" })], cats), []);
});
test("QR3: the list is capped", () => {
  const many = []; for (let i = 0; i < MAX_RULES + 30; i++) { many.push(exp(i * 2, { upiId: `p${i}@x`, merchant: "P" + i })); many.push(exp(i * 2 + 1, { upiId: `p${i}@x`, merchant: "P" + i })); }
  assert.equal(buildQuickRules(many, cats).length, MAX_RULES);
});

const item = (o = {}) => ({ id: "m1", status: "new", amountPaise: -45000, accountId: "b1", date: "2026-12-09", ...o });
const dec = (o = {}) => ({ id: "m1", who: "Zomato", catId: "food", subId: "", at: 1000, ...o });
test("QR4: a tap on a waiting message is saved once and acknowledged", () => {
  const r = applyQuickDecisions({ decisions: [dec()], items: [item()], now: 2000 });
  assert.equal(r.saves.length, 1); assert.deepEqual(r.saves[0].sug, { catId: "food", subId: "" }); assert.deepEqual(r.ack, ["m1"]);
});
test("QR5: a message already in the books, money in, or with no account is not saved, but the tap is cleared", () => {
  for (const it of [item({ status: "saved" }), item({ status: "match" }), item({ amountPaise: 45000 }), item({ accountId: "" })]) {
    const r = applyQuickDecisions({ decisions: [dec()], items: [it], now: 2000 }); assert.deepEqual(r.saves, []); assert.deepEqual(r.ack, ["m1"]);
  }
});
test("QR6: a tap whose message has not arrived in the app yet is kept; after 3 days it is dropped", () => {
  assert.deepEqual(applyQuickDecisions({ decisions: [dec()], items: [], now: 2000 }), { saves: [], ack: [] });
  assert.deepEqual(applyQuickDecisions({ decisions: [dec()], items: [], now: 1000 + DECISION_MAX_AGE_MS + 1 }).ack, ["m1"]);
});
test("QR7: a damaged tap record is cleared, never saved", () => {
  const r = applyQuickDecisions({ decisions: [{ id: "x" }, null, { id: "m1", catId: "" }], items: [item()], now: 2000 });
  assert.deepEqual(r.saves, []); assert.deepEqual(r.ack, ["x", "m1"]);
});
