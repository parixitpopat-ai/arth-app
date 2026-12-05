// The Invest lock choice (Settings > PIN, fingerprint & lock): ask every time (default), stay open 5 minutes, or until Arth is closed. SYNTHETIC data, real app in Chromium.
// Run: node tools/ui/invest-lock-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4631, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
async function session(initialLock) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 1400 } });
  await ctx.addInitScript(l => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v)); localStorage.setItem("arth_nav_v2", "1");
    if (l) localStorage.setItem("arth_invest_lock", l);
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []);
    set("arth_investments", [{ id: "i1", type: "mf", name: "Axis Test Fund", folioNo: "12345", amount: 3000, currentValue: 42000, freq: "monthly", paymentAccId: "b1", startDate: "2023-06-05" }]);
    localStorage.setItem("arth_master_user_setup_complete", "true"); }, initialLock);
  const p = await ctx.newPage();
  const pin = async () => { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(600); };
  const pinShown = () => p.getByRole("button", { name: "1", exact: true }).count();
  await p.goto(APP); await p.waitForTimeout(1300); while (await pinShown()) await pin();
  const T = id => p.getByTestId(id);
  const openInvest = async () => { await T("nav-money").click(); await p.waitForTimeout(400); await T("section-invest").click(); await p.waitForTimeout(500); };
  const onInvest = async () => (await T("invest-search").count()) === 1;
  return { ctx, p, T, pin, pinShown, openInvest, onInvest };
}
// default: every time
{
  const s = await session(null);
  await s.openInvest(); const asked1 = await s.pinShown() > 0; if (asked1) await s.pin();
  rec("L1 the first visit to Invest asks for the PIN, and then shows the holdings", asked1 && await s.onInvest(), {});
  await s.T("nav-today").click(); await s.p.waitForTimeout(500);
  await s.openInvest();
  rec("L2 'Ask every time' (the default): coming back asks for the PIN again", (await s.pinShown()) > 0 && !(await s.onInvest()), {});
  await s.ctx.close();
}
// five minutes
{
  const s = await session("5min");
  await s.openInvest(); await s.pin();
  await s.T("nav-today").click(); await s.p.waitForTimeout(500);
  await s.openInvest();
  rec("L3 'Stay open for 5 minutes': coming back soon shows Invest with no PIN", (await s.pinShown()) === 0 && await s.onInvest(), {});
  // five minutes later: move the clock
  await s.T("nav-today").click(); await s.p.waitForTimeout(400);
  await s.p.evaluate(() => { const real = Date.now; Date.now = () => real() + 6 * 60 * 1000; });
  await s.openInvest();
  rec("L4 ...but after 5 minutes the PIN is asked again", (await s.pinShown()) > 0 && !(await s.onInvest()), {});
  await s.ctx.close();
}
// until Arth is closed
{
  const s = await session("session");
  await s.openInvest(); await s.pin();
  await s.T("nav-today").click(); await s.p.waitForTimeout(400);
  await s.p.evaluate(() => { const real = Date.now; Date.now = () => real() + 60 * 60 * 1000; });
  await s.openInvest();
  rec("L5 'Stay open until I close Arth': an hour later, still no second PIN", (await s.pinShown()) === 0 && await s.onInvest(), {});
  await s.ctx.close();
}
// the Settings card
{
  const s = await session(null);
  await s.p.getByText("☰").first().click().catch(() => {}); await s.p.waitForTimeout(500);
  await s.p.getByRole("button", { name: /settings/i }).first().click().catch(() => {}); await s.p.waitForTimeout(700);
  await s.p.getByText("PIN, fingerprint & lock").first().click(); await s.p.waitForTimeout(600);
  rec("L6 Settings > PIN, fingerprint & lock has the three choices, 'Ask every time' chosen", (await s.T("invest-lock-card").count()) === 1 && (await s.T("invest-lock-every").getAttribute("aria-checked")) === "true" && (await s.T("invest-lock-5min").count()) === 1 && (await s.T("invest-lock-session").count()) === 1, {});
  await s.T("invest-lock-5min").click(); await s.p.waitForTimeout(500);
  const saved = await s.p.evaluate(() => localStorage.getItem("arth_invest_lock"));
  rec("L7 choosing one is saved on this phone and shown as chosen", saved && saved.includes("5min") && (await s.T("invest-lock-5min").getAttribute("aria-checked")) === "true", saved);
  await s.ctx.close();
}
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
