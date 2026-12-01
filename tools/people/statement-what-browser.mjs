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
  set("arth_people", [{ id: "me", name: "Me", isMe: true }, { id: "x", name: "Xena" }, { id: "y", name: "Yash" }]);
  set("arth_groups", [{ id: "nb", name: "Neighbours", icon: "🏘️", color: "#0ea5e9", typeId: "other", type: "Other", members: ["x", "y"], includeMe: false, manualLimit: 0, defaultIntent: "split", modules: [] }]);
  const owes = a => ({ amount: a, mode: "owes", settled: false, remainingAmt: a });
  const lineItems = [{ id: "l1", label: "Milk 1 L", qty: 1, unitPrice: 70 }, { id: "l2", label: "Bread", qty: 1, unitPrice: 45 }, { id: "l3", label: "Paneer", qty: 1, unitPrice: 110 }, { id: "l4", label: "Soap", qty: 1, unitPrice: 730 }];
  set("arth_bills", []);
  set("arth_txns", [
    { id: "t1", type: "expense", merchant: "Blinkit", desc: "Blinkit", date: d4, amount: 955, accId: "b1", groupId: "nb", catId: "groceries", catIds: ["groceries"], lineItems, people: { x: owes(225) },
      allocations: [{ id: "a1", targetType: "person", targetId: "x", amount: 225, mode: "owes", items: [{ sourceItemId: "l1", qty: 1, amount: 70 }, { sourceItemId: "l2", qty: 1, amount: 45 }, { sourceItemId: "l3", qty: 1, amount: 110 }] }] },
    { id: "t2", type: "expense", merchant: "Blinkit", desc: "Blinkit", date: d3, amount: 260, accId: "b1", groupId: "nb", catId: "groceries", catIds: ["groceries"], subId: "g4", subIds: ["g4"], people: { x: owes(260) } },
    { id: "t3", type: "expense", merchant: "Amazon", desc: "Amazon", date: d2, amount: 678, accId: "b1", groupId: "nb", catId: "shopping", catIds: ["shopping"], people: { x: owes(678) } },
    { id: "t4", type: "expense", merchant: "Cash to vendor", desc: "Cash to vendor", date: d1, amount: 300, accId: "b1", groupId: "nb", people: { x: owes(300) } }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); }, [day(4), day(3), day(2), day(1)]);
const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(String(e)));
const T = id => p.getByTestId(id);
const unlock = async () => { for (let i = 0; i < 2; i++) if (await p.getByRole("button", { name: "1", exact: true }).count()) { for (let k = 0; k < 4; k++) { await p.getByRole("button", { name: "1", exact: true }).click(); await p.waitForTimeout(100); } await p.waitForTimeout(500); } };
const home = async () => { await p.goto(APP); await p.waitForTimeout(1300); await unlock(); await p.waitForTimeout(400); };
// ---- the group's statement
await home();
await p.getByText(/^people$/i).last().dispatchEvent("click"); await p.waitForTimeout(800);
await p.getByText(/Groups/).first().dispatchEvent("click"); await p.waitForTimeout(600);
await p.getByText("Neighbours", { exact: true }).first().dispatchEvent("click"); await p.waitForTimeout(800);
await T("group-statement").scrollIntoViewIfNeeded().catch(() => {}); await T("group-statement").dispatchEvent("click"); await p.waitForTimeout(800);
const onscreen = (await T("fam-exp-line").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
rec("G1 on screen, the Blinkit line lists Xena's three items with amounts, not the Soap", onscreen.some(l => /Blinkit/.test(l) && /Milk 1 L ₹70/.test(l) && /Bread ₹45/.test(l) && /Paneer ₹110/.test(l) && !/Soap/.test(l)), onscreen[0]);
rec("G2 the other lines say Groceries › Dairy, then the category (Lifestyle), and the cash one says nothing extra", onscreen.some(l => /Blinkit[^]*Groceries › Dairy/.test(l)) && onscreen.some(l => /Amazon[^]*Lifestyle/.test(l)) && onscreen.some(l => /Cash to vendor/.test(l) && !/Groceries|Lifestyle/.test(l)), onscreen.slice(1));
const msg = await T("fam-message").innerText();
rec("G3 the message lists the items under the Blinkit line, with the sub-category and category in brackets", /Blinkit - 225\n\s*Milk 1 L - 70\n\s*Bread - 45\n\s*Paneer - 110/.test(msg) && /Blinkit \(Groceries › Dairy\) - 260/.test(msg) && /Amazon \(Lifestyle\) - 678/.test(msg) && /Cash to vendor - 300/.test(msg), msg);
await T("fam-detail-vendor").click(); await p.waitForTimeout(300);
const short = await T("fam-message").innerText();
rec("G4 'Vendor only' gives the short message: no items or categories on the lines (the separate By category box is unchanged)", !/Milk|Dairy|Lifestyle/.test(short.split("By category")[0]) && /Blinkit - 225/.test(short), short);
await T("fam-detail-smart").click(); await p.waitForTimeout(300);
rec("G5 switching back restores the detail", /Milk 1 L - 70/.test(await T("fam-message").innerText()), {});
// ---- a person's statement
await home();
await p.getByText(/^people$/i).last().dispatchEvent("click"); await p.waitForTimeout(900);
await p.getByText("Xena", { exact: true }).first().dispatchEvent("click"); await p.waitForTimeout(800);
await p.getByText(/EXISTING CAPABILITIES/).first().dispatchEvent("click").catch(() => {}); await p.waitForTimeout(500);
await T("person-statement-share").scrollIntoViewIfNeeded().catch(() => {}); await T("person-statement-share").dispatchEvent("click"); await p.waitForTimeout(800);
await T("stmt-preset-all").click().catch(() => {}); await p.waitForTimeout(500);
const lines = (await T("sel-line").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
rec("P1 Xena's tick-list says what each line was for", lines.some(l => /Blinkit[^]*Milk 1 L ₹70[^]*Paneer ₹110/.test(l) && !/Soap/.test(l)) && lines.some(l => /Groceries › Dairy/.test(l)) && lines.some(l => /Lifestyle/.test(l)), lines);
const pm = await T("stmt-message").innerText();
rec("P2 her message has the items under the line, the sub-category and category inline, and the right total (₹1,463)", /Blinkit - 225\n\s*Milk 1 L - 70/.test(pm) && /Blinkit \(Groceries › Dairy\) - 260/.test(pm) && /Total = 1463/.test(pm), pm);
await T("ps-detail-vendor").click(); await p.waitForTimeout(300);
rec("P3 'Vendor only' gives the short message with the same total", !/Milk|Dairy/.test(await T("stmt-message").innerText()) && /Total = 1463/.test(await T("stmt-message").innerText()), {});
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
