import test from "node:test";
import assert from "node:assert/strict";
import { toPendingItems, itemStatuses, draftFor, nameFor } from "./smsPending.js";

const accounts = [{ id: "idfc", type: "bank", name: "IDFC", last4: "3456" }, { id: "cc1", type: "cc", name: "Card", last4: "1017" }];
const msg = (id, body, date = Date.UTC(2026, 10, 1)) => ({ id, address: "AX-BANK", body, date });
const UPI = msg("a", "Your a/c ending XXXXXXXX456 is debited by Rs. 200.00 on 01-11-26; HARIKESH credited. UPI Ref 232038797430. Not you? Call 1800");
const CARD = msg("b", "Rs.222.14 spent on HDFC Bank Card x1017 at ZOMATO on 10-11-26. Avl limit Rs.50,000");
const OTP = msg("c", "Your OTP is 123456 for Rs 500 payment");

test("queue messages become items; OTP is left out; each item remembers its account and import key", () => {
  const r = toPendingItems([UPI, CARD, OTP], accounts);
  assert.equal(r.items.length, 2);
  const u = r.items.find(i => i.id === "a"), c = r.items.find(i => i.id === "b");
  assert.equal(u.accountId, "idfc"); assert.equal(u.amountPaise, -20000); assert.equal(u.ref, "232038797430"); assert.ok(u.importKey.startsWith("idfc|2026-11-01|-20000|232038797430"));
  assert.equal(c.accountId, "cc1");
});
test("ids already held or handled are skipped", () => {
  assert.equal(toPendingItems([UPI, CARD], accounts, { haveIds: ["a"] }).items.length, 1);
});
test("a message that matches an entry I already have is 'match' (not a copy); one already saved is dropped; the rest are 'new'", () => {
  const { items } = toPendingItems([UPI, CARD], accounts);
  const mine = [{ id: "u1", type: "expense", accId: "idfc", amount: 200, date: "2026-11-01", merchant: "Uber", transactionRef: "232038797430", catIds: ["t"] }];
  const st = Object.fromEntries(itemStatuses(items, { txns: mine, accounts }).map(i => [i.id, i]));
  assert.equal(st.a.status, "match"); assert.equal(st.a.matchId, "u1"); assert.equal(st.b.status, "new");
  const saved = [{ id: "n1", type: "expense", accId: "cc1", amount: 222.14, date: "2026-11-10", importKey: items.find(i => i.id === "b").importKey }];
  assert.equal(itemStatuses(items, { txns: saved, accounts }).find(i => i.id === "b").status, "saved");
});
test("Accept opens the Add form filled in: name (a known UPI id wins), amount, date, account, reference; extras ride along", () => {
  const { items } = toPendingItems([UPI, CARD], accounts);
  const a = items.find(i => i.id === "a");
  const d = draftFor(a, accounts, new Map());
  assert.equal(d.type, "expense"); assert.equal(d.prefill.amount, "200"); assert.equal(d.prefill.date, "2026-11-01"); assert.equal(d.prefill.accId, "idfc"); assert.equal(d.prefill.transactionRef, "232038797430");
  assert.equal(d.prefill.extra.importKey, a.importKey); assert.equal(d.prefill.extra.importSource, "sms");
  assert.match(d.prefill.who, /harikesh/i);
  assert.equal(nameFor({ ...a, upiId: "hari@ybl" }, accounts, new Map([["hari@ybl", "Hari Chai"]])), "Hari Chai");
});

