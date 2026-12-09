// src/domain/shared/categoryMove.js — what happens to expenses and bills when their category is deleted.
// Either they are moved to another category, or they are left uncategorised (they keep every amount and date and simply lose the category).
// Moving changes only the category side: catId, catIds, the item lines' catId, and the saved category amounts (catAllocations, merged into the new category).
// The sub-category is cleared, because sub-categories belong to the category they were made under. Pure; returns new lists.
const sameId = (a, b) => String(a ?? "") === String(b ?? "");
const touches = (x, id) => sameId(x && x.catId, id) || (Array.isArray(x && x.catIds) && x.catIds.some(c => sameId(c, id))) ||
  (Array.isArray(x && x.lineItems) && x.lineItems.some(l => l && sameId(l.catId, id))) || Boolean(x && x.catAllocations && Object.keys(x.catAllocations).some(k => sameId(k, id)));

export const countUsing = (list, id) => (list || []).filter(x => touches(x, id)).length;

function moveOne(x, from, to) {
  if (!touches(x, from)) return x;
  const catIds = Array.isArray(x.catIds) ? [...new Set(x.catIds.map(c => (sameId(c, from) ? to : c)))] : x.catIds;
  const out = { ...x, catId: sameId(x.catId, from) ? to : x.catId, ...(catIds ? { catIds } : {}) };
  if (Array.isArray(x.lineItems)) out.lineItems = x.lineItems.map(l => (l && sameId(l.catId, from) ? { ...l, catId: to, subId: null } : l));
  if (x.catAllocations && typeof x.catAllocations === "object") {
    const a = {}; for (const [k, v] of Object.entries(x.catAllocations)) { const key = sameId(k, from) ? to : k; a[key] = Math.round(((a[key] || 0) + (Number(v) || 0)) * 100) / 100; }
    out.catAllocations = a;
  }
  if (sameId(x.catId, from) || (Array.isArray(x.subIds) && x.subIds.length)) { out.subId = null; out.subIds = []; }
  return out;
}

/** Move everything in `from` to `to`. With no `to`, nothing is changed here (the expenses keep pointing at the removed id and show as uncategorised). */
export function moveCategory({ txns, bills }, from, to) {
  if (!to || sameId(from, to)) return { txns, bills, movedTxns: 0, movedBills: 0 };
  return {
    txns: (txns || []).map(t => moveOne(t, from, to)), bills: (bills || []).map(b => moveOne(b, from, to)),
    movedTxns: countUsing(txns, from), movedBills: countUsing(bills, from),
  };
}
