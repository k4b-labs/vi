// Kontrola spojů kreslených ikon (7. 12. 2026: „ať se to neopakuje“). Na ukázce demo/index.html
// vykreslí každou ikonu a hledá úzké klínky pozadí mezi díly (scripts/icon-joints-lib.js). Prověřená místa,
// kde je mezera záměrná (žebra radiátoru, lopatky, vločka…), jsou v scripts/icon-joints-ok.json.
// Spuštění: v jednom okně `npm run demo`, ve druhém `node scripts/check-icon-joints.mjs`.
// Po prověření nových míst: `node scripts/check-icon-joints.mjs --update` (zapíše současný stav jako prověřený).
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const OK_FILE = new URL("./icon-joints-ok.json", import.meta.url);
const update = process.argv.includes("--update");
const ok = update ? {} : JSON.parse(readFileSync(OK_FILE, "utf8"));
const browser = await chromium.launch({ channel: "chrome" });
let found;
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await page.goto("http://localhost:5173/demo/index.html");
  await page.waitForTimeout(2000);
  found = await page.evaluate(async () => {
    await import("/scripts/icon-joints-lib.js");
    return window.viJoints.scan();
  });
} finally {
  await browser.close();
}

if (update) {
  const out = Object.fromEntries(Object.entries(found).map(([id, c]) => [id, c.map(([x, y]) => [x, y])]));
  writeFileSync(OK_FILE, JSON.stringify(out, null, 0).replace(/\],"/g, '],\n"') + "\n");
  console.log(`Zapsáno ${Object.keys(out).length} ikon s prověřenými mezerami.`);
} else {
  let bad = 0;
  for (const [id, comps] of Object.entries(found)) {
    const known = ok[id] ?? [];
    const fresh = comps.filter(([x, y]) => !known.some(([a, b]) => Math.abs(a - x) <= 1.5 && Math.abs(b - y) <= 1.5));
    if (!fresh.length) continue;
    bad += fresh.length;
    console.log(`${id}: mezera mezi díly u ${fresh.map(([x, y]) => `${x},${y}`).join(" · ")} (souřadnice v 48×48)`);
  }
  if (bad) {
    console.log(`\n${bad} nových míst, kde prosvítá pozadí. Oprav spoj (díl pod sousední), nebo po prověření --update.`);
    process.exit(1);
  }
  console.log("Spoje ikon v pořádku.");
}
