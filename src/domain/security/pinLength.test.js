import test from "node:test";
import assert from "node:assert/strict";
import { pinLengthOf, loadPinLength, savePinLength, pinComplete, PIN_LENGTH_KEY } from "./pinLength.js";

const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
test("PL1: no saved length, or anything but 6, means 4 digits", () => {
  assert.equal(loadPinLength(mem()), 4);
  for (const v of [null, undefined, "", "5", "abc", 0, 4, "4"]) assert.equal(pinLengthOf(v), 4, String(v));
  assert.equal(pinLengthOf("6"), 6); assert.equal(pinLengthOf(6), 6);
});
test("PL2: a saved 6 is read back; an unreadable store gives 4", () => {
  const st = mem(); savePinLength(st, 6); assert.equal(st.getItem(PIN_LENGTH_KEY), "6"); assert.equal(loadPinLength(st), 6);
  assert.equal(loadPinLength({ getItem() { throw new Error("blocked"); } }), 4);
  savePinLength(st, 9); assert.equal(loadPinLength(st), 4, "only 4 or 6 can be saved");
});
test("PL3: the last digit is known by the length", () => {
  assert.equal(pinComplete("1234", 4), true); assert.equal(pinComplete("1234", 6), false); assert.equal(pinComplete("123456", 6), true); assert.equal(pinComplete("123", undefined), false);
});
