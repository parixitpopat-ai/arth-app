// src/domain/security/pinHash.js — how the app PIN is stored and checked.
// Three formats can be on a phone, and all three keep working:
//   1. the PIN itself (the oldest builds: 6 characters or fewer),
//   2. SHA-256 of the PIN plus a fixed suffix (64 hex characters): quick to guess, and the same suffix for everyone,
//   3. PBKDF2-SHA-256 with a random salt of its own and a stored work factor: "pbkdf2$<rounds>$<salt hex>$<hash hex>".
// A correct PIN in format 1 or 2 is returned together with a format-3 record to store in its place, so every phone upgrades the next time it is unlocked.
// A wrong PIN never changes what is stored. Nothing here reads or writes storage.
export const PBKDF2_ROUNDS = 200000;
const LEGACY_SUFFIX = "|arth_v1";
const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
const unhex = h => Uint8Array.from(String(h).match(/../g) || [], x => parseInt(x, 16));
const enc = s => new TextEncoder().encode(String(s));
const same = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

async function derive(pin, salt, rounds, subtle) {
  const key = await subtle.importKey("raw", enc(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256));
}

/** A new format-3 record for `pin`, with a fresh random salt. */
export async function makePinRecord(pin, { subtle = globalThis.crypto.subtle, random = n => globalThis.crypto.getRandomValues(new Uint8Array(n)), rounds = PBKDF2_ROUNDS } = {}) {
  const salt = random(16);
  return `pbkdf2$${rounds}$${hex(salt)}$${await derive(pin, salt, rounds, subtle)}`;
}

export const pinFormat = stored => {
  const s = String(stored || "");
  if (!s) return "none";
  if (s.startsWith("pbkdf2$")) return "pbkdf2";
  if (/^[0-9a-f]{64}$/.test(s)) return "sha256";
  return s.length <= 6 ? "plain" : "unknown";
};

/** { ok, upgrade }: is `pin` the stored PIN, and (only when ok and the stored form is an old one) the record to store instead. */
export async function checkPin(pin, stored, opts = {}) {
  const subtle = opts.subtle || globalThis.crypto.subtle;
  const fmt = pinFormat(stored);
  try {
    if (fmt === "pbkdf2") {
      const [, rounds, salt, want] = String(stored).split("$");
      const r = Number(rounds);
      if (!(r > 0) || !salt || !want) return { ok: false, upgrade: null };
      return { ok: same(await derive(pin, unhex(salt), r, subtle), want), upgrade: null };
    }
    let ok = false;
    if (fmt === "plain") ok = same(pin, stored);
    else if (fmt === "sha256") ok = same(hex(await subtle.digest("SHA-256", enc(String(pin) + LEGACY_SUFFIX))), stored);
    return { ok, upgrade: ok ? await makePinRecord(pin, opts) : null };
  } catch {
    return { ok: false, upgrade: null };
  }
}
