// src/components/PortfolioSummary.jsx — the top of the Investments list: the yearly return of the holdings that have one, where the money sits, and how that compares
// with the targets the person has set (none until they do). Draw only; the targets are saved by the caller (kept on this phone).
import { useState } from "react";
import { targetRows, gapSentence, targetsTotal } from "../domain/investments/xirr.js";

export default function PortfolioSummary({ T, sym, fmt, portfolio, allocation, targets, kindNames, onSaveTargets, onOpenReturn }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const rows = targetRows(allocation, targets).filter(r => r.pct > 0 || r.target !== null).slice(0, 8);
  if (!rows.length && portfolio.rate === null && !kindNames.length) return null;
  const start = () => { setDraft(Object.fromEntries(kindNames.map(k => [k, targets[k] != null ? String(targets[k]) : ""]))); setEditing(true); };
  const save = () => { onSaveTargets(Object.fromEntries(Object.entries(draft).filter(([, v]) => String(v).trim() !== "").map(([k, v]) => [k, Number(v)]))); setEditing(false); };
  const total = targetsTotal(Object.fromEntries(Object.entries(draft).filter(([, v]) => String(v).trim() !== "")));
  const label = { color: T.sub, fontSize: 10.5, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase" };
  return (
    <div data-testid="invest-summary" style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 12, marginBottom: 10 }}>
      {portfolio.rate !== null ? (
        <button data-testid="invest-portfolio-return" onClick={onOpenReturn} style={{ background: "none", border: "none", padding: 0, textAlign: "left", width: "100%", cursor: "pointer", fontFamily: "Inter,sans-serif" }}>
          <div style={label}>Yearly return · estimate</div>
          <div style={{ color: portfolio.rate >= 0 ? T.success : T.danger, fontSize: 22, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{(portfolio.rate * 100).toFixed(1)}% a year</div>
          <div style={{ color: T.sub, fontSize: 11 }}>{sym}{fmt(Math.round(portfolio.invested))} put in, worth {sym}{fmt(Math.round(portfolio.value))} · {portfolio.count} holding{portfolio.count === 1 ? "" : "s"}{portfolio.left ? `, ${portfolio.left} left out` : ""}</div>
        </button>
      ) : (
        <div style={{ color: T.sub, fontSize: 11 }}>A yearly return appears once a holding has dated entries, the units you hold and a price.</div>
      )}
      {!editing && rows.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ ...label, marginBottom: 4 }}>Where it sits</div>
          {rows.map(a => (
            <div key={a.name} data-testid="invest-alloc" style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.text }}><span>{a.name}</span><b style={{ fontVariantNumeric: "tabular-nums" }}>{a.pct}%</b></div>
              <div style={{ position: "relative", height: 6, borderRadius: 3, background: T.border }}>
                <div style={{ width: `${Math.min(100, a.pct)}%`, height: "100%", borderRadius: 3, background: T.accent }} />
                {a.target !== null && <div title={`target ${a.target}%`} style={{ position: "absolute", top: -3, left: `calc(${Math.min(100, a.target)}% - 1px)`, width: 2, height: 12, background: T.warn }} />}
              </div>
              {a.target !== null && <div data-testid="invest-alloc-gap" style={{ color: Math.abs(a.diff) < 0.5 ? T.sub : T.warn, fontSize: 11, marginTop: 2 }}>{gapSentence(a)}</div>}
            </div>
          ))}
        </div>
      )}
      {!editing && <button data-testid="invest-targets-edit" onClick={start} style={{ background: "none", border: `1px solid ${T.border}`, color: T.accent, borderRadius: 10, padding: "6px 12px", fontSize: 12, fontWeight: 800, cursor: "pointer", marginTop: 4, fontFamily: "Inter,sans-serif" }}>{Object.keys(targets).length ? "Change targets" : "Set targets"}</button>}
      {editing && (
        <div data-testid="invest-targets-form" style={{ marginTop: 10 }}>
          <div style={{ ...label, marginBottom: 4 }}>Your target for each kind, in %</div>
          <div style={{ color: T.sub, fontSize: 11, marginBottom: 8 }}>Leave a kind empty for no target. Mutual funds are one kind here: Arth does not know which are equity and which are debt. Kept on this phone.</div>
          {kindNames.map(k => (
            <label key={k} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 6, color: T.text, fontSize: 13 }}>
              <span>{k}</span>
              <input data-testid={`invest-target-${k}`} inputMode="decimal" value={draft[k] ?? ""} onChange={e => setDraft(d => ({ ...d, [k]: e.target.value.replace(/[^0-9.]/g, "") }))} placeholder="%" style={{ width: 80, background: T.input, border: `1px solid ${T.border}`, color: T.text, borderRadius: 8, padding: "7px 10px", fontSize: 13, textAlign: "right", fontFamily: "Inter,sans-serif" }} />
            </label>
          ))}
          <div style={{ color: total === 100 || total === 0 ? T.sub : T.warn, fontSize: 11, marginBottom: 8 }}>Targets add up to {total}%{total !== 100 && total !== 0 ? " (they need not reach 100)" : ""}.</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button data-testid="invest-targets-save" onClick={save} style={{ background: T.accent, color: T.accentInk, border: "none", borderRadius: 10, padding: "8px 16px", fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "Inter,sans-serif" }}>Save</button>
            <button onClick={() => setEditing(false)} style={{ background: "none", border: `1px solid ${T.border}`, color: T.sub, borderRadius: 10, padding: "8px 16px", fontSize: 12, cursor: "pointer", fontFamily: "Inter,sans-serif" }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
