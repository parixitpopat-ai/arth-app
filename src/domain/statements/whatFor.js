// src/domain/statements/whatFor.js — what a statement line was FOR, so a person who is asked for money remembers it ("Blinkit" alone says little).
// Pure; reads only. The rule, per entry (the vendor is left out whenever 1, 2 or 3 applies):
//   1  items that belong to the person: one line per item with its amount. They are the person's when items were GIVEN to them on the expense, or when the whole
//      expense is theirs. An equal split of a shared shop does not say which items are whose, so no items are listed then;
//   2  no items: the sub-category ("Groceries › Dairy");
//   3  no sub-category: the category ("Home & Kitchen");
//   4  nothing known: kind "none" (the line keeps its vendor/title, as before).
// The item lines add up to the person's part: a gap (charges, rounding) is one extra line "Charges and rounding". Items with no price are listed by name only.
import { linePaise, isCharge } from "../transactions/chargeShare.js";

const P = n => Math.round((Number(n) || 0) * 100);
const R = p => Math.round(p) / 100;
const uniq = a => [...new Set(a.filter(Boolean))];

/** @returns {{items:{label:string, paise:number}[], explicit:boolean}} the items this person has on the expense; `explicit` when they were given to the person. */
export function itemsOf(t, personId = null, groupId = null) {
  if (!t) return { items: [], explicit: false };
  const lines = Array.isArray(t.lineItems) ? t.lineItems : [];
  const byId = new Map(lines.map(l => [l && l.id, l]));
  const rows = Array.isArray(t.allocations) ? t.allocations : [];
  const handedOut = rows.some(r => r && Array.isArray(r.items) && r.items.length);
  // whose items: a person'S row, or (for the group's own part) the GROUP's row: items can be given to a group as well as to a person
  const whose = personId != null ? { id: personId, type: "person" } : groupId != null ? { id: groupId, type: "group" } : null;
  if (whose) {
    const mine = rows.filter(r => r && String(r.targetId) === String(whose.id) && (whose.type === "person" ? r.targetType !== "group" : r.targetType === "group") && Array.isArray(r.items) && r.items.length);
    if (mine.length) {
      const out = [];
      for (const r of mine) {
        for (const i of r.items) {
          const src = i && i.sourceItemId != null ? byId.get(i.sourceItemId) : null;
          const label = String((i && i.label) || (src && src.label) || "").trim();
          if (!label) continue;
          const qty = Number(i && i.qty), unit = src && Number(src.qty) > 0 ? Number(src.unitPrice) || 0 : src ? Number(src.amount) || 0 : 0;
          out.push({ label, paise: P(i && i.amount) || (qty > 0 && unit > 0 ? Math.round(qty * unit * 100) : 0) });
        }
        if (Number(r.chargeAmount) > 0) out.push({ label: "Charges", paise: P(r.chargeAmount) });
      }
      return { items: out, explicit: true };
    }
    if (handedOut) return { items: [], explicit: true };   // items were given to others, none to this one: never show someone else's
  }
  const items = lines.filter(l => l && !isCharge(l) && String(l.label || "").trim()).map(l => ({ label: String(l.label).trim(), paise: linePaise(l) }));
  const charges = lines.filter(l => l && isCharge(l)).reduce((s, l) => s + linePaise(l), 0);
  if (items.length && charges > 0) items.push({ label: "Charges", paise: charges });
  return { items, explicit: false };
}

/**
 * @param {object} t the expense
 * @param {{personId?:any, partAmount?:number|null, subLabel?:(subId:any,catId:any)=>string, catName?:(catId:any)=>string}} o
 * @returns {{kind:"items"|"sub"|"cat"|"text"|"none", items:{label:string, amount:number|null}[], text:string}}
 */
