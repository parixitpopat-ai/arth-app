// Insights > Where you stand this month: categories against their usual range, a lumpy category set apart, "Why?" for one above its range, and the bills coming up.
// SYNTHETIC data, real app in Chromium, "today" pinned. Run: node tools/ui/standing-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4624, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
let n = 0; const e = (date, amount, desc, cat) => ({ id: "x" + ++n, type: "expense", date, amount, desc, merchant: desc, accId: "b1", catId: cat, catIds: [cat] });
const txns = [];
for (const [m, a] of [["07", 8000], ["08", 8400], ["09", 9000], ["10", 9900], ["11", 8200]]) txns.push(e(`2026-${m}-10`, a, "Supermarket", "groceries"));
txns.push(e("2026-12-03", 9000, "Big shop", "groceries"), e("2026-12-09", 6500, "Party order", "groceries"));                       // 15,500 against a usual 8,000 to 9,000
for (let i = 0; i < 12; i++) { const t = 2025 * 12 + 11 + i; txns.push(e(`${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}-10`, 15000, "Tuition", "education")); }   // Dec 2025 to Nov 2026: a full year of history
txns.push(e("2026-06-02", 33000, "School fee", "education"), e("2026-12-01", 33000, "School fee", "education"), e("2026-12-10", 15300, "Tuition", "education"));
txns.push(e("2026-12-16", 200, "Vegetables", "food"));   // spending this week, so the weekly card (and its Review button) is there
const bills = [{ id: "bl1", name: "Car insurance", amount: 18400, dueDate: "2027-01-14", status: "unpaid" }, { id: "bl2", name: "Small bill", amount: 300, dueDate: "2027-01-05", status: "unpaid" }];
const ctx = await b.newContext({ viewport: { width: 390, height: 1600 } });
await ctx.clock.setFixedTime(new Date("2026-12-18T10:00:00+05:30"));
await ctx.addInitScript(([t, bl]) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 900000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", t); set("arth_bills", bl);
  localStorage.setItem("arth_master_user_setup_complete", "true"); }, [txns, bills]);
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
await p.goto(APP); await p.waitForTimeout(1500);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
await p.getByRole("button", { name: /^Review/ }).first().click(); await p.waitForTimeout(900);
const card = p.getByTestId("standing");
rec("S1 'Where you stand this month' is on the Insights page and visible", (await card.count()) === 1 && await card.isVisible(), (await card.count()));
const rows = p.getByTestId("standing-row"); const texts = (await rows.allInnerTexts()).map(x => x.replace(/\s+/g, " "));
console.log("  rows:", texts.map(t => t.slice(0, 150)));
const gro = rows.filter({ hasText: "Groceries" }), edu = rows.filter({ hasText: "Education" });
rec("S2 Groceries is steady and above its usual range", (await gro.count()) === 1 && (await gro.getAttribute("data-status")) === "above" && /steady/.test(await gro.innerText()) && /above your usual range/.test(await gro.innerText()), texts[0]);
rec("S3 Education is lumpy, inside its usual range once the school fee is set aside, with the fee named and a 12-month average", (await edu.count()) === 1 && /lumpy/.test(await edu.innerText()) && (await edu.getAttribute("data-status")) === "inside" && /Includes School fee/.test(await edu.innerText()) && /Averaged over 12 months/.test(await edu.innerText()), (await edu.innerText()).replace(/\s+/g, " "));
await gro.getByTestId("standing-why").click(); await p.waitForTimeout(300);
const dr = (await p.getByTestId("standing-drivers").innerText()).replace(/\s+/g, " ");
rec("S4 'Why?' lists the biggest entries behind Groceries and everything else", /Big shop/.test(dr) && /Party order/.test(dr) && await p.getByTestId("standing-drivers").isVisible(), dr);
const cu = p.getByTestId("coming-up");
rec("S5 the next 90 days list the ₹18,400 car insurance and not the ₹300 bill", (await cu.count()) === 1 && /Car insurance/.test(await cu.innerText()) && !/Small bill/.test(await cu.innerText()) && await cu.isVisible(), (await cu.innerText()).replace(/\s+/g, " "));
rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
