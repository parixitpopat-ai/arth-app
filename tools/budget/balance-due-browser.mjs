// A hotel paid in two parts: ₹3,000 now and ₹7,000 on arrival. The expense holds what was paid; the budget counts the full ₹10,000 by the stay dates; Money required shows the
// balance as an expected payment (not a bill) until it is recorded; recording it creates the second expense. SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5281);
const APP = "http://localhost:5281/";
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
async function open(today, txns = []) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 1400 }, timezoneId: "Asia/Kolkata" });
  await ctx.clock.setFixedTime(new Date(today + "T12:00:00+05:30"));
  await ctx.addInitScript(([tx]) => { if (localStorage.getItem("__i")) return; localStorage.setItem("__i", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
    set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "nid", name: "Nidhi" }]); set("arth_txns", tx); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); }, [txns]);
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1300);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
  return { ctx, p };
}
const body = async p => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const txnsOf = p => p.evaluate(() => JSON.parse(localStorage.getItem("arth_txns") || "[]"));

// A: add the expense with the balance
let saved;
{ const { ctx, p } = await open("2026-12-22");
  await p.getByText("+", { exact: true }).first().click(); await p.waitForTimeout(700);
  await p.getByPlaceholder("0", { exact: true }).fill("3000");
  await p.getByPlaceholder("e.g. Petrol, Swiggy, Netflix").fill("Taj Goa");
  await p.getByText(/More options/).first().click(); await p.waitForTimeout(900);
  await p.getByRole("button", { name: /None/ }).first().click(); await p.waitForTimeout(500);
  await p.getByText("✈️ Travel").last().click(); await p.getByRole("button", { name: "Done" }).click(); await p.waitForTimeout(500);
  await p.getByRole("button", { name: "Hotels", exact: true }).click(); await p.waitForTimeout(300);
  rec("A0 before any dates, the two-parts option is not offered", (await p.getByTestId("two-parts").count()) === 0, {});
  await p.getByTestId("stay-in").fill("2027-03-14"); await p.getByTestId("stay-out").fill("2027-03-17"); await p.waitForTimeout(300);
  await p.getByTestId("two-parts-open").click(); await p.waitForTimeout(200);
  await p.getByTestId("balance-amount").fill("7000"); await p.waitForTimeout(300);
  const total = await p.getByTestId("balance-total").innerText();
  const prev = (await p.getByTestId("travel-preview").innerText()).replace(/\s+/g, " ");
  rec("A1 'Total price ₹10,000: ₹3,000 now + ₹7,000 on 2027-03-14' and the due date defaults to check-in", /Total price ₹10,000: ₹3,000 now \+ ₹7,000 on 2027-03-14/.test(total) && (await p.getByTestId("balance-date").inputValue()) === "2027-03-14", total);
  rec("A1b the nightly rate uses the whole price: 3 nights · ₹3,333.33 a night", /3 nights · ₹3,333\.33 a night/.test(await p.getByTestId("stay-nights").innerText()), await p.getByTestId("stay-nights").innerText());
  rec("A2 the preview counts the whole ₹10,000 in March and ₹0 in December", /December \(paid\) ₹0/.test(prev) && /March( 2027)? ₹10,000/.test(prev), prev);
  if (process.env.SHOT) { await p.getByTestId("two-parts").scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -160)); await p.waitForTimeout(150); await p.screenshot({ path: process.env.SHOT }); }
  await p.getByRole("button", { name: /^Add ✓/ }).click(); await p.waitForTimeout(1500);
  saved = (await txnsOf(p))[0];
  rec("A3 saved: the expense is the ₹3,000 paid, with the stay dates and balanceDue ₹7,000 on 14 Mar", saved && saved.amount === 3000 && saved.stay?.checkIn === "2027-03-14" && saved.balanceDue?.amount === 7000 && saved.balanceDue?.dueDate === "2027-03-14", saved && { amount: saved.amount, stay: saved.stay, balanceDue: saved.balanceDue });
  const h = await body(p);
  rec("A4 in December Home is not charged: ₹50,000 left", /LEFT IN BUDGET · DECEMBER ₹50,000/.test(h), h.match(/LEFT IN BUDGET.{0,90}/)?.[0]);
  await ctx.close(); }

