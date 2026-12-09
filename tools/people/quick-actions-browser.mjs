// Phone quick actions, driven through the test stand-in for the Android plugin (the real notification button and widget run only on a phone):
// the list of sure payees is handed to the phone; a tap on "Save as <category>" becomes the expense; a widget button opens the Add screen. SYNTHETIC data, real app in Chromium.
// Run: node tools/people/quick-actions-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4623, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const SMS = { id: "n1", address: "AX-BANK", date: Date.now() - 3600000, body: "Rs 450.00 debited from A/c XX9001 on 26-11-26 to VPA zomato@okicici (UPI Ref No 612044559033). Not you? Call bank" };
const past = Array.from({ length: 3 }, (_, i) => ({ id: "p" + i, type: "expense", desc: "Zomato", merchant: "Zomato", amount: 300 + i, date: `2026-11-0${i + 1}`, accId: "b1", catId: "food", catIds: ["food"], upiId: "zomato@okicici" }));
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(([pt]) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01", last4: "9001" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]);
  set("arth_txns", pt); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); }, [past]);
await ctx.addInitScript(m => { window.__ARTH_SMS_TEST__ = { granted: true, receive: true, notify: true, pending: [m] }; window.__ARTH_QUICK_TEST__ = { rules: null, decisions: [], launch: null, pollMs: 400 }; }, SMS);
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
await p.goto(APP); await p.waitForTimeout(1500);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
await p.waitForTimeout(2500);
const rules = await p.evaluate(() => window.__ARTH_QUICK_TEST__.rules);
rec("A1 the phone is given the sure payee: zomato@okicici -> Food & Dining", Array.isArray(rules) && rules.length === 1 && rules[0].upi === "zomato@okicici" && rules[0].catId === "food" && rules[0].catName === "Food & Dining", rules);
// a tap arrives on the phone for the waiting message
const txnsOf = () => p.evaluate(() => JSON.parse(localStorage.getItem("arth_txns") || "[]"));
await p.evaluate(() => { window.__ARTH_QUICK_TEST__.decisions = [{ id: "n1", who: "Zomato", catId: "food", subId: "", at: Date.now() }]; });
await p.waitForTimeout(2500);
const t = (await txnsOf()).find(x => x.importSource === "sms");
rec("B1 the tap became a ₹450 Food expense from the bank message, carrying its key and reference", t && t.amount === 450 && t.catId === "food" && t.accId === "b1" && t.importKey && t.transactionRef === "612044559033", t && [t.amount, t.catId, t.accId, t.transactionRef]);
rec("B2 the tap was handed back to the phone (acknowledged), and nothing was saved twice", (await p.evaluate(() => window.__ARTH_QUICK_TEST__.decisions.length)) === 0 && (await txnsOf()).filter(x => x.importSource === "sms").length === 1, {});
await p.waitForTimeout(1200);
rec("B3 a second delivery of the same tap does nothing (still one expense)", (await p.evaluate(() => { window.__ARTH_QUICK_TEST__.decisions = [{ id: "n1", who: "Zomato", catId: "food", subId: "", at: Date.now() }]; return 1; })) && (await p.waitForTimeout(2000), (await txnsOf()).filter(x => x.importSource === "sms").length === 1), {});
// the widget
await p.evaluate(() => { window.__ARTH_QUICK_TEST__.launch = "income"; });
await p.waitForTimeout(1500);
const inc = p.getByTestId("type-income");
rec("C1 the widget's Received button opens the Add screen on Received, on screen", (await inc.count()) > 0 && await inc.first().isVisible() && (await inc.first().getAttribute("aria-pressed")) === "true", await inc.count());
rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
