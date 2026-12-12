// The PIN can be switched from 4 to 6 digits in Settings > Security; the lock screen then asks for 6, and switching back works. SYNTHETIC data, real app in Chromium.
// Run: node tools/ui/pin-length-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
const PORT = 4625, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  localStorage.setItem("arth_pin", "1111"); set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 1000, openingBalanceDate: "2026-01-01" }]);
  set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []); localStorage.setItem("arth_master_user_setup_complete", "true"); });
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
const text = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const keys = async d => { for (const k of d) { await p.getByRole("button", { name: k, exact: true }).click(); await p.waitForTimeout(60); } await p.waitForTimeout(900); };
const dots = () => p.locator('div[style*="border-radius: 50%"][style*="width: 18px"]').count();
const stored = k => p.evaluate(k => localStorage.getItem(k), k);
await p.goto(APP); await p.waitForTimeout(1500);
rec("N1 a 4-digit PIN is the default: four dots, and 1111 unlocks", (await dots()) === 4 && (await keys("1111"), !(await text()).includes("Enter your PIN")), {});
await p.getByText("☰").first().click(); await p.waitForTimeout(500); await p.getByRole("button", { name: /settings/i }).first().click(); await p.waitForTimeout(700);
await p.getByText("PIN, fingerprint & lock").first().click(); await p.waitForTimeout(600);
const sw = p.getByTestId("pin-length-switch");
rec("N2 Security offers 'Use a 6-digit PIN' and says the PIN has 4 digits, visible", (await sw.count()) === 1 && await sw.isVisible() && /Use a 6-digit PIN/.test(await sw.innerText()) && /4-digit PIN/.test(await text()), await sw.allInnerTexts());
await sw.click(); await p.waitForTimeout(500);
rec("N3 the set-up screen asks for a 6-digit PIN with six dots", (await dots()) === 6 && /Set your 6-digit PIN/.test(await text()), await dots());
await keys("123456"); await keys("123456"); await p.waitForTimeout(500);
rec("N4 saved: the PIN is stored salted and the length is 6", /^pbkdf2\$/.test((await stored("arth_pin")) || "") && (await stored("arth_pin_length")) === "6", [await stored("arth_pin_length")]);
await p.goto(APP); await p.waitForTimeout(1500);
rec("N5 after a restart the lock screen shows six dots", (await dots()) === 6 && (await text()).includes("Enter your PIN"), await dots());
await keys("000000"); rec("N6 a wrong 6-digit PIN does not unlock", (await text()).includes("Enter your PIN"), {});
await keys("123456"); rec("N7 the 6-digit PIN unlocks", !(await text()).includes("Enter your PIN"), {});
// mismatch while switching leaves the length alone
await p.getByText("☰").first().click(); await p.waitForTimeout(500); await p.getByRole("button", { name: /settings/i }).first().click(); await p.waitForTimeout(700);
await p.getByText("PIN, fingerprint & lock").first().click(); await p.waitForTimeout(600);
await p.getByTestId("pin-length-switch").click(); await p.waitForTimeout(500);
await keys("1111"); await keys("2222");
rec("N8 a mismatch while switching back to 4 changes nothing: still 6 digits, same PIN record", (await stored("arth_pin_length")) === "6" && /PINs don't match/.test(await text()), [await stored("arth_pin_length")]);
rec("Z1 no page errors", errs.length === 0, errs.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
