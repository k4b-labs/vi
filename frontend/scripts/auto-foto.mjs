// Obrázky karty Auto z fotek na zeleném pozadí (docs/navrhy/auto-foto, od uživatele z Gemini): vyklíčuje zelenou,
// z obrázku se vším otevřeným vystřihne jednotlivé dveře a kapotu a složí otevřený kufr (vnitřek z druhé
// verze + víko ze zavřeného auta zvednuté od střechy). Výstup: auto-foto/hotovo/*.webp a nahled.png.
// Spuštění: node scripts/auto-foto.mjs [sada]  (bez sady první auto, „2“ druhé: soubory auto2-*, shora2-*).
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../../docs/navrhy/auto-foto");
const SET = process.argv[2] ?? "";
const out = join(dir, `hotovo${SET}`);

// Rámečky dílů v souřadnicích 1344 × 756 (auto přídí doleva, spodní strana = levá / řidič). Pravá = zrcadlo.
const SHAPES = {
  "": {
    mid: 378.5,
    hinge: 984,
    fl: [[478, 497], [714, 497], [712, 570], [701, 732], [610, 732], [478, 572]],
    rl: [[714, 497], [968, 497], [968, 576], [890, 576], [890, 732], [701, 732], [712, 570]],
    hood: [[165, 185], [452, 185], [474, 228], [426, 300], [426, 455], [474, 532], [452, 575], [165, 575]],
    inside: [[984, 246], [1148, 246], [1148, 502], [984, 502]],
    lid: [[984, 258], [1052, 260], [1112, 268], [1142, 292], [1158, 332], [1160, 428], [1142, 466], [1112, 490], [1052, 497], [984, 499]],
    red: [[984, 246], [1166, 262], [1166, 490], [984, 502]],
  },
  // Třetí auto (hatchback s nabíjecími dvířky): kufr je na obrázku správně (bez skládání víka), spodní
  // světlo se umaže, nabíjení: 3D obrázek s kabelem a kabel v pohledu shora jako vrstva.
  3: {
    mid: 379,
    fl: [[484, 494], [740, 494], [731, 560], [731, 722], [610, 722], [484, 582]],
    rl: [[740, 494], [968, 494], [968, 582], [900, 582], [900, 722], [731, 722], [731, 560]],
    hood: [[184, 190], [452, 190], [452, 215], [420, 300], [420, 455], [452, 545], [452, 570], [184, 570]],
    inside: [[930, 245], [1162, 245], [1162, 508], [930, 508]],
    red: [[942, 258], [1146, 250], [1146, 502], [942, 492]],
    charge: [[962, 538], [1070, 538], [1070, 756], [962, 756]],
    erase3d: [[330, 427], [343, 422], [385, 419], [425, 416], [466, 415], [470, 423], [462, 437], [447, 447], [405, 450], [363, 448], [336, 441], [329, 434]],
  },
  2: {
    mid: 379,
    hinge: 975,
    fl: [[448, 515], [716, 515], [712, 574], [702, 740], [600, 740], [448, 590]],
    rl: [[716, 515], [962, 515], [962, 598], [900, 598], [900, 740], [702, 740], [712, 574]],
    hood: [[132, 195], [428, 195], [428, 225], [402, 300], [402, 450], [444, 538], [428, 565], [132, 565]],
    inside: [[975, 248], [1176, 248], [1176, 508], [975, 508]],
    lid: [[975, 262], [1060, 264], [1125, 272], [1160, 300], [1180, 345], [1180, 418], [1160, 458], [1125, 486], [1060, 494], [975, 496]],
    red: [[975, 248], [1196, 268], [1196, 488], [975, 508]],
  },
};
mkdirSync(out, { recursive: true });
const src = Object.fromEntries(
  Object.entries({ d3: `auto${SET}-3d.png`, closed: `shora${SET}-zavrene.png`, open: `shora${SET}-otevrene.png`, trunk: `shora${SET}-otevrene_v2.png`, ...(SHAPES[SET].charge ? { d3c: `auto${SET}-nabijeni.png`, chg: `shora${SET}-nabijeni.png` } : {}) }).map(([k, f]) => [k, `data:image/png;base64,${readFileSync(join(dir, f)).toString("base64")}`]),
);

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
const files = await page.evaluate(async ({ src, shape }) => {
  const load = (u) => new Promise((ok, no) => Object.assign(new Image(), { onload() { ok(this); }, onerror: no, src: u }));
  const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
  /** Zelená → průhledná, zelený odlesk na hranách pryč. */
  const key = async (u) => {
    const img = await load(u);
    const c = canvas(img.width, img.height);
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const m = Math.max(p[i], p[i + 2]);
      const g = p[i + 1] - m;
      if (g > 25) {
        p[i + 3] = g >= 110 ? 0 : Math.round(255 * (1 - (g - 25) / 85));
        p[i + 1] = m;
      } else if (g > 0) p[i + 1] = m;
    }
    x.putImageData(d, 0, 0);
    return c;
  };
  const [d3, closed, open, trunk] = await Promise.all([key(src.d3), key(src.closed), key(src.open), key(src.trunk)]);
  const d3c = src.d3c ? await key(src.d3c) : undefined;
  const chg = src.chg ? await key(src.chg) : undefined;
  /**
   * Umazat díl 3D obrázku (spodní světlo): v každém sloupci přechod mezi barvou laku nad a pod. Barvy se
   * po sloupcích srovnají mediánem, ať v ploše nejsou pruhy; zrno jako okolní lak.
   */
  const erase = (c, pts) => {
    const k3 = c.width / 1344;
    const w = c.width;
    const m = canvas(w, c.height);
    const mx = m.getContext("2d", { willReadFrequently: true });
    mx.filter = `blur(${1.6 * k3}px)`;
    mx.beginPath();
    pts.forEach(([a, b], i) => (i ? mx.lineTo(a * k3, b * k3) : mx.moveTo(a * k3, b * k3)));
    mx.closePath();
    mx.fill();
    const mask = mx.getImageData(0, 0, w, c.height).data;
    const x = c.getContext("2d", { willReadFrequently: true });
    const d = x.getImageData(0, 0, w, c.height);
    const p = d.data;
    const xs = pts.map((q) => q[0] * k3);
    const cols = [];
    for (let cx = Math.floor(Math.min(...xs)) - 3; cx <= Math.ceil(Math.max(...xs)) + 3; cx++) {
      let top = -1;
      let bottom = -1;
      for (let cy = 0; cy < c.height; cy++)
        if (mask[(cy * w + cx) * 4 + 3] > 20) {
          if (top < 0) top = cy;
          bottom = cy;
        }
      if (top < 0) continue;
      const sample = (y) => [0, 1, 2].map((ch) => p[(y * w + cx) * 4 + ch]);
      cols.push({ cx, top, bottom, a: sample(top - 1), b: sample(bottom + 3) });
    }
    const median = (key, i, ch) => {
      const v = cols.slice(Math.max(0, i - 30), i + 31).map((o) => o[key][ch]).sort((p1, p2) => p1 - p2);
      return v[Math.floor(v.length * (key === "a" ? 0.6 : 0.5))];
    };
    let seed = 7;
    const grain = () => (((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5) * 3;
    cols.forEach((o, i) => {
      const a = [0, 1, 2].map((ch) => median("a", i, ch));
      const b = [0, 1, 2].map((ch) => median("b", i, ch));
      for (let cy = o.top - 2; cy <= o.bottom + 2; cy++) {
        const idx = (cy * w + o.cx) * 4;
        const al = mask[idx + 3] / 255;
        if (!al) continue;
        const f = Math.max(0, Math.min(1, (cy - o.top + 1) / (o.bottom - o.top + 2)));
        const g = grain();
        for (let ch = 0; ch < 3; ch++) p[idx + ch] = p[idx + ch] * (1 - al) + (a[ch] * (1 - f) + b[ch] * f + g) * al;
      }
    });
    x.putImageData(d, 0, 0);
  };
  let before;
  if (shape.erase3d) {
    before = canvas(d3.width, d3.height);
    before.getContext("2d").drawImage(d3, 0, 0);
    erase(d3, shape.erase3d);
    if (d3c) erase(d3c, shape.erase3d);
  }
  const W = closed.width;
  const H = closed.height;
  const k = W / 1344; // souřadnice níže jsou v 1344 × 756
  const path = (x, pts) => {
    x.beginPath();
    pts.forEach(([a, b], i) => (i ? x.lineTo(a * k, b * k) : x.moveTo(a * k, b * k)));
    x.closePath();
  };
  const MID = shape.mid;
  const mirror = (pts) => pts.map(([a, b]) => [a, 2 * MID - b]);
  const PARTS = { fl: shape.fl, rl: shape.rl, fr: mirror(shape.fl), rr: mirror(shape.rl), hood: shape.hood };
  /** Vrstva dílu: v rámečku dílu obrázek „otevřeno“ (přepíše i to, co po zavřeném zbylo). */
  const layer = (pts) => {
    const c = canvas(W, H);
    const x = c.getContext("2d");
    x.save();
    path(x, pts);
    x.clip();
    x.drawImage(open, 0, 0);
    x.restore();
    return c;
  };
  const layers = Object.fromEntries(Object.entries(PARTS).map(([n, pts]) => [n, layer(pts)]));

  // Kufr: vnitřek z druhé verze, nad ním víko zavřeného auta otočené kolem pantu u střechy (zkrácené a o něco širší).
  const INSIDE = shape.inside;
  const LID = shape.lid;
  const t = canvas(W, H);
  {
    const x = t.getContext("2d");
    x.save();
    path(x, INSIDE);
    x.clip();
    x.drawImage(trunk, 0, 0);
    x.restore();
    if (LID) {
    const lid = canvas(W, H);
    const l = lid.getContext("2d");
    l.save();
    path(l, LID);
    l.clip();
    l.drawImage(closed, 0, 0);
    l.restore();
    const hinge = shape.hinge * k;
    x.save();
    x.shadowColor = "rgba(0,0,0,0.65)";
    x.shadowBlur = 22 * k;
    x.shadowOffsetX = 22 * k;
    x.translate(hinge, MID * k);
    x.scale(0.42, 1.12);
    x.translate(-hinge, -MID * k);
    x.filter = "brightness(1.12)";
    x.drawImage(lid, 0, 0);
    x.restore();
    }
  }
  layers.trunk = t;
  PARTS.trunk = shape.inside;
  if (chg) {
    const c = canvas(W, H);
    const x = c.getContext("2d");
    x.save();
    path(x, shape.charge);
    x.clip();
    x.drawImage(chg, 0, 0);
    x.restore();
    layers.charge = c;
    PARTS.charge = shape.charge;
  }

  /** Složené auto se zadanými otevřenými díly. */
  const compose = (names) => {
    const c = canvas(W, H);
    const x = c.getContext("2d");
    x.drawImage(closed, 0, 0);
    for (const n of names) {
      if (n !== "trunk") {
        x.save();
        x.globalCompositeOperation = "destination-out";
        path(x, PARTS[n]);
        x.fill();
        x.restore();
      }
      x.drawImage(layers[n], 0, 0);
    }
    return c;
  };

  /** Ořez na obsah (3D) / společný ořez pohledu shora. */
  const crop = (c, box) => {
    const r = canvas(box[2], box[3]);
    r.getContext("2d").drawImage(c, box[0], box[1], box[2], box[3], 0, 0, box[2], box[3]);
    return r;
  };
  const bounds = (c) => {
    const p = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let a = c.width, b = c.height, e = 0, f = 0;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (p[(y * c.width + x) * 4 + 3] > 20) {
          a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y);
        }
    return [Math.max(0, a - 4), Math.max(0, b - 4), Math.min(c.width, e + 5) - Math.max(0, a - 4), Math.min(c.height, f + 5) - Math.max(0, b - 4)];
  };
  const all = compose(["fl", "fr", "rl", "rr", "hood", "trunk"]);
  // Společný ořez pohledu shora: se vším otevřeným i s kabelem.
  const topBox = bounds(chg ? compose(["fl", "fr", "rl", "rr", "hood", "trunk", "charge"]) : all);
  const fit = (c, w) => {
    const r = canvas(w, Math.round((c.height * w) / c.width));
    const x = r.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(c, 0, 0, r.width, r.height);
    return r;
  };
  const webp = (c) => c.toDataURL("image/webp", 0.86);
  const box3 = bounds(d3c ?? d3);
  const files = {
    "auto-3d.webp": webp(fit(crop(d3, box3), 960)),
    ...(d3c ? { "auto-nabijeni.webp": webp(fit(crop(d3c, box3), 960)) } : {}),
    "shora.webp": webp(fit(crop(closed, topBox), 720)),
  };
  for (const n of Object.keys(layers)) {
    // Pozor pro kartu: pod vrstvou dveří a kapoty je potřeba zavřené auto v rámečku dílu skrýt (maska z parts).
    files[`shora-${n}.webp`] = webp(fit(crop(layers[n], topBox), 720));
  }
  const view = canvas(1200, 1000);
  const v = view.getContext("2d");
  v.fillStyle = "#1b2026";
  v.fillRect(0, 0, view.width, view.height);
  v.fillStyle = "#eef2f5";
  v.font = "22px sans-serif";
  const put = (c, x, y, w, label) => {
    const r = fit(c, w);
    v.fillText(label, x, y - 8);
    v.drawImage(r, x, y);
  };
  put(crop(d3, box3), 20, 40, 560, "3D");
  put(crop(closed, topBox), 620, 40, 560, "Zavřeno");
  put(crop(compose(["trunk"]), topBox), 20, 420, 560, "Jen kufr");
  put(crop(compose(["fl"]), topBox), 620, 420, 560, "Jen dveře řidiče");
  put(crop(all, topBox), 320, 720 - 20, 560 * 0.8, "Všechno otevřené");
  files["nahled.png"] = view.toDataURL("image/png");
  if (d3c) {
    const n = canvas(1200, 800);
    const x = n.getContext("2d");
    x.fillStyle = "#1b2026";
    x.fillRect(0, 0, n.width, n.height);
    x.fillStyle = "#eef2f5";
    x.font = "22px sans-serif";
    const show = (c, px, py, w, label) => {
      x.fillText(label, px, py - 8);
      x.drawImage(fit(c, w), px, py);
    };
    show(crop(d3, box3), 20, 40, 570, "3D");
    show(crop(d3c, box3), 610, 40, 570, "3D – nabíjí se");
    show(crop(compose(["charge"]), topBox), 20, 420, 380, "Shora – nabíjí se");
    show(crop(compose(["trunk"]), topBox), 410, 420, 380, "Kufr");
    show(crop(compose(["fl", "fr", "rl", "rr", "hood", "trunk"]), topBox), 800, 420, 380, "Všechno otevřené");
    files["nahled.png"] = n.toDataURL("image/png");
  }
  if (before) {
    const n = canvas(900, 330);
    const x = n.getContext("2d");
    x.fillStyle = "#1b2026";
    x.fillRect(0, 0, 900, 330);
    x.fillStyle = "#eef2f5";
    x.font = "22px sans-serif";
    x.fillText("Před", 20, 30);
    x.fillText("Po", 470, 30);
    const s = d3.width / 1344;
    x.drawImage(before, 290 * s, 350 * s, 240 * s, 160 * s, 20, 45, 400, 267);
    x.drawImage(d3, 290 * s, 350 * s, 240 * s, 160 * s, 470, 45, 400, 267);
    files["nahled-svetlo.png"] = n.toDataURL("image/png");
  }
  // Kufr zblízka: tak, jak je, a jak by ho ukázala karta (červeně).
  const rear = [shape.hinge - 224 - topBox[0], 200 - topBox[1], 440, 360];
  const one = crop(compose(["trunk"]), topBox);
  const red = crop(compose(["trunk"]), topBox);
  {
    const x = red.getContext("2d");
    x.save();
    x.translate(-topBox[0], -topBox[1]);
    path(x, shape.red);
    x.globalCompositeOperation = "source-atop";
    x.fillStyle = "rgba(255,59,59,0.45)";
    x.fill();
    x.restore();
  }
  const zoom = canvas(900, 420);
  const z = zoom.getContext("2d");
  z.fillStyle = "#1b2026";
  z.fillRect(0, 0, 900, 420);
  z.fillStyle = "#eef2f5";
  z.font = "22px sans-serif";
  z.fillText("Kufr bez zvýraznění", 20, 30);
  z.fillText("Na kartě (bliká)", 470, 30);
  z.drawImage(crop(one, rear), 20, 50, 400, 343);
  z.drawImage(crop(red, rear), 470, 50, 400, 343);
  files["nahled-kufr.png"] = zoom.toDataURL("image/png");
  files["_info"] = JSON.stringify({ topBox, parts: PARTS, size: [W, H] });
  return files;
}, { src, shape: SHAPES[SET] });
for (const [name, data] of Object.entries(files)) {
  if (name === "_info") continue;
  writeFileSync(join(out, name), Buffer.from(data.split(",")[1], "base64"));
}
console.log(files._info);
await browser.close();
