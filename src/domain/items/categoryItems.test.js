import test from "node:test";
import assert from "node:assert/strict";
import { normName, itemsInSub, subCounts, addItems, renameItem, moveItem, removeItem, starterFor, searchStarter } from "./categoryItems.js";
import { STARTER_ITEMS } from "./starterItems.js";

let n = 0; const genId = () => "i" + ++n;
const base = [{ id: "a", name: "Milk", unit: "ltr", catId: "groc", subId: "dairy" }, { id: "b", name: "Curd", unit: "kg", catId: "groc", subId: "dairy" }, { id: "c", name: "Atta", unit: "kg", catId: "groc", subId: "atta" }];

test("CI1: items are listed under their subcategory, and counted per subcategory", () => {
  assert.deepEqual(itemsInSub(base, "groc", "dairy").map(i => i.name), ["Curd", "Milk"]);
  assert.deepEqual(subCounts(base, "groc"), { dairy: 2, atta: 1 });
});
test("CI2: adding skips a name that exists anywhere, and says which", () => {
  const r = addItems(base, { names: ["Paneer", "milk", " ", "Butter"], catId: "groc", subId: "dairy", unit: "kg", genId });
  assert.deepEqual(r.added.map(i => i.name), ["Paneer", "Butter"]);
  assert.equal(r.skipped.length, 1); assert.equal(r.skipped[0].existing.id, "a");
  assert.equal(r.catalog.length, 5); assert.equal(base.length, 3, "the original list is untouched");
});
test("CI3: rename refuses empty and refuses a name another item has", () => {
  assert.equal(renameItem(base, "a", " ").ok, false);
  assert.equal(renameItem(base, "a", "curd").ok, false);
  const r = renameItem(base, "a", "Toned milk"); assert.equal(r.ok, true); assert.equal(r.catalog[0].name, "Toned milk");
  assert.equal(renameItem(base, "a", "MILK").ok, true, "same item, different case, is fine");
});
test("CI4: move changes its subcategory; remove takes it out", () => {
  assert.deepEqual(subCounts(moveItem(base, "a", "groc", "atta"), "groc"), { dairy: 1, atta: 2 });
  assert.equal(removeItem(base, "a").length, 2);
});
test("CI5: starter suggestions match your subcategory by name, loosely, and leave out what you have", () => {
  const starter = [{ cat: "Home Essentials", sub: "Bags & Bins", unit: "nos", name: "Garbage bags" }, { cat: "Home Essentials", sub: "Bags & Bins", unit: "nos", name: "Dustbin" }, { cat: "Groceries", sub: "Dairy", unit: "ltr", name: "Milk" }];
  const have = [{ id: "x", name: "dustbin", catId: "h", subId: "bb" }];
  assert.deepEqual(starterFor(starter, { name: "Home essentials" }, { name: "Bags and Bins" }, have).map(x => x.name), ["Garbage bags"]);
  assert.deepEqual(starterFor(starter, { name: "Groceries" }, { name: "Bags & Bins" }, have), []);
  assert.deepEqual(searchStarter(starter, "gar", have).map(x => x.name), ["Garbage bags"]);
  assert.deepEqual(searchStarter(starter, "g", have), [], "one letter searches nothing");
});
test("CI6: the starter list is clean: unique names, valid units, no empty group", () => {
  const units = new Set(["kg", "g", "ltr", "ml", "nos", "pkt", "dozen", "box"]);
  const seen = new Map();
  for (const x of STARTER_ITEMS) {
    assert.ok(x.name && x.cat && x.sub, JSON.stringify(x));
    assert.ok(units.has(x.unit), `unit ${x.unit} for ${x.name}`);
    const k = normName(x.name); assert.ok(!seen.has(k), `duplicate item name: ${x.name}`); seen.set(k, 1);
  }
  assert.ok(STARTER_ITEMS.length >= 300, "starter list size " + STARTER_ITEMS.length);
});

test("CI7: flours live under Atta, and rice comes as the varieties people buy", () => {
  const sub = (cat, s) => STARTER_ITEMS.filter(x => x.cat === cat && x.sub === s).map(x => x.name);
  const atta = sub("Groceries", "Atta"), staples = sub("Groceries", "Staples"), rice = sub("Groceries", "Rice & Grains");
  for (const f of ["Besan", "Maida", "Rice flour", "Ragi flour", "Jowar flour", "Bajra flour", "Corn flour", "Chakki atta", "Makki atta"]) { assert.ok(atta.includes(f), f + " under Atta"); assert.ok(!staples.includes(f), f + " not under Staples"); }
  for (const r of ["Basmati rice", "Ukda rice", "Sona masoori rice", "Kolam rice", "Idli rice", "Brown rice"]) assert.ok(rice.includes(r), r);
});

test("CI8: eyewear has a home: Health > Eye care (named so a search for glasses does not meet the crockery), sunglasses under Lifestyle, eye drops stay under Medicines", () => {
  const at = (cat, sub) => STARTER_ITEMS.filter(x => x.cat === cat && x.sub === sub).map(x => x.name);
  for (const n of ["Spectacles", "Spectacle frame", "Contact lenses", "Lens solution", "Eye test"]) assert.ok(at("Health", "Eye care").includes(n), n);
  assert.deepEqual(at("Lifestyle", "Accessories / Gadgets"), ["Sunglasses"]);
  assert.ok(at("Health", "Medicines").includes("Eye drops")); assert.ok(!at("Health", "Eye care").includes("Eye drops"), "one item, one place");
});
