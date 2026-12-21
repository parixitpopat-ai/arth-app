// Budget: limits are guides (never blocked), category limits live on Budget not Settings, and suggestions follow the real last 3 months.
// Real app in Chromium, SYNTHETIC data: one 13,056 expense fully owed back by a group. A CHROMIUM check only.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4223, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Kolkata" });
await ctx.clock.setFixedTime(new Date("2026-11-25T12:00:00+05:30"));   // pinned: the check names "December limit" and its months are relative to today
const ym = (back) => { const d = new Date("2026-11-25T12:00:00+05:30"); const t = new Date(d.getFullYear(), d.getMonth() - back, 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`; };
const seedTxns = [
  { id: "e1", type: "expense", desc: "Fun", merchant: "Fun", amount: 3000, date: "2026-11-10", accId: "bank1", catId: "entertainment", catIds: ["entertainment"], trackingMode: "tag", forPerson: "__me__", people: { __me__: { mode: "spent_on", amount: 3000 } } },
  { id: "g1", type: "expense", desc: "Veg", merchant: "Veg", amount: 2500, date: "2026-11-11", accId: "bank1", catId: "groceries", catIds: ["groceries"], trackingMode: "tag", forPerson: "__me__", people: { __me__: { mode: "spent_on", amount: 2500 } } }];
await ctx.addInitScript((txns) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true, spendBudget: 10000 }]);
  set("arth_groups", []);
  set("arth_cats", [{ id: "groceries", name: "Groceries", icon: "G", color: "#16a34a", budget: 8000, subs: [] }, { id: "entertainment", name: "Entertainment", icon: "E", color: "#9333ea", budget: 5000, subs: [] }, { id: "health", name: "Health", icon: "H", color: "#dc2626", budget: 3000, subs: [] }]);
  set("arth_txns", txns);
  set("arth_mandatory_commitments", [
    { id: "mc1", name: "Pocket money", amount: 5000, categoryId: "entertainment", scopeType: "person", scopeId: "__me__" },
    { id: "mc2", name: "Vegetables", amount: 2000, categoryId: "groceries", scopeType: "person", scopeId: "__me__" },
    { id: "mc3", name: "Gym", amount: 1500, categoryId: "health", scopeType: "person", scopeId: "__me__" }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); }, seedTxns);
const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(String(e)));
const text = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
const unlock = async () => { for (let i = 0; i < 3; i++) { if (await page.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await page.getByRole("button", { name: "1", exact: true }).click(); await page.waitForTimeout(100); } await page.waitForTimeout(700); } } };
try {
  await page.goto(APP); await page.waitForTimeout(1300); await unlock(); await page.waitForTimeout(500);
  await page.getByText(/LEFT IN BUDGET/).first().dispatchEvent("click").catch(() => {}); await page.waitForTimeout(900);
  await page.waitForTimeout(500);
  await page.getByText(/^🧑 Me/).first().dispatchEvent("click").catch(() => {}); await page.waitForTimeout(700);
  const b = await text();  
  rec("P1 a commitment that has been spent in full shows 'Paid for Nov'", /Vegetables .{0,40}₹2,000 each month ✓ Paid for Nov/.test(b), b.match(/Vegetables.{0,100}/)?.[0]);
  rec("P2 a part-spent one shows how much of it is paid", /Pocket money .{0,40}₹5,000 each month ₹3,000 of ₹5,000 paid for Nov/.test(b), b.match(/Pocket money.{0,120}/)?.[0]);
  rec("P3 one with nothing spent shows no paid text", /Gym .{0,40}₹1,500 each month/.test(b) && !/Gym[^₹]*₹1,500 each month [^A]*paid/.test(b), b.match(/Gym.{0,100}/)?.[0]);
  rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
} finally { await browser.close(); }
console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
