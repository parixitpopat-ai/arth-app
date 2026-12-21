import { test } from "node:test";
import assert from "node:assert/strict";
import { travelFieldKind } from "./travelFieldKind.js";

test("a hotel or stay sub-category asks for check-in and check-out", () => {
  assert.equal(travelFieldKind({ catNames: ["Travel"], subNames: ["Hotels"] }), "stay");
  assert.equal(travelFieldKind({ catNames: ["Travel"], subNames: ["Resort stay"] }), "stay");
  assert.equal(travelFieldKind({ catNames: ["Lifestyle"], subNames: ["Homestay"] }), "stay");
});

test("flights, trains and buses ask for travel dates", () => {
  assert.equal(travelFieldKind({ catNames: ["Travel"], subNames: ["Flights"] }), "travel");
  assert.equal(travelFieldKind({ catNames: ["Travel"], subNames: ["Trains / Buses"] }), "travel");
  assert.equal(travelFieldKind({ catNames: ["Professional"], subNames: ["Work Travel"] }), "travel");
});

test("Travel with no sub-category chosen yet offers travel dates; other Travel subs do not", () => {
  assert.equal(travelFieldKind({ catNames: ["Travel"], subNames: [] }), "travel");
  assert.equal(travelFieldKind({ catNames: ["Travel"], subNames: ["Local Transport"] }), null);
  assert.equal(travelFieldKind({ catNames: ["Travel"], subNames: ["Activities"] }), null);
});

test("anything else shows nothing; a hotel wins when both are picked", () => {
  assert.equal(travelFieldKind({ catNames: ["Groceries"], subNames: ["Dairy"] }), null);
  assert.equal(travelFieldKind({ catNames: [], subNames: [] }), null);
  assert.equal(travelFieldKind({ catNames: ["Travel"], subNames: ["Flights", "Hotels"] }), "stay");
});
