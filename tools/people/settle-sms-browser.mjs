// Settling with someone and the bank message that is the same payment: "Use this" in the Settle sheet, a typed bank reference that recognises the message later,
// the "Paying back <person>?" hint on a waiting message, and Pay someone back from the Add form. SYNTHETIC data, real app in Chromium, real touch taps.
// Run: node tools/people/settle-sms-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4611, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const SMS = { id: "n1", address: "AX-BANK", date: Date.now() - 3600000, body: "Rs 220.00 debited from A/c XX9001 on 26-11-26 to VPA xena@okaxis (UPI Ref No 612044559032). Not you? Call bank" };
const errors = [];
async function open(extraTxns = [], { sms = true, people2 = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([extra, withSms, two]) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01", last4: "9001" }]);
    set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "x", name: "Xena", emoji: "🙂" }, ...(two ? [{ id: "y", name: "Yash" }] : [])]);
    const owe = (id, who, a) => ({ id, type: "expense", desc: "Goods bought by " + who, merchant: "Shop", amount: a, date: "2026-11-20", accId: null, paidByPersonId: who, catId: "shopping", catIds: ["shopping"], people: { __me__: { amount: a } } });
    set("arth_txns", [owe("o1", "x", 220), ...(two ? [owe("o2", "y", 220)] : []), ...extra]);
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

