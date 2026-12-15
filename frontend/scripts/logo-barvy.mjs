// Barevné varianty loga Vi z původních křivek (docs/brand/vi-barvy.html + vi-barvy.png).
// Spuštění: node scripts/logo-barvy.mjs (ve složce frontend). Používá nainstalovaný Chrome.
import { chromium } from "playwright-core";
import { writeFileSync, readFileSync } from "node:fs";
import { viLogoSvg, VI_ORIGINAL, VI_DARK } from "../src/core/logo-shapes.ts";

const brandDir = new URL("../../docs/brand/", import.meta.url);
// [písmeno, název, popis, barvy na světlém, barvy na tmavém skle]
const P = [
  ["A", "Původní", "tvoje fialová → tyrkysová; na tmavém zesvětlená", VI_ORIGINAL, VI_DARK],
  ["B", "Akcent Vi", "azurová → růžová → jantarová, výchozí přechod tématu",
    { deep: "#1f7fc8", mid: "#d63a8c", bright: "#f0961c", glow: "#ffc76a" },
    { deep: "#35c6ff", mid: "#ff4fa3", bright: "#ffb43a", glow: "#ffe0a0" }],
  ["C", "Noc", "indigová → azurová, klidná a technická",
    { deep: "#2e2f8f", mid: "#3a62d8", bright: "#22a6e6", glow: "#7fd3ff" },
    { deep: "#6b6bff", mid: "#4f8dff", bright: "#35c6ff", glow: "#a8e6ff" }],
  ["D", "Polární záře", "fialová → tyrkysová → svěží zelená",
    { deep: "#5a34b8", mid: "#10968f", bright: "#2fbf6a", glow: "#a3e635" },
    { deep: "#a07bff", mid: "#2dd4bf", bright: "#6ee7a0", glow: "#d9f99d" }],
  ["E", "Západ slunce", "purpurová → jantarová, teplá",
    { deep: "#8a1f5a", mid: "#d6406a", bright: "#f0901c", glow: "#ffc76a" },
    { deep: "#ff4fa3", mid: "#ff7a6b", bright: "#ffb43a", glow: "#ffe0a0" }],
  ["F", "Ocel", "modrá ocel jako logo K4B Labs",
    { deep: "#1d3f63", mid: "#3b7ea8", bright: "#6fb3d6", glow: "#c4e6f5" },
    { deep: "#5c8fc0", mid: "#7fb8dc", bright: "#a8dcf2", glow: "#e6f6ff" }],
  ["G", "Jednobarevné", "grafit na světlém, bílá na tmavém",
    { deep: "#1d2028", mid: "#1d2028", bright: "#1d2028", glow: "#3a3f4c" },
    { deep: "#e8eaf0", mid: "#ffffff", bright: "#ffffff", glow: "#ffffff" }],
];

const tile = (svg, size) =>
  `<div class="tile" style="width:${size}px;height:${size}px;border-radius:${size * 0.24}px"><div style="width:76%">${svg}</div></div>`;

const rows = P.map(([k, name, note, light, dark], i) => `
  <section>
    <h2><b>${k}</b> ${name}<small>${note}</small></h2>
    <div class="row">
      <div class="light"><div style="width:190px">${viLogoSvg(light, `l${i}`)}</div></div>
      <div class="dark"><div class="orb"></div><div style="width:190px;position:relative">${viLogoSvg(dark, `d${i}`)}</div></div>
      <div class="dark small"><div class="orb"></div>${tile(viLogoSvg(dark, `t${i}`), 128)}${tile(viLogoSvg(dark, `u${i}`), 48)}${tile(viLogoSvg(dark, `v${i}`), 24)}</div>
      <div class="side"><div class="item"><span style="width:24px">${viLogoSvg(dark, `s${i}`)}</span>Vi</div><div class="item dim">Přehled</div><div class="item dim">Energie</div></div>
    </div>
  </section>`).join("");

const k4b = readFileSync(new URL("k4b-logo-original.svg", brandDir), "utf8").replace(/ width="\d+" height="\d+"/, "");
const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Logo Vi – barvy</title><style>
  body{margin:0;padding:28px;background:#0c0e13;color:#e8eaf0;font:14px/1.4 system-ui,sans-serif}
  h1{font-size:22px;margin:0 0 4px} p.l{margin:0 0 22px;color:#9aa0ad}
  section{margin-bottom:18px} h2{font-size:15px;margin:0 0 8px;display:flex;gap:10px;align-items:baseline}
  h2 b{background:#ff4fa3;color:#fff;border-radius:6px;padding:0 7px} h2 small{color:#9aa0ad;font-weight:400}
  .row{display:grid;grid-template-columns:270px 270px 300px 170px;gap:12px}
  .light,.dark{height:170px;border-radius:20px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}
  .light{background:#eef1f2}
  .dark{background:linear-gradient(135deg,#1b1f2a,#0e1016);border:1px solid #ffffff1f}
  .orb{position:absolute;width:220px;height:220px;border-radius:50%;background:radial-gradient(#35c6ff44,transparent 70%);left:-60px;top:-80px}
  .small{gap:18px}
  .tile{position:relative;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#ffffff1c,#ffffff08);border:1px solid #ffffff26}
  .side{background:#14171e;border-radius:20px;padding:14px 10px;display:flex;flex-direction:column;gap:6px}
  .item{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:10px;background:#ffffff12;font-weight:600}
  .item span{display:inline-block} .dim{background:none;color:#8a90a0;font-weight:400}
  .k4b{display:flex;gap:12px}
</style></head><body>
  <h1>Logo Vi – barevné varianty pro téma</h1>
  <p class="l">Tvoje křivky, jen jiné barvy. Zleva: světlé pozadí · tmavé sklo · ikona na skleněné dlaždici (128, 48 a 24 px) · položka v menu HA.</p>
  ${rows}
  <h2>K4B Labs <small>tvůj soubor beze změny</small></h2>
  <div class="k4b"><div class="light" style="width:270px"><div style="width:220px">${k4b}</div></div></div>
</body></html>`;
writeFileSync(new URL("vi-barvy.html", brandDir), html);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1110, height: 800 } });
await p.setContent(html);
await p.screenshot({ path: decodeURIComponent(new URL("vi-barvy.png", brandDir).pathname.slice(1)), fullPage: true });
await b.close();
console.log("hotovo");
