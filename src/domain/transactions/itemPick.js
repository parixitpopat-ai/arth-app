// Tick instead of type: which items on a bill are for a person (one allocation row), and the Whole / Half quick amounts.
// A row's items are [{ sourceItemId, qty }]; qty is a string, as the form stores it. Pure.
import { isCharge } from "./chargeShare.js";

const boughtQty = li => Math.max(0, parseFloat(li && li.qty) || 0) || 1;

export const itemChecked = (items, id) => (items || []).some(i => String(i.sourceItemId) === String(id) && parseFloat(i.qty) > 0);

/** Tick or untick one item: ticked gives the whole bought quantity. */
export function toggleItemQty(items, li) {
  const rest = (items || []).filter(i => String(i.sourceItemId) !== String(li.id));
  return itemChecked(items, li.id) ? rest : [...rest, { sourceItemId: li.id, qty: String(boughtQty(li)) }];
}

/** Every item (never a charge) with its whole quantity. */
export const pickAllItems = lineItems => (lineItems || []).filter(li => li && !isCharge(li)).map(li => ({ sourceItemId: li.id, qty: String(boughtQty(li)) }));

/** The amount a quick button puts in the box: "whole" or "half" of the bill; anything else leaves it empty. */
export function quickAmount(kind, total) {
  const t = Number(total) || 0;
  if (!(t > 0)) return "";
  if (kind === "whole") return String(t);
  if (kind === "half") return String(Math.round(t * 50) / 100);
  return "";
}

/** The row an item is given to, or null when it is still the payer's own. */
export const ownerRowOf = (rows, itemId) => (rows || []).find(r => itemChecked(r.items, itemId)) || null;

/** Select several, assign once: the chosen items (never charges) go to one row with their whole quantity and leave any other row. Other rows keep the rest of their items. */
export function assignItemsToRow(rows, itemIds, rowId, lineItems) {
  if (!(rows || []).some(r => r.id === rowId)) return rows;
  const wanted = pickAllItems(lineItems).filter(i => (itemIds || []).map(String).includes(String(i.sourceItemId)));
  const ids = new Set(wanted.map(i => String(i.sourceItemId)));
  return rows.map(r => {
    const keep = (r.items || []).filter(i => !ids.has(String(i.sourceItemId)));
    return r.id === rowId ? { ...r, byItems: true, amount: "", items: [...keep, ...wanted] } : { ...r, items: keep };
  });
}

/** Mine: the chosen items are taken off every person. */
export function releaseItems(rows, itemIds) {
  const ids = new Set((itemIds || []).map(String));
  return (rows || []).map(r => ({ ...r, items: (r.items || []).filter(i => !ids.has(String(i.sourceItemId))) }));
}
