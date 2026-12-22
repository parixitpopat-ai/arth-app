// Travel dates for a flight / train / bus (one way, round trip, multi-city) and check-in / check-out for a hotel: the budget counts the expense in the month it is used,
// not the month it was paid; a stay across a month end is split by night; a trip tag fills the dates. SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5261);
const APP = "http://localhost:5261/";
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
async function open(today, txns = [], events = []) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 1300 }, timezoneId: "Asia/Kolkata" });
  await ctx.clock.setFixedTime(new Date(today + "T12:00:00+05:30"));
  await ctx.addInitScript(([tx, ev]) => { if (localStorage.getItem("__i")) return; localStorage.setItem("__i", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "bank1", name: "Test Savings", type: "bank", openingBalance: 500000, openingBalanceDate: "2025-01-01", last4: "9001" }]);
    set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", tx); set("arth_events", ev); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); }, [txns, events]);
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1300);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(700); }
  return { ctx, p };
}
const body = async p => (await p.locator("body").innerText()).replace(/\s+/g, " ");
async function fillForm(p, amount, desc, sub) {
  await p.getByText("+", { exact: true }).first().click(); await p.waitForTimeout(700);
  await p.getByPlaceholder("0", { exact: true }).fill(String(amount));
  await p.getByPlaceholder("e.g. Petrol, Swiggy, Netflix").fill(desc);
  await p.getByText(/More options/).first().click(); await p.waitForTimeout(900);
  await p.getByRole("button", { name: /None/ }).first().click(); await p.waitForTimeout(500);
  await p.getByText("✈️ Travel").last().click(); await p.getByRole("button", { name: "Done" }).click(); await p.waitForTimeout(500);
  if (sub) { await p.getByRole("button", { name: sub, exact: true }).click(); await p.waitForTimeout(400); }
}
const save = async p => { await p.getByRole("button", { name: /^Add ✓/ }).click(); await p.waitForTimeout(1500); };
const txnsOf = p => p.evaluate(() => JSON.parse(localStorage.getItem("arth_txns") || "[]"));

// A: the fields follow the sub-category
{ const { ctx, p } = await open("2026-12-21");
  await fillForm(p, 30000, "IndiGo", null);
  rec("A1 Travel with no sub-category yet offers travel dates (one way / round trip / multi-city)", (await p.getByTestId("travel-dates").count()) === 1 && (await p.getByTestId("travel-kind-multi").count()) === 1, {});
  await p.getByRole("button", { name: "Hotels", exact: true }).click(); await p.waitForTimeout(300);
  rec("A2 Hotels switches to check-in and check-out", (await p.getByTestId("stay-in").count()) === 1 && (await p.getByTestId("travel-date-0").count()) === 0, {});
  await p.getByRole("button", { name: "Hotels", exact: true }).click(); await p.getByRole("button", { name: "Local Transport", exact: true }).click(); await p.waitForTimeout(300);
  rec("A3 Local Transport shows no dates", (await p.getByTestId("travel-dates").count()) === 0, {});
  await ctx.close(); }

// B: one-way flight bought in December for March
{ const { ctx, p } = await open("2026-12-21");
  await fillForm(p, 30000, "IndiGo", "Flights");
  await p.getByTestId("travel-date-0").fill("2027-03-14"); await p.waitForTimeout(300);
  const prev = (await p.getByTestId("travel-preview").innerText()).replace(/\s+/g, " ");
  rec("B1 the preview says December ₹0, March ₹30,000", /December \(paid\) ₹0/.test(prev) && /March( 2027)? ₹30,000/.test(prev), prev);
  await save(p);
  const t = (await txnsOf(p))[0];
  rec("B2 saved with the travel date, amount and payment date unchanged", t && t.travel && t.travel.kind === "oneway" && t.travel.dates[0] === "2027-03-14" && t.amount === 30000 && t.date === "2026-12-21", t && { travel: t.travel, amount: t.amount, date: t.date });
  const home = await body(p);
  rec("B3 Home in December is not charged: ₹50,000 left, with the 'why' line", /LEFT IN BUDGET · DECEMBER ₹50,000/.test(home) && /₹30,000 paid this month is counted in other months/.test(home), home.match(/LEFT IN BUDGET.{0,140}/)?.[0]);
  await ctx.close();
  const m = await open("2027-03-20", [t]);
  const h2 = await body(m.p);
  rec("B4 in March Home shows ₹20,000 left, spent ₹30,000, and says why", /LEFT IN BUDGET · MARCH ₹20,000/.test(h2) && /Spent ₹30,000/.test(h2) && /Includes ₹30,000 from 1 payment counted in March/.test(h2), h2.match(/LEFT IN BUDGET.{0,160}/)?.[0]);
  await m.p.getByTestId("spread-reasons-toggle").click(); await m.p.waitForTimeout(300);
  rec("B5 tapping it says what: IndiGo, paid 21-Dec-2026, travel 14-Mar-2027", /IndiGo: paid 21-Dec-2026, travel 14-Mar-2027/.test(await body(m.p)), (await body(m.p)).match(/IndiGo: paid.{0,60}/)?.[0]);
  await m.ctx.close(); }

