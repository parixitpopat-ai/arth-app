// src/domain/sms/quickSave.js — a waiting bank message that Arth is SURE how to file: one tap saves it, no form.
// Sure means: money out, a payee name, an account, and at least two earlier expenses to that same payee (same name, or same UPI id) that all went to one category (4 in 5 or more).
// Anything less keeps the ordinary Accept, which opens the form. Pure.
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const MIN_PAST = 2, MIN_SHARE = 0.8;

/** @returns {null | {catId:string, subId:string, count:number}} */
export function suggestQuickSave(item, txns, who) {
  if (!item || item.unreadable || item.status !== "new" || !(Number(item.amountPaise) < 0) || !item.accountId) return null;
  const key = norm(who);
  if (!key) return null;
  const upi = String(item.upiId || "").toLowerCase();
  // earlier entries to the same payee: the same name, or the same UPI id (the message may carry only the id)
  const past = (txns || []).filter(t => t && t.type === "expense" && t.catId && (norm(t.merchant || t.desc) === key || (upi && String(t.upiId || "").toLowerCase() === upi)));
  if (past.length < MIN_PAST) return null;
  const tally = {}; for (const t of past) tally[t.catId] = (tally[t.catId] || 0) + 1;
  const [catId, n] = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  if (n / past.length < MIN_SHARE) return null;
  const subs = {}; for (const t of past.filter(t => t.catId === catId && t.subId)) subs[t.subId] = (subs[t.subId] || 0) + 1;
  const [subId, sn] = Object.entries(subs).sort((a, b) => b[1] - a[1])[0] || ["", 0];
  return { catId, subId: sn / n >= MIN_SHARE ? subId : "", count: n };
}

/** The expense to save for that message. Carries the message's key and reference so it counts as used and a later statement recognises it. */
export function quickSaveRecord(item, who, sug, { genId, today }) {
  return {
    id: genId(), type: "expense", amount: Math.abs(item.amountPaise) / 100, date: item.date, merchant: who, desc: who,
    catId: sug.catId, catIds: [sug.catId], subId: sug.subId || null, subIds: sug.subId ? [sug.subId] : [],
    accId: item.accountId, people: {}, forPerson: "", groupId: null, vehicleId: null, paymentMethod: null, excludeFromSpend: false,
    splitMode: "none", trackingMode: "none", tagMode: null, note: "", lineItems: null,
    transactionRef: item.ref || "", importKey: item.importKey, importSource: "sms", bankNarration: item.desc || "", ...(item.upiId ? { upiId: item.upiId } : {}),
    createdAt: Date.now(), createdDate: today,
  };
}
