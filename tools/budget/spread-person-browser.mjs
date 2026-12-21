// A spread payment also counts in the personal budget of the person it was for: Me has a ₹10,000 budget; a ₹12,000 gym fee tagged to Me, spread over 12 months from January,
// shows ₹1,000 spent / ₹9,000 left in January and nothing for a person it was not for. SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5242);
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 1100 }, timezoneId: "Asia/Kolkata" });
await ctx.clock.setFixedTime(new Date("2027-01-10T12:00:00+05:30"));
await ctx.addInitScript(() => { const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
  set("arth_people", [{ id: "me", name: "Asha", isMe: true, spendBudget: 10000 }, { id: "q", name: "Ravi", spendBudget: 8000, modules: ["budget"] }]);
  set("arth_cats", [{ id: "fitness", name: "Fitness", icon: "F", color: "#16a34a", subs: [] }]);
  set("arth_txns", [{ id: "g1", type: "expense", desc: "Gym yearly", merchant: "Gym", amount: 12000, date: "2026-12-05", accId: "bank1", catId: "fitness", catIds: ["fitness"], trackingMode: "tag", forPerson: "me", people: { me: { mode: "spent_on", amount: 12000 } } }]);
  set("arth_bills", []); set("arth_budget_spreads", [{ id: "s1", key: "txn:g1", label: "Gym yearly", amount: 12000, startMonth: "2027-01", months: 12, cashDate: "2026-12-05", createdAt: 1 }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
await p.goto("http://localhost:5242/"); await p.waitForTimeout(1300);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
await p.getByText(/LEFT IN BUDGET/).first().dispatchEvent("click"); await p.waitForTimeout(900);
const t = (await p.locator("body").innerText()).replace(/\s+/g, " ");
rec("P1 Asha's own budget row shows ₹1,000 spent · ₹9,000 left", /Asha[^]*?₹1,000 spent · ₹9,000 left/.test(t), t.match(/Asha.{0,160}/)?.[0]);
rec("P2 Ravi, who the fee was not for, shows nothing spent", /Ravi[^]*?₹0 spent · ₹8,000 left/.test(t), t.match(/Ravi.{0,100}/)?.[0]);
const toggles = await p.getByTestId("spread-reasons-toggle").count();
rec("P3 the 'why' line appears for the household and for Asha only (2), not Ravi", toggles === 2, toggles);
await p.getByTestId("spread-reasons-toggle").nth(1).click(); await p.waitForTimeout(300);
const why = (await p.getByTestId("spread-reason").allInnerTexts()).join(" | ").replace(/\s+/g, " ");
rec("P4 Asha's list shows the gym at ₹1,000", /Gym yearly/.test(why) && /₹1,000/.test(why), why);
await p.getByTestId("spread-reasons-toggle").nth(1).scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -140)); await p.waitForTimeout(200);
await p.screenshot({ path: process.env.SHOT || "/tmp/spread-person.png", fullPage: false });
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
