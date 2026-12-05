// A bank debit of ₹2,000 -> Accept -> More -> Invest: the form shows the holdings whose SIP is ₹2,000 as cards to tap; typing an amount in the Folio box finds them too.
// SYNTHETIC data, real app in Chromium. Run: node tools/ui/invest-amount-match-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4635, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 1500 } });
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01", last4: "9001" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []);
  set("arth_investments", [
    { id: "i1", type: "mf", name: "Axis Test Fund", folioNo: "12345", amount: 3000, currentValue: 42000, freq: "monthly", paymentAccId: "b1", startDate: "2023-06-05" },
    { id: "i2", type: "mf", name: "Parag Test Fund", folioNo: "67890", amount: 2000, currentValue: 25000, freq: "monthly", paymentAccId: "b1", startDate: "2023-08-05" },
    { id: "i3", type: "mf", name: "Quant Test Fund", folioNo: "11111", amount: 2000, currentValue: 9000, freq: "monthly", paymentAccId: "b1", startDate: "2024-01-05" },
    { id: "i4", type: "ppf", name: "PPF SBI Test", folioNo: "PPF-8899", amount: 5000, currentValue: 60000, freq: "monthly", paymentAccId: "b1", startDate: "2024-04-01" }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); });
await ctx.addInitScript(() => { window.__ARTH_SMS_TEST__ = { granted: true, receive: true, notify: true, pending: [{ id: "n1", address: "AX-BANK", date: Date.now() - 3600000, body: "Rs 2000.00 debited from A/c XX9001 on 04-12-26 to VPA acme@ybl (UPI Ref No 111222333444). Not you? Call bank" }] }; });
const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(String(e)));
const T = id => p.getByTestId(id);
await p.goto(APP); await p.waitForTimeout(1500);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
await T("home-bell").dispatchEvent("click"); await p.waitForTimeout(700);
await T("sms-accept").dispatchEvent("click"); await p.waitForTimeout(900);
await T("type-more").dispatchEvent("click"); await p.waitForTimeout(400);
await T("type-investment").dispatchEvent("click"); await p.waitForTimeout(800);
const opts = (await T("invest-amount-match-option").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
rec("A1 the ₹2,000 debit shows the two holdings with a ₹2,000 SIP as cards to tap (not the ₹3,000 or ₹5,000 ones)", opts.length === 2 && opts.some(o => /Parag Test Fund/.test(o) && /Folio 67890/.test(o)) && opts.some(o => /Quant Test Fund/.test(o)) && !opts.some(o => /Axis|PPF/.test(o)), opts);
await T("invest-amount-match-option").filter({ hasText: "Parag Test Fund" }).dispatchEvent("click"); await p.waitForTimeout(700);
rec("A2 tapping Parag fills the folio (67890) and the name, and the cards go away", (await T("invest-folio").inputValue()) === "67890" && (await T("invest-amount-match").count()) === 0, await T("invest-folio").inputValue());
rec("A3 and its frequency comes along (Monthly)", /Monthly/.test(await p.locator("body").innerText()), {});
// typing an amount in the Folio box finds them too
await T("invest-folio").fill("2000"); await p.waitForTimeout(500); await T("invest-folio").focus(); await p.waitForTimeout(500);
const drop = (await T("invest-folio-option").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
rec("A4 typing 2000 in the Folio box lists the funds with a ₹2,000 SIP", drop.length >= 2 && drop.some(o => /Parag Test Fund/.test(o)) && drop.some(o => /Quant Test Fund/.test(o)) && !drop.some(o => /Axis/.test(o)), drop);
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
