// Statements say what each line was for: items (only the person's own), else the sub-category, else the category. A person's statement and a group's statement,
// on screen and in the message, plus the Detail switch (Vendor only). SYNTHETIC data, real app in Chromium. CHROMIUM check only.
// Run: node tools/people/statement-what-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4613, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const day = n => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const ctx = await b.newContext({ viewport: { width: 390, height: 1400 }, timezoneId: "Asia/Kolkata" });
await ctx.addInitScript(([d4, d3, d2, d1]) => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }, { id: "u1", name: "Sample UPI", type: "upi", handle: "sample@upi", linkedAccount: "b1" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "x", name: "Xena" }, { id: "y", name: "Yash" }, { id: "s", name: "Sachin" }]);   // Sachin is NOT a member of the group
  set("arth_groups", [{ id: "nb", name: "Neighbours", icon: "🏘️", color: "#0ea5e9", typeId: "other", type: "Other", members: ["x", "y"], includeMe: false, manualLimit: 0, defaultIntent: "split", modules: [] }]);
  const owes = a => ({ amount: a, mode: "owes", settled: false, remainingAmt: a });
  const lineItems = [{ id: "l1", label: "Milk 1 L", qty: 1, unitPrice: 70 }, { id: "l2", label: "Bread", qty: 1, unitPrice: 45 }, { id: "l3", label: "Paneer", qty: 1, unitPrice: 110 }, { id: "l4", label: "Soap", qty: 1, unitPrice: 730 }];
  set("arth_bills", []);
  const six = ["Milk", "Bread", "Chips", "Apples", "Floor cleaner", "Soap"].map((label, i) => ({ id: "l" + i, label, qty: 1, unitPrice: 50 }));
  set("arth_txns", [{ id: "t1", type: "expense", merchant: "Blinkit", desc: "Blinkit", date: d4, amount: 300, accId: "b1", groupId: "nb", catId: "groceries", catIds: ["groceries"], subId: "g1", subIds: ["g1", "g2", "g3", "g4"], lineItems: six, people: { x: owes(150), y: owes(150) } }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); }, ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"]);
const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(String(e)));
const T = id => p.getByTestId(id);
const unlock = async () => { for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); } };
const home = async () => { await p.goto(APP); await p.waitForTimeout(1300); await unlock(); await p.waitForTimeout(400); };
// ---- a person's statement
await home();
await p.getByText(/^people$/i).last().dispatchEvent("click"); await p.waitForTimeout(900);
await p.getByText("Xena", { exact: true }).first().dispatchEvent("click"); await p.waitForTimeout(800);
await p.getByText(/EXISTING CAPABILITIES/).first().dispatchEvent("click").catch(() => {}); await p.waitForTimeout(500);
await T("person-statement-share").scrollIntoViewIfNeeded().catch(() => {}); await T("person-statement-share").dispatchEvent("click"); await p.waitForTimeout(800);
await T("stmt-preset-all").click().catch(() => {}); await p.waitForTimeout(500);
const lines = (await T("sel-line").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
rec("B1 the tick-list line reads 'Blinkit · 6 items', not a list of sub-category names", lines.some(l => /Blinkit · 6 items/.test(l)) && !lines.some(l => /Dairy|Snacks/.test(l)), lines);
const pm = await T("stmt-message").innerText();
rec("B2 the message line reads 'Blinkit · 6 items - ₹150' and the total is ₹150", /Blinkit · 6 items - ₹150/.test(pm) && /Total = ₹150/.test(pm), pm);
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1);
