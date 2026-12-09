// Deleting a category asks what happens to its expenses and bills: move them to another category, or leave them uncategorised. SYNTHETIC data, real app in Chromium.
// Run: node tools/ui/category-delete-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4622, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
async function open() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]);
    set("arth_cats", [{ id: "groceries", name: "Groceries", icon: "🛒", color: "#16a34a", fixed: false, budget: 0, subs: [{ id: "dairy", name: "Dairy" }] }, { id: "food", name: "Food Test", icon: "🍽️", color: "#f97316", fixed: false, budget: 0, subs: [] }]);
    set("arth_txns", [{ id: "t1", type: "expense", desc: "Milk run", amount: 120, date: "2026-12-02", accId: "b1", catId: "groceries", catIds: ["groceries"], subId: "dairy", subIds: ["dairy"] }, { id: "t2", type: "expense", desc: "Veg", amount: 80, date: "2026-12-03", accId: "b1", catId: "groceries", catIds: ["groceries"] }]);
    set("arth_bills", [{ id: "bl1", name: "Test bill", amount: 500, dueDate: "2026-12-20", status: "unpaid", catId: "groceries", catIds: ["groceries"] }]);
    localStorage.setItem("arth_master_user_setup_complete", "true"); });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
  await p.getByText("☰").first().click(); await p.waitForTimeout(600);
  await p.getByRole("button", { name: /settings/i }).first().click(); await p.waitForTimeout(700);
  await p.getByText("Categories", { exact: true }).first().click(); await p.waitForTimeout(800);
  return { ctx, p, errs };
}
const ls = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || "[]"), k);
{
  const { ctx, p, errs } = await open();
  await p.getByRole("button", { name: "Del", exact: true }).first().click(); await p.waitForTimeout(400);
  const sel = p.getByTestId("delete-cat-move");
  rec("D1 the dialog says it is linked to 2 expenses and 1 bill and offers where they go, visible", (await sel.count()) === 1 && await sel.isVisible() && /2 expenses and 1 bill/.test(await p.locator("body").innerText()), {});
  rec("D2 the default is to leave them uncategorised; the other category is offered", /Leave them uncategorised/.test(await sel.innerText()) && /Move them to .*Food Test/.test(await sel.innerText()), (await sel.innerText()).replace(/\s+/g, " "));
  await sel.selectOption("food"); await p.getByTestId("delete-cat-confirm").click(); await p.waitForTimeout(800);
  const tx = await ls(p, "arth_txns"), bl = await ls(p, "arth_bills"), cats = await ls(p, "arth_cats");
  rec("D3 Groceries is gone, both expenses and the bill are now in Food Test with the same amounts and dates, sub-category cleared", !cats.some(c => c.id === "groceries") && tx.every(t => t.catId === "food" && JSON.stringify(t.catIds) === '["food"]') && tx.find(t => t.id === "t1").amount === 120 && tx.find(t => t.id === "t1").date === "2026-12-02" && tx.find(t => t.id === "t1").subId == null && bl[0].catId === "food", { tx: tx.map(t => [t.catId, t.amount, t.subId]), bill: bl[0].catId });
  rec("D4 no page errors", errs.length === 0, errs.slice(0, 2));
  await ctx.close();
}
{
  const { ctx, p } = await open();
  await p.getByRole("button", { name: "Del", exact: true }).first().click(); await p.waitForTimeout(400);
  await p.getByTestId("delete-cat-confirm").click(); await p.waitForTimeout(800);
  const tx = await ls(p, "arth_txns"), cats = await ls(p, "arth_cats");
  rec("D5 leaving them uncategorised deletes only the category: the expenses keep their amounts and dates", !cats.some(c => c.id === "groceries") && tx.length === 2 && tx.every(t => t.amount > 0 && t.date), tx.map(t => [t.catId, t.amount]));
  await ctx.close();
}
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
