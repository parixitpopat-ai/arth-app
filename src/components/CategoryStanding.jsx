// src/components/CategoryStanding.jsx — "Where you stand this month": each category against what is normal for it, and the bills coming up (Insights).
// Numbers come from domain/insights/standing.js; this file only draws them. Colours follow the theme T.
import { useState } from "react";

const pct = (v, max) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;

export default function CategoryStanding({ T, sym, fmt, standings, driversOf, upcoming, fmtDate }) {
  const [open, setOpen] = useState(null);
  const m = n => `${sym}${fmt(Math.round(n))}`;
  if (!standings.length && !upcoming.length) return null;
  const pill = (txt, on) => <span style={{ display: "inline-block", fontSize: 10, fontWeight: 800, borderRadius: 10, padding: "2px 8px", marginLeft: 6, background: on ? T.warn + "22" : T.accentSoft, color: on ? T.warn : T.accent }}>{txt}</span>;
  return (
    <div data-testid="standing" style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 16, padding: 14, marginTop: 12, marginBottom: 12 }}>
      <div style={{ color: T.text, fontSize: 15, fontWeight: 800 }}>Where you stand this month</div>
      <div style={{ color: T.sub, fontSize: 11, marginTop: 2, marginBottom: 6 }}>Each category against its own usual range, from your last 6 months. One-off and half-yearly lumps are set aside.</div>
      {standings.map(s => {
        const max = Math.max(s.high * 1.5, s.thisBase * 1.15, 1);
        const note = s.status === "above" ? `${m(s.thisBase - s.high)} above your usual range` : s.status === "below" ? `${m(s.low - s.thisBase)} below your usual range` : "Inside your usual range";
        return (
          <div key={s.catId} data-testid="standing-row" data-status={s.status} style={{ padding: "12px 0", borderTop: `1px solid ${T.border}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
              <div style={{ color: T.text, fontSize: 13, fontWeight: 800 }}>{s.name}{pill(s.lumpy ? "lumpy" : "steady", s.lumpy)}</div>
              <div style={{ color: T.text, fontSize: 13, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{m(s.thisMonth)}</div>
            </div>
            <div style={{ position: "relative", height: 10, borderRadius: 5, background: T.border, margin: "12px 0 4px" }}>
              <div style={{ position: "absolute", top: 0, bottom: 0, left: pct(s.low, max), width: `calc(${pct(s.high, max)} - ${pct(s.low, max)})`, background: T.accent + "44", borderRadius: 5 }} />
              <div style={{ position: "absolute", top: -3, left: `calc(${pct(s.thisBase, max)} - 8px)`, width: 16, height: 16, borderRadius: 8, background: s.status === "above" ? T.warn : T.accent, border: `2px solid ${T.card}` }} />
            </div>
            <div style={{ color: T.sub, fontSize: 10, fontVariantNumeric: "tabular-nums" }}>Usual {m(s.low)} to {m(s.high)}</div>
            <div style={{ color: s.status === "above" ? T.warn : T.text, fontSize: 12, marginTop: 4 }}>{note}</div>
            {s.lumpy && s.lumps.length > 0 && <div style={{ color: T.sub, fontSize: 11, marginTop: 2 }}>Includes {s.lumps[0].desc || "one large entry"} {m(s.lumps[0].amount)}. Without it {m(s.thisBase)}.</div>}
            {s.lumpy && s.yearlyAvg != null && <div style={{ color: T.sub, fontSize: 11, marginTop: 2 }}>Averaged over 12 months: {m(s.yearlyAvg)} a month.</div>}
            {s.status === "above" && (
              <button data-testid="standing-why" onClick={() => setOpen(open === s.catId ? null : s.catId)} style={{ background: "none", border: "none", color: T.accent, fontSize: 12, fontWeight: 800, cursor: "pointer", padding: "6px 0 0", fontFamily: "Inter,sans-serif" }}>{open === s.catId ? "Hide" : "Why?"}</button>
            )}
            {open === s.catId && (() => { const d = driversOf(s.catId); return (
              <div data-testid="standing-drivers" style={{ marginTop: 6 }}>
                {d.top.map(r => <div key={r.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.text, padding: "3px 0" }}><span>{r.desc || "Entry"} · {fmtDate(r.date)}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{m(r.amount)}</span></div>)}
                {d.restCount > 0 && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.sub, padding: "3px 0" }}><span>Everything else ({d.restCount})</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{m(d.rest)}</span></div>}
              </div>); })()}
          </div>
        );
      })}
      {upcoming.length > 0 && (
        <div data-testid="coming-up" style={{ borderTop: `1px solid ${T.border}`, paddingTop: 12, marginTop: 4 }}>
          <div style={{ color: T.sub, fontSize: 10.5, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", marginBottom: 6 }}>Coming up in the next 90 days</div>
          {upcoming.map(b => <div key={b.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: T.text, padding: "5px 0", fontVariantNumeric: "tabular-nums" }}><span>{b.name} · {fmtDate(b.dueDate)}</span><span>{m(b.amount)}</span></div>)}
          <div style={{ color: T.sub, fontSize: 10, marginTop: 4 }}>Unpaid bills of {sym}5,000 or more.</div>
        </div>
      )}
    </div>
  );
}
