// src/components/ReturnNote.jsx — "How this is worked out": a holding's yearly return with the real dates and amounts behind it, so the number can be checked. Draw only.
import { reasonText } from "../domain/investments/xirr.js";

export default function ReturnNote({ T, sym, fmt, fmtDate, name, ret, onClose }) {
  const m = n => `${sym}${fmt(Math.round(Math.abs(n)))}`;
  const gain = ret.value - ret.invested;
  return (
    <div data-testid="return-note" onClick={e => { if (e.target === e.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 360, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div style={{ background: T.card, borderRadius: "22px 22px 0 0", padding: "18px 16px 28px", width: "100%", maxWidth: 430, maxHeight: "85vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ color: T.text, fontSize: 16, fontWeight: 900 }}>{name} · yearly return</div>
          <button onClick={onClose} aria-label="Close" style={{ background: T.input, border: "none", color: T.sub, borderRadius: 10, padding: "6px 12px", fontSize: 14, cursor: "pointer" }}>✕</button>
        </div>
        <p style={{ color: T.sub, fontSize: 12, lineHeight: 1.5, margin: "8px 0 10px" }}>One yearly rate that matches every rupee you put in, from the day it went in, to what the holding is worth now. A later instalment has had less time to grow, and counts that way.</p>
        <div style={{ color: T.sub, fontSize: 10.5, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", marginBottom: 4 }}>Your money, by date</div>
        {(ret.flows || []).map((f, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "6px 0", borderBottom: `1px solid ${T.border}`, color: T.text, fontVariantNumeric: "tabular-nums" }}>
            <span>{fmtDate(f.date)} · {f.amount < 0 ? "put in" : "worth now"}</span>
            <span style={{ color: f.amount < 0 ? T.text : T.success }}>{f.amount < 0 ? "−" : "+"}{m(f.amount)}</span>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "8px 0 2px", color: T.text }}><span>Plain gain</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{ret.invested > 0 ? `${(gain / ret.invested * 100).toFixed(1)}%` : "-"}</span></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 800, color: T.text }}><span>Yearly return</span><span data-testid="return-note-rate">{(ret.rate * 100).toFixed(1)}% a year</span></div>
        <div style={{ color: T.sub, fontSize: 11, lineHeight: 1.5, marginTop: 10 }}>
          The plain gain is lower when the money was invested for only part of a year.<br />
          Price used: as of {fmtDate(ret.asOf)}.{ret.assumed ? " Each SIP is read as one instalment every period from its start date: this assumes none was missed." : ""}<br />
          It is an estimate. A spreadsheet's XIRR gives the same figure from the same dates.
        </div>
        {ret.reason ? <div style={{ color: T.warn, fontSize: 11, marginTop: 8 }}>{reasonText(ret.reason)}</div> : null}
      </div>
    </div>
  );
}