// B: on 12 March, the balance is open
{ const { ctx, p } = await open("2027-03-12", [saved]);
  let h = await body(p);
  rec("B1 March Home counts the full ₹10,000: ₹40,000 left, spent ₹10,000, with the 'why' line", /LEFT IN BUDGET · MARCH ₹40,000/.test(h) && /Spent ₹10,000/.test(h), h.match(/LEFT IN BUDGET.{0,130}/)?.[0]);
  await p.getByTestId("spread-reasons-toggle").click(); await p.waitForTimeout(250);
  rec("B2 the 'why' list says ₹7,000 still to pay", /₹7,000 still to pay/.test(await body(p)), (await body(p)).match(/Taj Goa: paid.{0,110}/)?.[0]);
  rec("B3 Money required shows ₹7,000, and Needs you lists 'Taj Goa · balance'", /MONEY REQUIRED ₹7,000/.test(h) && /Taj Goa · balance/.test(h), h.match(/MONEY REQUIRED.{0,50}/)?.[0]);
  await p.getByText(/^payments$/i).last().dispatchEvent("click"); await p.waitForTimeout(900);
  rec("B4 it is not a bill: Payments shows no bills", /0 BILLS|All bills paid|No bills/i.test(await body(p)) || !/Taj Goa/.test(await body(p)), {});
  await ctx.close(); }

// C: record the balance
{ const { ctx, p } = await open("2027-03-12", [saved]);
  await p.getByText("Taj Goa · balance").first().click(); await p.waitForTimeout(900);
  const banner = await p.getByTestId("balance-banner").innerText().catch(() => "");
  rec("C1 tapping it opens the Add form on the balance with a banner", /Recording the balance of Taj Goa \(₹7,000 expected\)/.test(banner), banner);
  const vals = await p.evaluate(() => [...document.querySelectorAll("input")].map(e => e.value).filter(Boolean));
  rec("C2 the amount is ₹7,000, the stay dates are already filled, and the stay is not asked for twice", vals.includes("7000") && vals.includes("2027-03-14") && vals.includes("2027-03-17"), vals);
  await p.getByRole("button", { name: /^Add ✓/ }).click(); await p.waitForTimeout(1500);
  const all = await txnsOf(p); const second = all.find(x => x.balanceOfTxnId === "h1" || x.balanceOfTxnId === saved.id);
  rec("C3 saved: a second expense of ₹7,000 on the stay dates, linked to the first", second && second.amount === 7000 && second.stay?.checkOut === "2027-03-17" && String(second.balanceOfTxnId) === String(saved.id), second && { amount: second.amount, stay: second.stay, of: second.balanceOfTxnId });
  const h = await body(p);
  rec("C4 the balance is no longer expected (Money required ₹0) and March still counts ₹10,000", /MONEY REQUIRED ₹0/.test(h) && /Spent ₹10,000/.test(h), h.match(/MONEY REQUIRED.{0,40}/)?.[0] + " | " + h.match(/Spent ₹[\d,]+/)?.[0]);
  await ctx.close(); }

// D: the price moved; and cancelling the balance
{ const { ctx, p } = await open("2027-03-12", [saved]);
  await p.getByText("Taj Goa · balance").first().click(); await p.waitForTimeout(900);
  const inputs = p.locator("input"); const n = await inputs.count(); for (let i = 0; i < n; i++) { if ((await inputs.nth(i).inputValue()) === "7000") { await inputs.nth(i).fill("7500"); break; } } await p.getByRole("button", { name: /^Add ✓/ }).click(); await p.waitForTimeout(1500);
  const h = await body(p);
  rec("D1 paying ₹7,500 instead: March counts ₹10,500", /Spent ₹10,500/.test(h), h.match(/Spent ₹[\d,]+/)?.[0]);
  await ctx.close();
  const c = await open("2027-03-12", [saved]);
  await c.p.getByText("Taj Goa · balance").first().click(); await c.p.waitForTimeout(900);
  await c.p.getByTestId("balance-cancel").click(); await c.p.waitForTimeout(500);
  await c.p.getByRole("button", { name: /^(Yes|Confirm|OK|Cancel balance|Cancel this balance)$/ }).last().click().catch(() => {}); await c.p.waitForTimeout(800);
  const orig = (await txnsOf(c.p)).find(x => x.id === saved.id);
  const h2 = await body(c.p);
  rec("D2 cancelling the balance removes it: the expense keeps what was paid, Money required ₹0, March counts ₹3,000", orig && !orig.balanceDue && /MONEY REQUIRED ₹0/.test(h2) && /Spent ₹3,000/.test(h2), { bal: orig && orig.balanceDue, mr: h2.match(/MONEY REQUIRED.{0,30}/)?.[0], spent: h2.match(/Spent ₹[\d,]+/)?.[0] });
  await c.ctx.close(); }

