// domain/insights/lumps.js — a category's month, judged against what is normal for THAT category, not against last month.
// Problem it solves: "Education spending is 222% higher than last month" when a half-yearly school fee simply fell in this month.
// Ideas: (1) normal = the middle (median) of the previous months, so one big month does not move it; (2) a LUMP is one entry that is most of the month
// and well above a usual month; (3) a lump that has come before at about 6 or 12 months' distance is called half-yearly or yearly; (4) when the lump explains the
// rise, say so and do not call it a rise; (5) with too little history say nothing rather than something wrong.
// Pure. `rows` are { id, date "YYYY-MM-DD", desc, catId, amount } where amount is the part of the entry that belongs to catId (src/domain/shared/categoryShares.js).
const R = n => Math.round((Number(n) || 0) * 100) / 100;
export const MIN_HISTORY_MONTHS = 3;       // months with spending needed before a judgement is made
export const LOOKBACK_MONTHS = 6;
export const MIN_LUMP = 1000;             // an entry under this is never called a lump, however small the category
const defaultMoney = n => "₹" + Math.round(n).toLocaleString("en-IN");

export const monthOf = d => String(d || "").slice(0, 7);
export function addMonths(key, n) { const [y, m] = key.split("-").map(Number); const t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; }
export const median = a => { const s = a.filter(Number.isFinite).slice().sort((x, y) => x - y); if (!s.length) return 0; const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

/** { monthKey: total } for one category over the given months. */
export function monthTotals(rows, catId, months) {
  const out = Object.fromEntries(months.map(m => [m, 0]));
  for (const r of rows || []) if (String(r.catId) === String(catId) && r.date && monthOf(r.date) in out) out[monthOf(r.date)] += Number(r.amount) || 0;
  return out;
}

/** Entries in `monthKey` that are a lump: at least ₹1,000, at least 40% of the month and at least 1.5 times a usual month. Biggest first. */
export function findLumps(rows, catId, monthKey, usualMonth) {
  const mine = (rows || []).filter(r => String(r.catId) === String(catId) && monthOf(r.date) === monthKey && Number(r.amount) > 0);
  const total = mine.reduce((s, r) => s + Number(r.amount), 0);
  if (!(total > 0) || !(usualMonth > 0)) return [];
  return mine.filter(r => Number(r.amount) >= MIN_LUMP && Number(r.amount) >= 0.4 * total && Number(r.amount) >= 1.5 * usualMonth).sort((a, b) => b.amount - a.amount);
}

const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const monthsBetween = (a, b) => { const [ya, ma] = monthOf(a).split("-").map(Number), [yb, mb] = monthOf(b).split("-").map(Number); return (yb - ya) * 12 + (mb - ma); };

/** "half-yearly" or "yearly" when an earlier entry of the same name (or nearly the same amount) in this category came about 6 or 12 months before; else null. */
export function periodOf(rows, lump) {
  for (const r of rows || []) {
    if (r.id === lump.id || String(r.catId) !== String(lump.catId) || !r.date || r.date >= lump.date) continue;
    const alike = (norm(r.desc) && norm(r.desc) === norm(lump.desc)) || Math.abs(r.amount - lump.amount) <= 0.1 * lump.amount;
    if (!alike) continue;
    const gap = monthsBetween(r.date, lump.date);
    if (Math.abs(gap - 6) <= 1) return "half-yearly";
    if (Math.abs(gap - 12) <= 1) return "yearly";
  }
  return null;
}

/**
 * One category's month. Returns null when there is nothing fair to say. Otherwise:
 *   { kind: "lump" | "above" | "below", ok, text, usual, thisMonth, withoutLump, lump, period }
 * `ok` is true when the month is nothing to worry about (a known kind of lump, or spending below usual).
 */
export function categoryInsight({ name, catId, monthKey, rows, money = defaultMoney }) {
  const prev = Array.from({ length: LOOKBACK_MONTHS }, (_, i) => addMonths(monthKey, -(i + 1)));
  const series = monthTotals(rows, catId, prev);
  const used = prev.map(m => series[m]).filter(v => v > 0);
  if (used.length < MIN_HISTORY_MONTHS) return null;
  const usual = median(used);
  const thisMonth = R(monthTotals(rows, catId, [monthKey])[monthKey]);
  if (!(usual > 0) || !(thisMonth > 0)) return null;
  const lumps = findLumps(rows, catId, monthKey, usual);
  if (lumps.length) {
    const lump = lumps[0], without = R(thisMonth - lumps.reduce((s, l) => s + l.amount, 0)), period = periodOf(rows, lump);
    const inLine = Math.abs(without - usual) <= 0.25 * usual;
    const what = String(lump.desc || "one large entry").trim() || "one large entry";
    const tail = inLine ? `Without it you spent ${money(without)}, in line with your usual ${money(usual)}.` : `Without it you spent ${money(without)} against your usual ${money(usual)}.`;
    return { kind: "lump", ok: inLine || without <= usual, text: `${name} ${money(thisMonth)} includes ${what} ${money(lump.amount)}${period ? ` (${period})` : ""}. ${tail}`, usual: R(usual), thisMonth, withoutLump: without, lump, period };
  }
  const pct = Math.round(((thisMonth - usual) / usual) * 100);
  if (Math.abs(pct) < 25 || Math.abs(thisMonth - usual) < 500) return null;
  return { kind: pct > 0 ? "above" : "below", ok: pct < 0, text: `${name} ${money(thisMonth)} is ${Math.abs(pct)}% ${pct > 0 ? "above" : "below"} your usual ${money(usual)}.`, usual: R(usual), thisMonth, withoutLump: thisMonth, lump: null, period: null };
}

/** The most worth-saying category insight for the month: the biggest gap in rupees (small categories never shout). */
export function bestInsight({ cats, monthKey, rows, money }) {
  let best = null;
  for (const c of cats || []) {
    const i = categoryInsight({ name: c.name, catId: c.id, monthKey, rows, money });
    if (!i) continue;
    const gap = i.kind === "lump" ? i.lump.amount : Math.abs(i.thisMonth - i.usual);
    if (!best || gap > best.gap) best = { ...i, catId: c.id, gap };
  }
  return best;
}
