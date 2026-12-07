// src/components/CategoryItemsEditor.jsx — one category card's subcategory chips and the items under each (Settings > Categories).
// Chips are neutral (the category keeps its colour on its icon and amount); each shows how many items it holds. Tap a chip to open its items.
// Rules live in domain/items/categoryItems.js; the starter suggestions in domain/items/starterItems.js. `children` is the existing "+ subcategory" control.
import { useState } from "react";
import { itemsInSub, subCounts, addItems, renameItem, moveItem, removeItem, starterFor, searchStarter, normName } from "../domain/items/categoryItems.js";
import { STARTER_ITEMS } from "../domain/items/starterItems.js";

// The Settings screen is rebuilt whenever app data changes (it is defined inside the app component), which would reset this panel after every add.
// So the panel's own state (which subcategory is open, the typed text...) is kept here, per category, for the session.
const KEPT = {};
function useKept(key, initial) {
  const [v, setV] = useState(() => (key in KEPT ? KEPT[key] : initial));
  // Written at once (not inside setV's updater): if the screen is rebuilt in the same batch, a lazy write would never happen.
  const set = x => { const prev = key in KEPT ? KEPT[key] : initial; const nv = typeof x === "function" ? x(prev) : x; KEPT[key] = nv; setV(nv); };
  return [v, set];
}

const splitNames = v => Array.from(new Set(String(v ?? "").split(/[\n,]+/).map(x => x.trim()).filter(Boolean)));

