// Snímky karet pro kontrolní seznam (DESIGN.md, Kvalita) v šířkách 280, 380 a 640 px.
// Použije Chrome nainstalovaný v počítači (playwright-core, nic se nestahuje).
// Spuštění: v jednom okně `npm run demo`, ve druhém `npm run snapshots`. Výsledek: docs/snimky/.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// OUT=<složka> uloží snímky jinam (porovnání před a po změně).
const out = process.env.OUT || join(dirname(fileURLToPath(import.meta.url)), "..", "..", "docs", "snimky");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const pages = [["snimky.html", "rezim"], ["svetlo.html", "svetlo"], ["tlacitko.html", "tlacitko"], ["prepinac.html", "prepinac"], ["senzor.html", "senzor"], ["graf.html", "graf"], ["entity.html", "entity"], ["sceny.html", "sceny"], ["rolety.html", "rolety"], ["zamek.html", "zamek"], ["zabezpeceni.html", "zabezpeceni"], ["robot.html", "robot"], ["auto.html", "auto"], ["rekuperace.html", "rekuperace"], ["ventilator.html", "ventilator"], ["casovac.html", "casovac"], ["spotrebic.html", "spotrebic"], ["baterie.html", "baterie"], ["upozorneni.html", "upozorneni"], ["nabijecka.html", "nabijecka"], ["domaci-baterie.html", "domaci-baterie"], ["led-pasek.html", "led-pasek"], ["kalendar.html", "kalendar"], ["mapa-site.html", "mapa-site"], ["porty.html", "porty"], ["zigbee.html", "zigbee"], ["mistnost.html", "mistnost"], ["osoba.html", "osoba"], ["zavlazovani.html", "zavlazovani"], ["univerzalni.html", "univerzalni"], ["hodiny.html", "hodiny"], ["tiskarna.html", "tiskarna"], ["kamera.html", "kamera"], ["bazen.html", "bazen"], ["foto.html", "foto"], ["obrazek.html", "obrazek"], ["pocasi.html", "pocasi"], ["termostat.html", "termostat"], ["audio.html", "audio"], ["televize.html", "televize"], ["topeni.html", "topeni"], ["energie.html", "energie"], ["oblouky.html", "oblouky"]].filter(([, p]) => !process.env.ONLY || p === process.env.ONLY);
  const jobs = pages.flatMap(([pageName, prefix]) => [280, 380, 640].map((w) => ({ pageName, prefix, w })));
  // Souběžně po šesti stránkách (JOBS=<počet>): celý běh trvá zlomek času.
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { pageName, prefix, w } = job;
      const page = await browser.newPage({ viewport: { width: w * 2 + 64, height: 900 }, deviceScaleFactor: 1 });
      await page.goto(`http://localhost:5173/demo/${pageName}?w=${w}`);
      await page.waitForTimeout(1200);
      const file = join(out, `${prefix}-${w}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log("Uloženo:", file);
      await page.close();
    }
  };
  await Promise.all(Array.from({ length: Number(process.env.JOBS) || 6 }, worker));
} finally {
  await browser.close();
}
