import { useState } from "react";

// "Why is it not the full budget?" under the Home budget figure: one tap lists every spread payment counted in this month
// (domain/budget/spread.js spreadReasons). Hidden when no spread touches the month.
export default function SpreadReasons({ reasons, T, sym, fmt, shortDate, month }) {
  const [open, setOpen] = useState(false);
  if (!reasons || reasons.length === 0) return null;
  const net = reasons.reduce((s, r) => s + r.share - r.movedOut, 0);
  const n = reasons.length;
  const allSpreads = reasons.every(r => !r.text);
  const noun = allSpreads ? `spread ${n === 1 ? "payment" : "payments"}` : `${n === 1 ? "payment" : "payments"} counted in ${month || "this month"}`;
  const title = net > 0 ? `Includes ${sym}${fmt(net)} from ${n} ${noun}`
    : net < 0 ? `${sym}${fmt(-net)} paid this month is counted in other months`
    : `${n} ${noun} this month`;
  return (
    <div onClick={e => e.stopPropagation()} style={{ marginTop: 8 }}>
      <button data-testid="spread-reasons-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}
        style={{ background: "none", border: "none", padding: "4px 0", cursor: "pointer", color: T.accent, fontSize: 12, fontWeight: 700, fontFamily: "inherit", textAlign: "left" }}>
        {title} {open ? "▴" : "▾"}
      </button>
      {open && (
        <div data-testid="spread-reasons" style={{ marginTop: 4, borderTop: `1px solid ${T.border}` }}>
          {reasons.map(r => (
            <div key={r.id} data-testid="spread-reason" style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderBottom: `1px solid ${T.border}` }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ color: T.text, fontSize: 12.5, fontWeight: 700 }}>{r.label}</div>
                <div style={{ color: T.sub, fontSize: 11, marginTop: 1 }}>
                  {r.text ? r.text : r.movedOut > 0 ? `${sym}${fmt(r.amount)} paid ${shortDate(r.cashDate) || r.cashDate}, counted over ${r.of} months instead` : `${sym}${fmt(r.amount)} ${r.cashDate ? `paid ${shortDate(r.cashDate) || r.cashDate}, ` : ""}month ${r.index} of ${r.of}`}
                </div>
              </div>
              <div style={{ flexShrink: 0, textAlign: "right", color: r.share - r.movedOut >= 0 ? T.text : T.success, fontSize: 12.5, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                {r.share - r.movedOut >= 0 ? `${sym}${fmt(r.share - r.movedOut)}` : `−${sym}${fmt(r.movedOut - r.share)}`}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
