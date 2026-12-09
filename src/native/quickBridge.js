// src/native/quickBridge.js — the web side of the phone's quick actions (android/…/ArthSmsPlugin.java): the list of payees Arth is sure about, the
// "Save as <category>" taps made on a notification, and the widget button that opened the app. Works only inside the installed Android app.
// `window.__ARTH_QUICK_TEST__` is a test hook for the browser tests; it is absent in real use.
import { Capacitor, registerPlugin } from "@capacitor/core";

let plugin = null;
const native = () => (plugin || (plugin = registerPlugin("ArthSms")));
const fake = () => (typeof window !== "undefined" ? window.__ARTH_QUICK_TEST__ : null);

export const quickAvailable = () => Boolean(fake()) || (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android");

/** Give the phone the payees Arth is sure about, so a bank-message notification can offer the button. */
export async function quickSetRules(rules) {
  if (fake()) { fake().rules = rules; return; }
  try { await native().setQuickRules({ rules }); } catch { /* an older build of the app has no such method: the notification just has no button */ }
}
/** The taps on "Save as <category>" not yet turned into expenses. @returns {Promise<{id:string, who:string, catId:string, subId:string, at:number}[]>} */
export async function quickTakeDecisions() {
  if (fake()) return [...(fake().decisions || [])];
  try { const r = await native().takeDecisions(); return Array.isArray(r.decisions) ? r.decisions : []; } catch { return []; }
}
export async function quickAckDecisions(ids) {
  if (!ids || !ids.length) return;
  if (fake()) { fake().decisions = (fake().decisions || []).filter(d => !ids.includes(String(d.id))); return; }
  try { await native().ackDecisions({ ids }); } catch { /* handed over again next time: harmless, the message is already used */ }
}
/** What the widget button that opened Arth asked for: "expense", "income", "bill", or "" when it was opened any other way. Reading it clears it. */
export async function quickTakeLaunch() {
  if (fake()) { const a = fake().launch || ""; fake().launch = null; return a; }
  try { const r = await native().takeLaunchAction(); return String((r && r.action) || ""); } catch { return ""; }
}
