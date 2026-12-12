// Home's insight must not call a half-yearly school fee a rise: it says what the lump is and what the rest of the month was. SYNTHETIC data, real app in Chromium.
// "Today" is pinned so the check does not depend on the calendar. Run: node tools/ui/lump-insight-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4619, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const e = (id, date, amount, desc) => ({ id, type: "expense", date, amount, desc, merchant: desc, accId: "b1", catId: "education", catIds: ["education"] });
const txns = [e("a", "2026-06-02", 33000, "School fee"), e("b", "2026-06-10", 15000, "Tuition"), e("c", "2026-07-10", 15000, "Tuition"), e("d", "2026-08-10", 15000, "Tuition"), e("f", "2026-09-10", 15000, "Tuition"), e("g", "2026-10-10", 15000, "Tuition"), e("h", "2026-11-10", 15000, "Tuition"),
  e("i", "2026-12-01", 33000, "School fee"), e("j", "2026-12-03", 15300, "Tuition"),
  { id: "w1", type: "expense", date: "2026-12-16", amount: 200, desc: "Vegetables", merchant: "Vegetables", accId: "b1", catId: "groceries", catIds: ["groceries"] }];   // spending THIS week: the weekly card shows too
const ctx = await b.newContext({ viewport: { width: 390, height: 1400 } });
await ctx.clock.setFixedTime(new Date("2026-12-18T10:00:00+05:30"));
await ctx.addInitScript(t => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", t); set("arth_bills", []);
  localStorage.setItem("arth_master_user_setup_complete", "true"); }, txns);
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
await p.goto(APP); await p.waitForTimeout(1500);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
const t = (await p.locator("body").innerText()).replace(/\s+/g, " ");
const at = t.indexOf("Education");
const insight = at >= 0 ? t.slice(Math.max(0, t.lastIndexOf("Insights", at)), at + 260) : t.slice(0, 300);
console.log("   home:", insight.slice(0, 330));
const card = p.getByText(/includes School fee/).first();
const shown = (await card.count()) ? await card.innerText() : "";
console.log("   card:", shown);
rec("L0 the insight card is on screen, readable", (await card.count()) > 0 && await card.isVisible(), shown.slice(0, 160));
rec("L1 Home names the school fee as a half-yearly lump and says what the rest of the month was", /includes School fee/.test(t) && /half-yearly/.test(t) && /Without it you spent/.test(t), insight.slice(0, 200));
rec("L2 it does not call it a rise ('higher than last month')", !/Education spending is \d+% higher/.test(t) && !/222%/.test(t), {});
const wk = p.getByTestId("weekly-summary");
rec("L3 with spending this week, the weekly card AND the insight are both on screen", (await wk.count()) === 1 && await wk.isVisible() && await card.isVisible(), { weekly: await wk.count(), insight: await card.count() });
rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
