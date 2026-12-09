import test from "node:test";
import assert from "node:assert/strict";
import { makePinRecord, checkPin, pinFormat, PBKDF2_ROUNDS } from "./pinHash.js";

const legacySha = async pin => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin + "|arth_v1")))).map(b => b.toString(16).padStart(2, "0")).join("");
const fast = { rounds: 1000 };   // the real work factor is used in one test below; the rest run quickly

test("PH1: a new record checks the right PIN and refuses a wrong one", async () => {
  const rec = await makePinRecord("4821", fast);
  assert.equal(pinFormat(rec), "pbkdf2");
  assert.deepEqual(await checkPin("4821", rec), { ok: true, upgrade: null });
  assert.equal((await checkPin("4822", rec)).ok, false);
  assert.equal((await checkPin("", rec)).ok, false);
});
test("PH2: two records for the same PIN differ (each has its own salt), and both work", async () => {
  const a = await makePinRecord("1111", fast), b = await makePinRecord("1111", fast);
  assert.notEqual(a, b);
  assert.equal((await checkPin("1111", a)).ok, true); assert.equal((await checkPin("1111", b)).ok, true);
});
test("PH3: the oldest format (the PIN itself) still unlocks, and hands back an upgrade that works", async () => {
  const r = await checkPin("1234", "1234", fast);
  assert.equal(r.ok, true); assert.equal(pinFormat(r.upgrade), "pbkdf2");
  assert.equal((await checkPin("1234", r.upgrade)).ok, true);
  assert.deepEqual(await checkPin("9999", "1234", fast), { ok: false, upgrade: null });
});
test("PH4: the SHA-256 format the app has used until now still unlocks, and upgrades", async () => {
  const stored = await legacySha("2580");
  assert.equal(pinFormat(stored), "sha256");
  const r = await checkPin("2580", stored, fast);
  assert.equal(r.ok, true); assert.equal((await checkPin("2580", r.upgrade)).ok, true);
  assert.deepEqual(await checkPin("2581", stored, fast), { ok: false, upgrade: null }, "a wrong PIN gives no upgrade");
});
test("PH5: a damaged or unknown stored value refuses everything instead of unlocking", async () => {
  for (const bad of ["pbkdf2$", "pbkdf2$abc$$", "pbkdf2$0$aa$bb", "not-a-pin-at-all-but-long", "pbkdf2$1000$zz$11"]) assert.equal((await checkPin("1234", bad)).ok, false, bad);
  assert.equal(pinFormat(""), "none"); assert.equal((await checkPin("1234", "")).ok, false);
});
test("PH6: with the real work factor a check takes a measurable but short time", async () => {
  const rec = await makePinRecord("7777");
  assert.ok(rec.startsWith(`pbkdf2$${PBKDF2_ROUNDS}$`));
  const t0 = Date.now(); assert.equal((await checkPin("7777", rec)).ok, true); const ms = Date.now() - t0;
  console.log(`# one check at ${PBKDF2_ROUNDS} rounds: ${ms} ms here`);
  assert.ok(ms < 3000, "a check should stay well under a few seconds: " + ms);
});
