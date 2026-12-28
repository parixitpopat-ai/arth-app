// src/domain/budget/balanceDue.js — an expense paid in two parts: ₹3,000 now, ₹7,000 on arrival.
//   expense.balanceDue = { amount, dueDate }   what is still to pay, and when (usually the check-in or first travel date)
// The expense itself holds what was paid. The balance is OPEN until an expense is recorded against it (that expense carries `balanceOfTxnId`), so deleting that
// expense opens the balance again. While it is open the budget counts the FULL price by the stay dates (domain/budget/datedPlacement.js), and Money required shows
// the balance as an expected payment on its due date (not a bill). Pure.
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;

/** The amount still to pay on this expense, 0 when there is none or it has been recorded. */
export function openBalance(txn, txns) {
  const b = txn && txn.balanceDue;
  if (!b || !(Number(b.amount) > 0)) return 0;
  return (txns || []).some(x => x && String(x.balanceOfTxnId) === String(txn.id)) ? 0 : r2(b.amount);
}

/** What the expense will cost in all, for an amount `paid` (the household's or one person's part of what was paid): the same part of the open balance is added. */
export function fullCost(paid, txn, txns) {
  const bal = openBalance(txn, txns);
  const amount = Number(txn && txn.amount) || 0;
  return bal > 0 && amount > 0 ? r2(Number(paid) * (amount + bal) / amount) : r2(paid);
}

/** Money required: one expected payment per open balance, on its due date. Not a bill, so it never appears in Payments. */
export function balanceEvents(txns) {
  return (txns || []).filter(t => t && t.type === "expense" && openBalance(t, txns) > 0 && t.balanceDue.dueDate).map(t => ({
    sourceType: "expectedBalance", sourceId: t.id, category: "committedSpending", subCategory: "scheduledObligation",
    name: `${t.merchant || t.desc || "Expense"} · balance`, amount: openBalance(t, txns), date: t.balanceDue.dueDate, status: "unpaid", skipped: false, recurs: false,
  }));
}
