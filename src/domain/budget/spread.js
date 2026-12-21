// domain/budget/spread.js
//
// Plan Ahead PA14/PA15 - "Spread over months": one payment counted across several months of BUDGET.
// Cash is untouched - the full amount still leaves in the month it is paid; only the budget view shares it.
// A spread is a plan on top of a payment: removing it restores the single-month budget count.
//
// Shape: { id, key, label, amount, startMonth, months, cashDate, createdAt }
//   key       "sourceType:sourceId" of the upcoming item it was made from, or null for an already-paid payment
//   cashDate  the date the cash leaves (due date for an upcoming item, paid date for a payment)

const r2 = n => Math.round((Number(n) || 0) * 100) / 100;

export const shiftMonth = (mk, delta) => { const [y, m] = String(mk).split("-").map(Number); const d = new Date(y, m - 1 + delta, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const monthIndex = mk => { const [y, m] = String(mk).split("-").map(Number); return y * 12 + (m - 1); };

/** Equal shares in whole paise; any rounding remainder goes to the last month so the shares add up exactly. */
export function spreadShares(amount, months) {
  const n = Math.max(1, Math.floor(Number(months) || 1));
  const total = r2(amount);
  const base = Math.floor((total * 100) / n) / 100;
  const shares = Array.from({ length: n }, () => base);
  shares[n - 1] = r2(total - base * (n - 1));
  return shares;
}

/** @returns {{ok:true, spread:Object}|{ok:false, reason:string}} */
export function createSpread({ key = null, label, amount, startMonth, months, cashDate, genId }) {
  const n = Math.floor(Number(months));
  if (!(Number(amount) > 0)) return { ok: false, reason: "There is no amount to spread." };
  if (!Number.isFinite(n) || n < 1) return { ok: false, reason: "Choose how many months." };
  if (n > 60) return { ok: false, reason: "Spread over at most 60 months." };
  if (!/^\d{4}-\d{2}$/.test(String(startMonth || ""))) return { ok: false, reason: "Choose the starting month." };
  return { ok: true, spread: { id: genId(), key, label: label || "Payment", amount: r2(amount), startMonth, months: n, cashDate: cashDate || null, createdAt: Date.now() } };
}

/** This spread's position in `monthKey`: { index (0-based), of, share } or null when the month is outside it. */
export function spreadInMonth(spread, monthKey) {
  const idx = monthIndex(monthKey) - monthIndex(spread.startMonth);
  if (idx < 0 || idx >= spread.months) return null;
  return { index: idx, of: spread.months, share: spreadShares(spread.amount, spread.months)[idx] };
}

/** The months a spread touches, with each month's budget share. */
export function spreadMonths(spread) {
  const shares = spreadShares(spread.amount, spread.months);
  return shares.map((share, i) => ({ monthKey: shiftMonth(spread.startMonth, i), share }));
}

/**
 * How much a month's budget SPENT changes because of spread plans (a number to ADD to the month's actual spending).
 *   + the month's share of every spread that covers it (money already paid or promised that belongs to this month's budget), and
 *   - the whole payment, in the month the cash left, once that payment has been made (its share is counted in the months it covers instead).
 * A payment still to come is not taken out of any month yet. Cash and the entries themselves are never changed.
 * @param {Array} spreads  the stored spread plans
 * @param {string} monthKey "YYYY-MM"
 * @param {string} today   "YYYY-MM-DD", to tell a payment already made from one still to come
 */
export function spreadBudgetAdjustment(spreads, monthKey, today, weightOf = () => 1) {
  let adj = 0;
  for (const sp of Array.isArray(spreads) ? spreads : []) {
    const w = weightOf(sp);
    if (!(w > 0)) continue;
    const pos = spreadInMonth(sp, monthKey);
    if (pos) adj += pos.share * w;
    const paid = sp.cashDate && String(sp.cashDate).slice(0, 7) === monthKey && sp.cashDate <= today;
    if (paid) adj -= r2(sp.amount) * w;
  }
  return r2(adj);
}

/** One line per spread that changes this month's budget figure, to explain it. The lines add up to spreadBudgetAdjustment. */
export function spreadReasons(spreads, monthKey, today, weightOf = () => 1) {
  const out = [];
  for (const sp of Array.isArray(spreads) ? spreads : []) {
    const w = weightOf(sp);
    if (!(w > 0)) continue;
    const pos = spreadInMonth(sp, monthKey);
    const movedOut = sp.cashDate && String(sp.cashDate).slice(0, 7) === monthKey && sp.cashDate <= today ? r2(sp.amount * w) : 0;
    if (!pos && !movedOut) continue;
    out.push({ id: sp.id, label: sp.label || "Payment", share: pos ? r2(pos.share * w) : 0, index: pos ? pos.index + 1 : null, of: sp.months, amount: r2(sp.amount * w), cashDate: sp.cashDate || null, movedOut });
  }
  return out;
}

/**
 * The fraction (0 to 1) of a spread that belongs to one person: their attributed part of the entry the spread was made from.
 * `attributed(txn)` is that person's amount on the entry. A spread made from a bill uses the entry that paid the bill; with no entry (or no source) it is 0.
 */
export function spreadSourceWeight(sp, { txns, bills, attributed }) {
  const [kind, id] = String((sp && sp.key) || "").split(":");
  let txn = null;
  if (kind === "txn") txn = (txns || []).find(t => String(t.id) === id);
  else if (kind === "bill") { const b = (bills || []).find(x => String(x.id) === id); txn = b && b.paidByTxnId != null ? (txns || []).find(t => String(t.id) === String(b.paidByTxnId)) : null; }
  if (!txn || !(Number(txn.amount) > 0)) return 0;
  return Math.max(0, Math.min(1, Number(attributed(txn)) / Number(txn.amount)));
}

/** What spread payments already take out of a month's budget plan: the month's shares only (the lump that was paid is not added back). Used for the Discretionary pool and Free to spend. */
export function spreadMonthShare(spreads, monthKey, weightOf = () => 1) {
  let sum = 0;
  for (const sp of Array.isArray(spreads) ? spreads : []) {
    const w = weightOf(sp);
    const pos = w > 0 ? spreadInMonth(sp, monthKey) : null;
    if (pos) sum += pos.share * w;
  }
  return r2(sum);
}
