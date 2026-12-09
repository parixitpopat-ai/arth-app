// src/domain/shared/categoryRows.js — expenses flattened to one row per category they touch, for the insight engine (domain/insights/lumps.js).
// Each row carries only the part of the expense that belongs to that category and is yours (domain/shared/categoryShares.js). Uncategorised parts are left out.
import { categoryShares, NO_CATEGORY } from "./categoryShares.js";

/** @returns {Array<{id, date, desc, catId, amount}>} */
export function categoryRows(txns, { myAmount, idsOf, since = "" }) {
  const rows = [];
  for (const t of txns || []) {
    if (!t || t.type !== "expense" || !t.date || t.date < since) continue;
    const mine = myAmount(t);
    if (!(mine > 0)) continue;
    for (const [catId, amount] of Object.entries(categoryShares(t, mine, idsOf(t)))) {
      if (catId === NO_CATEGORY || !(amount > 0)) continue;
      rows.push({ id: `${t.id}:${catId}`, date: t.date, desc: String(t.desc || t.merchant || "").trim(), catId, amount });
    }
  }
  return rows;
}
