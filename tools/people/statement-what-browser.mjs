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
  set("arth_txns", [
    { id: "t1", type: "expense", merchant: "Blinkit", desc: "Blinkit", date: d4, amount: 955, accId: "b1", groupId: "nb", catId: "groceries", catIds: ["groceries"], lineItems, people: { x: owes(225) },
      allocations: [{ id: "a1", targetType: "person", targetId: "x", amount: 225, mode: "owes", items: [{ sourceItemId: "l1", qty: 1, amount: 70 }, { sourceItemId: "l2", qty: 1, amount: 45 }, { sourceItemId: "l3", qty: 1, amount: 110 }] }] },
    { id: "t2", type: "expense", merchant: "Blinkit", desc: "Blinkit", date: d3, amount: 260, accId: "b1", groupId: "nb", catId: "groceries", catIds: ["groceries"], subId: "g4", subIds: ["g4"], people: { x: owes(260) } },
    { id: "t3", type: "expense", merchant: "Amazon", desc: "Amazon", date: d2, amount: 678, accId: "b1", groupId: "nb", catId: "shopping", catIds: ["shopping"], people: { x: owes(678) } },
    { id: "t5", type: "expense", merchant: "Plumber", desc: "Plumber", date: "2026-11-06", amount: 500, accId: "b1", groupId: "nb", forPerson: "s", tagMode: "person", tagPersonAmount: 500 },
    { id: "t6", type: "expense", merchant: "Blinkit", desc: "Blinkit", date: "2026-11-07", amount: 780, accId: "b1", groupId: "nb", catId: "groceries", catIds: ["groceries"], trackingMode: "allocate", groupCollectiveAmount: 470, groupAllocations: [{ groupId: "nb", amount: 470, mode: "owes" }],
      lineItems: [{ id: "a", label: "Body Wash", qty: 1, unitPrice: 120 }, { id: "b", label: "Hand Wash", qty: 1, unitPrice: 90 }, { id: "c", label: "Chakki Atta", qty: 1, unitPrice: 250 }, { id: "d", label: "Own shampoo", qty: 1, unitPrice: 300 }],
      allocations: [{ id: "r1", targetType: "group", targetId: "nb", amount: 470, mode: "owes", items: [{ sourceItemId: "a", qty: 1, amount: 120 }, { sourceItemId: "b", qty: 1, amount: 90 }, { sourceItemId: "c", qty: 1, amount: 250 }], chargeAmount: 10 }] },
    { id: "t4", type: "expense", merchant: "Cash to vendor", desc: "Cash to vendor", date: d1, amount: 300, accId: "b1", groupId: "nb", people: { x: owes(300) } }]);
  localStorage.setItem("arth_master_user_setup_complete", "true"); }, ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"]);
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
rec("G1 on screen, the first entry leads with Xena's three items and their amounts (not the Soap); the vendor is the small grey line", onscreen.some(l => /^Milk 1 L ₹70 Bread ₹45 Paneer ₹110 Blinkit/.test(l) && !/Soap/.test(l)), onscreen[0]);
rec("G2 the others lead with the sub-category, then the category (Lifestyle), and the cash one keeps its vendor name", onscreen.some(l => /^Dairy Blinkit/.test(l)) && onscreen.some(l => /^Lifestyle Amazon/.test(l)) && onscreen.some(l => /^Cash to vendor/.test(l) && !/Groceries|Lifestyle/.test(l)), onscreen.slice(1));
const msg = await T("fam-message").innerText();
rec("G3 the message has one line per item with its amount, then the sub-category, the category, and the vendor only for the entry with nothing else, with no Blinkit or Amazon", /Xena - Milk 1 L - ₹70\nXena - Bread - ₹45\nXena - Paneer - ₹110\nXena - Dairy - ₹260\nXena - Lifestyle - ₹678\nXena - Cash to vendor - ₹300/.test(msg) && !/Blinkit|Amazon|Soap/.test(msg.split("By category")[0]), msg);
const gm = await T("fam-message").innerText();
rec("G3b something tagged to the group and to Sachin, who is not on its member list, is in the statement in his name, at ₹500", /Sachin - Plumber - ₹500/.test(gm) && (await T("fam-exp-line").count()) === 6, gm);
rec("G3c items given to the GROUP on a manual Blinkit entry show as its items with amounts (not the category), and not the item that was not the group's", /Body Wash - ₹120\nHand Wash - ₹90\nChakki Atta - ₹250\nCharges - ₹10/.test(gm) && !/Own shampoo/.test(gm), gm);
await T("fam-detail-vendor").click(); await p.waitForTimeout(300);
const short = await T("fam-message").innerText();
rec("G4 'Vendor only' gives the short message: no items or categories on the lines (the separate By category box is unchanged)", !/Milk|Dairy|Lifestyle/.test(short.split("By category")[0]) && /Blinkit - ₹225/.test(short), short);
await T("fam-detail-smart").click(); await p.waitForTimeout(300);
rec("G5 switching back restores the detail", /Xena - Milk 1 L - ₹70/.test(await T("fam-message").innerText()), {});
// ---- a person's statement
await home();
await p.getByText(/^people$/i).last().dispatchEvent("click"); await p.waitForTimeout(900);
await p.getByText("Xena", { exact: true }).first().dispatchEvent("click"); await p.waitForTimeout(800);
await p.getByText(/EXISTING CAPABILITIES/).first().dispatchEvent("click").catch(() => {}); await p.waitForTimeout(500);
await T("person-statement-share").scrollIntoViewIfNeeded().catch(() => {}); await T("person-statement-share").dispatchEvent("click"); await p.waitForTimeout(800);
await T("stmt-preset-all").click().catch(() => {}); await p.waitForTimeout(500);
const lines = (await T("sel-line").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
rec("P1 Xena's tick-list says what each line was for", lines.some(l => /^Milk 1 L ₹70 Bread ₹45 Paneer ₹110 Blinkit/.test(l) && !/Soap/.test(l)) && lines.some(l => /^Dairy Blinkit/.test(l)) && lines.some(l => /^Lifestyle Amazon/.test(l)), lines);
const pm = await T("stmt-message").innerText();
rec("P2 her message has one line per item, then the sub-category, category and the vendor-only entry, and the right total (₹1,463)", /Milk 1 L - ₹70\nBread - ₹45\nPaneer - ₹110\nDairy - ₹260\nLifestyle - ₹678\nCash to vendor - ₹300/.test(pm) && /Total = ₹1,463/.test(pm), pm);
await T("ps-detail-vendor").click(); await p.waitForTimeout(300);
rec("P3 'Vendor only' gives the short message with the same total", !/Milk|Dairy/.test(await T("stmt-message").innerText()) && /Total = ₹1,463/.test(await T("stmt-message").innerText()), {});
rec("Z1 no page errors", errors.length === 0, errors.slice(0, 2));
await b.close(); try { process.kill(-server.pid); } catch {}
const bad = results.filter(r => !r.pass).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
