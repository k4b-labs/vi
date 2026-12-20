// Audit editorů (28. 11. 2026): otevře demo/audit-editoru.html (běžící `npm run demo`), u každé karty
// rozbalí celý editor a uloží osnovu (sekce → skupiny → pole). Hlásí nepřeložené klíče („light.part_more“).
// Použití: node scripts/audit-editoru.mjs [soubor-s-osnovou] [parametry stránky, např. "podoba=minimal&karty=light,mode"]
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("CHYBA stránky:", e.message));
await p.goto(`http://localhost:5173/demo/audit-editoru.html${process.argv[3] ? `?${process.argv[3]}` : ""}`);
await p.waitForFunction(() => window.__audit, null, { timeout: 120000 });
const r = await p.evaluate(() => window.__audit);
await b.close();
let out = "";
const raw = [];
const ok = /^(light|switch|sensor|climate|media_player|input_select|select)\.[a-z_]+$/;
for (const [k, v] of Object.entries(r)) {
  if (k.endsWith(":essential")) continue;
  out += `\n===== ${k} (${v.length})\n` + v.join("\n") + "\n";
  for (const line of v) {
    const t = line.replace(/^[\s·▸#]+/, "");
    for (const w of t.split(" · ")) if (/^[a-z]+\.[a-z_]+$/.test(w) && !ok.test(w)) raw.push(`${k}: ${w}`);
  }
}
if (process.argv[2]) writeFileSync(process.argv[2], out);
// Úroveň Nezbytné: nic navíc a v Rozložení podoba nebo šířka (Vi final, fáze 3).
const ess = Object.entries(r).filter(([k, v]) => k.endsWith(":essential") && v.length).map(([k, v]) => `${k}: ${v.join("; ")}`);
if (ess.length) {
  console.log(`Úroveň Nezbytné (${ess.length}):\n` + ess.join("\n"));
  process.exit(1);
}
if (raw.length) {
  console.log(`Nepřeložené klíče v editorech (${raw.length}):\n` + [...new Set(raw)].join("\n"));
  process.exit(1);
}
console.log(`Editory: ${Object.keys(r).length} karet, bez nepřeložených klíčů.`);
