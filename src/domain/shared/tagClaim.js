// src/domain/shared/tagClaim.js — what a person owes on an expense that is TAGGED to them (forPerson with an amount, or an item given to them) rather than split to them.
// Such a claim has no `people[...]` share to mark as settled, so when they pay it back the paid amount is kept here, on the expense: `tagSettled: { [personId]: rupees }`.
// Every balance that counts a tag claim takes the paid part off, so a repayment reduces what they owe (person page, group, statement, the message).
// Pure; amounts in rupees, rounded to the paisa.
const R = n => Math.round((Number(n) || 0) * 100) / 100;

/** The full claim on `t` for `pid`: { forPerson, items } (each 0 when none). Same rule the balances always used: tagPersonAmount, else the whole amount for a "they owe me back" tag. */
export function tagClaimsFull(t, pid) {
  if (!t || pid == null) return { forPerson: 0, items: 0 };
  const fp = String(t.forPerson || "") === String(pid)
    ? R(Number(t.tagPersonAmount || 0) > 0 ? Number(t.tagPersonAmount) : (t.tagMode === "person" ? Number(t.amount || 0) : 0)) : 0;
  const items = R((t.tagItems || []).filter(i => i && i.targetType === "person" && String(i.targetId) === String(pid) && Number(i.amount || 0) > 0).reduce((s, i) => s + Number(i.amount), 0));
  return { forPerson: fp, items };
}

/** What is still owed on the tag claims after what was paid back: the paid part comes off the "for this person" claim first, then the items. */
export function tagClaimsRemaining(t, pid) {
  const full = tagClaimsFull(t, pid);
  const paid = R(Math.max(0, Number(t && t.tagSettled && t.tagSettled[pid]) || 0));
  const fp = R(Math.max(0, full.forPerson - paid));
  const items = R(Math.max(0, full.items - Math.max(0, paid - full.forPerson)));
  return { forPerson: fp, items, total: R(fp + items), full: R(full.forPerson + full.items), paid };
}

/** Record `amount` paid back on the tag claim of `pid` (capped at what is still owed). Returns { tagSettled, applied } to merge into the expense; applied 0 when nothing is owed. */
export function applyTagPayment(t, pid, amount) {
  const left = tagClaimsRemaining(t, pid).total;
  const applied = R(Math.min(left, Math.max(0, Number(amount) || 0)));
  const prev = (t && t.tagSettled) || {};
  return { applied, tagSettled: applied > 0 ? { ...prev, [pid]: R((Number(prev[pid]) || 0) + applied) } : prev };
}
