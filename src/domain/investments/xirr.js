// src/domain/investments/xirr.js — the yearly return that matches every rupee put in, on the day it went in, to what the holding is worth now (XIRR).
// Pure. Money paid in is negative, money back (and today's value) is positive. A year is 365 days, as in a spreadsheet's XIRR.
// It refuses rather than guesses: under 90 days of history, no money in, or no value now gives no number.
export const MIN_DAYS = 90;
const dayNum = s => Math.round(Date.UTC(+String(s).slice(0, 4), +String(s).slice(5, 7) - 1, +String(s).slice(8, 10)) / 86400000);
const valid = s => /^\d{4}-\d{2}-\d{2}/.test(String(s || "")) && Number.isFinite(dayNum(s));

/** @param {Array<{date:string, amount:number}>} flows @returns {{rate:number|null, reason?:string, days?:number}} rate as a fraction (0.134 = 13.4% a year) */
export function xirr(flows) {
  const f = (flows || []).filter(x => x && valid(x.date) && Number.isFinite(Number(x.amount)) && Number(x.amount) !== 0).map(x => ({ d: dayNum(x.date), a: Number(x.amount) })).sort((p, q) => p.d - q.d);
  if (f.length < 2) return { rate: null, reason: "too-few" };
  if (!f.some(x => x.a < 0) || !f.some(x => x.a > 0)) return { rate: null, reason: "no-sign-change" };
  const days = f[f.length - 1].d - f[0].d;
  if (days < MIN_DAYS) return { rate: null, reason: "too-short", days };
  const t0 = f[0].d;
  const npv = r => f.reduce((s, x) => s + x.a / Math.pow(1 + r, (x.d - t0) / 365), 0);
  // bracket a sign change on a growing grid, then bisect: slow but cannot fail to converge when a root exists
  const grid = [-0.99, -0.9, -0.7, -0.5, -0.3, -0.1, 0, 0.05, 0.1, 0.2, 0.4, 0.8, 1.5, 3, 7, 15, 50];
  let lo = null, hi = null;
  for (let i = 0; i < grid.length - 1; i++) { const a = npv(grid[i]), b = npv(grid[i + 1]); if (a === 0) return { rate: grid[i], days }; if (a * b < 0) { lo = grid[i]; hi = grid[i + 1]; break; } }
  if (lo === null) return { rate: null, reason: "no-solution", days };
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; (npv(lo) * npv(mid) <= 0) ? (hi = mid) : (lo = mid); if (hi - lo < 1e-12) break; }
  return { rate: (lo + hi) / 2, days };
}

const STEP = { weekly: { days: 7 }, monthly: { months: 1 }, quarterly: { months: 3 }, halfyearly: { months: 6 }, yearly: { months: 12 } };
function addStep(dateStr, step, k) {
  const y = +dateStr.slice(0, 4), m = +dateStr.slice(5, 7) - 1, d = +dateStr.slice(8, 10);
  if (step.days) { const t = new Date(Date.UTC(y, m, d + step.days * k)); return t.toISOString().slice(0, 10); }
  const t = new Date(Date.UTC(y, m + step.months * k, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last))).toISOString().slice(0, 10);
}

/**
 * The yearly return of one holding, or why there is none.
 * `items` are the holding's entries ({ amount, startDate | lastNavDate, freq? }); `valuation` is domain/investments/valuation.js's result for it; `today` is "YYYY-MM-DD".
 * A recurring entry (a SIP) is read as one instalment on every due date from its start to today: that ASSUMES none was missed, so `assumed` says so.
 * Not shown when the value now is not trustworthy: not valued, or units only worked out from entries (a SIP's entry counts one instalment), or partly worked out.
 */
export function holdingReturn({ items, valuation, today }) {
  if (!valuation || !valuation.valued) return { rate: null, reason: "not-valued" };
  const recurring = (items || []).some(i => i && i.freq);
  if (valuation.partialUnits) return { rate: null, reason: "partial-units" };
  if (valuation.unitsSource !== "yours" && recurring) return { rate: null, reason: "units-unknown" };
  const flows = []; let assumed = false;
  for (const it of items || []) {
    const amt = Number(it && it.amount) || 0, start = String((it && (it.startDate || it.lastNavDate)) || "").slice(0, 10);
    if (!(amt > 0) || !valid(start)) continue;
    const step = it.freq && STEP[it.freq];
    if (it.freq && !step) return { rate: null, reason: "unsupported-frequency" };
    if (!step) { flows.push({ date: start, amount: -amt }); continue; }
    assumed = true;
    for (let k = 0; ; k++) { const d = addStep(start, step, k); if (d > today) break; flows.push({ date: d, amount: -amt }); if (k > 2000) break; }
  }
  if (!flows.length) return { rate: null, reason: "no-dated-entries" };
  const r = xirr([...flows, { date: String(valuation.priceDate || today).slice(0, 10), amount: Number(valuation.value) }]);
  return { ...r, assumed, asOf: String(valuation.priceDate || today).slice(0, 10) };
}
