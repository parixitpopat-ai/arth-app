// src/testSupport/pinClock.js — for TESTS ONLY: makes "now" the moment these tests were written for (25 Nov 2026, noon IST), so a test whose data is dated that year does not
// break when the calendar moves on (the app writes "November Internet Bill" in the current year and "November 2026 Internet Bill" in another). Import it first in a test file.
// Each test file runs in its own process, so this affects nothing else.
const RealDate = Date;
const PINNED = new RealDate("2026-11-25T12:00:00+05:30").getTime();
class PinnedDate extends RealDate {
  constructor(...a) { if (a.length === 0) super(PINNED); else super(...a); }
  static now() { return PINNED; }
}
globalThis.Date = PinnedDate;
