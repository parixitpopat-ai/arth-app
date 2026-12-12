// Home: a 'Coming up in the next 90 days' card lists unpaid bills of ₹5,000 or more, appears only when there are some, and can be hidden in Arrange. SYNTHETIC data, real app in Chromium, today pinned.
// Run: node tools/ui/home-coming-up-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4626, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
async function open(bills) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 1800 } });
  await ctx.clock.setFixedTime(new Date("2026-12-18T10:00:00+05:30"));
  await ctx.addInitScript(bl => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 900000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", bl);
    localStorage.setItem("arth_master_user_setup_complete", "true"); }, bills);
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
  return { ctx, p, errs };
}
const bills = [{ id: "a", name: "Car insurance", amount: 18400, dueDate: "2027-01-14", status: "unpaid" }, { id: "b", name: "Small bill", amount: 300, dueDate: "2027-01-05", status: "unpaid" }, { id: "c", name: "Far away", amount: 9000, dueDate: "2027-08-01", status: "unpaid" }];
{
  const { ctx, p, errs } = await open(bills);
  const card = p.getByTestId("home-coming-up");
  const t = (await card.count()) ? (await card.innerText()).replace(/\s+/g, " ") : "";
  rec("H1 Home shows the card with the ₹18,400 car insurance, not the ₹300 or the far-away bill, visible", (await card.count()) === 1 && await card.isVisible() && /Car insurance/.test(t) && /18,400/.test(t) && !/Small bill|Far away/.test(t), t);
  await p.getByText("Arrange").first().click(); await p.waitForTimeout(400);
  const hidable = await p.evaluate(() => { let el = document.querySelector('[data-testid="home-coming-up"]'); while (el && el.parentElement) { el = el.parentElement; const btn = [...el.querySelectorAll("button")].find(x => x.textContent.trim() === "👁"); if (btn && el.querySelectorAll('[data-testid="home-coming-up"]').length === 1 && el.querySelectorAll("button").length < 8) { btn.click(); return true; } } return false; });
  await p.waitForTimeout(300); await p.getByText("Done").first().click().catch(() => {}); await p.waitForTimeout(400);
  const hiddenSaved = await p.evaluate(() => JSON.parse(localStorage.getItem("arth_hidden_cards") || "[]"));
  rec("H2 in Arrange the card can be hidden, and it stays hidden", hidable && hiddenSaved.includes("comingUp") && (await p.getByTestId("home-coming-up").count()) === 0, [hidable, hiddenSaved]);
  rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2)); await ctx.close();
}
{
  const { ctx, p } = await open([{ id: "s", name: "Small", amount: 400, dueDate: "2027-01-05", status: "unpaid" }]);
  rec("H3 with no bill of ₹5,000 or more coming, there is no card", (await p.getByTestId("home-coming-up").count()) === 0, {});
  await ctx.close();
}
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
