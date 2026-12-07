// A bill with items in several categories must land in each category by its items, not evenly (Home's wheel and Settings > Categories).
// SYNTHETIC data, real app in Chromium. Run: node tools/ui/category-split-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4613, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const today = new Date().toISOString().slice(0, 10);
const li = (label, amount, catId) => ({ id: label, label, qty: 1, unitPrice: amount, amount, catId, subId: null, splits: null });
const bill = { id: "s1", type: "expense", desc: "Supermarket", merchant: "Supermarket", amount: 2400, date: today, accId: "b1", catId: "groceries", catIds: ["groceries", "lifestyle", "health"],
  lineItems: [li("Milk", 60, "groceries"), li("Atta", 240, "groceries"), li("Oil", 1100, "groceries"), li("Floor cleaner", 200, "lifestyle"), li("Garbage bags", 400, "lifestyle"), li("Diapers", 400, "health")] };
const ctx = await b.newContext({ viewport: { width: 390, height: 2400 } });
await ctx.addInitScript(d => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 100000, openingBalanceDate: "2026-01-01" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", [d]); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); }, bill);
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
await p.goto(APP); await p.waitForTimeout(1500);
for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); }
const text = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const t = await text();
const idx = t.indexOf("Spend by Category");
const wheel = idx >= 0 ? t.slice(idx, idx + 400) : "";
rec("W1 Home's Spend by Category shows Groceries ₹1,400, Lifestyle ₹600, Health ₹400", /Groceries ₹1\.4K/.test(wheel) && /Lifestyle ₹600/.test(wheel) && /Health ₹400/.test(wheel) && !/₹800/.test(wheel), wheel);
await ctx.close();
rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
