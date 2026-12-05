// Add investment: a PPF or a Fixed Deposit has an Account no. box with the list of the ones you already track (like Folio No. for a mutual fund); picking one fills the form.
// SYNTHETIC data, real app in Chromium. Run: node tools/ui/invest-account-no-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4625, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 1500 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []);
  set("arth_investments", [
    { id: "i1", type: "ppf", name: "PPF SBI Test", folioNo: "PPF-778899", amount: 5000, currentValue: 5000, freq: "monthly", paymentAccId: "b1", startDate: "2024-04-01" },
    { id: "i2", type: "fd", name: "FD Test Bank", folioNo: "FD-1122", amount: 100000, currentValue: 100000, freq: "", paymentAccId: "b1", startDate: "2025-01-10" },
    { id: "i3", type: "mf", name: "Axis Test Fund", folioNo: "12345", amount: 3000, currentValue: 3000, freq: "monthly", paymentAccId: "b1", startDate: "2023-06-05" }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(String(e)));
const T = id => p.getByTestId(id);
const txns = () => p.evaluate(() => JSON.parse(localStorage.getItem("arth_txns") || "[]"));
await p.goto(APP); await p.waitForTimeout(1300);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
const openForm = async () => { await p.goto(APP); await p.evaluate(() => localStorage.removeItem("arth_txn_draft")); await p.goto(APP); await p.waitForTimeout(1200);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
  await p.getByRole("button", { name: "+", exact: true }).first().click(); await p.waitForTimeout(900);
  await p.getByText(/Investment$/).first().dispatchEvent("click"); await p.waitForTimeout(900); };
await openForm();
const chip = async name => { await p.getByRole("button", { name: new RegExp(name) }).last().dispatchEvent("click"); await p.waitForTimeout(500); };
const labelText = () => p.evaluate(() => [...document.querySelectorAll("span")].map(e => e.innerText.trim().toLowerCase()).filter(t => /^(folio no\.|account no\.)$/.test(t)));
await chip("PPF");
rec("F1 PPF has an Account no. box (and no Folio No.)", (await T("invest-folio").count()) === 1 && (await labelText()).join() === "account no.", await labelText());
await T("invest-folio").focus(); await p.waitForTimeout(400);
const opts = await T("invest-folio-option").allInnerTexts();
rec("F2 the list shows only your PPF (not the Fixed Deposit or the mutual fund)", opts.length === 1 && /PPF SBI Test/.test(opts[0]), opts.map(o => o.replace(/\s+/g, " ")));
await T("invest-folio-option").first().dispatchEvent("click"); await p.waitForTimeout(600);
const folio = await T("invest-folio").inputValue();
const body = (await p.locator("body").innerText()).replace(/\s+/g, " ");
const amt = await p.locator("input").evaluateAll(els => els.map(e => e.value).filter(v => v === "5000" || v === "5000.00"));
rec("F3 picking it fills the account no. (PPF-778899), the amount (5000), the frequency and the paying account", folio === "PPF-778899" && amt.length >= 1 && /Monthly/.test(body), { folio, amt });
await openForm(); await chip("Fixed Deposit");
await T("invest-folio").focus(); await p.waitForTimeout(400);
const fdOpts = await T("invest-folio-option").allInnerTexts();
rec("F4 Fixed Deposit has the same box, listing only Deposits", (await labelText()).join() === "account no." && fdOpts.length === 1 && /FD Test Bank/.test(fdOpts[0]), fdOpts.map(o => o.replace(/\s+/g, " ")));
await openForm(); await chip("Mutual Funds");
await T("invest-folio").focus(); await p.waitForTimeout(400);
const mfOpts = await T("invest-folio-option").allInnerTexts();
rec("F5 a mutual fund still says Folio No. and lists its funds", (await labelText()).join() === "folio no." && mfOpts.length === 1 && /Axis Test Fund/.test(mfOpts[0]), [await labelText(), mfOpts]);
await chip("Gold");
rec("F6 Gold has no such box", (await T("invest-folio").count()) === 0, {});
await openForm(); await chip("PPF");
await T("invest-folio").fill("PPF-778899"); await p.waitForTimeout(600);
await p.getByRole("button", { name: /^Add\b/ }).last().dispatchEvent("click"); await p.waitForTimeout(900);
const t = (await txns()).find(x => x.type === "investment");
rec("F7 saved as a PPF deposit carrying its account no. (so deposits group together)", t && t.investType === "ppf" && t.investFolio === "PPF-778899", t && [t.investType, t.investFolio, t.amount]);
// ---- a PPF saved BEFORE the account number existed: its name must not be taken for a number; typing it once remembers it
{
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 1500 } });
  await ctx2.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_bills", []);
    set("arth_txns", [{ id: "t1", type: "investment", desc: "PPF Old Account", merchant: "PPF Old Account", date: "2025-04-05", amount: 5000, accId: "b1", investType: "ppf", investFreq: "monthly", investStartDate: "2024-04-01", linkedInvestmentId: "i9", createdAt: 1 }]);
    set("arth_investments", [{ id: "i9", type: "ppf", name: "PPF Old Account", amount: 5000, currentValue: 5000, freq: "monthly", paymentAccId: "b1", startDate: "2024-04-01", linkedTxnId: "t1" }]);
    localStorage.setItem("arth_master_user_setup_complete", "true"); });
  const q = await ctx2.newPage();
  const Q = id => q.getByTestId(id);
  const openQ = async () => { await q.goto(APP); await q.evaluate(() => localStorage.removeItem("arth_txn_draft")); await q.goto(APP); await q.waitForTimeout(1200);
    for (let i = 0; i < 2; i++) if (await q.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await q.getByRole("button", { name: "1", exact: true }).click(); await q.waitForTimeout(100); } await q.waitForTimeout(500); }
    await q.getByRole("button", { name: "+", exact: true }).first().click(); await q.waitForTimeout(900); await q.getByText(/Investment$/).first().dispatchEvent("click"); await q.waitForTimeout(900);
    await q.getByRole("button", { name: /PPF/ }).last().dispatchEvent("click"); await q.waitForTimeout(500); };
  await openQ();
  await Q("invest-folio").focus(); await q.waitForTimeout(400);
  await Q("invest-folio-option").first().dispatchEvent("click"); await q.waitForTimeout(600);
  const picked = await Q("invest-folio").inputValue();
  rec("F8 picking an existing PPF that has no number saved leaves the Account no. EMPTY (its name is not an account number) and says to type it once", picked === "" && /Type your account number once/.test(await q.locator("body").innerText()), picked);
  await Q("invest-folio").fill("PPF-5566"); await q.waitForTimeout(300);
  await q.getByRole("button", { name: /^Add\b/ }).last().dispatchEvent("click"); await q.waitForTimeout(900);
  const st = await q.evaluate(() => ({ inv: JSON.parse(localStorage.getItem("arth_investments") || "[]"), tx: JSON.parse(localStorage.getItem("arth_txns") || "[]") }));
  rec("F9 the number is remembered on the earlier entry too, so it stays ONE holding", st.inv.find(x => x.id === "i9")?.folioNo === "PPF-5566" && st.tx.find(x => x.id === "t1")?.investFolio === "PPF-5566" && st.tx.filter(x => x.type === "investment" && x.investFolio === "PPF-5566").length === 2, [st.inv.map(x => x.folioNo), st.tx.map(x => x.investFolio)]);
  await openQ();
  await Q("invest-folio").focus(); await q.waitForTimeout(400);
  await Q("invest-folio-option").first().dispatchEvent("click"); await q.waitForTimeout(600);
  rec("F10 next time the account number comes by itself", (await Q("invest-folio").inputValue()) === "PPF-5566", await Q("invest-folio").inputValue());
  await ctx2.close();
}
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
