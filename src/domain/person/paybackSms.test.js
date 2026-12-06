import test from "node:test";
import assert from "node:assert/strict";
import { smsDebitsForPayback, suggestPersonForSms, suggestPayerForSms, paybackFromSms } from "./paybackSms.js";
import { buildPaybackTxn } from "./payback.js";
import { itemStatuses } from "../sms/smsPending.js";
import { withImportKeys } from "../imports/statement.js";

const sms = (o = {}) => ({ id: "s1", accountId: "b1", date: "2026-11-26", amountPaise: -22000, desc: "UPI-612044559032-XENA-xena@okaxis", ref: "612044559032", upiId: "xena@okaxis", importKey: "k1", status: "new", ...o });
const accounts = [{ id: "b1", name: "IDFC Savings", type: "bank" }];

test("PS1 waiting debits: same amount as owed first, then newest; credits, saved and unreadable are left out", () => {
  const items = [sms({ id: "a", amountPaise: -50000, date: "2026-11-28" }), sms({ id: "b" }), sms({ id: "c", amountPaise: 9000 }), sms({ id: "d", status: "saved" }), { id: "e", unreadable: true }, sms({ id: "f", status: "match" })];
  assert.deepEqual(smsDebitsForPayback(items, { owed: 220 }).map(i => i.id), ["b", "a"]);
  assert.deepEqual(smsDebitsForPayback(items).map(i => i.id), ["a", "b"]);
});

test("PS2 suggestion: exactly one person owed that exact amount; two or none gives nobody; only for a new debit", () => {
  assert.equal(suggestPersonForSms(sms(), { x: 220, y: 90 }), "x");
  assert.equal(suggestPersonForSms(sms(), { x: 220, y: 220 }), "");
  assert.equal(suggestPersonForSms(sms(), { x: 219.99 }), "");
  assert.equal(suggestPersonForSms(sms({ status: "match" }), { x: 220 }), "");
  assert.equal(suggestPersonForSms(sms({ amountPaise: 22000 }), { x: 220 }), "");
  assert.equal(suggestPersonForSms(null, { x: 220 }), "");
});

test("PS3 a payback from a message carries its reference, key and narration; no message adds nothing", () => {
  assert.deepEqual(paybackFromSms(sms()), { transactionRef: "612044559032", importKey: "k1", importSource: "sms", bankNarration: "UPI-612044559032-XENA-xena@okaxis", upiId: "xena@okaxis" });
  assert.deepEqual(paybackFromSms(null), {});
  assert.deepEqual(paybackFromSms(sms({ ref: "", upiId: "" })), { importKey: "k1", importSource: "sms", bankNarration: "UPI-612044559032-XENA-xena@okaxis" });
});

test("PS4 buildPaybackTxn keeps a typed reference and the message fields, and still has no category", () => {
  const t = buildPaybackTxn({ personId: "p1", personName: "Xena", fromAccId: "b1", amount: 220, date: "2026-11-26", id: "t1", transactionRef: " 6120 4455 9032 ", extra: paybackFromSms(sms()) });
  assert.equal(t.transactionRef, "612044559032");
  assert.equal(t.importKey, "k1");
  assert.equal(t.type, "transfer"); assert.equal(t.catId, null); assert.equal(t.isPersonPayback, true);
  const plain = buildPaybackTxn({ personId: "p1", fromAccId: "b1", amount: 5, date: "2026-11-26", id: "t2" });
  assert.equal("transactionRef" in plain, false); assert.equal("importKey" in plain, false);
});

const rowFor = o => withImportKeys([{ date: "2026-11-26", amountPaise: -22000, desc: "UPI-612044559032-XENA-xena@okaxis", ref: "612044559032", line: 1 }], "b1")[0];
const item = (o = {}) => ({ id: "s1", accountId: "b1", date: "2026-11-26", amountPaise: -22000, desc: "UPI-612044559032-XENA-xena@okaxis", ref: "612044559032", importKey: rowFor().importKey, row: rowFor(), ...o });

test("PS5 'Use this': a payback made from the message makes the message count as already saved", () => {
  const it = item();
  const t = buildPaybackTxn({ personId: "p1", personName: "Xena", fromAccId: "b1", amount: 220, date: "2026-11-26", id: "t1", extra: paybackFromSms(it) });
  assert.equal(itemStatuses([it], { txns: [t], accounts })[0].status, "saved");
});

test("PS6 a typed reference matches the message later, even days apart; a different reference does not", () => {
  const it = item();
  const typed = ref => buildPaybackTxn({ personId: "p1", personName: "Xena", fromAccId: "b1", amount: 220, date: "2026-11-30", id: "t1", transactionRef: ref });
  const hit = itemStatuses([it], { txns: [typed("612044559032")], accounts })[0];
  assert.equal(hit.status, "match"); assert.equal(hit.matchId, "t1");
  assert.equal(itemStatuses([it], { txns: [typed("999999999999")], accounts })[0].status, "new");
  assert.equal(itemStatuses([it], { txns: [typed("")], accounts })[0].status, "new");   // no reference, four days apart: Arth does not guess
});

test("PB-IN: a credit is matched to the one person who owes that amount, or whose UPI id it came from", () => {
  const cr = (o = {}) => ({ status: "new", amountPaise: 22000, ...o });
  assert.equal(suggestPayerForSms(cr(), { x: 220, y: 90 }), "x");
  assert.equal(suggestPayerForSms(cr(), { x: 220, y: 220 }), "", "two people owe the same: no guess");
  assert.equal(suggestPayerForSms(cr(), { x: 100 }), "", "nobody owes exactly that");
  assert.equal(suggestPayerForSms(cr({ upiId: "Y@UPI" }), { x: 220, y: 500 }, [{ id: "y", upiIds: ["y@upi"] }]), "y", "UPI id wins over the amount");
  assert.equal(suggestPayerForSms(cr({ upiId: "y@upi" }), { x: 100 }, [{ id: "y", upiIds: ["y@upi"] }]), "", "their UPI id but they owe nothing: no suggestion");
  assert.equal(suggestPayerForSms({ status: "new", amountPaise: -22000 }, { x: 220 }), "", "money out is not a repayment");
  assert.equal(suggestPayerForSms(cr({ status: "saved" }), { x: 220 }), "");
});
