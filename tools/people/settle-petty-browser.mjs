// A person holds petty cash that covers what you owe them: the red Settle is still there, settling pays in money and leaves their petty cash alone. SYNTHETIC data, real app in Chromium, real touch taps. Run: node tools/people/settle-petty-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4607, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const day = n => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(d => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }, { id: "c1", name: "Test Cash", type: "cash", openingBalance: 1000, openingBalanceDate: "2026-01-01" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "x", name: "Xena", emoji: "🙂" }]);
  set("arth_txns", [
    { id: "pc1", type: "transfer", desc: "Petty cash - Xena", merchant: "Xena", amount: 5000, date: d, fromAccId: "b1", toAccId: null, accId: null, isPettyCash: true, pettyCashPersonId: "x", trackingMode: "none", people: {}, catIds: [] },
    { id: "e1", type: "expense", desc: "Goods for Xena", amount: 280, date: d, accId: "b1", catId: "shopping", catIds: ["shopping"], trackingMode: "split", people: { x: { amount: 280, mode: "owes", settled: true, remainingAmt: 0, settledAmt: 280 } } },
    { id: "s1", type: "settlement_in", desc: "Xena paid", amount: 500, appliedAmount: 280, extraAmount: 220, date: d, accId: "c1", fromPersonId: "x", settlementLinks: [{ kind: "txn", id: "e1", personId: "x", amount: 280 }] }]);
  set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); }, day(-1));
const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(String(e)));
const body = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const txns = () => p.evaluate(() => JSON.parse(localStorage.getItem("arth_txns") || "[]"));
await p.goto(APP); await p.waitForTimeout(1300);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
await p.getByText(/^people$/i).last().tap(); await p.waitForTimeout(900);
await p.getByText(/^\S*\s*Xena$/).first().tap(); await p.waitForTimeout(1000);
await p.getByText("FINANCIAL POSITION", { exact: true }).first().tap().catch(() => {}); await p.waitForTimeout(700);
const btn = p.getByTestId("person-payback");
rec("SP1 petty cash covers the ₹220, yet the red Settle is shown", (await btn.count()) === 1, await btn.count());
rec("SP2 the profile says ₹220 of the petty cash is used on it", /₹5,000; ₹220 used/.test(await body()), (await body()).match(/Petty cash given[^.]{0,80}/)?.[0]);
await btn.scrollIntoViewIfNeeded(); await btn.tap(); await p.waitForTimeout(800);
const amount = await p.getByTestId("payback-amount").inputValue().catch(() => "");
const note = await p.getByTestId("payback-petty-note").innerText().catch(() => "");
rec("SP3 the Settle sheet opens with ₹220 filled in and says she holds ₹5,000 of your petty cash", amount === "220" && /holds ₹5,000/.test(note), [amount, note]);
await p.getByTestId("payback-save").tap(); await p.waitForTimeout(1000);
const t = (await txns()).find(x => x.type === "transfer" && !x.isPettyCash);
rec("SP4 settling takes ₹220 from the bank, with no destination", t && t.amount === 220 && t.fromAccId === "b1" && !t.toAccId, t && [t.amount, t.fromAccId]);
rec("SP5 the Settle button is gone: nothing is owed any more", (await p.getByTestId("person-payback").count()) === 0, await p.getByTestId("person-payback").count());
rec("SP6 her petty cash is left alone: ₹0 of it used, not 'they owe you ₹220'", /₹5,000; ₹0 used/.test(await body()) && !/Owes you ₹220/i.test(await body()), (await body()).match(/Petty cash given[^.]{0,80}/)?.[0]);
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