// 1. the red Settle sheet offers the waiting message; "Use this" fills it in and uses the message up
{
  const { ctx, p } = await open();
  await toXena(p);
  const btn = p.getByTestId("person-payback"); await btn.scrollIntoViewIfNeeded(); await btn.tap(); await p.waitForTimeout(800);
  rec("U1 the Settle sheet shows the waiting bank message (₹220, ref …9559032 ending 9032)", (await p.getByTestId("payback-sms-card").count()) === 1 && /220/.test(await p.getByTestId("payback-sms-card").innerText()) && /…9032/.test(await p.getByTestId("payback-sms-card").innerText()), await p.getByTestId("payback-sms-card").innerText().catch(() => ""));
  await p.getByTestId("payback-sms-use").tap(); await p.waitForTimeout(500);
  const f = { amount: await p.getByTestId("payback-amount").inputValue(), ref: await p.getByTestId("payback-ref").inputValue() };
  rec("U2 'Use this' fills the amount and the bank reference, and says so", f.amount === "220" && f.ref === "612044559032" && (await p.getByTestId("payback-sms-used").count()) === 1, f);
  await p.getByTestId("payback-save").tap(); await p.waitForTimeout(900);
  const t = (await txnsOf(p)).find(x => x.isPersonPayback);
  rec("U3 saved as a payback from the bank: ₹220, no category, carrying the reference and the message's key", t && t.amount === 220 && t.fromAccId === "b1" && t.transactionRef === "612044559032" && t.importKey && !t.catId, t && [t.amount, t.fromAccId, t.transactionRef, !!t.importKey]);
  await p.goto(APP); await p.waitForTimeout(1500);
  await p.getByRole("button", { name: "1", exact: true }).count().then(async c => { if (c) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(500); } });
  await bell(p);
  rec("U4 the message is used up: nothing waiting in the bell, and no second ₹220 is saved", (await p.getByTestId("sms-item").count()) === 0 && (await txnsOf(p)).filter(x => x.type !== "expense").length === 1, await p.getByTestId("sms-item").count());
  await ctx.close();
}
// 2. a payback recorded earlier with the typed reference: the message is recognised, days later
{
  const earlier = { id: "pb1", type: "transfer", desc: "Paid back - Xena", merchant: "Xena", amount: 220, date: "2026-11-30", fromAccId: "b1", toAccId: null, accId: null, isPersonPayback: true, paidToPersonId: "x", paidToGroupId: null, transactionRef: "612044559032", catIds: [], people: {} };
  const { ctx, p } = await open([earlier]);
  await bell(p);
  const item = p.getByTestId("sms-item").first();
  const note = await p.getByTestId("sms-hit-note").innerText().catch(() => "");
  rec("M1 the message is marked as matching, and says you already recorded paying Xena back", (await item.getAttribute("data-status")) === "match" && /already recorded paying Xena back/.test(note), [await item.getAttribute("data-status"), note]);
  rec("M2 no 'Paying back?' hint on it: it is already recorded", (await p.getByTestId("sms-settle-hint").count()) === 0, await p.getByTestId("sms-settle-hint").count());
  const before = (await txnsOf(p)).length;
  await p.getByTestId("sms-link").dispatchEvent("click"); await p.waitForTimeout(700);
  const after = await txnsOf(p);
  rec("M3 'Link to it' adds nothing new and the message leaves the list", after.length === before && (await p.getByTestId("sms-item").count()) === 0, [before, after.length]);
  await ctx.close();
}
// 3. no payback yet: the waiting message says "Paying back Xena?" and one tap opens the sheet filled in
{
  const { ctx, p } = await open();
  await bell(p);
  const hint = await p.getByTestId("sms-settle-hint").innerText().catch(() => "");
  rec("H1 the waiting ₹220 debit says 'Paying back Xena? You owe Xena ₹220.'", /Paying back Xena\? You owe Xena ₹220/.test(hint), hint);
  await p.getByTestId("sms-settle").dispatchEvent("click"); await p.waitForTimeout(900);
  const f = { amount: await p.getByTestId("payback-amount").inputValue().catch(() => ""), ref: await p.getByTestId("payback-ref").inputValue().catch(() => ""), used: await p.getByTestId("payback-sms-used").count() };
  rec("H2 'Settle with Xena' opens the sheet with ₹220, the reference and the message already used", f.amount === "220" && f.ref === "612044559032" && f.used === 1, f);
  await p.getByTestId("payback-save").tap(); await p.waitForTimeout(900);
  const t = (await txnsOf(p)).find(x => x.isPersonPayback);
  rec("H3 saved once as a payback, not as an expense", t && t.paidToPersonId === "x" && !t.catId && (await txnsOf(p)).filter(x => x.type === "expense" && !x.paidByPersonId).length === 0, t && [t.paidToPersonId, t.amount]);
  await ctx.close();
}
// 4. two people owed the same amount: no guess
{
  const { ctx, p } = await open([], { people2: true });
  await bell(p);
  rec("H4 two people are owed ₹220: Arth does not guess, no hint is shown", (await p.getByTestId("sms-item").count()) === 1 && (await p.getByTestId("sms-settle-hint").count()) === 0, await p.getByTestId("sms-settle-hint").count());
  // 5. Accept -> More -> Pay someone back: the sheet asks whom, with the message already used
  await p.getByTestId("sms-accept").dispatchEvent("click"); await p.waitForTimeout(900);
  await p.getByTestId("type-more").tap(); await p.waitForTimeout(400);
  await p.getByTestId("type-pay_back").tap(); await p.waitForTimeout(800);
  const chips = await p.getByTestId("payback-modal").innerText().catch(() => "");
  rec("A1 More -> Pay someone back opens the Settle sheet, asks whom, with the bank message already used", /pay back/i.test(chips) && /Xena/.test(chips) && /Yash/.test(chips) && (await p.getByTestId("payback-sms-used").count()) === 1, chips.replace(/\s+/g, " ").slice(0, 200));
  await p.getByTestId("payback-modal").getByText("Xena", { exact: true }).first().tap(); await p.waitForTimeout(400);
  await p.getByTestId("payback-save").tap(); await p.waitForTimeout(900);
  const t = (await txnsOf(p)).find(x => x.isPersonPayback);
  rec("A2 saved as Xena's payback of ₹220 from the bank, carrying the message's reference", t && t.paidToPersonId === "x" && t.amount === 220 && t.fromAccId === "b1" && t.transactionRef === "612044559032", t && [t.paidToPersonId, t.amount, t.fromAccId, t.transactionRef]);
  await ctx.close();
}
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
