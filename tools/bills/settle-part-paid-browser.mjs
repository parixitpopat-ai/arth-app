// A PAID bill where a person owes a share and has paid part of it: the green "Settle" button must still show (and a fully paid share must not).
// SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5231);
const APP = "http://localhost:5231/";
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, timezoneId: "Asia/Kolkata" });
await ctx.clock.setFixedTime(new Date("2026-11-25T12:00:00+05:30"));
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "p2", name: "Partner" }, { id: "p3", name: "Friend" }]);
  const bill = (id, name, txnId, pid) => ({ id, name, merchant: name, amount: 4000, dueDate: "2026-11-20", billDate: "2026-11-10", status: "paid", paidDate: "2026-11-12", paidByTxnId: txnId, catId: "shopping", catIds: ["shopping"], splitPeople: { [pid]: { amount: 2000, mode: "owes" } }, createdDate: "2026-11-10" });
  const exp = (id, pid, settledAmt) => ({ id, type: "expense", desc: "Sofa", amount: 4000, date: "2026-11-12", accId: "bank1", catId: "shopping", catIds: ["shopping"], people: { [pid]: { amount: 2000, mode: "owes", settled: false, settledAmt, remainingAmt: 2000 - settledAmt } } });
  const pay = (id, forId, pid, amount) => ({ id, type: "settlement_in", amount, date: "2026-11-15", accId: "bank1", personId: pid, settlementLinks: [{ kind: "txn", id: forId, personId: pid, amount }] });
  set("arth_bills", [bill("b1", "Part paid sofa", "t1", "p2"), bill("b2", "Fully paid sofa", "t2", "p3")]);
  set("arth_txns", [exp("t1", "p2", 800), pay("s1", "t1", "p2", 800), exp("t2", "p3", 2000), pay("s2", "t2", "p3", 2000)]);
  set("arth_contributions", []); localStorage.setItem("arth_master_user_setup_complete", "true"); });
const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(String(e)));
const unlock = async () => { for (let i = 0; i < 3; i++) { if (await page.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await page.getByRole("button", { name: "1", exact: true }).click(); await page.waitForTimeout(100); } await page.waitForTimeout(500); } } };
try {
  await page.goto(APP); await page.waitForTimeout(1300); await unlock(); await page.waitForTimeout(700);
  await page.getByText(/^payments$/i).last().dispatchEvent("click"); await page.waitForTimeout(900);
  for (const name of [/all bills/i, /^paid$/i]) { const b = page.getByText(name).first(); if (await b.count()) { await b.dispatchEvent("click"); await page.waitForTimeout(500); } }
  const open = async id => { const r = page.getByTestId(`bill-row-${id}`); if (!(await r.count())) return false; await r.dispatchEvent("click"); await page.waitForTimeout(600); return true; };
  const visibleSettle = async () => (await page.getByRole("button", { name: /💰 Settle/ }).filter({ visible: true }).count());
  const o1 = await open("b1");
  rec("S1 the part-paid paid bill opens", o1, {});
  rec("S2 it still shows a visible Settle button for the balance", o1 && (await visibleSettle()) === 1, o1 ? await page.getByText(/Partly settled/).first().innerText().catch(() => "") : "");
  await page.reload(); await page.waitForTimeout(1200); await unlock(); await page.waitForTimeout(600);
  await page.getByText(/^payments$/i).last().dispatchEvent("click"); await page.waitForTimeout(900);
  for (const name of [/all bills/i, /^paid$/i]) { const b = page.getByText(name).first(); if (await b.count()) { await b.dispatchEvent("click"); await page.waitForTimeout(500); } }
  const o2 = await open("b2");
  rec("S3 the fully paid share shows no Settle button", o2 && (await visibleSettle()) === 0, {});
  rec("Z1 no page errors", errors.length === 0, errors);
} finally { await browser.close(); }
console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`);
process.exit(results.every(r => r.pass) ? 0 : 1);
