// Názorná ukázka povrchu Sklo: stejná karta na barevném pozadí s různou hustotou spodní vrstvy
// (glass-floor) a pro srovnání povrch Plný. Spuštění (při `npm run demo`):
//   node scripts/glass-preview.mjs <výstup.jpg> [paleta]
import { readFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const out = process.argv[2] ?? "sklo.jpg";
const pal = process.argv[3] ?? "night";
const BGS = {
  "Tvé pozadí (fialovo-růžové)": "radial-gradient(circle at 20% 30%, #c0307a 0 18%, transparent 40%), radial-gradient(circle at 80% 70%, #6a2bd1 0 15%, transparent 42%), linear-gradient(135deg, #17142a, #3a1840 55%, #12101e)",
  "Světlé HA": "radial-gradient(circle at 25% 35%, #ffd0e4 0 16%, transparent 38%), radial-gradient(circle at 75% 65%, #cfe0ff 0 14%, transparent 40%), #f3f4f6",
};
// [popis, krytí glass-floor (průhlednost = 100 % − krytí), povrch]
const FLOORS = [
  ["Průhlednost 100 %", "0%", "glass"],
  ["Průhlednost 60 %", "40%", "glass"],
  ["Průhlednost Auto", "auto", "glass"],
  ["Plný povrch", "auto", "solid"],
];
const dir = join(tmpdir(), "vi-glass-preview");
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const cells = [];
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 1000 } });
  await page.goto("http://localhost:5173/demo/snimky.html?w=380");
  await page.waitForTimeout(1200);
  let i = 0;
  for (const [bgName, bg] of Object.entries(BGS))
    for (const [label, floor, mode] of FLOORS) {
      // Dvakrát: karta po změně povrchu překresluje až po události tokenů.
      for (let k = 0; k < 2; k++) await page.evaluate(
        async ({ pal, bg, floor, mode }) => {
          const { PALETTES } = await import("/src/tokens/palettes.ts");
          const { applyTokens } = await import("/src/tokens/engine.ts");
          // Barva pozadí pro Auto: jako motiv HA (--primary-background-color).
          document.documentElement.style.setProperty("--primary-background-color", bg.includes("#f3f4f6") ? "#f3f4f6" : "#1a1528");
          applyTokens({ ...PALETTES.find((x) => x.id === pal).tokens, "glass-mode": mode, "glass-floor": floor });
          const item = document.querySelector(".item");
          item.style.background = bg;
          item.style.padding = "28px";
          item.style.color = "transparent";
          const card = item.querySelector("vi-mode-card");
          card.toggleAttribute("data-glass", mode === "glass");
          await new Promise((r) => setTimeout(r, 450));
          card.toggleAttribute("data-glass", mode === "glass");
          await new Promise((r) => setTimeout(r, 300));
        },
        { pal, bg, floor, mode },
      );
      const file = join(dir, `${i++}.png`);
      await page.locator(".item").first().screenshot({ path: file });
      cells.push({ label: `${bgName} · ${label}`, img: readFileSync(file).toString("base64") });
    }
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#22242a;font:14px system-ui;color:#eee}
  .g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.c div{margin-bottom:6px;font-weight:600}.c img{width:100%;display:block;border-radius:8px}</style>
  <div class="g">${cells.map((c) => `<div class="c"><div>${c.label}</div><img src="data:image/png;base64,${c.img}"></div>`).join("")}</div>`;
  const p2 = await browser.newPage({ viewport: { width: 1800, height: 900 } });
  await p2.setContent(html);
  await p2.waitForTimeout(300);
  await p2.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 80 });
} finally {
  await browser.close();
}
console.log("hotovo", out);