// E: a stay in the month it is paid reads as one December line, not "December (paid) ₹0" and "December ₹10,276"
{ const { ctx, p } = await open("2026-12-25");
  await p.getByText("+", { exact: true }).first().click(); await p.waitForTimeout(700);
  await p.getByPlaceholder("0", { exact: true }).fill("3082");
  await p.getByPlaceholder("e.g. Petrol, Swiggy, Netflix").fill("Oyo Room");
  await p.getByText(/More options/).first().click(); await p.waitForTimeout(900);
  await p.getByRole("button", { name: /None/ }).first().click(); await p.waitForTimeout(500);
  await p.getByText("✈️ Travel").last().click(); await p.getByRole("button", { name: "Done" }).click(); await p.waitForTimeout(500);
  await p.getByRole("button", { name: "Hotels", exact: true }).click(); await p.waitForTimeout(300);
  await p.getByTestId("stay-in").fill("2026-12-25"); await p.getByTestId("stay-out").fill("2026-12-26"); await p.waitForTimeout(200);
  await p.getByTestId("two-parts-open").click(); await p.getByTestId("balance-amount").fill("7194"); await p.waitForTimeout(300);
  const prev = (await p.getByTestId("travel-preview").innerText()).replace(/\s+/g, " ");
  rec("E1 one December line: ₹10,276, with '₹3,082 paid now + ₹7,194 later, all counted in December'", !/\(paid\)/.test(prev) && /December ₹10,276/.test(prev) && /₹3,082 paid now \+ ₹7,194 later, all counted in December/.test(prev), prev);
  await ctx.close(); }

// F: people split with a balance: the split is for what is paid now, and the warning says so
{ const { ctx, p } = await open("2026-12-25");
  await p.getByText("+", { exact: true }).first().click(); await p.waitForTimeout(700);
  await p.getByPlaceholder("0", { exact: true }).fill("3082");
  await p.getByPlaceholder("e.g. Petrol, Swiggy, Netflix").fill("Oyo Room");
  await p.getByText(/More options/).first().click(); await p.waitForTimeout(900);
  await p.getByRole("button", { name: /None/ }).first().click(); await p.waitForTimeout(500);
  await p.getByText("✈️ Travel").last().click(); await p.getByRole("button", { name: "Done" }).click(); await p.waitForTimeout(500);
  await p.getByRole("button", { name: "Hotels", exact: true }).click(); await p.waitForTimeout(300);
  await p.getByTestId("stay-in").fill("2026-12-25"); await p.getByTestId("stay-out").fill("2026-12-26"); await p.waitForTimeout(200);
  await p.getByTestId("two-parts-open").click(); await p.getByTestId("balance-amount").fill("7194"); await p.waitForTimeout(200);
  await p.getByText("+ Add person or group").click(); await p.getByPlaceholder("Search person or group...").fill("Nidhi"); await p.waitForTimeout(300);
  await p.getByRole("button", { name: /Nidhi/ }).first().click(); await p.waitForTimeout(400);
  await p.locator('button[title="Collect"]').first().click(); await p.waitForTimeout(200);
  await p.getByTestId("alloc-amount").fill("10276"); await p.waitForTimeout(200);
  await p.getByRole("button", { name: /^Add ✓/ }).click(); await p.waitForTimeout(600);
  const t = await body(p);
  rec("F1 a split of ₹10,276 on a ₹3,082 payment is refused with words about the balance", /add up to more than ₹3,082, the part you pay now\. Split only this payment\. The balance gets its own split when you record it/.test(t), t.match(/The people and groups.{0,160}/)?.[0]);
  await ctx.close(); }

rec("Z1 no page errors", errors.length === 0, errors.slice(0, 3));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
