// src/domain/items/categoryItems.js — items under subcategories under categories (Settings > Categories).
// An item is a kind of thing you buy ("Milk", "Garbage bags"). It lives under exactly one subcategory, which lives under exactly one category.
// It holds only what does not change between purchases: name, category, subcategory and the unit it is measured in. Pack and price are entered per bill.
// Stored in the existing item catalogue ({ id, name, unit, catId, subId }), the same list the Add screen uses to suggest a category from an item name.
// Pure. Every function returns a new list and never changes the one it is given.
export const normName = s => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

export function itemsInSub(catalog, catId, subId) {
  return (catalog || []).filter(i => i && String(i.catId) === String(catId) && String(i.subId) === String(subId))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "en", { sensitivity: "base" }));
}

/** { [subId]: number of items } for one category. */
export function subCounts(catalog, catId) {
  const out = {};
  for (const i of catalog || []) if (i && String(i.catId) === String(catId) && i.subId) out[i.subId] = (out[i.subId] || 0) + 1;
  return out;
}

const findByName = (catalog, name) => (catalog || []).find(i => normName(i.name) === normName(name)) || null;

/** Add items (names already split). A name that exists anywhere is skipped and reported, never doubled. */
export function addItems(catalog, { names, catId, subId, unit = "nos", genId }) {
  let list = [...(catalog || [])];
  const added = [], skipped = [];
  for (const raw of names || []) {
    const name = String(raw || "").trim();
    if (!name) continue;
    const hit = findByName(list, name);
    if (hit) { skipped.push({ name, existing: hit }); continue; }
    const item = { id: genId(), name, unit: unit || "nos", catId: catId || "", subId: subId || "" };
    list = [...list, item]; added.push(item);
  }
  return { catalog: list, added, skipped };
}

export function renameItem(catalog, id, name) {
  const next = String(name || "").trim();
  if (!next) return { catalog, ok: false, reason: "empty" };
  const clash = findByName(catalog, next);
  if (clash && String(clash.id) !== String(id)) return { catalog, ok: false, reason: "exists", existing: clash };
  return { catalog: (catalog || []).map(i => String(i.id) === String(id) ? { ...i, name: next } : i), ok: true };
}

export function moveItem(catalog, id, catId, subId) {
  return (catalog || []).map(i => String(i.id) === String(id) ? { ...i, catId: catId || "", subId: subId || "" } : i);
}

export function removeItem(catalog, id) {
  return (catalog || []).filter(i => String(i.id) !== String(id));
}

/** Starter items for one subcategory that you do not have yet. `starter` is [{ cat, sub, unit, name }] matched to your category and subcategory by name. */
export function starterFor(starter, cat, sub, catalog) {
  if (!cat || !sub) return [];
  const c = normName(cat.name), s = normName(sub.name);
  return (starter || []).filter(x => normName(x.cat) === c && normName(x.sub) === s && !findByName(catalog, x.name));
}

/** Search the whole starter list by name (for the "search all" box). Items you already have are left out. */
export function searchStarter(starter, query, catalog, limit = 12) {
  const q = normName(query);
  if (q.length < 2) return [];
  return (starter || []).filter(x => normName(x.name).includes(q) && !findByName(catalog, x.name)).slice(0, limit);
}