// C: round trip and multi-city count the whole fare in the first month
{ const { ctx, p } = await open("2026-12-21");
  await fillForm(p, 30000, "Air India", "Flights");
  await p.getByTestId("travel-kind-round").click(); await p.getByTestId("travel-date-0").fill("2027-03-30"); await p.getByTestId("travel-date-1").fill("2027-04-04"); await p.waitForTimeout(300);
  const prev = (await p.getByTestId("travel-preview").innerText()).replace(/\s+/g, " ");
  rec("C1 round trip 30 Mar to 4 Apr counts all ₹30,000 in March (the first date)", /March( 2027)? ₹30,000/.test(prev) && !/April/.test(prev), prev);
  await p.getByTestId("travel-kind-multi").click(); await p.waitForTimeout(200);
  await p.getByTestId("travel-add-leg").click(); await p.getByTestId("travel-date-2").fill("2027-04-10"); await p.waitForTimeout(200);
  await p.waitForTimeout(300); const legs = await p.locator('input[data-testid^="travel-date-"]').count(); const pv = (await p.getByTestId("travel-preview").innerText().catch(() => "no preview")).replace(/\s+/g, " ");
  rec("C2 multi-city has three legs now, still ₹30,000 in March", legs === 3 && /March( 2027)? ₹30,000/.test(pv), { legs, pv });
  await save(p);
  const t = (await txnsOf(p))[0];
  rec("C3 saved as multi-city with the three dates", t.travel.kind === "multi" && t.travel.dates.length === 3 && t.travel.dates[0] === "2027-03-30", t.travel);
  await ctx.close(); }

// D: a hotel stay across a month end is split by night
{ const { ctx, p } = await open("2026-12-21");
  await fillForm(p, 18000, "Hotel Mumbai", "Hotels");
  await p.getByTestId("stay-in").fill("2027-03-29"); await p.getByTestId("stay-out").fill("2027-04-02"); await p.waitForTimeout(300);
  const prev = (await p.getByTestId("travel-preview").innerText()).replace(/\s+/g, " ");
  if (process.env.SHOT) { await p.getByTestId("travel-dates").scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -80)); await p.waitForTimeout(150); await p.screenshot({ path: process.env.SHOT }); }
  rec("D1 4 nights, ₹4,500 a night; March ₹13,500 and April ₹4,500", /4 nights · ₹4,500 a night/.test(await p.getByTestId("stay-nights").innerText()) && /March( 2027)? ₹13,500/.test(prev) && /April( 2027)? ₹4,500/.test(prev), prev);
  await p.getByTestId("stay-out").fill("2027-03-28"); await p.waitForTimeout(300);
  rec("D2 a check-out before check-in is warned about and not counted", (await p.getByTestId("stay-bad").count()) === 1 && (await p.getByTestId("travel-preview").count()) === 0, {});
  await p.getByTestId("stay-out").fill("2027-04-02"); await save(p);
  const t = (await txnsOf(p))[0];
  rec("D3 saved with check-in and check-out", t.stay && t.stay.checkIn === "2027-03-29" && t.stay.checkOut === "2027-04-02", t.stay);
  await ctx.close();
  const apr = await open("2027-04-05", [t]); const h = await body(apr.p);
  rec("D4 in April Home shows ₹4,500 spent (1 night)", /Spent ₹4,500/.test(h) && /LEFT IN BUDGET · APRIL ₹45,500/.test(h), h.match(/LEFT IN BUDGET.{0,100}/)?.[0]);
  await apr.ctx.close(); }

// E: tagged to a trip, the trip's dates fill the stay
{ const hotel = { id: "t1", type: "expense", desc: "Taj Goa", merchant: "Taj Goa", amount: 18000, date: "2026-12-21", accId: "bank1", catId: "travel", catIds: ["travel"], subId: "tr3", subIds: ["tr3"], eventId: "e1" };
  const { ctx, p } = await open("2026-12-21", [hotel], [{ id: "e1", name: "Goa trip", occasionType: "trip", date: "2027-03-14", endDate: "2027-03-17", peopleIds: [], budget: 0, createdAt: 1 }]);
  await p.getByText("Taj Goa").first().click(); await p.waitForTimeout(600);
  await p.getByText(/^Edit$|✏️ Edit|Edit/).first().click().catch(() => {}); await p.waitForTimeout(900);
  const inV = await p.getByTestId("stay-in").inputValue().catch(() => "");
  const outV = await p.getByTestId("stay-out").inputValue().catch(() => "");
  rec("E1 editing a hotel tagged to the Goa trip fills check-in 14 Mar and check-out 17 Mar", inV === "2027-03-14" && outV === "2027-03-17", { inV, outV });
  await ctx.close(); }

rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
