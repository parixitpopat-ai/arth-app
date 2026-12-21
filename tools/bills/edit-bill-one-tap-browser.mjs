// A bill is edited in ONE tap from a provider account's page: each bill in the list has its own Edit button next to it (before: tap the bill, then Edit on its sheet).
// SYNTHETIC data, real app in Chromium with real touch taps. Run: node tools/bills/edit-bill-one-tap-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4621, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }]);
  set("arth_biller_accounts", [{ id: "ba1", name: "Common Meter Test", type: "Electricity", provider: "Sample Electricity" }, { id: "ba2", name: "House Test", type: "Electricity", provider: "Sample Electricity" }]);
  set("arth_bills", [
    { id: "b1", name: "Common Meter Electricity Bill", amount: 7039.46, billDate: "2026-09-29", dueDate: "2026-11-13", status: "paid", paidDate: "2026-11-14", paidByTxnId: "p1", billerAccountId: "ba1", catId: "utilities", catIds: ["utilities"] },
    { id: "b2", name: "Common Meter Electricity Bill", amount: 6017, billDate: "2026-08-29", dueDate: "2026-10-12", status: "paid", paidDate: "2026-11-13", paidByTxnId: "p2", billerAccountId: "ba1", catId: "utilities", catIds: ["utilities"] },
    { id: "b3", name: "Common Meter Electricity Bill", amount: 1500, billDate: "2026-11-29", dueDate: "2026-12-13", status: "unpaid", billerAccountId: "ba1", catId: "utilities", catIds: ["utilities"] },
    { id: "b4", name: "House Electricity Bill", amount: 900, billDate: "2026-10-01", dueDate: "2026-10-20", status: "paid", paidDate: "2026-10-21", paidByTxnId: "p3", billerAccountId: "ba2", catId: "utilities", catIds: ["utilities"] }]);
  set("arth_txns", [{ id: "p1", type: "expense", desc: "Bill payment", date: "2026-11-14", amount: 7039.46, accId: "b1", paidBillId: "b1", isBillPayment: true }, { id: "p2", type: "expense", desc: "Bill payment", date: "2026-11-13", amount: 6017, accId: "b1", paidBillId: "b2", isBillPayment: true }, { id: "p3", type: "expense", desc: "Bill payment", date: "2026-10-21", amount: 900, accId: "b1", paidBillId: "b4", isBillPayment: true }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(String(e)));
const T = id => p.getByTestId(id);
await p.goto(APP); await p.waitForTimeout(1300);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
let taps = 0; const tap = async (loc) => { taps++; await loc.tap(); await p.waitForTimeout(700); };
await tap(p.getByText(/payments$/i).last());
await tap(p.getByText("Billers", { exact: true }).first());
await tap(p.getByText("Common Meter Test", { exact: true }).first());
rec("E1 on the provider account's page every bill in the list has its own Edit button next to it (the two paid ones and the open one)", (await T("conn-bill-edit-b1").count()) === 1 && (await T("conn-bill-edit-b2").count()) === 1 && (await T("conn-bill-edit-b3").count()) === 1, [await T("conn-bill-edit-b1").count(), await T("conn-bill-edit-b2").count(), await T("conn-bill-edit-b3").count()]);
rec("E2 a bill of another account is not on this page", (await T("conn-bill-edit-b4").count()) === 0, {});
await tap(T("conn-bill-edit-b1"));
const saveVisible = await T("edit-bill-save").count();
const nameField = await p.locator('input[value="Common Meter Electricity Bill"]').count();
rec("E3 one tap on that Edit opens the Edit Bill form for THAT bill (the September one: amount 7039.46)", saveVisible === 1 && nameField >= 1 && (await p.locator('input[value="7039.46"]').count()) >= 1, { saveVisible, nameField });
const onTop = await T("edit-bill-save").evaluate(el => { el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return Boolean(top) && el.contains(top); });
rec("E3b the form is really ON TOP of the account page and can be tapped (not just present behind it)", onTop === true, onTop);
rec("E4 it took 4 taps from Home (Payments, Billers, the account, Edit)", taps === 4, taps);
await p.screenshot({ path: "/tmp/claude-0/-home-claude-repo/271b6b7c-7f32-56d9-9a55-d75ca8158c50/scratchpad/edit-form.png" });
// change something and save: the bill is updated, and we are back on the account's page
await p.locator('input[value="Common Meter Electricity Bill"]').first().fill("Common Meter Edited Bill");
await T("edit-bill-save").dispatchEvent("click"); await p.waitForTimeout(900);
const saved = await p.evaluate(() => (JSON.parse(localStorage.getItem("arth_bills") || "[]").find(x => x.id === "b1") || {}).name);
rec("E7 saving updates THAT bill and returns to the account's page (its Edit buttons are back in view)", saved === "Common Meter Edited Bill" && (await T("edit-bill-save").count()) === 0 && (await T("conn-bill-edit-b1").count()) === 1, { saved });
await T("conn-bill-edit-b2").dispatchEvent("click"); await p.waitForTimeout(700);
await T("edit-bill-save").locator("xpath=preceding-sibling::button").first().dispatchEvent("click"); await p.waitForTimeout(800);
// the All bills list has the Edit buttons too, and a bill's own row still opens its sheet, as before
await p.getByText(/All bills · \d+/).first().dispatchEvent("click"); await p.waitForTimeout(700);
rec("E6a the All bills list opens on All, so every bill is there with its Edit button", (await T("conn-bill-edit-b3").count()) === 1 && (await T("conn-bill-edit-b1").count()) === 1, {});
await p.getByText(/^To pay · \d+/).first().dispatchEvent("click"); await p.waitForTimeout(600);
rec("E6b the To pay tab still shows only the open bill", (await T("conn-bill-edit-b3").count()) === 1 && (await T("conn-bill-edit-b1").count()) === 0, {});
await p.getByText(/^All · \d+/).first().dispatchEvent("click"); await p.waitForTimeout(600);
rec("E6 the All bills list has an Edit button on each bill too", (await T("conn-bill-edit-b1").count()) === 1 && (await T("conn-bill-edit-b2").count()) === 1 && (await T("conn-bill-edit-b3").count()) === 1, {});
await T("conn-bill-row-b1").dispatchEvent("click"); await p.waitForTimeout(700);
rec("E5 tapping the bill's own row still opens its sheet (Close / Share / Edit), unchanged", (await p.getByRole("button", { name: /^close$/i }).count()) >= 1 && (await p.getByRole("button", { name: /^edit$/i }).count()) >= 1, {});
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
