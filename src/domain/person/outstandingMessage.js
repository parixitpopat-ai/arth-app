// src/domain/person/outstandingMessage.js — the "what you owe me" message sent from a person's page. Pure.
// The items come from the SAME place the balance does (getFinancialPositionBreakdown), so the lines always add up to the total. Before, the message listed only
// unpaid bills and expenses, while the balance also counted a paid bill whose payment carries no split (its share lives on the bill): the total then said
// 11,901.02 against four items that added to 9,324.20.
import { getFinancialPositionBreakdown } from "./financialPosition.js";

const P = n => Math.round((Number(n) || 0) * 100);
const R = p => Math.round(p) / 100;

/** What the person owes the person using Arth, oldest first: [{ id, kind:"txn"|"bill", title, date, amount, bill? }]. */
export function outstandingItems(personId, txns, bills, meId) {
  const byBill = new Map((bills || []).filter(Boolean).map(b => [String(b.id), b]));
  return getFinancialPositionBreakdown(personId, txns, bills, meId)
    .filter(i => i.mode === "owesMe" && i.amount > 0)
    .map(i => ({ id: i.id, kind: i.kind, title: i.desc, date: i.date || "", amount: R(P(i.amount)), bill: i.kind === "bill" ? byBill.get(String(i.id)) || null : null }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/**
 * @param {{name:string, items:object[], owesMe:number, sym?:string, fmt?:(n:number)=>string, fmtDate?:(d:string)=>string}} o  `owesMe` is the balance the page shows
 * @returns {string} the message; the lines add up to the total (a gap, such as petty cash or a payback already taken off, is its own line)
 */
export function buildOutstandingMessage({ name, items = [], owesMe = 0, sym = "₹", fmt = n => Number(n).toFixed(2), fmtDate = d => d }) {
  const money = n => `${sym}${fmt(Math.abs(n))}`;
  const sum = items.reduce((s, i) => s + P(i.amount), 0);
  const gap = P(owesMe) - sum;
  const total = items.length ? R(sum + gap) : R(P(owesMe));
  const count = items.length + (gap !== 0 && items.length ? 1 : 0);
  const lines = [`Hello ${name},`, `Your total outstanding is ${money(total)} against ${count || 1} item${(count || 1) > 1 ? "s" : ""}. Details below.`, ""];
  let n = 1;
  for (const i of items) {
    lines.push(`${n}. ${i.title}`);
    if (i.kind === "bill" && i.bill) {
      if (i.bill.billDate) lines.push(`   Bill Date - ${fmtDate(i.bill.billDate) || i.bill.billDate}`);
      if (i.bill.dueDate) lines.push(`   Due Date - ${fmtDate(i.bill.dueDate) || i.bill.dueDate}`);
    } else if (i.date) lines.push(`   Date - ${fmtDate(i.date) || i.date}`);
    lines.push(`   Your Share - ${money(i.amount)}`, "");
    n++;
  }
  if (items.length && gap !== 0) lines.push(`${n}. ${gap < 0 ? "Already paid or adjusted" : "Other balance"}`, `   Your Share - ${gap < 0 ? "−" : ""}${money(R(gap))}`, "");
  lines.push(`Total - ${money(total)}`);
  const due = items.filter(i => i.kind === "bill" && i.bill && i.bill.dueDate).map(i => i.bill.dueDate).sort()[0];
  lines.push(due ? `Kindly pay before ${fmtDate(due) || due}` : "Kindly pay at your convenience.");
  return lines.join("\n");
}
