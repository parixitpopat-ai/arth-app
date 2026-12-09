// The PIN is now stored salted (PBKDF2). Phones that hold an older form (the PIN itself, or the old SHA-256) must still unlock with the same PIN and be upgraded;
// a wrong PIN must not unlock; a brand-new PIN is stored in the new form. SYNTHETIC data, real app in Chromium. Run: node tools/ui/pin-migration-browser.mjs
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
const PORT = 4618, APP = `http://localhost:${PORT}/`;
const server = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const results = []; const rec = (id, pass, d) => { results.push({ id, pass: !!pass }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${JSON.stringify(d)}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const sha = createHash("sha256").update("1111|arth_v1").digest("hex");
async function open(pinValue) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(pv => { if (localStorage.getItem("__init")) return; localStorage.setItem("__init", "1"); const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    if (pv) localStorage.setItem("arth_pin", pv);
    set("arth_accounts", [{ id: "b1", name: "Test Savings", type: "bank", openingBalance: 1000, openingBalanceDate: "2026-01-01" }]); set("arth_people", [{ id: "me", name: "Me", isMe: true }]); set("arth_txns", []); set("arth_bills", []);
    localStorage.setItem("arth_master_user_setup_complete", "true"); }, pinValue);
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.goto(APP); await p.waitForTimeout(1500);
  return { ctx, p, errs };
}
const tryPin = async (p, d) => { for (const k of d) { await p.getByRole("button", { name: k, exact: true }).click(); await p.waitForTimeout(60); } await p.waitForTimeout(900); };
const locked = async p => (await p.locator("body").innerText()).includes("Enter your PIN");
const stored = p => p.evaluate(() => localStorage.getItem("arth_pin"));

for (const [name, seed] of [["plain", "1111"], ["sha256", sha]]) {
  const { ctx, p, errs } = await open(seed);
  await tryPin(p, "2222"); rec(`${name} W1 a wrong PIN does not unlock, and the stored value is unchanged`, (await locked(p)) && (await stored(p)) === seed, {});
  const t0 = Date.now(); await tryPin(p, "1111");
  rec(`${name} U1 the right PIN unlocks`, !(await locked(p)), { ms: Date.now() - t0 });
  const s2 = await stored(p); rec(`${name} U2 it is stored again in the salted form`, /^pbkdf2\$\d+\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(s2 || ""), (s2 || "").slice(0, 30));
  await p.goto(APP); await p.waitForTimeout(1500);
  await tryPin(p, "2222"); rec(`${name} R1 after the upgrade a wrong PIN still fails`, await locked(p), {});
  await tryPin(p, "1111"); rec(`${name} R2 after the upgrade the same PIN still unlocks`, !(await locked(p)), {});
  rec(`${name} Z1 no page errors`, errs.length === 0, errs.slice(0, 2));
  await ctx.close();
}
{ // a brand-new PIN
  const { ctx, p, errs } = await open(null);
  await tryPin(p, "3333"); await tryPin(p, "3333");
  const s3 = await stored(p); rec("new N1 a PIN made from scratch is stored in the salted form", /^pbkdf2\$/.test(s3 || ""), (s3 || "").slice(0, 20));
  await p.goto(APP); await p.waitForTimeout(1500);
  await tryPin(p, "4444"); rec("new N2 a wrong PIN fails", await locked(p), {});
  await tryPin(p, "3333"); rec("new N3 the new PIN unlocks", !(await locked(p)), {});
  rec("new Z1 no page errors", errs.length === 0, errs.slice(0, 2));
  await ctx.close();
}
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
