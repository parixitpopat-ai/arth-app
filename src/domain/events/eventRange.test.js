import { test } from "node:test";
import assert from "node:assert/strict";
import { eventDays, eventContaining, cleanEndDate, perDay, rangeText } from "./eventRange.js";

const trip = { id: "e1", name: "Goa trip", date: "2027-01-10", endDate: "2027-01-14" };

test("days count both the first and the last day; an event with no end date is one day", () => {
  assert.equal(eventDays(trip), 5);
  assert.equal(eventDays({ date: "2027-01-10" }), 1);
  assert.equal(eventDays({ date: "2027-01-10", endDate: "2027-01-10" }), 1);
  assert.equal(eventDays({ date: "2027-02-27", endDate: "2027-03-02" }), 4);
});

test("an end date before the start is not kept; blank stays blank", () => {
  assert.equal(cleanEndDate("2027-01-10", "2027-01-09"), undefined);
  assert.equal(cleanEndDate("2027-01-10", ""), undefined);
  assert.equal(cleanEndDate("2027-01-10", "2027-01-14"), "2027-01-14");
});

test("the event a date falls in: inside the range, either end included, never for a one-day event", () => {
  assert.equal(eventContaining([trip], "2027-01-12").id, "e1");
  assert.equal(eventContaining([trip], "2027-01-10").id, "e1");
  assert.equal(eventContaining([trip], "2027-01-14").id, "e1");
  assert.equal(eventContaining([trip], "2027-01-15"), null);
  assert.equal(eventContaining([trip], "2027-01-09"), null);
  assert.equal(eventContaining([{ id: "e2", date: "2027-01-10" }], "2027-01-10"), null);
});

test("when two ranges overlap the one that started later wins", () => {
  const b = { id: "e3", name: "Side trip", date: "2027-01-12", endDate: "2027-01-13" };
  assert.equal(eventContaining([trip, b], "2027-01-12").id, "e3");
  assert.equal(eventContaining([b, trip], "2027-01-12").id, "e3");
});

test("per day is the total over the days, to the rupee", () => {
  assert.equal(perDay(18400, trip), 3680);
  assert.equal(perDay(18400, { date: "2027-01-10" }), null);
  assert.equal(perDay(0, trip), null);
});

test("the range reads '10 Jan to 14 Jan · 5 days', or just the date when there is no end", () => {
  const f = d => ({ "2027-01-10": "10 Jan", "2027-01-14": "14 Jan" }[d] || d);
  assert.equal(rangeText(trip, f), "10 Jan to 14 Jan · 5 days");
  assert.equal(rangeText({ date: "2027-01-10" }, f), "10 Jan");
});
