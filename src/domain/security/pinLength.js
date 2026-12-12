// src/domain/security/pinLength.js — how many digits the app PIN has: 4 (the default) or 6 (opt-in). The choice belongs to THIS phone.
// The stored PIN record does not say its own length, so the length is kept beside it. A phone with no saved length has a 4-digit PIN, as before.
export const PIN_LENGTHS = [4, 6];
export const PIN_LENGTH_KEY = "arth_pin_length";
export const pinLengthOf = raw => (Number(raw) === 6 ? 6 : 4);
export function loadPinLength(storage) { try { return pinLengthOf(storage.getItem(PIN_LENGTH_KEY)); } catch { return 4; } }
export function savePinLength(storage, len) { try { storage.setItem(PIN_LENGTH_KEY, String(pinLengthOf(len))); } catch { /* not kept: the PIN screen then asks for 4 digits, so a 6-digit PIN could not be entered */ } }
/** Is this the right number of digits for the PIN length? Used to decide when the last digit has been typed. */
export const pinComplete = (digits, len) => String(digits).length === pinLengthOf(len);
