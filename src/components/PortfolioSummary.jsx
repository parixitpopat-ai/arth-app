// src/components/PortfolioSummary.jsx — the top of the Investments list: the yearly return of the holdings that have one, and where the money sits. Draw only.
export default function PortfolioSummary({ T, sym, fmt, portfolio, allocation, onOpenReturn }) {
  const bars = allocation.slice(0, 5);
  if (!bars.length && portfolio.rate === null) return null;
  return (
    <div data-testid="invest-summary" style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 12, marginBottom: 10 }}>
      {portfolio.rate !== null ? (
        <button data-testid="invest-portfolio-return" onClick={onOpenReturn} style={{ background: "none", border: "none", padding: 0, textAlign: "left", width: "100%", cursor: "pointer", fontFamily: "Inter,sans-serif" }}>
          <div style={{ color: T.sub, fontSize: 10.5, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase" }}>Yearly return · estimate</div>
          <div style={{ color: portfolio.rate >= 0 ? T.success : T.danger, fontSize: 22, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{(portfolio.rate * 100).toFixed(1)}% a year</div>
          <div style={{ color: T.sub, fontSize: 11 }}>{sym}{fmt(Math.round(portfolio.invested))} put in, worth {sym}{fmt(Math.round(portfolio.value))} · {portfolio.count} holding{portfolio.count === 1 ? "" : "s"}{portfolio.left ? `, ${portfolio.left} left out` : ""}</div>
        </button>
      ) : (
        <div style={{ color: T.sub, fontSize: 11 }}>A yearly return appears once a holding has dated entries, the units you hold and a price.</div>
      )}
      {bars.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ color: T.sub, fontSize: 10.5, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", marginBottom: 4 }}>Where it sits</div>
          {bars.map(a => (
            <div key={a.name} data-testid="invest-alloc" style={{ marginBottom: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.text }}><span>{a.name}</span><b style={{ fontVariantNumeric: "tabular-nums" }}>{a.pct}%</b></div>
              <div style={{ height: 6, borderRadius: 3, background: T.border, overflow: "hidden" }}><div style={{ width: `${a.pct}%`, height: "100%", background: T.accent }} /></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
