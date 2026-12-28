// Loga tématu Vi a firmy K4B Labs (27. 11. 2026: jeho SVG v docs/brand/*-original.svg; Vi přebarvitelné v src/core/logo-shapes.ts).
// Výstup: docs/brand/vi-* a k4b-* (k4b-avatar-github.png pro github.com/k4b-labs)
// a ikona integrace custom_components/vi/brand (icon, dark_icon, icon@2x, logo, dark_logo pro HA a Marketplace).
// Spuštění: node scripts/brand.mjs (ve složce frontend). Používá nainstalovaný Chrome, internet nepotřebuje.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { readFileSync } from "node:fs";
import { viLogoSvg, VI_ORIGINAL, VI_DARK } from "../src/core/logo-shapes.ts";

const here = dirname(fileURLToPath(import.meta.url));
const docs = join(here, "..", "..", "docs", "brand");
const brand = join(here, "..", "..", "custom_components", "vi", "brand");
mkdirSync(brand, { recursive: true });
mkdirSync(docs, { recursive: true });

// Ikona: logo uprostřed čtverce. Na tmavé skleněné dlaždici pro GitHub a dokumentaci.
const darkTile = (svg) =>
  `<div style="width:256px;height:256px;border-radius:60px;background:linear-gradient(135deg,#262a37,#0f1116);display:flex;align-items:center;justify-content:center;box-shadow:inset 0 0 0 1.5px #ffffff1f"><div style="width:190px">${svg}</div></div>`;

writeFileSync(join(docs, "vi-logo.svg"), viLogoSvg(VI_ORIGINAL, "vi"));
writeFileSync(join(docs, "vi-logo-dark.svg"), viLogoSvg(VI_DARK, "vi"));
// Logo K4B Labs: soubor beze změny (bez pevné šířky, aby se přizpůsobilo).
const k4bLogoSvg = () => readFileSync(join(docs, "k4b-logo-original.svg"), "utf8").replace(/ width="\d+" height="\d+"/, "");

const box = (svg, w) => `<div style="width:${w}px">${svg}</div>`;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const shot = async (html, file, scale = 1) => {
    await page.setViewportSize({ width: 1800, height: 1000 });
    await page.setContent(`<html><body style="margin:0;background:transparent"><div id="x" style="display:inline-block;zoom:${scale}">${html}</div></body></html>`);
    await page.locator("#x").screenshot({ path: join(docs, file), omitBackground: true });
    console.log("Uloženo:", file);
  };
  const icon = (pal, size) => `<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center"><div style="width:${size * 0.94}px">${viLogoSvg(pal, "i")}</div></div>`;
  await shot(icon(VI_ORIGINAL, 256), "vi-icon.png");
  await shot(icon(VI_ORIGINAL, 256), "vi-icon@2x.png", 2);
  await shot(icon(VI_DARK, 256), "vi-icon-dark.png");
  await shot(icon(VI_DARK, 256), "vi-icon-dark@2x.png", 2);
  await shot(box(viLogoSvg(VI_ORIGINAL, "l"), 520), "vi-logo-light.png");
  await shot(box(viLogoSvg(VI_DARK, "d"), 520), "vi-logo-dark.png");
  // Poloviční velikost pro HA: logo.png smí mít kratší stranu jen 128–256 px, logo@2x.png 256–512 px (kontroluje hassfest).
  await shot(box(viLogoSvg(VI_ORIGINAL, "l"), 260), "vi-logo-light-260.png");
  await shot(box(viLogoSvg(VI_DARK, "d"), 260), "vi-logo-dark-260.png");
  await shot(darkTile(viLogoSvg(VI_DARK, "t")), "vi-tile.png");
  await shot(`<div style="width:500px;height:500px;background:#e9edee;display:flex;align-items:center;justify-content:center">${box(k4bLogoSvg(), 380)}</div>`, "k4b-avatar-github.png");
  await shot(box(k4bLogoSvg(), 640), "k4b-logo.png");
} finally {
  await browser.close();
}
// Ikona integrace pro HA a Marketplace (dark_* pro tmavý motiv HA).
copyFileSync(join(docs, "vi-icon.png"), join(brand, "icon.png"));
copyFileSync(join(docs, "vi-icon@2x.png"), join(brand, "icon@2x.png"));
copyFileSync(join(docs, "vi-icon-dark.png"), join(brand, "dark_icon.png"));
copyFileSync(join(docs, "vi-icon-dark@2x.png"), join(brand, "dark_icon@2x.png"));
copyFileSync(join(docs, "vi-logo-light-260.png"), join(brand, "logo.png"));
copyFileSync(join(docs, "vi-logo-light.png"), join(brand, "logo@2x.png"));
copyFileSync(join(docs, "vi-logo-dark-260.png"), join(brand, "dark_logo.png"));
copyFileSync(join(docs, "vi-logo-dark.png"), join(brand, "dark_logo@2x.png"));
console.log("Ikona integrace hotová.");
