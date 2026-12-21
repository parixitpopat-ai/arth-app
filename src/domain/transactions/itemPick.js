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
