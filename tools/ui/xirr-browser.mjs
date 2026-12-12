// Investments: a holding with dated entries and a known value shows its yearly return (labelled an estimate); a SIP whose units are not known shows none.
// SYNTHETIC data, real app in Chromium, "today" pinned. Run: node tools/ui/xirr-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4620, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 1400 } });
await ctx.clock.setFixedTime(new Date("2026-07-02T10:00:00+05:30"));
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v)); localStorage.setItem("arth_nav_v2", "1");
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []);
  set("arth_investments", [
    { id: "i1", type: "mf", name: "Index Test Fund", folioNo: "12345", amount: 10000, freq: "", paymentAccId: "b1", startDate: "2026-01-01" },
    { id: "i2", type: "mf", name: "Index Test Fund", folioNo: "12345", amount: 10000, freq: "", paymentAccId: "b1", startDate: "2026-02-01" },
    { id: "i3", type: "mf", name: "Index Test Fund", folioNo: "12345", amount: 10000, freq: "", paymentAccId: "b1", startDate: "2026-03-01" },
    { id: "i4", type: "mf", name: "SIP Test Fund", folioNo: "67890", amount: 2000, freq: "monthly", paymentAccId: "b1", startDate: "2025-06-05", lastNav: 20 }]);
  set("arth_holding_values", { "mf|folio|12345": { units: 3000, price: 10.6, priceDate: "2026-07-01" }, "mf|folio|67890": { price: 22, priceDate: "2026-07-01" } });   // the SIP has a price but its units are only worked out from one instalment
  localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
const T = id => p.getByTestId(id);
const unlock = async () => { for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); } };
await p.goto(APP); await p.waitForTimeout(1300); await unlock();
await T("nav-money").click(); await p.waitForTimeout(500); await T("section-invest").click(); await p.waitForTimeout(500); await unlock(); await p.waitForTimeout(600);
const rows = await T("invest-row").allInnerTexts(); console.log("  rows:", rows.map(r => r.replace(/\s+/g, " ")));
const idx = rows.findIndex(r => /Index Test Fund/.test(r)), sip = rows.findIndex(r => /SIP Test Fund/.test(r));
const x = T("folio-xirr");
rec("X1 the Index fund row shows 15.1% a year, marked an estimate, and it is on screen", (await x.count()) === 1 && /15\.1% a year · estimate ›$/.test((await x.first().innerText()).trim()) && await x.first().isVisible(), (await x.allInnerTexts()));
await x.first().click(); await p.waitForTimeout(400);
const note = p.getByTestId("return-note");
const noteText = (await note.count()) ? (await note.innerText()).replace(/\s+/g, " ") : "";
rec("X3 tapping the return opens 'How this is worked out' with the dates and amounts, plain gain 6.0% and 15.1% a year, visible", (await note.count()) === 1 && await note.isVisible() && /put in/.test(noteText) && /31,800/.test(noteText) && /6\.0%/.test(noteText) && /15\.1% a year/.test(noteText) && /Price used: as of/.test(noteText), noteText.slice(0, 260));
await p.getByRole("button", { name: "Close" }).click(); await p.waitForTimeout(300);
const sum = p.getByTestId("invest-summary");
rec("X4 the top of the list shows the portfolio return (15.1%, one holding, the SIP left out) and where the money sits", (await sum.count()) === 1 && await sum.isVisible() && /15\.1% a year/.test(await sum.innerText()) && /1 holding, 1 left out/.test(await sum.innerText()) && (await p.getByTestId("invest-alloc").count()) >= 1, (await sum.innerText()).replace(/\s+/g, " ").slice(0, 200));
rec("X5 the SIP row says why it has no yearly return", /No yearly return: needs the units you hold/.test(await p.getByTestId("folio-xirr-why").first().innerText()), await p.getByTestId("folio-xirr-why").allInnerTexts());
rec("T1 with no targets set the summary offers 'Set targets' and shows no gap", (await p.getByTestId("invest-targets-edit").count()) === 1 && /Set targets/.test(await p.getByTestId("invest-targets-edit").innerText()) && (await p.getByTestId("invest-alloc-gap").count()) === 0, {});
await p.getByTestId("invest-targets-edit").click(); await p.waitForTimeout(300);
await p.getByTestId("invest-target-Mutual Funds").fill("60"); await p.getByTestId("invest-target-Gold").fill("10");
const formText = (await p.getByTestId("invest-targets-form").innerText()).replace(/\s+/g, " ");
rec("T2 the form lists every kind, says the total (70%), and that mutual funds are one kind", /Targets add up to 70%/.test(formText) && /Mutual Funds/.test(formText) && /one kind/.test(formText) && await p.getByTestId("invest-targets-form").isVisible(), formText.slice(0, 200));
await p.getByTestId("invest-targets-save").click(); await p.waitForTimeout(400);
const gaps = (await p.getByTestId("invest-alloc-gap").allInnerTexts()).map(x => x.trim());
rec("T3 saved: Mutual Funds (100% of the money) is 40 points above its 60% target, and Gold (a target but none held) is 10 points below", gaps.includes("40 points above your 60% target") && gaps.includes("10 points below your 10% target"), gaps);
rec("T4 the targets are kept on the phone", JSON.stringify(await p.evaluate(() => JSON.parse(localStorage.getItem("arth_invest_targets")))) === JSON.stringify({ "Mutual Funds": 60, Gold: 10 }), await p.evaluate(() => localStorage.getItem("arth_invest_targets")));
rec("X2 the SIP whose units are not known shows no return", idx >= 0 && sip >= 0 && !/a year/.test(rows[sip]), rows[sip]);
rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
