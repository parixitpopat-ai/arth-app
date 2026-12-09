// A waiting bank message for a payee Arth has filed the same way before can be saved in one tap; one it is unsure of keeps only Accept. SYNTHETIC data, real app in Chromium.
// Run: node tools/people/quick-save-sms-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4621, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const SMS = { id: "n1", address: "AX-BANK", date: Date.now() - 3600000, body: "Rs 450.00 debited from A/c XX9001 on 26-11-26 to VPA zomato@okicici (UPI Ref No 612044559033). Not you? Call bank" };
const past = n => Array.from({ length: n }, (_, i) => ({ id: "p" + i, type: "expense", desc: "Zomato", merchant: "Zomato", amount: 300 + i, date: `2026-11-0${i + 1}`, accId: "b1", catId: "food", catIds: ["food"], upiId: "zomato@okicici" }));
async function open(nPast) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([pt]) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01", last4: "9001" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]);
    set("arth_txns", pt); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); }, [past(nPast)]);
  await ctx.addInitScript(m => { window.__ARTH_SMS_TEST__ = { granted: true, receive: true, notify: true, pending: [m] }; }, SMS);
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
  await p.getByTestId("home-bell").dispatchEvent("click"); await p.waitForTimeout(600);
  return { ctx, p, errs };
}
const txnsOf = p => p.evaluate(() => JSON.parse(localStorage.getItem("arth_txns") || "[]"));
{
  const { ctx, p, errs } = await open(3);
  const title = (await p.getByTestId("sms-item").first().innerText()).replace(/\s+/g, " ");
  console.log("  card:", title.slice(0, 120));
  const btn = p.getByTestId("sms-quicksave");
  rec("Q1 a payee filed the same way 3 times gets 'Save as Food & Dining', visible", (await btn.count()) === 1 && await btn.isVisible() && /Food/.test(await btn.innerText()), await btn.allInnerTexts());
  await btn.tap(); await p.waitForTimeout(800);
  const t = (await txnsOf(p)).find(x => x.importSource === "sms");
  rec("Q2 one tap saved ₹450 to Food on the bank account, carrying the message's key and reference", t && t.amount === 450 && t.catId === "food" && t.accId === "b1" && t.importKey && t.transactionRef === "612044559033", t && [t.amount, t.catId, t.accId, t.transactionRef]);
  rec("Q3 the card is gone (the message is used up), nothing was saved twice", (await p.getByTestId("sms-item").count()) === 0 && (await txnsOf(p)).filter(x => x.importSource === "sms").length === 1, await p.getByTestId("sms-item").count());
  rec("Q4 no page errors", errs.length === 0, errs.slice(0, 2));
  await ctx.close();
}
{
  const { ctx, p } = await open(1);
  rec("Q5 only one earlier entry: no one-tap button, Accept is still there", (await p.getByTestId("sms-quicksave").count()) === 0 && (await p.getByTestId("sms-accept").count()) === 1, {});
  await ctx.close();
}
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
