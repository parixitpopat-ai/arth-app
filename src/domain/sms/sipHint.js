// src/domain/sms/sipHint.js — does a waiting bank debit look like a SIP (a regular mutual-fund investment)? Then the card can offer "Record as investment". Pure; a hint, never a decision.
export const SIP_WORDS = /\b(sip|mutual\s*funds?|mf|bse\s*star|nach\s*mf|groww|zerodha\s*coin|kuvera|indmoney|et\s*money|paytm\s*money|smallcase|ppfas|parag\s*parikh|mirae|nippon\s*india|quant\s*mutual|amc)\b/i;
const DAY = 86400000;
const t = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** @returns {null | {reason:"words"|"monthly"}} */
export function suggestSip(item, txns, who) {
  if (!item || item.unreadable || item.status !== "new" || !(Number(item.amountPaise) < 0)) return null;
  if (item.sip || SIP_WORDS.test(`${item.desc || ""} ${who || ""}`)) return { reason: "words" };
  const key = norm(who), amount = Math.abs(item.amountPaise) / 100, when = t(item.date);
  if (!key || !(amount > 0) || Number.isNaN(when)) return null;
  const same = (txns || []).filter(x => x && (x.type === "expense" || x.type === "investment") && norm(x.merchant || x.desc) === key && Math.abs(Number(x.amount) - amount) < 1 && !Number.isNaN(t(x.date)))
    .map(x => t(x.date)).sort((a, b) => b - a);
  if (same.length < 2) return null;
  const gaps = [when - same[0], same[0] - same[1]].map(g => g / DAY);
  return gaps.every(g => g >= 25 && g <= 35) ? { reason: "monthly" } : null;
}
