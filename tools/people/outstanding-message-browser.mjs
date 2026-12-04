// "You owe me" message from a person's page, and the group statement, when a PAID bill's share is still owed (its payment carries no split): the message and the
// statement list it, and the lines add up to the total. SYNTHETIC data (the amounts of the reported case), real app in Chromium. CHROMIUM check only.
// Run: node tools/people/outstanding-message-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4617, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 1400 }, timezoneId: "Asia/Kolkata" });
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const owes = (a, set = 0) => ({ amount: a, mode: "owes", settled: set >= a, settledAmt: set, remainingAmt: Math.max(0, a - set) });
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }, { id: "u1", name: "Sample UPI", type: "upi", handle: "sample@upi", linkedAccount: "b1" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "s", name: "Sachin" }]);
  set("arth_groups", [{ id: "soc", name: "Society", icon: "🏘️", color: "#0ea5e9", typeId: "other", type: "Other", members: ["s"], includeMe: false, manualLimit: 0, defaultIntent: "split", modules: [] }]);
  const ex = (id, desc, date, a) => ({ id, type: "expense", desc, merchant: desc, date, amount: a, accId: "b1", groupId: "soc", people: { s: owes(a) } });
  const pay = id => ({ id: "p" + id, type: "expense", desc: "Bill payment", date: "2026-08-01", amount: 3000, accId: "b1", paidBillId: id, isBillPayment: true });
  const bill = (id, name, a, due) => ({ id, name, amount: a * 2, billDate: due.slice(0, 7) + "-01", dueDate: due, status: "paid", paidByTxnId: "p" + id, groupId: "soc", splitPeople: { s: owes(a) } });
  set("arth_txns", [ex("t1", "Public Works Department (Goa)", "2026-11-23", 1180.8), ex("t2", "Goa Electricity Dept", "2026-08-10", 6322.4), ex("t3", "Public Works Department (Goa)", "2026-10-22", 982.6), ex("t4", "Public Works Department (Goa)", "2026-07-09", 838.4), pay("b1"), pay("b2"), pay("b3"), pay("b4")]);
  set("arth_bills", [bill("b1", "Public Works Department (Goa)", 858.4, "2026-08-02"), bill("b2", "Public Works Department (Goa)", 1065.6, "2026-09-16"), bill("b3", "Common Meter", 300.85, "2026-10-12"), bill("b4", "Common Meter", 351.97, "2026-11-13")]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); });
await ctx.addInitScript(() => { navigator.share = async d => { window.__shared = d.text; }; });
const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(String(e)));
const T = id => p.getByTestId(id);
const unlock = async () => { for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); } };
await p.goto(APP); await p.waitForTimeout(1300); await unlock(); await p.waitForTimeout(400);
// ---- the person's page: Request
await p.getByText(/^people$/i).last().dispatchEvent("click"); await p.waitForTimeout(900);
await p.getByText("Sachin", { exact: true }).first().dispatchEvent("click"); await p.waitForTimeout(900);
await p.getByText("FINANCIAL POSITION", { exact: true }).first().dispatchEvent("click").catch(() => {}); await p.waitForTimeout(500);
await p.getByRole("button", { name: "Request", exact: true }).first().scrollIntoViewIfNeeded().catch(() => {});
await p.getByRole("button", { name: "Request", exact: true }).first().dispatchEvent("click"); await p.waitForTimeout(600);
const msg = await p.evaluate(() => window.__shared || "");
const shares = [...msg.matchAll(/Your Share - ₹([\d,]+\.\d\d)/g)].map(m => Number(m[1].replace(/,/g, "")));
const total = Number((msg.match(/Total - ₹([\d,]+\.\d\d)/) || [])[1]?.replace(/,/g, ""));
rec("R1 the message says ₹11,901.02 against 8 items (the 4 expenses and the 4 paid bills still owed)", /total outstanding is ₹11,901\.02 against 8 items/.test(msg), msg.split("\n")[1]);
rec("R2 the listed shares add up to the total (₹11,901.02), nothing left over", shares.length === 8 && Math.round(shares.reduce((a, x) => a + x, 0) * 100) === Math.round(total * 100) && total === 11901.02, [shares.length, shares.reduce((a, x) => a + x, 0), total]);
rec("R3 the four bills (858.40, 1,065.60, 300.85, 351.97) are named in the message", ["858.40", "1,065.60", "300.85", "351.97"].every(x => msg.includes(x)), {});
// ---- the group statement
await p.goto(APP); await p.waitForTimeout(1300); await unlock(); await p.waitForTimeout(400);
await p.getByText(/^people$/i).last().dispatchEvent("click"); await p.waitForTimeout(800);
await p.getByText(/Groups/).first().dispatchEvent("click"); await p.waitForTimeout(600);
await p.getByText("Society", { exact: true }).first().dispatchEvent("click"); await p.waitForTimeout(800);
await T("group-statement").scrollIntoViewIfNeeded().catch(() => {}); await T("group-statement").dispatchEvent("click"); await p.waitForTimeout(800);
const gm = await T("fam-message").innerText();
const gtotal = Number(((gm.match(/PTD total - ₹([\d,.]+)/) || gm.match(/Sum - ₹([\d,.]+)/) || [])[1] || "").replace(/,/g, ""));
rec("S1 the group statement (only unpaid) reaches the same ₹11,901.02: the four paid bills' shares are in it", gtotal === 11901.02, gm.split("\n").slice(-6).join(" | "));
rec("S2 the four bills are listed, not called unpaid (they are paid; the share is what is owed)", /Common Meter/.test(gm) && /858\.40/.test(gm) && /1,065\.60/.test(gm) && !/not paid yet/.test(gm), gm);
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
