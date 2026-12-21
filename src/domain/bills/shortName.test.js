import { test } from "node:test";
import assert from "node:assert/strict";
import { shortBillName } from "./shortName.js";

test("the word Bill or Statement at the end is dropped", () => {
  assert.equal(shortBillName("Building Electricity Bill"), "Building Electricity");
  assert.equal(shortBillName("HDFC Credit Card Statement"), "HDFC Credit Card");
  assert.equal(shortBillName("Water Bills"), "Water");
});

test("a month (and year) in the name is dropped too", () => {
  assert.equal(shortBillName("July Building Electricity Bill"), "Building Electricity");
  assert.equal(shortBillName("Goa PWD Water Bill July 2026"), "Goa PWD Water");
  assert.equal(shortBillName("Electricity - Jul"), "Electricity");
});

test("a name that is only the dropped words, or has no such words, stays as it is", () => {
  assert.equal(shortBillName("Bill"), "Bill");
  assert.equal(shortBillName("Rent"), "Rent");
  assert.equal(shortBillName("Billing Dept Fees"), "Billing Dept Fees");
  assert.equal(shortBillName(""), "");
  assert.equal(shortBillName(null), "");
});
