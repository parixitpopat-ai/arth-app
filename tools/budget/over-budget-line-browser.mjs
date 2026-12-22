// When the month is overspent the per-day line says so instead of "~₹0/day"; and the 'why' title names the month for mixed payments.
// SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5271);
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
async function open(spent) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 1100 }, timezoneId: "Asia/Kolkata" });
  await ctx.clock.setFixedTime(new Date("2027-03-12T12:00:00+05:30"));
  await ctx.addInitScript(([amt]) => { const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
    set("arth_people", [{ id: "me", name: "Me", isMe: true }]);
    set("arth_txns", [{ id: "g1", type: "expense", desc: "Gym yearly", merchant: "Gym", amount: 12000, date: "2026-12-05", accId: "bank1", catId: "fitness", catIds: ["fitness"] },
      { id: "f1", type: "expense", desc: "Flight", merchant: "Flight", amount: 30000, date: "2026-12-21", accId: "bank1", catId: "travel", catIds: ["travel"], travel: { kind: "oneway", dates: ["2027-03-14"] } },
      { id: "d1", type: "expense", desc: "Dinner", merchant: "Dinner", amount: amt, date: "2027-03-09", accId: "bank1", catId: "food", catIds: ["food"] }]);
    set("arth_bills", []); set("arth_budget_spreads", [{ id: "s1", key: "txn:g1", label: "Gym yearly", amount: 12000, startMonth: "2027-01", months: 12, cashDate: "2026-12-05", createdAt: 1 }]);
    localStorage.setItem("arth_master_user_setup_complete", "true"); }, [spent]);
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
  await p.goto("http://localhost:5271/"); await p.waitForTimeout(1300);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
  return { ctx, p };
}
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
let { ctx, p } = await open(30000);   // 1,000 + 30,000 + 30,000 = 61,000 of 50,000: over
let t = await txt(p);
rec("O1 overspent: Home says 'Nothing left to spend · 20 days to go' and not '~₹0/day'", /Nothing left to spend · 20 days to go/.test(t) && !/~₹0\/day/.test(t), t.match(/Overspent.{0,200}/)?.[0]);
rec("O2 the 'why' title names the month: 'payments counted in March'", /Includes ₹31,000 from 2 payments counted in March/.test(t), t.match(/Includes.{0,70}/)?.[0]);
await p.getByText(/LEFT IN BUDGET/).first().dispatchEvent("click"); await p.waitForTimeout(900);
t = await txt(p);
rec("O3 the Budget page says 'nothing left for the next 20 days', not 'about ₹0 a day'", /nothing left for the next 20 days/.test(t) && !/about ₹0 a day/.test(t), t.match(/Expected by today.{0,120}/)?.[0]);
await ctx.close();
({ ctx, p } = await open(1000));   // 32,000 of 50,000: not over
t = await txt(p);
rec("O4 not overspent: the per-day line is unchanged ('~₹900/day')", /~₹900\/day · available until/.test(t), t.match(/~₹\d+\/day.{0,40}/)?.[0]);
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
