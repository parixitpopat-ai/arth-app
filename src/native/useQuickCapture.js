// src/native/useQuickCapture.js — runs the phone's quick actions inside the app (Android only; does nothing in a browser).
//  - keeps the phone's list of sure payees up to date, so a bank-message notification can offer "Save as <category>";
//  - turns each tap on that button into the expense (from the same waiting message, domain/sms/quickRules.js);
//  - opens the Add screen when a widget button started the app.
import { useEffect, useMemo, useRef } from "react";
import { quickAvailable, quickSetRules, quickTakeDecisions, quickAckDecisions, quickTakeLaunch } from "./quickBridge.js";
import { buildQuickRules, applyQuickDecisions } from "../domain/sms/quickRules.js";
import { quickSaveRecord } from "../domain/sms/quickSave.js";

const typing = () => {
  if (typeof document === "undefined") return false;
  const a = document.activeElement;
  return Boolean(a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT" || a.isContentEditable));
};

export function useQuickCapture({ txns, cats, items, saveRecord, finishItem, onLaunch, genId, today }) {
  const available = quickAvailable();
  const rules = useMemo(() => (available ? buildQuickRules(txns, cats) : []), [available, txns, cats]);
  const sent = useRef("");
  const live = useRef({});
  live.current = { items, saveRecord, finishItem, onLaunch, genId, today };

  // the phone's list: sent when it changes, a moment after the last change
  useEffect(() => {
    if (!available) return undefined;
    const key = JSON.stringify(rules);
    if (key === sent.current) return undefined;
    const t = setTimeout(() => { sent.current = key; quickSetRules(rules); }, 1500);
    return () => clearTimeout(t);
  }, [available, rules]);

  // taps and widget launches: when the app opens, comes to the front, and every 20 seconds while open
  useEffect(() => {
    if (!available) return undefined;
    let busy = false;
    const tick = async () => {
      if (busy) return; busy = true;
      try {
        const launch = await quickTakeLaunch();
        if (launch && live.current.onLaunch) live.current.onLaunch(launch);
        if (typing()) return;                                         // never redraw while the person is typing
        const decisions = await quickTakeDecisions();
        if (!decisions.length) return;
        const { saves, ack } = applyQuickDecisions({ decisions, items: live.current.items || [], now: Date.now() });
        for (const s of saves) {
          live.current.saveRecord(quickSaveRecord(s.item, s.who, s.sug, { genId: live.current.genId, today: live.current.today() }));
          live.current.finishItem(s.item.id);
        }
        await quickAckDecisions(ack);
      } finally { busy = false; }
    };
    tick();
    const onVis = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onVis);
    const every = (typeof window !== "undefined" && window.__ARTH_QUICK_TEST__ && Number(window.__ARTH_QUICK_TEST__.pollMs)) || 20000;   // test hook only
    const t = setInterval(() => { if (document.visibilityState === "visible") tick(); }, every);
    return () => { document.removeEventListener("visibilitychange", onVis); clearInterval(t); };
  }, [available]);
}
