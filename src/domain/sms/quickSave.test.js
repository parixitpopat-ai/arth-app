import test from "node:test";
import assert from "node:assert/strict";
import { suggestQuickSave, quickSaveRecord } from "./quickSave.js";

const sms = (o = {}) => ({ status: "new", amountPaise: -45000, accountId: "b1", date: "2026-12-09", ref: "612", importKey: "k1", desc: "UPI/ZOMATO", ...o });
const past = (n, cat = "food", sub = "") => Array.from({ length: n }, (_, i) => ({ id: "p" + i, type: "expense", merchant: "Zomato", desc: "Zomato", catId: cat, subId: sub }));

test("QS1: two or more earlier entries to the same payee in one category: sure", () => {
  assert.deepEqual(suggestQuickSave(sms(), past(3, "food", "swiggy"), "Zomato"), { catId: "food", subId: "swiggy", count: 3 });
  assert.equal(suggestQuickSave(sms(), past(2), "zomato")?.catId, "food", "case and punctuation do not matter");
});
test("QS2: not sure: one earlier entry, a split between categories, no payee, money in, no account, already used", () => {
  assert.equal(suggestQuickSave(sms(), past(1), "Zomato"), null);
  assert.equal(suggestQuickSave(sms(), [...past(3, "food"), ...past(2, "shopping")], "Zomato"), null, "3 of 5 is under 80%");
  assert.equal(suggestQuickSave(sms(), past(3), ""), null);
  assert.equal(suggestQuickSave(sms({ amountPaise: 45000 }), past(3), "Zomato"), null);
  assert.equal(suggestQuickSave(sms({ accountId: "" }), past(3), "Zomato"), null);
  assert.equal(suggestQuickSave(sms({ status: "saved" }), past(3), "Zomato"), null);
});
test("QS3: 4 of 5 in one category is sure (80%); the sub-category is kept only when it agrees too", () => {
  assert.equal(suggestQuickSave(sms(), [...past(4, "food"), ...past(1, "shopping")], "Zomato")?.catId, "food");
  assert.equal(suggestQuickSave(sms(), [...past(2, "food", "a"), ...past(2, "food", "b")], "Zomato")?.subId, "");
});
test("QS4: the record carries amount, date, account, category and the message's key and reference", () => {
  const r = quickSaveRecord(sms(), "Zomato", { catId: "food", subId: "" }, { genId: () => "new1", today: "2026-12-09" });
  assert.equal(r.type, "expense"); assert.equal(r.amount, 450); assert.equal(r.accId, "b1"); assert.deepEqual(r.catIds, ["food"]);
  assert.equal(r.importKey, "k1"); assert.equal(r.importSource, "sms"); assert.equal(r.transactionRef, "612"); assert.equal(r.subId, null);
});

test("QS5: the same UPI id counts even when the name on the message is only the id", () => {
  const byUpi = Array.from({ length: 2 }, (_, i) => ({ id: "u" + i, type: "expense", merchant: "Zomato", catId: "food", upiId: "Zomato@OKICICI" }));
  assert.equal(suggestQuickSave(sms({ upiId: "zomato@okicici" }), byUpi, "Zomato@Okicici")?.catId, "food");
  assert.equal(suggestQuickSave(sms({ upiId: "other@upi" }), byUpi, "Other@Upi"), null);
});
