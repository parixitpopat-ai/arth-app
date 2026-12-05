import test from "node:test";
import assert from "node:assert/strict";
import { investLockMode, locksOnLeave, stillOpen, INVEST_LOCK_WINDOW_MS } from "./investLock.js";

const now = 1_000_000_000;
test("IL1 the default and any unknown value is 'ask every time'", () => {
  assert.equal(investLockMode(undefined), "every"); assert.equal(investLockMode("nonsense"), "every"); assert.equal(investLockMode("5min"), "5min");
  assert.equal(locksOnLeave("every"), true); assert.equal(locksOnLeave("5min"), false); assert.equal(locksOnLeave("session"), false); assert.equal(locksOnLeave(null), true);
});
test("IL2 every time: open only while you have not left; leaving locks it", () => {
  assert.equal(stillOpen({ mode: "every", unlocked: true, leftAt: null, now }), true);
  assert.equal(stillOpen({ mode: "every", unlocked: true, leftAt: now - 1000, now }), false);
  assert.equal(stillOpen({ mode: "every", unlocked: false, leftAt: null, now }), false);
});
test("IL3 five minutes: back inside the window needs no PIN; after it, the PIN is asked again", () => {
  assert.equal(stillOpen({ mode: "5min", unlocked: true, leftAt: now - (INVEST_LOCK_WINDOW_MS - 1), now }), true);
  assert.equal(stillOpen({ mode: "5min", unlocked: true, leftAt: now - INVEST_LOCK_WINDOW_MS, now }), false);
  assert.equal(stillOpen({ mode: "5min", unlocked: false, leftAt: now - 1000, now }), false);   // never entered the PIN: still locked
});
test("IL4 until Arth is closed: open for as long as the PIN was entered this session", () => {
  assert.equal(stillOpen({ mode: "session", unlocked: true, leftAt: now - 10 * INVEST_LOCK_WINDOW_MS, now }), true);
  assert.equal(stillOpen({ mode: "session", unlocked: false, leftAt: null, now }), false);
});
