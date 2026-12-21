// On a narrow phone (320 and 360 wide) nothing in the Transactions filter or the trip form runs off the right edge: every visible input sits inside the screen.
// SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5253);
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
for (const width of [320, 360]) {
  const ctx = await b.newContext({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true, timezoneId: "Asia/Kolkata" });
  await ctx.addInitScript(() => { const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
    set("arth_people", [{ id: "me", name: "Me", isMe: true }]);
    set("arth_events", [{ id: "e1", name: "Goa trip", occasionType: "trip", date: "2027-01-10", endDate: "2027-01-14", peopleIds: [], budget: 20000, createdAt: 1 }]);
    set("arth_txns", [{ id: "t1", type: "expense", desc: "Tea", merchant: "Tea", amount: 50, date: "2026-12-10", accId: "bank1", catId: "food", catIds: ["food"] }]); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
  await p.goto("http://localhost:5253/"); await p.waitForTimeout(1300);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
  const outside = () => p.evaluate(w => [...document.querySelectorAll("input,select")].filter(i => i.offsetParent).map(i => { const r = i.getBoundingClientRect(); return { ph: i.placeholder || i.type, left: Math.round(r.left), right: Math.round(r.right) }; }).filter(i => i.right > w + 1 || i.left < -1), width);
  await p.getByText("See all →").first().tap(); await p.waitForTimeout(800);
  await p.getByLabel("Open transaction filters").tap(); await p.waitForTimeout(600);
  const o1 = await outside();
  rec(`N1 (${width}px) the Transactions filter: TXN from / to and Amount from / to all sit inside the screen`, (await p.getByTestId("txn-date-to").count()) === 1 && o1.length === 0, o1);
  await p.goto("http://localhost:5253/"); await p.waitForTimeout(1200);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
  await p.getByText("☰").first().tap(); await p.waitForTimeout(500);
  await p.getByText("Trips & Outings").first().tap(); await p.waitForTimeout(600);
  await p.getByText("+ Add Trip / Outing").first().tap(); await p.waitForTimeout(600);
  const o2 = await outside();
  rec(`N2 (${width}px) the trip form: Starts and Ends sit inside the screen`, (await p.getByTestId("event-end").count()) === 1 && o2.length === 0, o2);
  await ctx.close();
}
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
