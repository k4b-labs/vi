// Porovná dvě složky snímků (před a po změně): node scripts/compare-snapshots.mjs <před> <po>.
// Vypíše snímky, které se liší (velikost, nebo oblast a počet změněných bodů). Animace dělají malé rozdíly.
import { chromium } from "playwright-core";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const [a, b] = process.argv.slice(2);
const files = readdirSync(a).filter((f) => f.endsWith(".png"));
const total = files.length;
const browser = await chromium.launch({ channel: "chrome" });
let same = 0;
const worker = async () => {
  const page = await browser.newPage();
  for (let f = files.shift(); f; f = files.shift()) {
    const urls = [a, b].map((d) => `data:image/png;base64,${readFileSync(join(d, f)).toString("base64")}`);
    const r = await page.evaluate(async (list) => {
      const data = await Promise.all(list.map(async (u) => {
        const bmp = await createImageBitmap(await (await fetch(u)).blob());
        const c = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d");
        c.drawImage(bmp, 0, 0);
        return c.getImageData(0, 0, bmp.width, bmp.height);
      }));
      const [x, y] = data;
      if (x.width !== y.width || x.height !== y.height) return `velikost ${x.width}×${x.height} → ${y.width}×${y.height}`;
      let n = 0, x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
      for (let i = 0; i < x.data.length; i += 4) {
        if (Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2])) < 24) continue;
        n++;
        const px = (i / 4) % x.width, py = Math.floor(i / 4 / x.width);
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      return n ? `${n} bodů v ${x0},${y0}–${x1},${y1}` : "";
    }, urls);
    if (r) console.log(f, r);
    else same++;
  }
};
await Promise.all(Array.from({ length: 6 }, worker));
console.log(`Stejných ${same} z ${total}`);
await browser.close();
