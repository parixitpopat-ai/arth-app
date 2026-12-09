// Five wrong PINs lock the app for 30 minutes, and closing and reopening it does not give the tries back. SYNTHETIC data, real app in Chromium.
// Run: node tools/ui/pin-lockout-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4617, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  localStorage.setItem("arth_pin", "1111"); set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 1000, openingBalanceDate: "2026-01-01" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
const text = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const tryPin = async d => { for (const k of d) { await p.getByRole("button", { name: k, exact: true }).click(); await p.waitForTimeout(60); } await p.waitForTimeout(500); };
await p.goto(APP); await p.waitForTimeout(1500);
for (let i = 0; i < 3; i++) await tryPin("2222");
rec("P1 three wrong PINs do not lock yet", !/Too many attempts/.test(await text()), {});
await p.goto(APP); await p.waitForTimeout(1500);                          // the app is closed and opened again
for (let i = 0; i < 2; i++) await tryPin("2222");
rec("P2 two more wrong PINs after reopening make five in all, and lock", /Too many attempts/.test(await text()), (await text()).slice(0, 120));
await p.goto(APP); await p.waitForTimeout(1500);
rec("P3 reopening again is still locked, with minutes left shown", /Too many attempts/.test(await text()) && /minute/.test(await text()), (await text()).slice(0, 140));
// the right PIN still works once the lock has run out
await p.evaluate(() => localStorage.removeItem("arth_pin_state")); await p.goto(APP); await p.waitForTimeout(1500);
await tryPin("1111");
rec("P4 the right PIN unlocks the app", !/Enter your PIN/.test(await text()) && /Good|Today|Budget/.test(await text()), (await text()).slice(0, 80));
rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