export function whatFor(t, { personId = null, groupId = null, partAmount = null, subLabel = () => "", catName = () => "" } = {}) {
  const { items, explicit } = itemsOf(t, personId, groupId);
  if (items.length) {
    const part = partAmount == null ? null : P(partAmount);
    const whole = part == null || Math.abs(part - P(t && t.amount)) <= 1;
    if (explicit || whole) {
      const names = { kind: "items", items: items.map(x => ({ label: x.label, amount: null })), text: items.map(x => x.label).join(", ") };
      if (items.some(x => !(x.paise > 0))) return names;                      // an item with no price: names only
      const sum = items.reduce((s, x) => s + x.paise, 0);
      if (part == null || Math.abs(sum - part) <= 1) return { kind: "items", items: items.map(x => ({ label: x.label, amount: R(x.paise) })), text: names.text };
      if (part > sum) {                                                        // the gap is charges or rounding: one line, so the lines add up to the part
        const out = items.map(x => ({ ...x })), gap = part - sum, ch = out.find(x => x.label === "Charges");
        if (ch) { ch.paise += gap; ch.label = "Charges and rounding"; } else out.push({ label: "Charges and rounding", paise: gap });
        return { kind: "items", items: out.map(x => ({ label: x.label, amount: R(x.paise) })), text: out.map(x => x.label).join(", ") };
      }
    }
  }
  // Too many categories to read as a list ("Dairy, Snacks, Fruit, Cleaning"): say what it was and how many things.
  const many = (names) => {
    if (names.length <= 2) return null;
    const n = (Array.isArray(t && t.lineItems) ? t.lineItems : []).filter(l => l && !isCharge(l) && String(l.label || "").trim()).length;
    const who = String((t && (t.merchant || t.desc)) || "").trim();
    return n > 0 && who ? { kind: "text", items: [], text: `${who} · ${n} ${n === 1 ? "item" : "items"}` } : null;
  };
  const subs = uniq((Array.isArray(t && t.subIds) && t.subIds.length ? t.subIds : [t && t.subId]).filter(Boolean).map(id => subLabel(id, t.catId)));
  if (subs.length) return many(subs) || { kind: "sub", items: [], text: subs.join(", ") };
  const cats = uniq((Array.isArray(t && t.catIds) && t.catIds.length ? t.catIds : [t && t.catId]).filter(Boolean).map(id => catName(id)));
  if (cats.length) return many(cats) || { kind: "cat", items: [], text: cats.join(", ") };
  return { kind: "none", items: [], text: "" };
}

/** Several people's parts of one entry as one description: all their items when every part has items; else one text of what each was for. */
export function mergeWhat(whats) {
  const list = (whats || []).filter(w => w && w.kind !== "none");
  if (!list.length) return { kind: "none", items: [], text: "" };
  if (list.every(w => w.kind === "items")) { const items = list.flatMap(w => w.items); return { kind: "items", items, text: items.map(x => x.label).join(", ") }; }
  if (list.length === 1) return list[0];
  return { kind: "text", items: [], text: uniq(list.map(w => w.text)).join(", ") };
}

/** The same description with every amount hidden (used when only part of an entry is being asked for, so the amounts no longer add up). */
export function hideAmounts(what) {
  return what && what.kind === "items" ? { ...what, items: what.items.map(x => ({ ...x, amount: null })) } : what;
}

/**
 * The message lines for one entry: one per item when every item has its amount, else ONE line with what it was for; with nothing known, the entry's own title.
 * `amount` is the entry's amount (what is asked for). `prefix` goes in front of every line.
 */
export function messageLines(what, { title = "", amount = 0, plainAmount = n => String(n), prefix = "" } = {}) {
  if (!what || what.kind === "none") return [`${prefix}${title} - ${plainAmount(amount)}`];
  if (what.kind === "items" && what.items.length && what.items.every(x => x.amount != null)) return what.items.map(x => `${prefix}${x.label} - ${plainAmount(x.amount)}`);
  return [`${prefix}${what.text} - ${plainAmount(amount)}`];
}

/** Name lookups for whatFor from the app's category list ([{id,name,subs:[{id,name}]}]): `subLabel(subId)` is the sub-category's own name ("Coffee Powder"); only a vague
 *  name that means little alone ("Other", "Miscellaneous", "General") keeps its category in front ("Groceries › Other"). `catName(catId)` is the category. */
export function categoryLookups(cats) {
  const list = Array.isArray(cats) ? cats : [];
  const catName = id => { const c = list.find(x => x && String(x.id) === String(id)); return c ? String(c.name || "") : ""; };
  const subLabel = (subId, catId) => {
    const pref = list.find(x => x && String(x.id) === String(catId) && (x.subs || []).some(s => String(s.id) === String(subId)));
    const c = pref || list.find(x => x && (x.subs || []).some(s => String(s.id) === String(subId)));
    const sub = c && c.subs.find(s => String(s.id) === String(subId));
    if (!sub) return "";
    return /^(others?|misc(ellaneous)?|general|more|various)$/i.test(String(sub.name).trim()) ? `${c.name} › ${sub.name}` : String(sub.name);
  };
  return { catName, subLabel };
}
