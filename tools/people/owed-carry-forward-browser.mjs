// B10: what people owe you stays in "To receive" month after month until it is paid (an October split is still there in December).
// B4: giving part of an expense to someone else does not cut YOUR budget by the whole amount: December counts only your half.
// SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5301);
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 1400 }, timezoneId: "Asia/Kolkata" });
await ctx.clock.setFixedTime(new Date("2026-12-28T12:00:00+05:30"));
await ctx.addInitScript(() => { if (localStorage.getItem("__i")) return; localStorage.setItem("__i", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "x", name: "Nidhi" }]);
  const owes = a => ({ amount: a, mode: "owes", settled: false, remainingAmt: a });
  set("arth_txns", [
    { id: "o1", type: "expense", desc: "October dinner", merchant: "October dinner", amount: 10000, date: "2026-10-10", accId: "bank1", catId: "food", catIds: ["food"], people: { x: owes(5000) } },
    { id: "d1", type: "expense", desc: "December trip", merchant: "December trip", amount: 10000, date: "2026-12-10", accId: "bank1", catId: "food", catIds: ["food"], people: { x: owes(5000) } }]);
  set("arth_bills", []); localStorage.setItem("arth_nav_v2", "1"); localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
const unlock = async () => { for (let i = 0; i < 3; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(700); } };
const t = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
await p.goto("http://localhost:5301/"); await p.waitForTimeout(1300); await unlock();
let x = await t();
rec("B4 December counts only your half: ₹5,000 spent, not ₹10,000", /LEFT IN BUDGET · DECEMBER ₹45,000 Spent ₹5,000/.test(x), x.match(/LEFT IN BUDGET.{0,60}/)?.[0]);
rec("B10a Home says Nidhi owes ₹10,000: the October ₹5,000 plus the December ₹5,000", /Nidhi owes you ₹10,000/.test(x) && /Coming to you ₹10,000/.test(x), x.match(/Nidhi owes you.{0,30}/)?.[0]);
await p.getByText(/^people$/i).last().dispatchEvent("click"); await p.waitForTimeout(1000);
x = await t();
rec("B10b People shows 'TOTAL TO RECOVER ₹10,000' and Nidhi +₹10,000 owes you", /TOTAL TO RECOVER ₹10,000/.test(x) && /Nidhi[^₹]*\+₹10,000 owes you/.test(x), x.match(/TOTAL TO RECOVER.{0,80}/)?.[0]);
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
