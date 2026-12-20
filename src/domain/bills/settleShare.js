// Whether a bill's "Settle" button is shown for one person's share.
// A payment already linked to this share hides the button only when it covers the whole share;
// a part payment used to hide it too, which left the balance with no way to collect it.
export const canSettleShare = ({ info, left, source, personId, txns }) => {
  if (!info || info.mode !== "owes" || info.settled || !(Number(left) > 0)) return false;
  const linked = (txns || []).reduce((sum, x) => {
    if (x.type !== "settlement_in") return sum;
    return sum + (x.settlementLinks || [])
      .filter(l => l.kind === source.kind && String(l.id) === String(source.id) && String(l.personId) === String(personId))
      .reduce((s, l) => s + Number(l.amount || 0), 0);
  }, 0);
  return linked < Number(info.amount || 0) - 0.5;
};
