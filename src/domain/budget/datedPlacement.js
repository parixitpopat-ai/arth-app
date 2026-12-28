// src/domain/budget/datedPlacement.js — an expense can say when it is USED: a flight, train or bus by its travel date; a hotel by check-in and check-out.
// Cash leaves when it is paid; the BUDGET counts it in the month it is used (a stay across a month end is split by night).
//   expense.travel = { kind: "oneway" | "round" | "multi", dates: ["YYYY-MM-DD", ...] }   the whole fare counts in the month of the FIRST date (a round trip or multi-city fare is one booking)
//   expense.stay   = { checkIn: "YYYY-MM-DD", checkOut: "YYYY-MM-DD" }                      nights are check-in up to, not including, check-out
// Display only: no entry, balance or cash figure changes. Pure. `attributedOf(txn)` is the amount that counts for the household or one person.
const DAY = 86400000;
const OK = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
const T = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
const mk = ms => new Date(ms).toISOString().slice(0, 7);
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;

export const travelLegs = travel => ((travel && travel.dates) || []).filter(OK);

export function stayNights(checkIn, checkOut) {
  const a = T(checkIn), b = T(checkOut);
  return Number.isNaN(a) || Number.isNaN(b) || b <= a ? 0 : Math.round((b - a) / DAY);
}

/** @returns {null | {monthKey:string, share:number}[]} how `amount` is counted across months, summing to `amount`; null when the entry has no usable dates. */
export function placementShares(txn, amount) {
  const amt = r2(amount);
  if (!txn || txn.type !== "expense" || !(amt > 0)) return null;
  const legs = travelLegs(txn.travel);
  if (legs.length) return [{ monthKey: legs[0].slice(0, 7), share: amt }];
  const st = txn.stay;
  const n = st ? stayNights(st.checkIn, st.checkOut) : 0;
  if (!n) return null;
  const counts = new Map();
  for (let i = 0; i < n; i++) { const m = mk(T(st.checkIn) + i * DAY); counts.set(m, (counts.get(m) || 0) + 1); }
  const months = [...counts.entries()];
  const total = Math.round(amt * 100);
  let used = 0;
  return months.map(([monthKey, c], i) => {
    const p = i === months.length - 1 ? total - used : Math.floor((total * c) / n);
    used += p;
    return { monthKey, share: p / 100 };
  });
}

const ownMonth = t => String((t && t.date) || "").slice(0, 7);
const noMove = (t, shares, extra = 0) => !shares || (extra <= 0 && shares.length === 1 && shares[0].monthKey === ownMonth(t));

/** What to ADD to a month's spent: this month's share of every dated entry, minus the amount that was counted in the month it was paid. */
export function placementAdjustment(txns, monthKey, attributedOf, skipIds = new Set(), fullOf = attributedOf) {
  let adj = 0;
  for (const t of txns || []) {
    if (!t || (!t.travel && !t.stay) || skipIds.has(String(t.id))) continue;
    const amt = r2(attributedOf(t)), full = r2(fullOf(t));
    const shares = placementShares(t, full);
    if (noMove(t, shares, full - amt)) continue;
    const here = shares.find(s => s.monthKey === monthKey);
    if (here) adj += here.share;
    if (ownMonth(t) === monthKey) adj -= amt;
  }
  return r2(adj);
}

/** What dated entries already take out of a month's plan (the Discretionary pool): the month's shares only. */
export function placementMonthShare(txns, monthKey, attributedOf, skipIds = new Set(), fullOf = attributedOf) {
  let sum = 0;
  for (const t of txns || []) {
    if (!t || (!t.travel && !t.stay) || skipIds.has(String(t.id))) continue;
    const amt = r2(attributedOf(t)), full = r2(fullOf(t));
    const shares = placementShares(t, full);
    if (noMove(t, shares, full - amt)) continue;
    const here = shares.find(s => s.monthKey === monthKey);
    if (here) sum += here.share;
  }
  return r2(sum);
}

/** One line per dated entry that changes this month, in the shape the spread list uses, plus `text` to read. `fmt` formats a date for the text. */
export function placementReasons(txns, monthKey, attributedOf, skipIds = new Set(), fmt = d => d, fullOf = attributedOf) {
  const out = [];
  for (const t of txns || []) {
    if (!t || (!t.travel && !t.stay) || skipIds.has(String(t.id))) continue;
    const amt = r2(attributedOf(t)), full = r2(fullOf(t));
    const shares = placementShares(t, full);
    if (noMove(t, shares, full - amt)) continue;
    const here = shares.find(s => s.monthKey === monthKey);
    const movedOut = ownMonth(t) === monthKey ? amt : 0;
    if (!here && !movedOut) continue;
    const label = t.merchant || t.desc || "Expense";
    const legs = travelLegs(t.travel);
    const text = movedOut
      ? `${label}: paid ${fmt(t.date)}, counted in ${shares.map(s => s.monthKey).join(" and ")} instead`
      : legs.length ? `${label}: paid ${fmt(t.date)}, travel ${fmt(legs[0])}` : `${label}: paid ${fmt(t.date)}, stay ${fmt(t.stay.checkIn)} to ${fmt(t.stay.checkOut)}`;
    const still = r2(full - amt);
    const note = still > 0 ? `, ₹${still.toLocaleString("en-IN")} still to pay` : "";
    out.push({ id: `dated:${t.id}`, label, share: here ? here.share : 0, index: null, of: null, amount: full, cashDate: t.date || null, movedOut, text: text + note });
  }
  return out;
}
