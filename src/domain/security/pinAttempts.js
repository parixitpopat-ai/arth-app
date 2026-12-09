// src/domain/security/pinAttempts.js — wrong-PIN attempts and the lockout that follows. Pure apart from the storage object passed in.
// It used to live in memory and in sessionStorage, so closing and reopening the app gave five fresh tries every time: the lockout stopped nobody.
// Now the count and the lockout end time are kept in localStorage and survive a restart.
export const MAX_PIN_ATTEMPTS = 5;
export const PIN_LOCK_MS = 30 * 60 * 1000;
export const PIN_STATE_KEY = "arth_pin_state";

const clean = (s, now) => {
  const attempts = Math.max(0, Math.min(MAX_PIN_ATTEMPTS, Math.floor(Number(s && s.attempts) || 0)));
  const lockedUntil = Number(s && s.lockedUntil) || 0;
  // a lock that has run out also clears the count: a fresh start
  return lockedUntil && lockedUntil <= now ? { attempts: 0, lockedUntil: 0 } : { attempts, lockedUntil: lockedUntil > now ? lockedUntil : 0 };
};

export function loadPinState(storage, now = Date.now()) {
  try { return clean(JSON.parse(storage.getItem(PIN_STATE_KEY) || "{}"), now); } catch { return { attempts: 0, lockedUntil: 0 }; }
}
export function savePinState(storage, state) { try { storage.setItem(PIN_STATE_KEY, JSON.stringify(state)); } catch { /* not kept: the lock then lasts for this run only */ } }

export const isPinLocked = (state, now = Date.now()) => Number(state && state.lockedUntil) > now;
export const pinMinutesLeft = (state, now = Date.now()) => (isPinLocked(state, now) ? Math.ceil((state.lockedUntil - now) / 60000) : 0);

/** One wrong PIN. The fifth in a row locks for 30 minutes and starts the count again after that. */
export function recordPinFailure(state, now = Date.now()) {
  const s = clean(state, now);
  if (isPinLocked(s, now)) return s;
  const attempts = s.attempts + 1;
  return attempts >= MAX_PIN_ATTEMPTS ? { attempts: 0, lockedUntil: now + PIN_LOCK_MS } : { attempts, lockedUntil: 0 };
}
export const clearPinState = () => ({ attempts: 0, lockedUntil: 0 });
