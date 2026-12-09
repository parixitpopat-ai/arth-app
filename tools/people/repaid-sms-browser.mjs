// A bank CREDIT from someone who owes you is a repayment, not income: the waiting message says "Is Xena paying you back?", one tap opens "Someone paid me back" for Xena,
// and saving it reduces what Xena owes (also for an amount tagged to them). SYNTHETIC data, real app in Chromium.
// Run: node tools/people/repaid-sms-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4612, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const SMS = { id: "n1", address: "AX-BANK", date: Date.now() - 3600000, body: "Rs 220.00 credited to A/c XX9001 on 26-11-26 by VPA xena@okaxis (UPI Ref No 612044559032). Not you? Call bank" };
const errors = [];
async function open(extraTxns = [], { sms = true, people2 = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([extra, withSms, two]) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01", last4: "9001" }]);
    set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "x", name: "Xena", emoji: "🙂" }, ...(two === true ? [{ id: "y", name: "Yash" }] : [])]);
    const owe = (id, who, a) => (two === "tag" ? { id, type: "expense", desc: "Goods", amount: a, date: "2026-11-20", accId: "b1", catId: "shopping", catIds: ["shopping"], forPerson: "x", tagMode: "person", tagPersonAmount: a, people: {} } : { id, type: "expense", desc: "Goods", amount: a, date: "2026-11-20", accId: "b1", catId: "shopping", catIds: ["shopping"], people: { [who]: { amount: a, mode: "owes", settled: false, remainingAmt: a } } });
    set("arth_txns", [owe("o1", "x", 220), ...(two === true ? [owe("o2", "y", 220)] : []), ...extra]);
    set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); }, [extraTxns, sms, people2]);
  if (sms) await ctx.addInitScript(m => { window.__ARTH_SMS_TEST__ = { granted: true, receive: true, notify: true, pending: [m] }; }, SMS);
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
  return { ctx, p };
}
const txnsOf = p => p.evaluate(() => JSON.parse(localStorage.getItem("arth_txns") || "[]"));
const bell = async p => { await p.getByTestId("home-bell").dispatchEvent("click"); await p.waitForTimeout(600); };
const toXena = async p => { await p.getByText(/^people$/i).last().tap(); await p.waitForTimeout(900); await p.getByText(/^\S*\s*Xena$/).first().tap(); await p.waitForTimeout(1000); await p.getByText("FINANCIAL POSITION", { exact: true }).first().tap().catch(() => {}); await p.waitForTimeout(600); };
const closeSheet = async p => { await p.keyboard.press("Escape").catch(() => {}); };

const owedOf = async p => { await p.getByText(/^people$/i).last().tap(); await p.waitForTimeout(900); return (await p.locator("body").innerText()).replace(/\s+/g, " "); };
for (const shape of ["share", "tag"]) {
  const { ctx, p } = await open([], { people2: shape === "tag" ? "tag" : false });
  await bell(p);
  const hint = await p.getByTestId("sms-payer-hint").innerText().catch(() => "");
  rec(`${shape} R1 the waiting ₹220 credit says "Is Xena paying you back? Xena owes you ₹220."`, /Is Xena paying you back\? Xena owes you ₹220/.test(hint), hint);
  await p.getByTestId("sms-repaid").dispatchEvent("click"); await p.waitForTimeout(900);
  const body = (await p.locator("body").innerText()).replace(/\s+/g, " ");
  rec(`${shape} R2 opens "Someone paid me back" for Xena with ₹220 filled in (not Salary or income)`, /Someone paid me back|Paid by|Received from/i.test(body) && /Xena/.test(body) && /Applied ₹220 of ₹220/.test(body), body.slice(0, 200));
  await p.getByRole("button", { name: /Save|Add ✓/ }).last().dispatchEvent("click"); await p.waitForTimeout(1200);
  const t = (await txnsOf(p)).find(x => x.type === "settlement_in");
  rec(`${shape} R3 saved as a repayment from Xena, carrying the bank message key, not as income`, t && t.fromPersonId === "x" && t.importKey && !(await txnsOf(p)).some(x => x.type === "income"), t && [t.type, t.fromPersonId, !!t.importKey, t.appliedAmount]);
  const people = await owedOf(p);
  rec(`${shape} R4 Xena no longer owes you ₹220 in the People list`, !/Xena[^₹]*\+?₹220/.test(people), people.slice(0, 300));
  await p.goto(APP); await p.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
  await bell(p);
  rec(`${shape} R6 after saving, the bank message is used up: it is not offered again, and no second ₹220 is saved`, (await p.getByTestId("sms-item").count()) === 0 && (await txnsOf(p)).filter(x => x.type === "settlement_in" || x.type === "income").length === 1, await p.getByTestId("sms-item").count());
  await ctx.close();
}
{
  const { ctx, p } = await open([], { people2: true });
  await bell(p);
  rec("R5 two people owe ₹220: no guess, no hint", (await p.getByTestId("sms-item").count()) === 1 && (await p.getByTestId("sms-payer-hint").count()) === 0, await p.getByTestId("sms-payer-hint").count());
  await ctx.close();
}
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
