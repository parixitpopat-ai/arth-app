// A trip or outing can have an end date. With one, it covers a range of days: its cost is spread over those days and an expense dated inside it can be offered the trip.
// An event with no end date is one day, exactly as before. Dates are "YYYY-MM-DD". Pure.
const t = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
const DAY = 86400000;

export function eventDays(ev) {
  const a = t(ev && ev.date), b = t(ev && ev.endDate);
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 1;
  return Math.round((b - a) / DAY) + 1;
}

/** The end date to store: nothing when blank or before the start. */
export function cleanEndDate(start, end) {
  const a = t(start), b = t(end);
  return end && !Number.isNaN(a) && !Number.isNaN(b) && b >= a ? end : undefined;
}

/** The event with an end date whose range holds `date`; the one that started last when several do. A one-day event is never offered. */
export function eventContaining(events, date) {
  const d = t(date);
  if (Number.isNaN(d)) return null;
  const hits = (events || []).filter(e => e && e.endDate && eventDays(e) > 1 && t(e.date) <= d && d <= t(e.endDate));
  return hits.sort((x, y) => String(y.date).localeCompare(String(x.date)))[0] || null;
}

/** Total over the days of a range event, to the rupee; null for a one-day event or no spending. */
export function perDay(total, ev) {
  const n = eventDays(ev);
  return n > 1 && Number(total) > 0 ? Math.round(Number(total) / n) : null;
}

/** "10 Jan to 14 Jan · 5 days", or the one date. `fmt` formats a date. */
export function rangeText(ev, fmt = d => d) {
  const n = eventDays(ev);
  return n > 1 ? `${fmt(ev.date)} to ${fmt(ev.endDate)} · ${n} days` : fmt(ev.date);
}
