// domain/insights/gymUsage.js — what a gym costs per visit, and whether visits are slipping. Pure.
// Joins the daily "did you go today?" check-ins (domain/membership/checkIn.js) with what the membership costs per month (a yearly fee already spread over its months).
// Says nothing when there is not enough to say, and never shows a cost per visit for a month with no visits (that is not "free").
import { addMonths, monthOf } from "./lumps.js";

/** { monthKey: visits } over the given months, counting only "attended" check-ins for this gym. */
export function monthlyVisits(checkIns, billerAccountId, months) {
  const out = Object.fromEntries(months.map(m => [m, 0]));
  for (const c of checkIns || []) if (c && c.attended && String(c.billerAccountId) === String(billerAccountId) && monthOf(c.date) in out) out[monthOf(c.date)] += 1;
  return out;
}

/**
 * @param {{checkIns:Array, billerAccountId:string, monthKey:string, monthlyCost:number, months?:number}} p
 * @returns {null | {visits:number, monthlyCost:number, costPerVisit:number|null, history:Array<{month,visits}>, slipping:boolean, best:{month,visits}, atBest:number|null}}
 */
export function gymMonth({ checkIns, billerAccountId, monthKey, monthlyCost, months = 6 }) {
  const cost = Number(monthlyCost);
  if (!(cost > 0)) return null;
  const keys = Array.from({ length: months }, (_, i) => addMonths(monthKey, i - (months - 1)));      // oldest first, this month last
  const v = monthlyVisits(checkIns, billerAccountId, keys);
  const history = keys.map(m => ({ month: m, visits: v[m] }));
  if (!history.some(h => h.visits > 0)) return null;
  const visits = v[monthKey];
  // slipping: each of the last 3 months lower than the one before, and the last is at least 15% below the first of them
  const last3 = history.slice(-3).map(h => h.visits);
  const slipping = last3.length === 3 && last3[0] > last3[1] && last3[1] > last3[2] && last3[2] <= 0.85 * last3[0];
  const best = history.reduce((a, h) => (h.visits > a.visits ? h : a), history[0]);
  const money = n => Math.round(n);
  return { visits, monthlyCost: cost, costPerVisit: visits > 0 ? money(cost / visits) : null, history, slipping, best, atBest: best.visits > 0 ? money(cost / best.visits) : null };
}

/** One plain sentence, or "" when there is nothing fair to say. */
export function gymSentence(g, sym = "₹", fmt = n => Math.round(n).toLocaleString("en-IN")) {
  if (!g) return "";
  if (g.visits === 0) return "No visits logged this month yet.";
  const now = `At ${g.visits} visit${g.visits === 1 ? "" : "s"} this month the fee costs ${sym}${fmt(g.costPerVisit)} a visit.`;
  if (g.slipping && g.best.visits > g.visits) return `Visits have slipped for 3 months. ${now} At ${g.best.visits} it would be ${sym}${fmt(g.atBest)}.`;
  return now;
}
