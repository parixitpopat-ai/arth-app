// Settings > Categories: chips with item counts, open a subcategory to see its items, add by tapping a suggestion or typing, rename, move, remove.
// SYNTHETIC data, real app in Chromium, real clicks (a button hidden behind something fails here). Run: node tools/ui/category-items-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4615, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 1000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []);
  set("arth_cats", [{ id: "groceries", name: "Groceries", icon: "🛒", color: "#16a34a", fixed: true, budget: 0, subs: [{ id: "dairy", name: "Dairy" }, { id: "oil", name: "Oil" }] },
    { id: "homeess", name: "Home Essentials", icon: "🧴", color: "#f59e0b", fixed: false, budget: 0, subs: [{ id: "bags", name: "Bags & Bins" }, { id: "clean", name: "Cleaning" }] }]);
  set("arth_item_catalog", [{ id: "m1", name: "Milk", unit: "ltr", catId: "groceries", subId: "dairy" }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
await p.goto(APP); await p.waitForTimeout(1500);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
await p.getByText("☰").first().click(); await p.waitForTimeout(600);
await p.getByRole("button", { name: /settings/i }).first().click(); await p.waitForTimeout(700);
await p.getByText("Categories", { exact: true }).first().click(); await p.waitForTimeout(800);
const catalog = () => p.evaluate(() => JSON.parse(localStorage.getItem("arth_item_catalog") || "[]"));
const card = id => p.getByTestId(`cat-items-${id}`);
const vis = async loc => (await loc.count()) > 0 && await loc.first().isVisible();
const body = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");

const g = card("groceries");
const dairy = g.getByTestId("sub-chip").filter({ hasText: "Dairy" });
rec("E1 the Dairy chip shows its item count (1), and the buttons read + subcategory and + item", /Dairy\s*1/.test(await dairy.innerText()) && /\+ subcategory(?! \/)/.test(await body()) && (await vis(g.getByTestId("add-item"))) && !/\+ subcategory \/ items/.test(await body()), (await dairy.innerText()));
await dairy.click(); await p.waitForTimeout(300);
rec("E2 tapping Dairy opens its items and Milk is visible", await vis(g.getByTestId("sub-items").getByText("Milk")), await g.getByTestId("sub-items").innerText());
if (process.env.SHOT) await g.screenshot({ path: process.env.SHOT + "-groceries.png" }).catch(() => {});
await g.getByTestId("add-item-here").click(); await p.waitForTimeout(300);
const chips = await g.getByTestId("starter-chip").allInnerTexts();
rec("E3 suggestions for Dairy are visible and leave out Milk, which you already have", chips.includes("Paneer") && !chips.includes("Milk"), chips.slice(0, 6));
await g.getByTestId("starter-chip").filter({ hasText: /^Paneer$/ }).click(); await p.waitForTimeout(300);
let c = await catalog(); const pan = c.find(i => i.name === "Paneer");
rec("E4 tapping Paneer adds it under Groceries > Dairy, measured in kg", pan && pan.catId === "groceries" && pan.subId === "dairy" && pan.unit === "kg", pan);
await g.getByTestId("add-items-input").fill("Ghee jar, milk"); await g.getByTestId("add-items-go").click(); await p.waitForTimeout(300);
c = await catalog(); const note = await g.getByTestId("add-items-note").innerText();
rec("E5 typed names are added, and a name you already have is skipped and said so", c.some(i => i.name === "Ghee jar") && c.filter(i => i.name.toLowerCase() === "milk").length === 1 && /Already have: milk/.test(note), note);
// rename + move + remove on Paneer
const menuOf = name => g.getByTestId("sub-items").locator(`[data-item="${name}"]`).getByTestId("item-menu");
await menuOf("Paneer").click(); await p.getByRole("button", { name: "Rename", exact: true }).click(); await g.getByTestId("item-rename-input").fill("Cottage cheese"); await g.getByTestId("item-rename-save").click(); await p.waitForTimeout(300);
c = await catalog(); rec("E6 rename works", c.some(i => i.name === "Cottage cheese") && !c.some(i => i.name === "Paneer"), c.map(i => i.name));
await menuOf("Cottage cheese").click(); await p.getByRole("button", { name: "Move", exact: true }).click(); await g.getByTestId("item-move-select").selectOption("oil"); await p.waitForTimeout(300);
c = await catalog(); rec("E7 move puts it under Oil", c.find(i => i.name === "Cottage cheese")?.subId === "oil", c.find(i => i.name === "Cottage cheese"));
await g.getByTestId("sub-chip").filter({ hasText: "Oil" }).click(); await p.waitForTimeout(300);
await menuOf("Cottage cheese").click(); await g.getByTestId("item-remove").click(); await p.waitForTimeout(300);
c = await catalog(); rec("E8 remove takes it out", !c.some(i => i.name === "Cottage cheese"), c.map(i => i.name));
// removing a subcategory that holds items asks first
await g.getByRole("button", { name: "Remove Dairy" }).click(); await p.waitForTimeout(300);
rec("E9 removing Dairy (it holds items) asks first, and Keep leaves everything", await vis(g.getByTestId("sub-remove-confirm")) && (await (async () => { await g.getByRole("button", { name: "Keep" }).click(); await p.waitForTimeout(200); return (await catalog()).some(i => i.name === "Milk"); })()), await g.getByTestId("sub-remove-confirm").count());
// the user's own case: Home Essentials > Bags & Bins
const h = card("homeess");
await h.getByTestId("add-item").click(); await p.waitForTimeout(300);
await h.getByTestId("add-items-sub").selectOption("bags"); await p.waitForTimeout(300);
const hc = await h.getByTestId("starter-chip").allInnerTexts();
rec("E10 Home Essentials > Bags & Bins suggests Garbage bags and Dustbin", hc.includes("Garbage bags") && hc.includes("Dustbin"), hc.slice(0, 8));
await h.getByTestId("starter-chip").filter({ hasText: /^Garbage bags$/ }).click(); await p.waitForTimeout(300);
if (process.env.SHOT) await h.screenshot({ path: process.env.SHOT + "-home.png" }).catch(() => {});
await p.reload(); await p.waitForTimeout(1500);
c = await catalog(); const gb = c.find(i => i.name === "Garbage bags");
rec("E11 it is saved and survives a reload, under Home Essentials > Bags & Bins as a pack (pkt)", gb && gb.catId === "homeess" && gb.subId === "bags" && gb.unit === "pkt", gb);
// after the reload: unlock, back to Settings > Categories
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
await p.getByText("☰").first().click(); await p.waitForTimeout(600);
await p.getByRole("button", { name: /settings/i }).first().click(); await p.waitForTimeout(700);
await p.getByText("Categories", { exact: true }).first().click(); await p.waitForTimeout(800);
// deleting a category takes its items with it (they used to stay behind, unseen, and block the same names)
await p.getByRole("button", { name: "Del", exact: true }).nth(1).click(); await p.getByRole("button", { name: "Delete", exact: true }).click(); await p.waitForTimeout(500);
c = await catalog(); rec("E12 deleting Home Essentials removes its items too, and Groceries items stay", !c.some(i => i.catId === "homeess") && c.some(i => i.catId === "groceries"), c.map(i => i.catId + ":" + i.name));
rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
