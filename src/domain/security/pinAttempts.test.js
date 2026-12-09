import test from "node:test";
import assert from "node:assert/strict";
import { loadPinState, savePinState, recordPinFailure, isPinLocked, pinMinutesLeft, clearPinState, PIN_LOCK_MS, PIN_STATE_KEY } from "./pinAttempts.js";

const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
const T = 1_000_000;

test("PA1: the fifth wrong PIN locks for 30 minutes", () => {
  let s = clearPinState();
  for (let i = 0; i < 4; i++) { s = recordPinFailure(s, T); assert.equal(isPinLocked(s, T), false); }
  s = recordPinFailure(s, T);
  assert.equal(isPinLocked(s, T), true); assert.equal(s.lockedUntil, T + PIN_LOCK_MS); assert.equal(pinMinutesLeft(s, T), 30);
});
test("PA2: the count and the lock survive closing the app (they are read back from storage)", () => {
  const st = mem(); let s = clearPinState();
  for (let i = 0; i < 3; i++) s = recordPinFailure(s, T);
  savePinState(st, s);
  const back = loadPinState(st, T + 1000);                // "the app is opened again"
  assert.equal(back.attempts, 3);
  let b = back; b = recordPinFailure(b, T + 2000); b = recordPinFailure(b, T + 3000);
  savePinState(st, b); assert.equal(isPinLocked(loadPinState(st, T + 4000), T + 4000), true, "five tries across two runs still lock");
});
test("PA3: after the lock runs out the count starts again", () => {
  const st = mem(); let s = clearPinState(); for (let i = 0; i < 5; i++) s = recordPinFailure(s, T); savePinState(st, s);
  assert.equal(isPinLocked(loadPinState(st, T + PIN_LOCK_MS - 1), T + PIN_LOCK_MS - 1), true);
  assert.deepEqual(loadPinState(st, T + PIN_LOCK_MS + 1), { attempts: 0, lockedUntil: 0 });
});
test("PA4: a wrong PIN while locked changes nothing; unreadable storage starts clean", () => {
  let s = clearPinState(); for (let i = 0; i < 5; i++) s = recordPinFailure(s, T);
  assert.deepEqual(recordPinFailure(s, T + 10), s);
  const st = mem(); st.setItem(PIN_STATE_KEY, "{not json"); assert.deepEqual(loadPinState(st, T), { attempts: 0, lockedUntil: 0 });
});
