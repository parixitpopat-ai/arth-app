import { useState } from "react";
import { placementShares, stayNights, travelLegs } from "../domain/budget/datedPlacement";

// Travel dates for a flight, train or bus (one way, round trip, multi-city) and check-in / check-out for a hotel, on the expense form.
// The budget counts the expense in the month it is used, not the month it is paid; the preview below the dates says exactly how.
const KINDS = [["oneway", "One way"], ["round", "Round trip"], ["multi", "Multi-city"]];
const monthName = (mk, paidMk) => {
  const [y, m] = mk.split("-").map(Number);
  const n = new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "long" });
  return paidMk && mk.slice(0, 4) !== paidMk.slice(0, 4) ? `${n} ${y}` : n;
};

export default function TravelDatesFields({ mode, travel, stay, onTravel, onStay, txnDate, amount, balance, balanceDate, onBalance, onBalanceDate, T, inp, lbl, sym, fmt }) {
  const [twoParts, setTwoParts] = useState(Boolean(balance));
  const paidMk = String(txnDate || "").slice(0, 7);
  const kind = (travel && travel.kind) || "oneway";
  const dates = (travel && travel.dates) || [];
  const setKind = k => { const d = dates.slice(0, k === "oneway" ? 1 : Math.max(2, Math.min(dates.length || 2, 6))); onTravel({ kind: k, dates: k === "oneway" ? d.slice(0, 1) : [d[0] || "", d[1] || "", ...d.slice(2)] }); };
  const setDate = (i, v) => { const d = dates.slice(); while (d.length <= i) d.push(""); d[i] = v; onTravel({ kind, dates: d }); };
  const chip = on => ({ background: on ? T.accent + "22" : T.input, border: `1px solid ${on ? T.accent : T.border}`, borderRadius: 20, padding: "6px 12px", cursor: "pointer", fontSize: 12, fontWeight: 700, color: on ? T.accent : T.text, fontFamily: "Inter,sans-serif" });
  const dateInp = { ...inp, minWidth: 0, maxWidth: "100%" };
  const grid = { display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10 };
  const fake = mode === "stay" ? { type: "expense", date: txnDate, stay } : { type: "expense", date: txnDate, travel: { kind, dates } };
  const bal = twoParts ? Math.max(0, parseFloat(balance) || 0) : 0;
  const total = (Number(amount) || 0) + bal;
  const shares = placementShares(fake, total);
  const nights = mode === "stay" ? stayNights(stay && stay.checkIn, stay && stay.checkOut) : 0;
  const firstDate = mode === "stay" ? (nights > 0 ? stay.checkIn : "") : (travelLegs({ dates })[0] || "");
  const badStay = mode === "stay" && stay && stay.checkIn && stay.checkOut && !nights;
  const moves = shares && (bal > 0 || !(shares.length === 1 && shares[0].monthKey === paidMk));
  const has = mode === "stay" ? Boolean(stay && (stay.checkIn || stay.checkOut)) : dates.some(Boolean);
  return (
    <div data-testid="travel-dates" style={{ background: T.card, borderRadius: 12, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ color: T.text, fontSize: 13, fontWeight: 800 }}>{mode === "stay" ? "🏨 Stay dates" : "✈️ Travel dates"} <span style={{ color: T.sub, fontSize: 11, fontWeight: 600 }}>(optional)</span></div>
      {mode === "travel" && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {KINDS.map(([k, label]) => <button key={k} type="button" data-testid={`travel-kind-${k}`} onClick={() => setKind(k)} style={chip(kind === k)}>{label}</button>)}
        </div>
      )}
      {mode === "travel" && kind === "oneway" && (
        <div style={{ minWidth: 0 }}><span style={lbl}>Travel date</span><input data-testid="travel-date-0" style={dateInp} type="date" value={dates[0] || ""} onChange={e => setDate(0, e.target.value)} /></div>
      )}
      {mode === "travel" && kind === "round" && (
        <div style={grid}>
          <div style={{ minWidth: 0 }}><span style={lbl}>Going</span><input data-testid="travel-date-0" style={dateInp} type="date" value={dates[0] || ""} onChange={e => setDate(0, e.target.value)} /></div>
          <div style={{ minWidth: 0 }}><span style={lbl}>Return</span><input data-testid="travel-date-1" style={dateInp} type="date" min={dates[0] || undefined} value={dates[1] || ""} onChange={e => setDate(1, e.target.value)} /></div>
        </div>
      )}
      {mode === "travel" && kind === "multi" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {dates.map((d, i) => (
            <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <div style={{ flex: 1, minWidth: 0 }}><span style={lbl}>Leg {i + 1}</span><input data-testid={`travel-date-${i}`} style={dateInp} type="date" value={d || ""} onChange={e => setDate(i, e.target.value)} /></div>
              {dates.length > 2 && <button type="button" aria-label={`Remove leg ${i + 1}`} onClick={() => onTravel({ kind, dates: dates.filter((_, j) => j !== i) })} style={{ background: T.input, border: "none", color: T.sub, borderRadius: 8, padding: "10px 12px", cursor: "pointer" }}>✕</button>}
            </div>
          ))}
          <button type="button" data-testid="travel-add-leg" onClick={() => onTravel({ kind, dates: [...dates, ""] })} style={{ background: "none", border: "none", color: T.accent, textAlign: "left", cursor: "pointer", fontSize: 12.5, fontWeight: 700, padding: 0, fontFamily: "Inter,sans-serif" }}>+ Add leg</button>
        </div>
      )}
      {mode === "stay" && (
        <div style={grid}>
          <div style={{ minWidth: 0 }}><span style={lbl}>Check-in</span><input data-testid="stay-in" style={dateInp} type="date" value={(stay && stay.checkIn) || ""} onChange={e => onStay({ checkIn: e.target.value, checkOut: (stay && stay.checkOut) || "" })} /></div>
          <div style={{ minWidth: 0 }}><span style={lbl}>Check-out</span><input data-testid="stay-out" style={dateInp} type="date" min={(stay && stay.checkIn) || undefined} value={(stay && stay.checkOut) || ""} onChange={e => onStay({ checkIn: (stay && stay.checkIn) || "", checkOut: e.target.value })} /></div>
        </div>
      )}
      {mode === "stay" && nights > 0 && <div data-testid="stay-nights" style={{ color: T.sub, fontSize: 12 }}>{nights} night{nights === 1 ? "" : "s"}{total > 0 ? ` · ${sym}${fmt(Math.round((total / nights) * 100) / 100)} a night` : ""}</div>}
      {badStay && <div data-testid="stay-bad" style={{ color: T.warn, fontSize: 11.5 }}>Check-out must be after check-in, so the stay is not saved.</div>}
      {firstDate && onBalance && (
        <div data-testid="two-parts" style={{ borderTop: `1px solid ${T.border}`, paddingTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
          {!twoParts ? (
            <button type="button" data-testid="two-parts-open" onClick={() => { setTwoParts(true); onBalanceDate(balanceDate || firstDate); }} style={{ background: "none", border: "none", color: T.accent, textAlign: "left", cursor: "pointer", fontSize: 12.5, fontWeight: 700, padding: 0, fontFamily: "Inter,sans-serif" }}>+ Paying in two parts? (advance now, balance later)</button>
          ) : (
            <>
              <div style={{ color: T.text, fontSize: 12.5, fontWeight: 800 }}>Paying in two parts</div>
              <div style={{ color: T.sub, fontSize: 11.5 }}>The amount above is what you pay now. Enter the part you will pay later.</div>
              <div style={grid}>
                <div style={{ minWidth: 0 }}><span style={lbl}>Balance to pay later</span><input data-testid="balance-amount" style={{ ...inp, minWidth: 0, maxWidth: "100%" }} type="number" inputMode="decimal" min="0" placeholder="0" value={balance || ""} onChange={e => onBalance(e.target.value)} /></div>
                <div style={{ minWidth: 0 }}><span style={lbl}>Due on</span><input data-testid="balance-date" style={dateInp} type="date" value={balanceDate || firstDate} onChange={e => onBalanceDate(e.target.value)} /></div>
              </div>
              {bal > 0 && <div data-testid="balance-total" style={{ color: T.sub, fontSize: 12 }}>Total price {sym}{fmt(total)}: {sym}{fmt(Number(amount) || 0)} now + {sym}{fmt(bal)} on {balanceDate || firstDate}</div>}
              <button type="button" data-testid="two-parts-close" onClick={() => { setTwoParts(false); onBalance(""); onBalanceDate(""); }} style={{ background: "none", border: "none", color: T.sub, textAlign: "left", cursor: "pointer", fontSize: 11.5, padding: 0, fontFamily: "Inter,sans-serif" }}>Not in two parts</button>
            </>
          )}
        </div>
      )}
      {moves && (
        <div data-testid="travel-preview" style={{ background: T.accent + "12", border: `1px solid ${T.accent}44`, borderRadius: 10, padding: "9px 12px" }}>
          <div style={{ color: T.sub, fontSize: 11, marginBottom: 4 }}>Counts in your budget{mode === "stay" && shares.length > 1 ? ", by night" : ""}</div>
          {!shares.some(x => x.monthKey === paidMk) && <div style={{ display: "flex", justifyContent: "space-between", color: T.sub, fontSize: 12.5, fontVariantNumeric: "tabular-nums" }}><span>{monthName(paidMk, paidMk)} (paid)</span><b>{sym}0</b></div>}
          {shares.map(s => <div key={s.monthKey} style={{ display: "flex", justifyContent: "space-between", color: T.text, fontSize: 12.5, fontVariantNumeric: "tabular-nums" }}><span>{monthName(s.monthKey, paidMk)}</span><b style={{ color: T.accent }}>{sym}{fmt(s.share)}</b></div>)}
          {bal > 0 && shares.some(x => x.monthKey === paidMk) && <div data-testid="preview-same-month" style={{ color: T.sub, fontSize: 11.5, marginTop: 2 }}>{sym}{fmt(Number(amount) || 0)} paid now + {sym}{fmt(bal)} later, all counted in {monthName(paidMk, paidMk)}.</div>}
          <div style={{ color: T.sub, fontSize: 11, marginTop: 6 }}>Cash leaves your bank when you pay. Only the budget view moves.</div>
        </div>
      )}
      {has && <button type="button" data-testid="travel-clear" onClick={() => { onTravel(null); onStay(null); }} style={{ background: "none", border: "none", color: T.sub, textAlign: "left", cursor: "pointer", fontSize: 11.5, padding: 0, fontFamily: "Inter,sans-serif" }}>Clear dates</button>}
    </div>
  );
}
