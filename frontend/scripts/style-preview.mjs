// Náhled čitelnosti stylů: vybrané karty ve vybraných stylech na tmavém a světlém HA, Plný i Sklo.
// Spuštění: v jednom okně `npm run demo`, ve druhém `node scripts/style-preview.mjs <výstup.jpg> [nadpis]`.
import { readFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const out = process.argv[2] ?? "styly-nahled.jpg";
const title = process.argv[3] ?? "Čitelnost stylů";
// [stránka, pořadí položky .item, popis]
const CARDS = [
  ["topeni", 0, "Topení"],
  ["snimky", 0, "Režim"],
  ["senzor", 0, "Senzor"],
  ["termostat", 0, "Termostat"],
];
const CONDS = [
  ["night", "#111318", "solid", "Noc · tmavé HA"],
  ["night", "#f3f4f6", "glass", "Noc · Sklo · světlé HA"],
  ["milk", "#f3f4f6", "solid", "Mléčné · světlé HA"],
  ["paper", "#f3f4f6", "solid", "Papír · světlé HA"],
  ["glacier", "#111318", "glass", "Ledovec · Sklo · tmavé HA"],
];
const dir = join(tmpdir(), "vi-style-preview");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const cells = [];
try {
  for (const [name, idx, label] of CARDS) {
    const page = await browser.newPage({ viewport: { width: 900, height: 1000 }, deviceScaleFactor: 1 });
    await page.goto(`http://localhost:5173/demo/${name}.html?w=380`);
    await page.waitForTimeout(1200);
    for (const [pal, bg, surface, cl] of CONDS) {
      await page.evaluate(
        async ({ pal, bg, surface }) => {
          const { PALETTES } = await import("/src/tokens/palettes.ts");
          const { applyTokens } = await import("/src/tokens/engine.ts");
          const p = PALETTES.find((x) => x.id === pal);
          applyTokens({ ...p.tokens, "glass-mode": surface });
          document.documentElement.style.background = bg;
          document.documentElement.style.setProperty("--primary-background-color", bg);
          document.body.style.background = bg;
          for (const c of document.querySelectorAll("*"))
            if (c.tagName.startsWith("VI-") && c.tagName.endsWith("-CARD")) c.toggleAttribute("data-glass", surface === "glass");
          await new Promise((r) => setTimeout(r, 450));
        },
        { pal, bg, surface },
      );
      const item = page.locator(".item").nth(idx);
      const file = join(dir, `${name}-${pal}-${surface}-${bg.slice(1)}.png`);
      await item.screenshot({ path: file });
      cells.push({ label, cl, bg, img: readFileSync(file).toString("base64") });
    }
    await page.close();
  }
  const cols = CONDS.length;
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#2a2c33;font:13px system-ui;color:#eee}
  h1{font-size:18px;margin:0 0 10px}.g{display:grid;grid-template-columns:repeat(${cols},400px);gap:8px}
  .c{padding:10px;border-radius:10px}.c div{margin-bottom:6px;font-weight:600}.c img{width:380px;display:block}</style>
  <h1>${title}</h1><div class="g">${cells
    .map((c) => `<div class="c" style="background:${c.bg};color:${c.bg === "#111318" ? "#ddd" : "#222"}"><div>${c.label} · ${c.cl}</div><img src="data:image/png;base64,${c.img}"></div>`)
    .join("")}</div>`;
  const page = await browser.newPage({ viewport: { width: cols * 408 + 40, height: 800 } });
  await page.setContent(html);
  await page.waitForTimeout(300);
  await page.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 80 });
} finally {
  await browser.close();
}
console.log("hotovo", out);
