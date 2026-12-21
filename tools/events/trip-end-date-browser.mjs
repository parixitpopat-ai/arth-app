// A trip can have an end date: the form takes it, the trip shows its range, days and cost per day, and an expense dated inside it is offered the trip.
// SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5243);
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, timezoneId: "Asia/Kolkata" });
await ctx.clock.setFixedTime(new Date("2027-01-12T12:00:00+05:30"));
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }]);
  set("arth_events", [{ id: "e1", name: "Goa trip", occasionType: "trip", date: "2027-01-10", endDate: "2027-01-14", peopleIds: [], budget: 20000, createdAt: 1 }, { id: "e2", name: "Day out", occasionType: "outing", date: "2027-01-12", peopleIds: [], budget: 0, createdAt: 2 }]);
  set("arth_txns", [{ id: "t1", type: "expense", desc: "Hotel", merchant: "Hotel", amount: 18400, date: "2027-01-10", accId: "bank1", catId: "travel", catIds: ["travel"], eventId: "e1" }]);
  set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
await p.goto("http://localhost:5243/"); await p.waitForTimeout(1300);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
const body = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
// the Add expense form (today is 12 Jan, inside the Goa trip)
await p.getByText("+", { exact: true }).first().click(); await p.waitForTimeout(700);
await p.getByPlaceholder("0", { exact: true }).fill("500"); await p.waitForTimeout(300);
await p.getByText(/More options/).first().click(); await p.waitForTimeout(900);
const suggest = await p.getByTestId("event-suggest").count();
const sText = suggest ? (await p.getByTestId("event-suggest").innerText()).replace(/\s+/g, " ") : "";
rec("T1 an expense dated 12 Jan is offered the Goa trip (10 to 14 Jan), and not the one-day outing", suggest === 1 && /Goa trip/.test(sText) && !/Day out/.test(sText) && /10-Jan-2027 to 14-Jan-2027 · 5 days/.test(sText), sText);
if (process.env.SHOT && suggest) { await p.getByTestId("event-suggest").scrollIntoViewIfNeeded(); await p.waitForTimeout(150); await p.screenshot({ path: process.env.SHOT }); }
if (suggest) { await p.getByTestId("event-suggest-yes").click(); await p.waitForTimeout(300); }
rec("T2 after 'Yes, tag it' the offer is gone and the trip is linked", (await p.getByTestId("event-suggest").count()) === 0 && /Trip · 10-Jan-2027 to 14-Jan-2027 · 5 days/.test(await body()), (await body()).match(/Trip ·.{0,60}/)?.[0]);
// the Trips list, a trip's detail, and the form
await p.reload(); await p.waitForTimeout(1200);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
await p.getByText("☰").first().click(); await p.waitForTimeout(500);
await p.getByText("Trips & Outings").first().click(); await p.waitForTimeout(700);
const list = await body();
rec("T3 the Trips list shows the Goa trip as a range, and the one-day outing as a single date", /Goa trip 10-Jan-2027 to 14-Jan-2027 · 5 days/.test(list) && /Day out 12-Jan-2027(?! to)/.test(list), list.match(/Trips & Outings.{0,200}/)?.[0]);
await p.getByText("Goa trip").first().click(); await p.waitForTimeout(700);
const detail = await body();
rec("T4 the trip's detail shows the range and about ₹3,680 a day (₹18,400 over 5 days)", /10-Jan-2027 to 14-Jan-2027 · 5 days/.test(detail) && /about ₹3,680 a day/.test(detail), detail.match(/Goa trip.{0,160}/)?.[0]);
await p.getByText(/^Edit$|Edit/).first().click(); await p.waitForTimeout(600);
const endVal = await p.getByTestId("event-end").inputValue();
rec("T5 editing the trip shows both dates in the form", endVal === "2027-01-14" && (await p.getByTestId("event-start").inputValue()) === "2027-01-10", endVal);
await p.getByTestId("event-end").fill("2027-01-08"); await p.waitForTimeout(200);
rec("T6 an end date before the start is warned about", (await p.getByTestId("event-end-warning").count()) === 1, {});
await p.getByTestId("event-end").fill("2027-01-16"); await p.getByRole("button", { name: /Save/ }).last().click(); await p.waitForTimeout(500);
const ev = JSON.parse(await p.evaluate(() => localStorage.getItem("arth_events"))).find(x => x.id === "e1");
rec("T7 saving stores the new end date", ev.endDate === "2027-01-16", ev);
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
