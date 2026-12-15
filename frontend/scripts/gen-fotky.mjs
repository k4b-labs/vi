// Zkušební „fotky“ pro Fotorámeček: kreslené krajiny (žádné cizí obrázky, nic z internetu).
// Spuštění: node scripts/gen-fotky.mjs  (výsledek demo/foto/)
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "demo", "foto");
mkdirSync(out, { recursive: true });

const hills = (w, h, y, amp, color, phase) => {
  let d = `M0 ${h}`;
  for (let x = 0; x <= w; x += 20) d += ` L${x} ${y + Math.sin(x / 140 + phase) * amp + Math.sin(x / 51 + phase * 2) * amp * 0.3}`;
  return `<path d="${d} L${w} ${h}Z" fill="${color}"/>`;
};
const scene = ([sky1, sky2, sun, back, mid, front, label], w, h, phase) => `<!doctype html><body style="margin:0">
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#s)"/>
<circle cx="${w * 0.72}" cy="${h * 0.28}" r="${Math.min(w, h) * 0.09}" fill="${sun}"/>
${hills(w, h, h * 0.55, h * 0.08, back, phase)}${hills(w, h, h * 0.68, h * 0.06, mid, phase + 2)}${hills(w, h, h * 0.82, h * 0.04, front, phase + 4)}
<text x="${w * 0.05}" y="${h * 0.12}" font-family="Segoe UI" font-size="${Math.min(w, h) * 0.07}" fill="#ffffff" opacity="0.85">${label}</text>
</svg>`;

const PHOTOS = [
  ["Dovolená u moře/IMG_20260714_183000", ["#2b6cb0", "#fbd38d", "#fff5c0", "#2c7a7b", "#2b6cb0", "#1a365d", "Moře"], 1600, 1200],
  ["Dovolená u moře/IMG_20260715_090500", ["#63b3ed", "#ebf8ff", "#fffbe0", "#4fd1c5", "#319795", "#d69e2e", "Pláž"], 1600, 1200],
  ["Dovolená u moře/IMG_20260716_201200", ["#44337a", "#f6ad55", "#fed7aa", "#553c9a", "#322659", "#1a1033", "Západ slunce"], 1200, 1600],
  ["Zahrada/2026-05-02 jaro", ["#90cdf4", "#f0fff4", "#fffff0", "#68d391", "#38a169", "#22543d", "Jaro"], 1600, 1200],
  ["Zahrada/2026-10-11 podzim", ["#a0aec0", "#fefcbf", "#feebc8", "#dd6b20", "#c05621", "#7b341e", "Podzim"], 1920, 1080],
  ["Zahrada/PXL_20260120_120000", ["#718096", "#e2e8f0", "#ffffff", "#cbd5e0", "#e2e8f0", "#f7fafc", "Zima"], 1600, 1200],
];
const browser = await chromium.launch({ channel: "chrome" });
try {
  let i = 0;
  for (const [name, look, w, h] of PHOTOS) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(scene(look, w, h, i * 1.7));
    const file = join(out, `${name}.jpg`);
    mkdirSync(dirname(file), { recursive: true });
    await page.screenshot({ path: file, type: "jpeg", quality: 78 });
    await page.close();
    console.log(file);
    i++;
  }
} finally {
  await browser.close();
}
