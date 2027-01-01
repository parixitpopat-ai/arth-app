// The Oyo case: one hotel expense of ₹10,276 with stay dates, paid from two accounts (IDFC ₹7,194 + Coral card ₹3,082), and a group that owes half (₹5,138).
// Saved as ONE expense: paymentLines for both accounts, the stay dates, the group share; each account is reduced by what it paid; December counts ₹10,276.
// SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5290);
const APP = "http://localhost:5290/";
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 1500 }, timezoneId: "Asia/Kolkata" });
await ctx.clock.setFixedTime(new Date("2026-12-25T12:00:00+05:30"));
await ctx.addInitScript(() => { if (localStorage.getItem("__i")) return; localStorage.setItem("__i", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "idfc", name: "IDFC Bank", type: "bank", openingBalance: 100000, openingBalanceDate: "2025-01-01", last4: "1111" }, { id: "coral", name: "Coral RuPay 8004", type: "cc", last4: "8004", creditLimit: 100000, statementDay: 5, dueDay: 25 }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "x", name: "Nidhi" }]);
  set("arth_groups", [{ id: "g1", name: "Mysore Blr group", icon: "👥", color: "#0ea5e9", typeId: "other", type: "Other", members: ["x"], includeMe: true, manualLimit: 0, defaultIntent: "split", modules: [] }]);
  set("arth_txns", []); set("arth_bills", []); localStorage.setItem("arth_nav_v2", "1"); localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
await p.goto(APP); await p.waitForTimeout(1300);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
const body = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
await p.getByText("+", { exact: true }).first().click(); await p.waitForTimeout(700);
await p.getByPlaceholder("0", { exact: true }).fill("10276");
await p.getByPlaceholder("e.g. Petrol, Swiggy, Netflix").fill("Oyo Room");
await p.getByText(/More options/).first().click(); await p.waitForTimeout(900);
await p.getByRole("button", { name: /None/ }).first().click(); await p.waitForTimeout(500);
await p.getByText("✈️ Travel").last().click(); await p.getByRole("button", { name: "Done" }).click(); await p.waitForTimeout(500);
await p.getByRole("button", { name: "Hotels", exact: true }).click(); await p.waitForTimeout(300);
await p.getByTestId("stay-in").fill("2026-12-25"); await p.getByTestId("stay-out").fill("2026-12-26"); await p.waitForTimeout(200);
// paid from two accounts
await p.getByText(/^Details/).first().click().catch(() => {}); await p.waitForTimeout(400);
await p.getByTestId("pay-parts-on").click(); await p.waitForTimeout(300);
const accs = p.getByTestId("pay-part-acc"), amts = p.getByTestId("pay-part-amt");
await accs.nth(0).selectOption("coral"); await amts.nth(0).fill("3082");
await accs.nth(1).selectOption("idfc"); await amts.nth(1).fill("7194"); await p.waitForTimeout(300);
rec("P1 the two payments add up: nothing left to place", !/still has to be placed/.test(await body()), (await body()).match(/.{0,40}still has to be placed.{0,20}/)?.[0]);
// group owes half
await p.getByText("+ Add person or group").click(); await p.getByPlaceholder("Search person or group...").fill("Mysore"); await p.waitForTimeout(300);
await p.getByRole("button", { name: /Mysore/ }).first().click(); await p.waitForTimeout(400);
await p.locator('button[title="Collect"]').first().click(); await p.waitForTimeout(200);
await p.getByTestId("alloc-amount").fill("5138"); await p.waitForTimeout(300);
if (process.env.SHOT) { await p.getByTestId("pay-part-add").scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(150); await p.screenshot({ path: process.env.SHOT }); }
await p.getByRole("button", { name: /^Add ✓/ }).click(); await p.waitForTimeout(1800);
const txns = await p.evaluate(() => JSON.parse(localStorage.getItem("arth_txns") || "[]"));
const t = txns.find(x => x.desc === "Oyo Room" || x.merchant === "Oyo Room");
rec("P2 saved as ONE expense of ₹10,276 with the stay dates and no balance", t && txns.length === 1 && t.amount === 10276 && t.stay?.checkIn === "2026-12-25" && !t.balanceDue, t && { n: txns.length, amount: t.amount, stay: t.stay, bal: t.balanceDue });
rec("P3 it records both payments: ₹3,082 from the card and ₹7,194 from IDFC", t && Array.isArray(t.paymentLines) && t.paymentLines.length === 2 && t.paymentLines.some(l => l.accId === "coral" && l.amount === 3082) && t.paymentLines.some(l => l.accId === "idfc" && l.amount === 7194), t && t.paymentLines);
const al = t && (t.allocations || []).find(a => a.targetId === "g1");
rec("P4 the group owes ₹5,138", Boolean(al) && al.amount === 5138 && al.mode === "owes", al && { amount: al.amount, mode: al.mode });
const h = await body();
rec("P5 December counts only your half, ₹5,138 (the group owes the other half)", /LEFT IN BUDGET · DECEMBER ₹44,862 Spent ₹5,138/.test(h), h.match(/LEFT IN BUDGET.{0,80}/)?.[0]);
await p.getByTestId("nav-money").click(); await p.waitForTimeout(1200);
await p.getByText(/^Accounts/).first().click(); await p.waitForTimeout(700);
for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click().catch(() => {}); await p.waitForTimeout(100); } await p.waitForTimeout(900);
const acc = await body();
await p.getByText(/^Cards/).first().click(); await p.waitForTimeout(900);
for (let k = 0; k < 4; k++) { if (await p.getByRole("button", { name: "1", exact: true }).count()) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } } await p.waitForTimeout(900);
const cards = await body()
rec("P6 IDFC is down by ₹7,194 to ₹92,806", /IDFC Bank[^₹]{0,40}₹92,806/.test(acc), acc.match(/IDFC Bank.{0,60}/)?.[0]);
rec("P7 the card is charged ₹3,082 only (unbilled)", /Coral RuPay 8004[^]{0,200}₹3,082/.test(cards) && !/₹10,276/.test(cards.slice(cards.indexOf("Coral RuPay 8004"), cards.indexOf("Coral RuPay 8004") + 200)), cards.match(/Coral RuPay 8004.{0,140}/)?.[0]);
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 3));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
