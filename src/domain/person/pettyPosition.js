// domain/person/pettyPosition.js — what I owe a person and what they owe me, with petty cash and paybacks in the right order.
//
// Order: (1) what I owe them (the purchases they paid for, the excess they handed me, ...) is lowered by what I have PAID BACK in money; anything paid back beyond that becomes what they owe me;
// (2) what is still owed is then paid from the petty cash I gave them; what is left of the petty cash stays with them.
// So paying someone back in money never uses their petty cash up, and a payback is never mistaken for an overpayment just because petty cash happened to cover the debt.
// `iOweGross` is what I owe before petty cash: it is what keeps the Settle button visible while petty cash is covering the debt.
// With no petty cash the result is exactly what applyPaybacks alone gave before. Pure.
import { applyPettyCash } from "./pettyCash.js";
import { applyPaybacks } from "./payback.js";

export function personPosition({ receivables = 0, payables = 0, paidBack = 0, petty = 0 } = {}) {
  const gross = Math.max(0, Number(payables) || 0);
  const afterPay = applyPaybacks({ owesMe: Number(receivables) || 0, iOwe: gross }, paidBack);
  const afterPetty = applyPettyCash(afterPay.iOwe, petty);
  return { owesMe: afterPay.owesMe, iOwe: afterPetty.iOwe, iOweGross: afterPay.iOwe, pettyHeld: afterPetty.withHer, pettyUsed: afterPetty.used };
}
