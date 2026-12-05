// Finding an investment: one searchable list (the fund's name leads; a ₹2,000 debit finds the ₹2,000 SIP), kind chips, and the folio page opening on what it is worth with
// the Units / NAV boxes behind "Update today's price". SYNTHETIC data, real app in Chromium (new navigation). Run: node tools/ui/invest-find-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4629, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 1400 } });
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v)); localStorage.setItem("arth_nav_v2", "1");
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []);
  set("arth_investments", [
    { id: "i1", type: "mf", name: "Axis Test Fund", folioNo: "12345", amount: 3000, currentValue: 42000, freq: "monthly", paymentAccId: "b1", startDate: "2023-06-05" },
    { id: "i2", type: "mf", name: "Parag Test Fund", folioNo: "67890", amount: 2000, currentValue: 25000, freq: "monthly", paymentAccId: "b1", startDate: "2023-08-05" },
    { id: "i3", type: "fd", name: "FD Test Bank", folioNo: "FD-1122", amount: 100000, currentValue: 108000, freq: "", paymentAccId: "b1", startDate: "2025-01-10" },
    { id: "i4", type: "ppf", name: "PPF SBI Test", folioNo: "PPF-8899", amount: 5000, currentValue: 60000, freq: "monthly", paymentAccId: "b1", startDate: "2024-04-01" }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(String(e)));
const T = id => p.getByTestId(id);
const unlock = async () => { for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); } };
await p.goto(APP); await p.waitForTimeout(1300); await unlock();
await T("nav-money").click(); await p.waitForTimeout(500); await T("section-invest").click(); await p.waitForTimeout(500); await unlock(); await p.waitForTimeout(600);
const rows = async () => (await T("invest-row").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
const all = await rows();
rec("IF1 one list of all four holdings, no 'Types' step to open first", all.length === 4 && (await p.getByText("← Types").count()) === 0, all);
rec("IF2 the fund's name leads; folio / account number and the SIP are the small line", /^Axis Test Fund Folio 12345 · SIP ₹3,000 a month/.test(all[0]) && /FD Test Bank Account FD-1122/.test(all.join("|")) && /PPF SBI Test Account PPF-8899 · ₹5,000 a month/.test(all.join("|")), all.slice(0, 3));
await T("invest-search").fill("2000"); await p.waitForTimeout(400);
const byAmount = await rows();
rec("IF3 typing the amount 2000 finds the ₹2,000 SIP (Parag) and nothing else", byAmount.length === 1 && /Parag Test Fund/.test(byAmount[0]), byAmount);
await T("invest-search").fill("12345"); await p.waitForTimeout(300);
rec("IF4 a folio number finds its fund", (await rows()).length === 1 && /Axis Test Fund/.test((await rows())[0]), await rows());
await T("invest-search").fill("ppf"); await p.waitForTimeout(300);
rec("IF5 a name or kind finds it too", (await rows()).length === 1 && /PPF SBI Test/.test((await rows())[0]), await rows());
await T("invest-search").fill("test parag"); await p.waitForTimeout(300);
rec("IF5b several words of the name, in any order, find it", (await rows()).length === 1 && /Parag Test Fund/.test((await rows())[0]), await rows());
await T("invest-search").fill("zzzz"); await p.waitForTimeout(300);
rec("IF6 nothing matching says so", (await T("invest-none").count()) === 1 && (await rows()).length === 0, {});
await T("invest-search").fill(""); await p.waitForTimeout(300);
await T("invest-kind-fd").click(); await p.waitForTimeout(300);
rec("IF7 a kind chip narrows the list to that kind", (await rows()).length === 1 && /FD Test Bank/.test((await rows())[0]), await rows());
await T("invest-kind-all").click(); await p.waitForTimeout(300);
await T("invest-search").fill("2000"); await p.waitForTimeout(300);
await T("invest-row").first().click(); await p.waitForTimeout(700);
const sub = await T("folio-subline").innerText();
const heading = (await p.locator("body").innerText()).replace(/\s+/g, " ");
rec("IF8 the folio page is headed by the fund's name, with the folio number as the small line", /Parag Test Fund/.test(heading) && /Folio 67890/.test(sub), sub);
rec("IF9 it opens on what it is worth and its entries; the Units / NAV boxes are tucked behind 'Update today's price'", (await T("holding-price-summary").count()) === 1 && !(await T("holding-price").isVisible().catch(() => false)), {});
await T("holding-price-summary").click(); await p.waitForTimeout(400);
rec("IF10 tapping that row opens them", await T("holding-price").isVisible().catch(() => false), {});
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
