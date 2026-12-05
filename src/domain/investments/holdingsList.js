// src/domain/investments/holdingsList.js — the Investments screen as ONE searchable list: the fund's name leads, its folio or account number is the small line, and you can
// find a holding by name, by folio / account number, or by AMOUNT (a ₹2,000 debit is the ₹2,000 SIP). Pure; reads only.
const P = n => Math.round((Number(n) || 0) * 100);
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const PHRASE = { daily: "a day", weekly: "a week", monthly: "a month", quarterly: "a quarter", halfyearly: "every 6 months", yearly: "a year" };
const money = (n, fmt, sym) => `${sym}${fmt(n)}`;
const startOf = i => String((i && (i.startDate || i.lastNavDate)) || "");

/**
 * @param {object} folio a dashboard group: { id, type, folioNo, primaryName, title, items:[{name, amount, freq, startDate}], total, itemCount, accounts }
 * @param {{id:string, name:string, icon?:string, color?:string}} typeMeta
 * @returns {{id:string, typeId:string, typeName:string, icon:string, color:string, name:string, ident:string, sub:string, total:number, sipAmount:number, amounts:number[], folioNo:string, folio:object, typeMeta:object}}
 */
export function holdingRow(folio, typeMeta, { fmt = n => String(n), sym = "₹" } = {}) {
  const items = Array.isArray(folio && folio.items) ? folio.items : [];
  const latest = items.slice().sort((a, b) => startOf(b).localeCompare(startOf(a)))[0] || null;
  const recurring = items.filter(i => i && i.freq).sort((a, b) => startOf(b).localeCompare(startOf(a)))[0] || null;
  const typeId = String((folio && folio.type) || (typeMeta && typeMeta.id) || "custom");
  const folioNo = String((folio && folio.folioNo) || "").trim();
  const name = String((folio && folio.primaryName) || (latest && latest.name) || (folio && folio.title) || (typeMeta && typeMeta.name) || "Investment").trim();
  const ident = folioNo ? `${typeId === "mf" ? "Folio" : "Account"} ${folioNo}` : "";
  const sipAmount = recurring ? Number(recurring.amount) || 0 : 0;
  const sip = recurring && sipAmount > 0 ? `${typeId === "mf" ? "SIP " : ""}${money(sipAmount, fmt, sym)}${PHRASE[recurring.freq] ? ` ${PHRASE[recurring.freq]}` : ""}` : "";
  const entries = !sip && items.length > 1 ? `${items.length} entries` : "";
  const accounts = !items.length && folio && folio.accountCount ? `${folio.accountCount} account${folio.accountCount === 1 ? "" : "s"} · tracked in Wealth` : "";
  return {
    id: String((folio && folio.id) || name), typeId, typeName: String((typeMeta && typeMeta.name) || typeId).split("/")[0].trim(), icon: (typeMeta && typeMeta.icon) || "", color: (typeMeta && typeMeta.color) || "",
    name, ident, sub: [ident, sip || entries, accounts].filter(Boolean).join(" · "), total: Number(folio && folio.total) || 0, sipAmount,
    amounts: [...new Set([sipAmount, ...items.map(i => Number(i && i.amount) || 0)].filter(a => a > 0))], folioNo, folio, typeMeta,
  };
}

/** Is `a` the same amount as `b`, to the paisa? (strings with commas are fine) */
export const sameAmount = (a, b) => P(String(a).replace(/,/g, "")) === P(String(b).replace(/,/g, ""));

/** A search box that holds only digits (and commas or a decimal point) of 3 or more digits is an AMOUNT: it finds a holding whose SIP or entry is exactly that amount. */
export function isAmountQuery(q) { return /^[\d,]+(\.\d+)?$/.test(String(q || "").trim()) && String(q).replace(/\D/g, "").length >= 3; }

/** Rows matching `query` by fund name, folio / account number, kind, or exact amount; amount matches first. An empty query keeps everything in order. */
export function searchHoldings(rows, query) {
  const q = String(query || "").trim();
  if (!q) return rows.slice();
  const nq = norm(q), amt = isAmountQuery(q) ? P(String(q).replace(/,/g, "")) : null;
  const words = q.toLowerCase().split(/\s+/).map(norm).filter(Boolean);   // "parikh cap" finds "Parag Parikh Flexi Cap": every word must appear, in any order
  const text = r => nq && (norm(r.name).includes(nq) || norm(r.folioNo).includes(nq) || norm(r.typeName).includes(nq)
    || (words.length > 1 && words.every(w => norm(`${r.name} ${r.folioNo} ${r.typeName}`).includes(w))));
  const byAmount = r => amt != null && r.amounts.some(a => P(a) === amt);
  const hit = rows.map((r, i) => ({ r, i, a: byAmount(r), t: text(r) })).filter(x => x.a || x.t);
  return hit.sort((x, y) => (y.a - x.a) || (x.i - y.i)).map(x => x.r);
}

/** Rows grouped by kind, in the order the kinds first appear: [{ typeId, typeName, icon, color, total, rows }]. */
export function groupHoldings(rows) {
  const out = [];
  for (const r of rows) {
    let g = out.find(x => x.typeId === r.typeId);
    if (!g) { g = { typeId: r.typeId, typeName: r.typeName, icon: r.icon, color: r.color, total: 0, rows: [] }; out.push(g); }
    g.rows.push(r); g.total += r.total;
  }
  return out;
}
