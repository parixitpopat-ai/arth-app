// A bank debit that looks like a SIP: the waiting message says so and offers "Record as investment", which opens the Add form on Investment with the amount filled.
// An ordinary debit gets no hint. SYNTHETIC data, real app in Chromium.
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { ensureServer } from "../_server.mjs";
await ensureServer(5612);
const APP = "http://localhost:5612/";
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const errors = [];
const SIP = { id: "n1", address: "AX-BANK", date: Date.now() - 3600000, body: "Rs 5000.00 debited from A/c XX9001 on 26-11-26 for NACH DR SIP PPFAS MUTUAL FUND (UMRN 12345). Avl bal Rs 90000" };
const COFFEE = { id: "n2", address: "AX-BANK", date: Date.now() - 3600000, body: "Rs 120.00 debited from A/c XX9001 on 26-11-26 to VPA cafe@okaxis (UPI Ref No 612044559033)" };
async function open(sms) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([m]) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01", last4: "9001" }]);
    set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true");
    window.__ARTH_SMS_TEST__ = { granted: true, receive: true, notify: true, pending: [m] }; }, [sms]);
  await ctx.addInitScript(m => { window.__ARTH_SMS_TEST__ = { granted: true, receive: true, notify: true, pending: [m] }; }, sms);
  const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).tap(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
  await p.getByTestId("home-bell").dispatchEvent("click"); await p.waitForTimeout(700);
  return p;
}
let p = await open(SIP);

const hint = await p.getByTestId("sms-sip-hint").innerText().catch(() => "");
rec("I1 the waiting ₹5,000 NACH SIP debit says it looks like a SIP", /SIP or mutual fund/.test(hint), hint);
await p.getByTestId("sms-sip").tap(); await p.waitForTimeout(900);
const vals = await p.evaluate(() => [...document.querySelectorAll("input,select,textarea")].map(e => e.value).filter(Boolean));
const body = (await p.locator("body").innerText()).replace(/\s+/g, " ");
rec("I2 'Record as investment' opens the Add form on Investment with ₹5,000", /Investment/i.test(body) && vals.some(v => /^5000(\.00)?$/.test(v)), { vals, body: body.slice(0, 200) });
p = await open(COFFEE);
rec("I3 an ordinary ₹120 debit gets no SIP hint and no button", (await p.getByTestId("sms-item").count()) === 1 && (await p.getByTestId("sms-sip-hint").count()) === 0 && (await p.getByTestId("sms-sip").count()) === 0, {});
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