test("a message that names nobody keeps its text OUT of the name; a masked 6-digit account number still finds the account", () => {
  const BODY = "Your A/C Xxxxx123456 Is Credited With Inr 352.00 On 13/11/26";
  const acc = [{ id: "idfc", type: "bank", name: "IDFC", last4: "3456" }];
  const { items } = toPendingItems([{ id: "q1", address: "AX-BANK", body: BODY, date: Date.UTC(2026, 10, 13) }], acc);
  assert.equal(items.length, 1); assert.equal(items[0].accountId, "idfc");
  assert.equal(items[0].amountPaise, 35200); assert.equal(items[0].date, "2026-11-13");
  assert.equal(items[0].desc, "Bank credit");
  const d = draftFor(items[0], acc, new Map());
  assert.equal(d.type, "income"); assert.equal(d.prefill.who, "");
  assert.doesNotMatch(JSON.stringify(d), /Xxxxx|Is Credited/);
  // an unnamed debit says "Bank debit", and a known UPI id still wins for the name
  const dr = toPendingItems([{ id: "q2", body: "Your A/c XX3456 is debited by Rs. 90.00 on 12/11/26", date: 1 }], acc).items[0];
  assert.equal(dr.desc, "Bank debit"); assert.equal(draftFor(dr, acc, new Map()).prefill.who, "");
});

// ── A UPI mandate / autopay (SIP, EMI) message repeats the same "UPI Ref" every month ──────────────────────────────────────────────
// Last month's SIP already carries that number, so the reference pointed the bell at LAST month's entry: Link did nothing (an entry takes one link)
// and the card never went away. The entry added for this month, on the message's own date, is the payment.
const SIP = msg("sip-dec", "Your a/c ending XXXXXXXX456 is debited by Rs. 5000.00 on 04-12-26; AXIS MF credited. UPI Ref 512345678901. Not you? Call 1800", Date.UTC(2026, 11, 4));
const sipItem = () => toPendingItems([SIP], accounts).items[0];
const lastMonth = extra => ({ id: "nov", type: "investment", accId: "idfc", amount: 5000, date: "2026-11-04", desc: "Axis MF", transactionRef: "512345678901", ...extra });
const thisMonth = { id: "dec", type: "investment", accId: "idfc", amount: 5000, date: "2026-12-04", desc: "Axis MF" };

test("repeating mandate reference, last month's entry already linked: this month's entry is offered (not last month's, and the message is not dropped as 'saved')", () => {
  const it = sipItem();
  assert.equal(it.ref, "512345678901");
  const st = itemStatuses([it], { txns: [lastMonth({ importKey: "idfc|nov-message" }), thisMonth], accounts })[0];
  assert.equal(st.status, "match"); assert.equal(st.matchId, "dec");
});
test("repeating mandate reference, last month's entry not linked: this month's entry is offered, so Link never attaches December's message to November", () => {
  const st = itemStatuses([sipItem()], { txns: [lastMonth(), thisMonth], accounts })[0];
  assert.equal(st.status, "match"); assert.equal(st.matchId, "dec");
});
test("after Link the card is finished: the entry now carries the message's key", async () => {
  const { applyMerges } = await import("../imports/buildImport.js");
  const it = sipItem(); let txns = [lastMonth({ importKey: "idfc|nov-message" }), thisMonth];
  const st = itemStatuses([it], { txns, accounts })[0];
  txns = applyMerges(txns, [{ txnId: st.matchId, row: it.row }], { batchId: "b1" });
  assert.equal(txns.find(t => t.id === "dec").importKey, it.importKey);
  assert.equal(txns.find(t => t.id === "nov").importKey, "idfc|nov-message");     // last month's entry untouched
  assert.equal(itemStatuses([it], { txns, accounts })[0].status, "saved");
});
test("unchanged: a real reference on an entry dated days away is still that payment when nothing on the message's date fits", () => {
  const st = itemStatuses([sipItem()], { txns: [lastMonth({ date: "2026-11-28" })], accounts })[0];
  assert.equal(st.status, "match"); assert.equal(st.matchId, "nov");
  const seen = itemStatuses([sipItem()], { txns: [lastMonth({ importKey: "idfc|nov-message" })], accounts })[0];
  assert.equal(seen.status, "saved");                                            // already in the books under that reference, nothing closer: dropped as before
});
test("unchanged: an entry on the message's date that carries the same reference is matched directly", () => {
  const st = itemStatuses([sipItem()], { txns: [{ ...thisMonth, transactionRef: "512345678901" }], accounts })[0];
  assert.equal(st.status, "match"); assert.equal(st.matchId, "dec");
});
