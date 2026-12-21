// A yearly fee paid in December and spread over Jan..Dec: January's "Left in budget" (Home) and "Free to spend" drop by the monthly share, and December is not charged the lump.
// SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5240);
const APP = "http://localhost:5240/";
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
async function open(today, withSpread) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, timezoneId: "Asia/Kolkata" });
  await ctx.clock.setFixedTime(new Date(today + "T12:00:00+05:30"));
  await ctx.addInitScript(([sp]) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
    set("arth_people", [{ id: "me", name: "Me", isMe: true }]);
    set("arth_cats", [{ id: "fitness", name: "Fitness", icon: "F", color: "#16a34a", subs: [] }]);
    set("arth_txns", [{ id: "g1", type: "expense", desc: "Gym yearly", merchant: "Gym", amount: 12000, date: "2026-12-05", accId: "bank1", catId: "fitness", catIds: ["fitness"] }]);
    set("arth_bills", []); if (sp) set("arth_budget_spreads", [{ id: "s1", key: "txn:g1", label: "Gym yearly", amount: 12000, startMonth: "2027-01", months: 12, cashDate: "2026-12-05", createdAt: 1 }]);
    localStorage.setItem("arth_master_user_setup_complete", "true"); }, [withSpread]);
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1300);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(600); }
  return p;
}
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
const leftOnHome = async p => (/LEFT IN BUDGET · \w+ (₹[\d,]+)/.exec(await txt(p)) || [])[1];
let p = await open("2027-01-10", false);
rec("F1 without a spread, January shows the false cushion: ₹50,000 left", (await leftOnHome(p)) === "₹50,000", await leftOnHome(p));
p = await open("2027-01-10", true);
rec("F2 with the gym spread over 12 months from January, Home says ₹49,000 left", (await leftOnHome(p)) === "₹49,000", await leftOnHome(p));
await p.getByText(/LEFT IN BUDGET/).first().dispatchEvent("click"); await p.waitForTimeout(900);
const bt = await txt(p);
rec("F3 the Budget page for January counts ₹1,000 spent", /SPENT · JANUARY ₹1,000 of ₹50,000/.test(bt), bt.match(/SPENT · JANUARY.{0,60}/)?.[0]);
p = await open("2026-12-20", true);
rec("F4 December, the month it was paid, is not charged the ₹12,000 lump: ₹50,000 left", (await leftOnHome(p)) === "₹50,000", await leftOnHome(p));
p = await open("2027-01-10", true);
rec("F5 Home has a 'why' line that lists nothing until tapped", /Includes ₹1,000 from 1 spread payment/.test(await txt(p)) && (await p.getByTestId("spread-reason").count()) === 0, (await txt(p)).match(/Includes.{0,40}/)?.[0]);
await p.getByTestId("spread-reasons-toggle").click(); await p.waitForTimeout(300);
const why = (await p.getByTestId("spread-reason").allInnerTexts()).join(" | ").replace(/\s+/g, " ");
rec("F6 tapping it lists the gym: ₹1,000 this month, ₹12,000 paid 05-Dec-2026, month 1 of 12, and stays on Home", /Gym yearly/.test(why) && /₹12,000 paid 05-Dec-2026, month 1 of 12/.test(why) && /₹1,000/.test(why) && /LEFT IN BUDGET/.test(await txt(p)), why);
p = await open("2026-12-20", true);
await p.getByTestId("spread-reasons-toggle").click(); await p.waitForTimeout(300);
const why2 = (await p.getByTestId("spread-reason").allInnerTexts()).join(" | ").replace(/\s+/g, " ");
rec("F7 in December it explains the lump: ₹12,000 paid 05-Dec-2026, counted over 12 months instead (−₹12,000)", /paid 05-Dec-2026, counted over 12 months instead/.test(why2) && /−₹12,000/.test(why2), why2);
p = await open("2027-01-10", false);
rec("F8 with no spread there is no 'why' line", (await p.getByTestId("spread-reasons-toggle").count()) === 0, {});
p = await open("2027-01-10", true);
await p.getByText(/LEFT IN BUDGET/).first().dispatchEvent("click"); await p.waitForTimeout(900);
rec("F9 the Budget page has the same 'why' line, closed at first", /Includes ₹1,000 from 1 spread payment/.test(await txt(p)) && (await p.getByTestId("spread-reason").count()) === 0, (await txt(p)).match(/Includes.{0,40}/)?.[0]);
await p.getByTestId("spread-reasons-toggle").click(); await p.waitForTimeout(300);
const why3 = (await p.getByTestId("spread-reason").allInnerTexts()).join(" | ").replace(/\s+/g, " ");
rec("F10 tapping it on Budget lists the gym with ₹1,000", /Gym yearly/.test(why3) && /month 1 of 12/.test(why3) && /₹1,000/.test(why3), why3);
await p.screenshot({ path: process.env.SHOT || "/tmp/budget-spread.png" });
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