export default function CategoryItemsEditor({ cat, catalog, setCatalog, T, genId, onRemoveSub, children }) {
  const subs = cat.subs || [];
  const counts = subCounts(catalog, cat.id);
  const [openSub, setOpenSub] = useKept(`${cat.id}:openSub`, null);
  const [confirmSub, setConfirmSub] = useKept(`${cat.id}:confirmSub`, null);
  const [adding, setAdding] = useKept(`${cat.id}:adding`, false);
  const [addSub, setAddSub] = useKept(`${cat.id}:addSub`, "");
  const [draft, setDraft] = useKept(`${cat.id}:draft`, "");
  const [more, setMore] = useKept(`${cat.id}:more`, false);
  const [menu, setMenu] = useKept(`${cat.id}:menu`, null);       // { id, mode: "rename" | "move", value }
  const [note, setNote] = useKept(`${cat.id}:note`, "");

  const chipBtn = { background: "none", border: "none", cursor: "pointer", color: T.sub, fontSize: 10, padding: 0 };
  const btn = { background: "none", border: `1px dashed ${T.border}`, color: T.sub, borderRadius: 8, padding: "5px 12px", cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "Inter,sans-serif" };
  const small = { background: T.accentSoft, border: `1px solid ${T.accent}33`, color: T.accent, borderRadius: 8, padding: "5px 10px", cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "Inter,sans-serif" };
  const ghost = { background: "none", border: `1px solid ${T.border}`, color: T.sub, borderRadius: 8, padding: "5px 10px", cursor: "pointer", fontSize: 11, fontFamily: "Inter,sans-serif" };
  const input = { background: T.input, border: `1px solid ${T.border}`, color: T.text, borderRadius: 8, padding: "7px 10px", fontSize: 12, fontFamily: "Inter,sans-serif", minWidth: 0 };

  const targetSubId = addSub || openSub || (subs[0] && subs[0].id) || "";
  const targetSub = subs.find(s => s.id === targetSubId) || null;
  const unitFor = name => { const hit = STARTER_ITEMS.find(x => normName(x.name) === normName(name)); return hit ? hit.unit : "nos"; };

  const add = (names, unit) => {
    if (!targetSub) { setNote("Add a subcategory first, then its items."); return; }
    const r = addItems(catalog, { names, catId: cat.id, subId: targetSub.id, unit, genId });
    if (r.added.length) setCatalog(r.catalog);
    const dup = r.skipped.map(s => s.name);
    setNote(r.added.length ? `Added ${r.added.length} to ${targetSub.name}.` + (dup.length ? ` Already have: ${dup.join(", ")}.` : "") : (dup.length ? `Already have: ${dup.join(", ")}.` : ""));
    return r;
  };
  const addTyped = () => {
    const names = splitNames(draft); if (!names.length) return;
    let list = catalog; const added = [], dup = [];
    for (const n of names) { const r = addItems(list, { names: [n], catId: cat.id, subId: targetSub ? targetSub.id : "", unit: unitFor(n), genId }); list = r.catalog; added.push(...r.added); dup.push(...r.skipped.map(s => s.name)); }
    if (!targetSub) { setNote("Add a subcategory first, then its items."); return; }
    if (added.length) setCatalog(list);
    setNote(added.length ? `Added ${added.length} to ${targetSub.name}.` + (dup.length ? ` Already have: ${dup.join(", ")}.` : "") : `Already have: ${dup.join(", ")}.`);
    setDraft("");
  };

  const lastToken = String(draft).split(/[\n,]+/).pop();
  const typedHits = searchStarter(STARTER_ITEMS, lastToken, catalog, 8);
  const suggestions = targetSub ? starterFor(STARTER_ITEMS, cat, targetSub, catalog) : [];
  const shown = more ? suggestions : suggestions.slice(0, 16);

  const removeSub = sid => { setCatalog(catalog.filter(i => !(String(i.catId) === String(cat.id) && String(i.subId) === String(sid)))); onRemoveSub(sid); setConfirmSub(null); if (openSub === sid) setOpenSub(null); };
  const openItems = openSub ? itemsInSub(catalog, cat.id, openSub) : [];
  const openName = (subs.find(s => s.id === openSub) || {}).name || "";

  return (
    <div data-testid={`cat-items-${cat.id}`}>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 8 }}>
        {subs.map(s => {
          const n = counts[s.id] || 0, on = openSub === s.id;
          return (
            <span key={s.id} style={{ background: on ? T.accent : T.input, color: on ? (T.accentInk || "#fff") : T.text, border: `1px solid ${on ? T.accent : T.border}`, borderRadius: 20, padding: "2px 4px 2px 10px", fontSize: 11, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}>
              <button data-testid="sub-chip" onClick={() => { setOpenSub(on ? null : s.id); setMenu(null); setNote(""); }} style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontSize: 11, fontWeight: 700, padding: 0, fontFamily: "Inter,sans-serif" }}>
                {s.name}{n > 0 && <span style={{ opacity: .7, marginLeft: 4, fontWeight: 600 }}>{n}</span>}
              </button>
              <button aria-label={`Remove ${s.name}`} onClick={() => (n > 0 ? setConfirmSub(s.id) : removeSub(s.id))} style={{ ...chipBtn, color: on ? (T.accentInk || "#fff") : T.sub, padding: "0 4px" }}>✕</button>
            </span>
          );
        })}
      </div>

      {confirmSub && (() => { const s = subs.find(x => x.id === confirmSub); const n = counts[confirmSub] || 0; return s ? (
        <div data-testid="sub-remove-confirm" style={{ background: T.input, border: `1px solid ${T.border}`, borderRadius: 10, padding: 10, marginBottom: 8, fontSize: 12, color: T.text }}>
          Remove <b>{s.name}</b> and its {n} item{n === 1 ? "" : "s"}? Past entries keep their category.
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}><button onClick={() => removeSub(confirmSub)} style={{ ...small, color: T.danger, borderColor: T.danger + "55", background: "none" }}>Remove</button><button onClick={() => setConfirmSub(null)} style={ghost}>Keep</button></div>
        </div>) : null; })()}

      {openSub && (
        <div data-testid="sub-items" style={{ background: T.input, border: `1px solid ${T.border}`, borderRadius: 10, padding: "4px 10px", marginBottom: 8 }}>
          {openItems.length === 0 && <div style={{ color: T.sub, fontSize: 11, padding: "8px 0" }}>No items under {openName} yet.</div>}
          {openItems.map(it => (
            <div key={it.id} data-item={it.name} style={{ borderBottom: `1px solid ${T.border}`, padding: "7px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <div style={{ color: T.text, fontSize: 12.5, fontWeight: 600 }}>{it.name}<span style={{ color: T.sub, fontSize: 10.5, marginLeft: 6 }}>{it.unit}</span></div>
                <button aria-label={`Options for ${it.name}`} data-testid="item-menu" onClick={() => setMenu(menu && menu.id === it.id ? null : { id: it.id, mode: "", value: it.name })} style={{ ...chipBtn, fontSize: 16, padding: "0 6px" }}>⋯</button>
              </div>
              {menu && menu.id === it.id && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6, alignItems: "center" }}>
                  {menu.mode === "rename" ? (<>
                    <input data-testid="item-rename-input" style={{ ...input, flex: 1 }} value={menu.value} onChange={e => setMenu({ ...menu, value: e.target.value })} autoFocus />
                    <button data-testid="item-rename-save" style={small} onClick={() => { const r = renameItem(catalog, it.id, menu.value); if (r.ok) { setCatalog(r.catalog); setMenu(null); setNote(""); } else setNote(r.reason === "exists" ? `${r.existing.name} already exists.` : "Type a name."); }}>Save</button>
                  </>) : menu.mode === "move" ? (<>
                    <select data-testid="item-move-select" style={input} defaultValue={it.subId} onChange={e => { setCatalog(moveItem(catalog, it.id, cat.id, e.target.value)); setMenu(null); }}>
                      {subs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </>) : (<>
                    <button style={ghost} onClick={() => setMenu({ ...menu, mode: "rename" })}>Rename</button>
                    <button style={ghost} onClick={() => setMenu({ ...menu, mode: "move" })}>Move</button>
                    <button data-testid="item-remove" style={{ ...ghost, color: T.danger }} onClick={() => { setCatalog(removeItem(catalog, it.id)); setMenu(null); }}>Remove</button>
                  </>)}
                </div>
              )}
            </div>
          ))}
          <button data-testid="add-item-here" onClick={() => { setAdding(true); setAddSub(openSub); }} style={{ ...chipBtn, color: T.accent, fontSize: 12, fontWeight: 800, padding: "8px 0" }}>+ Add item to {openName}</button>
        </div>
      )}

      {adding && (
        <div data-testid="add-items" style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: 10, marginBottom: 8 }}>
          <div style={{ color: T.sub, fontSize: 10, fontWeight: 700, letterSpacing: ".05em", marginBottom: 4 }}>SUBCATEGORY</div>
          <select data-testid="add-items-sub" style={{ ...input, width: "100%", marginBottom: 8 }} value={targetSubId} onChange={e => { setAddSub(e.target.value); setMore(false); }}>
            {subs.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <div style={{ display: "flex", gap: 6 }}>
            <input data-testid="add-items-input" style={{ ...input, flex: 1 }} placeholder="Item name(s), e.g. Garbage bags, Dustbin" value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addTyped(); } }} />
            <button data-testid="add-items-go" style={small} onClick={addTyped}>Add</button>
            <button style={ghost} onClick={() => { setAdding(false); setDraft(""); setNote(""); }}>✕</button>
          </div>
          {typedHits.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {typedHits.map(h => <button key={h.name} style={ghost} onClick={() => { const parts = String(draft).split(/[\n,]+/); parts.pop(); setDraft([...parts.map(x => x.trim()).filter(Boolean), h.name].join(", ") + ", "); }}>{h.name}</button>)}
          </div>}
          {shown.length > 0 && <>
            <div style={{ color: T.sub, fontSize: 10, fontWeight: 700, letterSpacing: ".05em", margin: "10px 0 4px" }}>TAP TO ADD</div>
            <div data-testid="starter-chips" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {shown.map(x => <button key={x.name} data-testid="starter-chip" style={{ ...ghost, background: T.input, color: T.text }} onClick={() => add([x.name], x.unit)}>{x.name}</button>)}
              {!more && suggestions.length > shown.length && <button style={{ ...ghost, borderStyle: "dashed" }} onClick={() => setMore(true)}>+{suggestions.length - shown.length} more</button>}
            </div>
          </>}
          {note && <div data-testid="add-items-note" style={{ color: T.sub, fontSize: 11, marginTop: 8 }}>{note}</div>}
        </div>
      )}

      {!adding && note && <div style={{ color: T.sub, fontSize: 11, marginBottom: 6 }}>{note}</div>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 auto", minWidth: 0 }}>{children}</div>
        <button data-testid="add-item" onClick={() => { setAdding(true); setAddSub(openSub || ""); setNote(""); }} style={btn}>+ item</button>
      </div>
    </div>
  );
}
