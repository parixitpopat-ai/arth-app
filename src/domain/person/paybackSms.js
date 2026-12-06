// src/domain/person/paybackSms.js — settling with someone and a bank SMS that is the same payment.
// Pure. A bank message waiting in the bell list is a PROPOSAL; when you pay someone back from the bank, that debit and the payback you record are one payment.
// Three jobs: (1) which waiting messages could be the payment being settled, (2) which person a waiting debit most likely pays back,
// (3) what a payback must carry so the message is recognised as used (its import key and bank reference).

const paise = n => Math.round((Number(n) || 0) * 100);

/** Waiting money-out messages that could be the payment being settled. Same amount as `owed` (rupees) first, then newest. Unreadable and already-saved ones are left out. */
export function smsDebitsForPayback(items, { owed = 0 } = {}) {
  const want = paise(owed);
  return (items || [])
    .filter(i => i && !i.unreadable && i.status !== "saved" && i.status !== "match" && Number(i.amountPaise) < 0)
    .sort((a, b) => ((Math.abs(b.amountPaise) === want) - (Math.abs(a.amountPaise) === want)) || String(b.date || "").localeCompare(String(a.date || "")));
}

/**
 * The one person a waiting debit most likely pays back: someone you owe exactly that amount. `owedByPerson` is { personId: rupees you owe }.
 * Two people owing the same amount, or nobody, gives "" — Arth never guesses between people.
 */
export function suggestPersonForSms(item, owedByPerson) {
  if (!item || item.unreadable || item.status !== "new" || !(Number(item.amountPaise) < 0)) return "";
  const hits = Object.keys(owedByPerson || {}).filter(id => paise(owedByPerson[id]) === Math.abs(item.amountPaise));
  return hits.length === 1 ? hits[0] : "";
}

/** The fields a payback made from a waiting message carries, so the message counts as used and a later statement recognises the payment. */
export function paybackFromSms(item) {
  if (!item) return {};
  return {
    ...(item.ref ? { transactionRef: String(item.ref) } : {}),
    ...(item.importKey ? { importKey: item.importKey, importSource: "sms" } : {}),
    ...(item.desc ? { bankNarration: item.desc } : {}),
    ...(item.upiId ? { upiId: item.upiId } : {}),
  };
}

/**
 * The one person a waiting CREDIT most likely is repaying: someone who owes you. `owesMeByPerson` is { personId: rupees they owe you }.
 * A person whose saved UPI id is the sender's, who owes you something, comes first; else the only person who owes exactly that amount.
 * Two people, or nobody, gives "" — Arth never guesses between people.
 */
export function suggestPayerForSms(item, owesMeByPerson, people = []) {
  if (!item || item.unreadable || item.status !== "new" || !(Number(item.amountPaise) > 0)) return "";
  const owes = id => paise((owesMeByPerson || {})[id]) > 0;
  if (item.upiId) {
    const byUpi = (people || []).filter(p => p && owes(p.id) && (p.upiIds || []).some(u => String(u).toLowerCase() === String(item.upiId).toLowerCase()));
    if (byUpi.length === 1) return String(byUpi[0].id);
  }
  const hits = Object.keys(owesMeByPerson || {}).filter(id => paise(owesMeByPerson[id]) === item.amountPaise);
  return hits.length === 1 ? hits[0] : "";
}
