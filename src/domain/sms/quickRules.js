// src/domain/sms/quickRules.js — the two halves of "Save as <category>" on the phone's notification.
// 1. buildQuickRules: which UPI ids Arth is SURE how to file (same test as the in-app button, domain/sms/quickSave.js). The phone keeps this small list so the
//    notification for a new bank message can offer the button without opening the app.
// 2. applyQuickDecisions: what to do with the buttons the person tapped. The phone only RECORDS the tap; the expense itself is made here, by the app, the
//    next time it is open, from the same waiting message, so the books are written in one place only.
// Pure.
import { suggestQuickSave } from "./quickSave.js";

export const MAX_RULES = 200;
export const DECISION_MAX_AGE_MS = 3 * 24 * 3600 * 1000;   // a tap whose message never reached the app is dropped after 3 days

/** @returns {Array<{upi:string, catId:string, subId:string, catName:string, who:string}>} */
export function buildQuickRules(txns, cats) {
  const who = new Map();
  for (const t of txns || []) if (t && t.type === "expense" && t.upiId) who.set(String(t.upiId).toLowerCase(), String(t.merchant || t.desc || "").trim());
  const nameOf = id => ((cats || []).find(c => String(c.id) === String(id)) || {}).name || "";
  const rules = [];
  for (const [upi, w] of who) {
    if (!w) continue;
    const sug = suggestQuickSave({ status: "new", amountPaise: -1, accountId: "x", upiId: upi }, txns, w);
    const catName = sug && nameOf(sug.catId);
    if (sug && catName) rules.push({ upi, catId: sug.catId, subId: sug.subId || "", catName, who: w });
    if (rules.length >= MAX_RULES) break;
  }
  return rules;
}

/**
 * @param {{decisions:Array<{id:string, who:string, catId:string, subId?:string, at:number}>, items:Array, now:number}} p  items = the app's waiting messages
 * @returns {{saves:Array<{item:object, who:string, sug:{catId:string, subId:string}}>, ack:string[]}} ack = decisions to tell the phone about (done or dropped)
 */
export function applyQuickDecisions({ decisions, items, now }) {
  const saves = [], ack = [];
  for (const d of decisions || []) {
    if (!d || !d.id || !d.catId) { if (d && d.id) ack.push(String(d.id)); continue; }
    const item = (items || []).find(i => String(i.id) === String(d.id));
    if (item) {
      if (item.status === "new" && Number(item.amountPaise) < 0 && item.accountId) saves.push({ item, who: String(d.who || ""), sug: { catId: String(d.catId), subId: String(d.subId || "") } });
      ack.push(String(d.id));                                        // used, or not saveable (already in the books, money in, no account): nothing more to do
    } else if (now - Number(d.at || 0) > DECISION_MAX_AGE_MS) {
      ack.push(String(d.id));                                        // the message never arrived in the app
    }                                                                // else: the message has not been collected yet; try again next time
  }
  return { saves, ack };
}
