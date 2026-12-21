import { useState } from "react";
import { assignItemsToRow, releaseItems, ownerRowOf } from "../domain/transactions/itemPick";
import { linePaise, isCharge } from "../domain/transactions/chargeShare";

// Select several items, then give them to a person (or take them back as your own) with one tap.
// Shown in the expense form when the bill has item lines and at least one person or group has been added.
export default function ItemAssignBar({ lineItems, rows, nameOf, onRows, T, sym, fmt }) {
  const items = (lineItems || []).filter(li => li && !isCharge(li));
  const [picked, setPicked] = useState([]);
  if (items.length < 2 || !rows || rows.length === 0) return null;
  const pickedSet = new Set(picked.map(String));
  const total = items.filter(li => pickedSet.has(String(li.id))).reduce((s, li) => s + linePaise(li), 0) / 100;
  const toggle = id => setPicked(p => (p.map(String).includes(String(id)) ? p.filter(x => String(x) !== String(id)) : [...p, id]));
  const chip = { background: T.input, border: `1px solid ${T.border}`, borderRadius: 20, padding: "6px 12px", cursor: "pointer", fontSize: 12, fontWeight: 700, color: T.text, fontFamily: "Inter,sans-serif" };
  return (
    <div data-testid="item-assign" style={{ background: T.card, borderRadius: 10, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ color: T.text, fontSize: 12, fontWeight: 800 }}>Pick items, then choose who they are for</div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <button data-testid="assign-select-all" onClick={() => setPicked(items.map(li => li.id))} style={{ background: "none", border: "none", color: T.accent, cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "Inter,sans-serif" }}>Select all</button>
        <button data-testid="assign-select-none" onClick={() => setPicked([])} style={{ background: "none", border: "none", color: T.sub, cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "Inter,sans-serif" }}>Clear</button>
      </div>
      {items.map(li => {
        const owner = ownerRowOf(rows, li.id);
        return (
          <label key={li.id} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 32, cursor: "pointer" }}>
            <input data-testid={`assign-pick-${li.id}`} type="checkbox" checked={pickedSet.has(String(li.id))} onChange={() => toggle(li.id)} style={{ width: 18, height: 18, accentColor: T.accent, flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, color: T.text, fontSize: 12 }}>{li.label}</span>
            <span style={{ color: owner ? T.accent : T.sub, fontSize: 10.5, fontWeight: 700 }}>{owner ? nameOf(owner) : "Mine"}</span>
            <span style={{ color: T.sub, fontSize: 11, width: 64, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{sym}{fmt(linePaise(li) / 100)}</span>
          </label>
        );
      })}
      {picked.length > 0 && (
        <div data-testid="assign-bar" style={{ border: `1px solid ${T.accent}55`, background: T.accent + "12", borderRadius: 12, padding: "10px 12px", marginTop: 6 }}>
          <div style={{ color: T.text, fontSize: 12, fontWeight: 800 }}>{picked.length} selected · {sym}{fmt(total)}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {rows.map(r => (
              <button key={r.id} data-testid={`assign-to-${r.id}`} onClick={() => { onRows(assignItemsToRow(rows, picked, r.id, lineItems)); setPicked([]); }} style={{ ...chip, background: T.accent, border: "none", color: T.accentInk }}>For {nameOf(r)}</button>
            ))}
            <button data-testid="assign-mine" onClick={() => { onRows(releaseItems(rows, picked)); setPicked([]); }} style={chip}>Mine</button>
          </div>
        </div>
      )}
    </div>
  );
}
