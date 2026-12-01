// src/domain/statements/whatFor.js — what a statement line was FOR, so a person who is asked for money remembers it ("Blinkit" alone says little).
// Pure; reads only. The rule, per line:
//   1  the expense has items: list them (a person is shown only THEIR items when items were given to people; else all of them);
//   2  no items: the sub-category ("Groceries › Dairy");
//   3  no sub-category: the category ("Home & Kitchen");
//   4  nothing known: kind "none" (the line stays as it was).
// An item shows its amount only when the shown amounts add up to the person's part (to the paisa); otherwise just its name, so a half-share is never made to look
// like the whole price. Charges (delivery, GST…) are one extra item "Charges".
import { linePaise, isCharge } from "../transactions/chargeShare.js";

const P = n => Math.round((Number(n) || 0) * 100);
const R = p => Math.round(p) / 100;
const uniq = a => [...new Set(a.filter(Boolean))];

/** @returns {{label:string, paise:number}[]} the items this person has on the expense, [] when none can be told. */
export function itemsOf(t, personId = null) {
  if (!t) return [];
  const lines = Array.isArray(t.lineItems) ? t.lineItems : [];
  const byId = new Map(lines.map(l => [l && l.id, l]));
  const rows = Array.isArray(t.allocations) ? t.allocations : [];
  if (personId != null) {
    const mine = rows.filter(r => r && String(r.targetId) === String(personId) && Array.isArray(r.items) && r.items.length);
    if (mine.length) {
      const out = [];
      for (const r of mine) {
        for (const i of r.items) {
          const src = i && i.sourceItemId != null ? byId.get(i.sourceItemId) : null;
          const label = String((i && i.label) || (src && src.label) || "").trim();
          const paise = P(i && i.amount);
          if (label && paise > 0) out.push({ label, paise });
        }
        if (Number(r.chargeAmount) > 0) out.push({ label: "Charges", paise: P(r.chargeAmount) });
      }
      return out;
    }
    if (rows.some(r => r && Array.isArray(r.items) && r.items.length)) return [];   // items were handed out, none to this person: do not show anyone else's
  }
  const items = lines.filter(l => l && !isCharge(l) && String(l.label || "").trim()).map(l => ({ label: String(l.label).trim(), paise: linePaise(l) })).filter(x => x.paise > 0);
  const charges = lines.filter(l => l && isCharge(l)).reduce((s, l) => s + linePaise(l), 0);
  if (items.length && charges > 0) items.push({ label: "Charges", paise: charges });
  return items;
}

/**
 * @param {object} t the expense
 * @param {{personId?:any, partAmount?:number|null, subLabel?:(subId:any,catId:any)=>string, catName?:(catId:any)=>string}} o
 * @returns {{kind:"items"|"sub"|"cat"|"none", items:{label:string, amount:number|null}[], text:string}}
 */
export function whatFor(t, { personId = null, partAmount = null, subLabel = () => "", catName = () => "" } = {}) {
  const items = itemsOf(t, personId);
  if (items.length) {
    const sum = items.reduce((s, x) => s + x.paise, 0);
    const show = partAmount == null || Math.abs(sum - P(partAmount)) <= 1;
    return { kind: "items", items: items.map(x => ({ label: x.label, amount: show ? R(x.paise) : null })), text: items.map(x => x.label).join(", ") };
  }
  const subs = uniq((Array.isArray(t && t.subIds) && t.subIds.length ? t.subIds : [t && t.subId]).filter(Boolean).map(id => subLabel(id, t.catId)));
  if (subs.length) return { kind: "sub", items: [], text: subs.join(", ") };
  const cats = uniq((Array.isArray(t && t.catIds) && t.catIds.length ? t.catIds : [t && t.catId]).filter(Boolean).map(id => catName(id)));
  if (cats.length) return { kind: "cat", items: [], text: cats.join(", ") };
  return { kind: "none", items: [], text: "" };
}

/** Several people's parts of one entry as one description: all their items together; else the first text there is. */
export function mergeWhat(whats) {
  const list = (whats || []).filter(Boolean);
  const withItems = list.filter(w => w.kind === "items");
  if (withItems.length) { const items = withItems.flatMap(w => w.items); return { kind: "items", items, text: items.map(x => x.label).join(", ") }; }
  return list.find(w => w.kind !== "none") || { kind: "none", items: [], text: "" };
}

/** The plain-text lines for a message: `[inline, indented[]]`. Items go under the line (indented, "Name - amount"); a sub-category or category goes inline in brackets. */
export function whatLines(what, { plainAmount = n => String(n) } = {}) {
  if (!what || what.kind === "none") return { inline: "", under: [] };
  if (what.kind === "items") return { inline: "", under: what.items.map(i => `   ${i.label}${i.amount != null ? ` - ${plainAmount(i.amount)}` : ""}`) };
  return { inline: ` (${what.text})`, under: [] };
}

/** The same description with every amount hidden (used when only part of an entry is being asked for, so the amounts no longer add up). */
export function hideAmounts(what) {
  return what && what.kind === "items" ? { ...what, items: what.items.map(x => ({ ...x, amount: null })) } : what;
}

/** Name lookups for whatFor from the app's category list ([{id,name,subs:[{id,name}]}]): `subLabel(subId)` is "Category › Sub", `catName(catId)` the category. */
export function categoryLookups(cats) {
  const list = Array.isArray(cats) ? cats : [];
  const catName = id => { const c = list.find(x => x && String(x.id) === String(id)); return c ? String(c.name || "") : ""; };
  const subLabel = (subId, catId) => {
    const pref = list.find(x => x && String(x.id) === String(catId) && (x.subs || []).some(s => String(s.id) === String(subId)));
    const c = pref || list.find(x => x && (x.subs || []).some(s => String(s.id) === String(subId)));
    const sub = c && c.subs.find(s => String(s.id) === String(subId));
    return sub ? `${c.name} › ${sub.name}` : "";
  };
  return { catName, subLabel };
}
