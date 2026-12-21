// Whether a monthly commitment has been met this month, from what was spent in its category.
// Display only. The spend is the category's, as the budget already counts it: any spending in that category counts towards the commitment.
export function commitmentPaid({ amount, spent, skipped = false }) {
  const a = Number(amount) || 0;
  if (skipped || !(a > 0)) return { state: "none", spent: 0, left: 0 };
  const s = Math.max(0, Number(spent) || 0);
  if (s >= a - 1) return { state: "paid", spent: s, left: 0 };
  if (s > 0) return { state: "part", spent: s, left: Math.round((a - s) * 100) / 100 };
  return { state: "due", spent: 0, left: a };
}
