// Snímky karet pro kontrolní seznam (DESIGN.md, Kvalita) v šířkách 280, 380 a 640 px.
// Použije Chrome nainstalovaný v počítači (playwright-core, nic se nestahuje).
// Spuštění: v jednom okně `npm run demo`, ve druhém `npm run snapshots`. Výsledek: docs/snimky/.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "docs", "snimky");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [pageName, prefix] of [["snimky.html", "rezim"], ["svetlo.html", "svetlo"], ["tlacitko.html", "tlacitko"], ["prepinac.html", "prepinac"], ["senzor.html", "senzor"], ["graf.html", "graf"], ["entity.html", "entity"], ["sceny.html", "sceny"], ["rolety.html", "rolety"], ["zamek.html", "zamek"], ["zabezpeceni.html", "zabezpeceni"], ["robot.html", "robot"], ["auto.html", "auto"], ["rekuperace.html", "rekuperace"], ["ventilator.html", "ventilator"], ["casovac.html", "casovac"], ["spotrebic.html", "spotrebic"], ["baterie.html", "baterie"], ["upozorneni.html", "upozorneni"], ["nabijecka.html", "nabijecka"], ["domaci-baterie.html", "domaci-baterie"], ["kalendar.html", "kalendar"], ["mistnost.html", "mistnost"], ["osoba.html", "osoba"], ["zavlazovani.html", "zavlazovani"], ["univerzalni.html", "univerzalni"], ["hodiny.html", "hodiny"], ["tiskarna.html", "tiskarna"], ["kamera.html", "kamera"], ["bazen.html", "bazen"], ["foto.html", "foto"], ["obrazek.html", "obrazek"], ["pocasi.html", "pocasi"], ["termostat.html", "termostat"], ["audio.html", "audio"], ["topeni.html", "topeni"], ["energie.html", "energie"], ["oblouky.html", "oblouky"]].filter(([, p]) => !process.env.ONLY || p === process.env.ONLY))
  for (const w of [280, 380, 640]) {
    const page = await browser.newPage({ viewport: { width: w * 2 + 64, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(`http://localhost:5173/demo/${pageName}?w=${w}`);
    await page.waitForTimeout(1200);
    const file = join(out, `${prefix}-${w}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.log("Uloženo:", file);
    await page.close();
  }
} finally {
  await browser.close();
}
