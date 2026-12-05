// src/domain/security/investLock.js — how long Invest stays open after its PIN. Pure.
//   "every"   : ask for the PIN each time Invest is opened (the default, as before);
//   "5min"    : no second PIN if you come back within 5 minutes of leaving Invest;
//   "session" : one PIN each time Arth is opened.
export const INVEST_LOCK_MODES = ["every", "5min", "session"];
export const INVEST_LOCK_WINDOW_MS = 5 * 60 * 1000;
export const investLockMode = v => (INVEST_LOCK_MODES.includes(v) ? v : "every");

/** Should leaving Invest lock it again now? Only "every" locks at once; the other two keep it open (5 minutes is checked when you come back). */
export const locksOnLeave = mode => investLockMode(mode) === "every";

/** Is Invest still open when you come back? `unlocked` = you entered the PIN earlier this session; `leftAt` = when you left Invest (ms), or null if you never left. */
export function stillOpen({ mode, unlocked, leftAt, now = Date.now() }) {
  if (!unlocked) return false;
  const m = investLockMode(mode);
  if (m === "session") return true;
  if (m === "5min") return leftAt == null || now - leftAt < INVEST_LOCK_WINDOW_MS;
  return leftAt == null;   // "every": open only while you have not left it
}
