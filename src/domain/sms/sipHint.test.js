import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestSip } from "./sipHint.js";

const msg = (over = {}) => ({ status: "new", amountPaise: -500000, accountId: "b1", date: "2026-12-05", desc: "", ...over });
const past = (date, amount = 5000, extra = {}) => ({ type: "expense", merchant: "Some Fund", amount, date, ...extra });

test("a debit whose narration says SIP or names a mutual fund house is a SIP", () => {
  assert.ok(suggestSip(msg({ desc: "NACH DR SIP PPFAS MUTUAL FUND" }), [], "PPFAS"));
  assert.ok(suggestSip(msg({ desc: "UPI-GROWW-MF" }), [], "Groww"));
  assert.ok(suggestSip(msg({}), [], "Mirae Asset Mutual Fund"));
});

test("the same amount to the same payee about a month apart, twice before, is a SIP even without the words", () => {
  const t = [past("2026-10-05"), past("2026-11-05")];
  assert.deepEqual(suggestSip(msg(), t, "Some Fund"), { reason: "monthly" });
});

test("two payments are not a pattern when the amount differs or the gap is not monthly", () => {
  assert.equal(suggestSip(msg(), [past("2026-10-05", 4000), past("2026-11-05", 4000)], "Some Fund"), null);
  assert.equal(suggestSip(msg(), [past("2026-11-01"), past("2026-11-05")], "Some Fund"), null);
  assert.equal(suggestSip(msg(), [past("2026-11-05")], "Some Fund"), null);
});

test("money in, an unreadable message or a message already handled gets no hint", () => {
  assert.equal(suggestSip(msg({ amountPaise: 500000, desc: "SIP refund" }), [], "x"), null);
  assert.equal(suggestSip({ unreadable: true }, [], "x"), null);
  assert.equal(suggestSip(msg({ status: "match", desc: "SIP" }), [], "x"), null);
});

test("words must be whole words: 'sipping' or 'tipsy' is not a SIP", () => {
  assert.equal(suggestSip(msg({ desc: "Sipping Cafe" }), [], "Sipping Cafe"), null);
});

test("the message reader flags SIP wording without keeping the message text", async () => {
  const { parseMoneySms } = await import("./smsInbox.js");
  const r = parseMoneySms({ body: "Rs 5000.00 debited from A/c XX9001 on 26-11-26 for NACH DR SIP PPFAS MUTUAL FUND (UMRN 12345). Avl bal Rs 90000", date: 1 });
  assert.equal(r.ok, true); assert.equal(r.sip, true);
  assert.doesNotMatch(JSON.stringify(r), /UMRN/);
  assert.ok(suggestSip({ status: "new", amountPaise: -500000, accountId: "b1", date: "2026-11-26", desc: "Bank debit", sip: true }, [], ""));
});
