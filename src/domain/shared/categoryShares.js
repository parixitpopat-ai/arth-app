// src/domain/shared/categoryShares.js — how much of ONE expense belongs to each category, for the screens that total spend by category
// (Home's wheel, Settings > Categories, Stats). The Budget already reads exact per-category amounts (domain/allocations/adapter.js, `catAllocations`);
// these screens used to split an expense EVENLY across its categories, so a bill with groceries, cleaning and diapers showed the same figure in each.
// Order of truth: the saved category amounts (catAllocations), else the item lines' own amounts, else an even split (the old behaviour, for entries that have nothing better).
// `myAmount` is the part of the expense that is yours (after splits, refunds); the shares always add up to it.
export const NO_CATEGORY = "__none__";
const R = n => Math.round((Number(n) || 0) * 100) / 100;
const pos = n => (Number.isFinite(Number(n)) && Number(n) > 0 ? Number(n) : 0);

function weightsOf(t) {
  const alloc = t && t.catAllocations;
  if (alloc && typeof alloc === "object") {
    const w = {};
    for (const [cid, v] of Object.entries(alloc)) if (cid && pos(v) > 0) w[cid] = pos(v);
    if (Object.keys(w).length) return w;
  }
  const lines = Array.isArray(t && t.lineItems) ? t.lineItems : [];
  const w = {};
  for (const it of lines) {
    if (!it || !it.catId) continue;
    const a = pos(it.amount) || pos((parseFloat(it.qty) || 0) * (parseFloat(it.unitPrice) || 0));
    if (a > 0) w[it.catId] = (w[it.catId] || 0) + a;
  }
  return Object.keys(w).length ? w : null;
}

/** { [categoryId]: rupees } for one expense. `ids` are the expense's category ids as the caller already resolved them. */
export function categoryShares(t, myAmount, ids) {
  const mine = R(myAmount);
  const list = (ids && ids.length ? ids : [t && t.catId]).filter(Boolean);
  if (!(mine > 0) || !list.length) return {};
  const w = weightsOf(t);
  if (!w) {
    const each = R(mine / list.length), out = {};
    list.forEach(c => { out[c] = each; });
    return out;
  }
  const total = R(pos(t && t.amount)) || Object.values(w).reduce((s, v) => s + v, 0);
  const ratio = total > 0 ? mine / total : 1;
  const out = {};
  for (const [c, v] of Object.entries(w)) out[c] = R(v * ratio);
  // What no category claims (lines left uncategorised) is reported under NO_CATEGORY, so a wheel can show it and its total still matches what was spent.
  const rest = R(mine - Object.values(out).reduce((a, v) => a + v, 0));
  if (rest >= 0.5) out[NO_CATEGORY] = rest;
  return out;
}
