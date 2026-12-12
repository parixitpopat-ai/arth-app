// domain/insights/standing.js — where each category stands this month against what is normal for it, and what is coming up.
// "Normal" is the middle half (25th to 75th percentile) of the previous 6 months, with each month's lumps taken out first (domain/insights/lumps.js), so one big
// half-yearly fee does not stretch the range. A category whose months include lumps is called lumpy and also gets its average over 12 months. Pure.
import { addMonths, monthOf, median, monthTotals, findLumps, MIN_HISTORY_MONTHS, LOOKBACK_MONTHS } from "./lumps.js";

const R = n => Math.round((Number(n) || 0) * 100) / 100;
const sum = a => a.reduce((s, x) => s + x, 0);
export function quantile(values, q) {
  const s = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!s.length) return 0;
  const pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** @returns {null | {catId, name, thisMonth, thisBase, usual, low, high, status:"inside"|"above"|"below", lumpy, lumps, yearlyAvg}} null when under 3 months of history */
export function categoryStanding({ name, catId, monthKey, rows }) {
  const prev = Array.from({ length: LOOKBACK_MONTHS }, (_, i) => addMonths(monthKey, -(i + 1)));
  const tot = monthTotals(rows, catId, prev);
  const used = prev.filter(m => tot[m] > 0);
  if (used.length < MIN_HISTORY_MONTHS) return null;
  const rough = median(used.map(m => tot[m]));
  const lumpsIn = m => findLumps(rows, catId, m, rough);
  const bases = used.map(m => tot[m] - sum(lumpsIn(m).map(l => l.amount))).filter(v => v > 0);
  if (!bases.length) return null;
  const low = quantile(bases, 0.25), high = quantile(bases, 0.75), usual = median(bases);
  const thisMonth = R(monthTotals(rows, catId, [monthKey])[monthKey]);
  const lumps = lumpsIn(monthKey);
  const thisBase = R(thisMonth - sum(lumps.map(l => l.amount)));
  const lumpy = used.some(m => lumpsIn(m).length > 0) || lumps.length > 0;
  // a month that is only a lump has nothing else to judge: it is shown as the lump, not as "below"
  const status = lumps.length && thisBase <= 0 ? "inside" : thisBase > high * 1.1 ? "above" : thisBase < low * 0.9 ? "below" : "inside";
  let yearlyAvg = null;
  if (lumpy) {
    const year = Array.from({ length: 12 }, (_, i) => addMonths(monthKey, -(i + 1)));
    const earliest = (rows || []).filter(r => String(r.catId) === String(catId) && r.date).map(r => monthOf(r.date)).sort()[0];
    if (earliest && earliest <= year[11]) yearlyAvg = R(sum(Object.values(monthTotals(rows, catId, year))) / 12);   // only with a full 12 months of history
  }
  return { catId, name, thisMonth, thisBase, usual: R(usual), low: R(low), high: R(high), status, lumpy, lumps, yearlyAvg };
}

/** Standings for every category worth showing (a usual month or this month of at least ₹1,000), biggest gap from usual first. */
export function allStandings({ cats, rows, monthKey, limit = 8 }) {
  const out = [];
  for (const c of cats || []) {
    const s = categoryStanding({ name: c.name, catId: c.id, monthKey, rows });
    if (s && (s.usual >= 1000 || s.thisMonth >= 1000)) out.push({ ...s, gap: Math.abs(s.thisBase - s.usual) });
  }
  return out.sort((a, b) => b.gap - a.gap).slice(0, limit);
}

/** The biggest entries behind a category's month, and everything else. */
export function drivers(rows, catId, monthKey, n = 3) {
  const mine = (rows || []).filter(r => String(r.catId) === String(catId) && monthOf(r.date) === monthKey && r.amount > 0).sort((a, b) => b.amount - a.amount);
  const top = mine.slice(0, n);
  return { top, rest: R(sum(mine.slice(n).map(r => r.amount))), restCount: Math.max(0, mine.length - n) };
}

/** Bills still to pay that fall due within `days` and are at least `min`, soonest first: the lumps to expect. */
export function comingUp(bills, today, { days = 90, min = 5000 } = {}) {
  const end = addDays(today, days);
  return (bills || []).filter(b => b && b.status !== "paid" && b.dueDate && b.dueDate >= today && b.dueDate <= end && Number(b.amount) >= min)
    .map(b => ({ id: b.id, name: String(b.name || b.merchant || "Bill"), amount: Number(b.amount), dueDate: b.dueDate })).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
function addDays(dateStr, n) { const t = new Date(Date.UTC(+dateStr.slice(0, 4), +dateStr.slice(5, 7) - 1, +dateStr.slice(8, 10) + n)); return t.toISOString().slice(0, 10); }
