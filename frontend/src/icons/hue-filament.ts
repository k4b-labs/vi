// Filamentové žárovky Philips Hue se spirálovým vláknem (nová řada podle fotek z webu) a stolní
// lampa s kouřovým skleněným stínidlem a spirálovou žárovkou (podle fotky uživatele).
// Přechody m, s, g, k, h jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";
import { BULB_A60, screwBase, globeGlass } from "./lights";

const HUE = "Philips Hue";

/** Spirála vlákna: šroubovice kolem svislé osy cx od yBot nahoru k yTop (pohled mírně shora). */
function helix(cx: number, yTop: number, yBot: number, r: number, turns: number): string {
  const n = Math.round(turns * 24);
  let d = "";
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * 2 * Math.PI;
    const x = cx + r * Math.sin(a);
    const y = yBot - (yBot - yTop) * t + r * 0.38 * (1 - Math.cos(a));
    d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)} `;
  }
  return d.trim();
}

/** Vlákno: dva přívodní drátky od krku ke spodku a vršku spirály a spirála. */
function spiral(cx: number, neck: number, yTop: number, yBot: number, r: number, turns: number): string {
  return `M${cx - 1.2} ${neck} L${cx} ${yBot} M${cx + 1.2} ${neck} L${cx + 0.6} ${yTop + 1} ${helix(cx, yTop, yBot, r, turns)}`;
}

/** Rozžhavené vlákno (vypnuté kovové, zapnuté barevné s bílým jádrem). */
const glow = (d: string) => svg`
  <path d="${d}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round" />
  <path class="shade-lit" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  <path class="shade-lit" d="${d}" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round" />`;

interface SpiralBulb {
  glass: string;
  neck: number; // kde sklo končí a začíná černý krček
  collar: number; // šířka krčku
  screw: number; // šířka závitu
  helix: [number, number, number, number]; // yTop, yBot, r, otáčky
  halo: [number, number, number];
}

/** Spirálová žárovka Hue: čiré sklo, spirálové vlákno, černý plastový krček a závit. */
function spiralBulb(b: SpiralBulb): SVGTemplateResult {
  const [yTop, yBot, r, turns] = b.helix;
  return svg`
    <circle class="halo" cx="${b.halo[0]}" cy="${b.halo[1]}" r="${b.halo[2]}" fill="url(#h)" />
    <path d="${b.glass}" fill="url(#g)" opacity="0.45" />
    <g opacity="0.3"><path class="shade-lit" d="${b.glass}" fill="url(#k)" /></g>
    ${glow(spiral(24, b.neck, yTop, yBot, r, turns))}
    <rect x="${24 - b.collar / 2}" y="${b.neck}" width="${b.collar}" height="3" rx="0.8" style="fill: var(--_dark)" />
    ${screwBase(b.neck + 3, b.screw)}`;
}

const ST64 = "M24 3 C30 3 33 10 33 17 C33 24 29 28 28.5 31 H19.5 C19 28 15 24 15 17 C15 10 18 3 24 3 Z";
const ST72 = "M24 1.5 C30.5 1.5 32.5 9.5 32.5 17 C32.5 25 28.5 28 28 31.5 H20 C19.5 28 15.5 25 15.5 17 C15.5 9.5 17.5 1.5 24 1.5 Z";
const CANDLE = "M24 4 C27 9 31 14 31 21 C31 26 28 29 27.5 31 H20.5 C20 29 17 26 17 21 C17 14 21 9 24 4 Z";
const G93 = globeGlass(13.5, 4, 30.5, 32, 4.5);
const G125 = globeGlass(15, 3.5, 32, 33.5, 4.25);

const ST72_SPIRAL: SpiralBulb = {
  glass: ST72, neck: 31.5, collar: 8, screw: 9, helix: [4.5, 22, 3, 4.5], halo: [24, 16, 21],
};

const bulbDef = (id: string, model: string, aliases: string[], b: SpiralBulb): IconDef => ({
  id,
  group: "hue",
  brand: HUE,
  model,
  mdi: "mdi:lightbulb",
  aliases: [...aliases, `phu:${id}`],
  draw: () => spiralBulb(b),
});

export const HUE_FILAMENT: IconDef[] = [
  bulbDef("hue-spiral-a60", "Filament A60 spiral (E27)", ["hue:bulb-filament-a60", "hue:bulb-spiral-a60"], {
    glass: BULB_A60, neck: 31, collar: 10, screw: 9, helix: [9, 21, 3.2, 3], halo: [24, 17, 22],
  }),
  bulbDef("hue-spiral-st64", "Filament ST64 spiral (E27)", ["hue:bulb-spiral-st64"], {
    glass: ST64, neck: 31, collar: 9, screw: 9, helix: [6, 21, 2.8, 4], halo: [24, 17, 21],
  }),
  bulbDef("hue-spiral-st72", "Filament ST72 Edison spiral (E27)", ["hue:bulb-spiral-st72"], ST72_SPIRAL),
  bulbDef("hue-spiral-g93", "Filament Globe G93 spiral (E27)", ["hue:bulb-spiral-g93"], {
    glass: G93, neck: 32, collar: 8.5, screw: 9, helix: [8, 22, 3.8, 3], halo: [24, 17, 23],
  }),
  bulbDef("hue-spiral-g125", "Filament Globe G125 spiral (E27)", ["hue:bulb-spiral-g125"], {
    glass: G125, neck: 33.5, collar: 8, screw: 8.5, helix: [7, 23, 4.4, 3.5], halo: [24, 17, 24],
  }),
  bulbDef("hue-spiral-candle", "Filament Candle spiral (E14)", ["hue:bulb-spiral-candle"], {
    glass: CANDLE, neck: 31, collar: 7.5, screw: 7, helix: [12, 23, 2.2, 3], halo: [24, 20, 18],
  }),
  {
    // Stolní lampa (fotka uživatele): černá válcová podstava, kouřové sklo ve tvaru zvonu
    // a uvnitř vysoká spirálová žárovka ST72.
    id: "lamp-glass-filament",
    group: "lights",
    mdi: "mdi:lamp",
    draw: () => {
      // Velký kouřový zvon (širší než podstava), dole zúžený do krku nasazeného na podstavu.
      const shade = "M14 34.5 Q16.5 34 16.5 32 C16.5 30.5 4.5 28.5 4.5 17.5 C4.5 8 13 2.5 24 2.5 C35 2.5 43.5 8 43.5 17.5 C43.5 28.5 31.5 30.5 31.5 32 Q31.5 34 34 34.5 Z";
      return svg`
        <circle class="halo" cx="24" cy="18" r="24" fill="url(#h)" />
        <path d="${shade}" style="fill: var(--_metal-dark)" opacity="0.5" />
        <g opacity="0.3"><path class="shade-lit" d="${shade}" fill="url(#k)" /></g>
        <g transform="translate(24 34) scale(0.72) translate(-24 -31.5)">${spiralBulb(ST72_SPIRAL)}</g>
        <path d="${shade}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.9" opacity="0.75" />
        <path d="M8.5 19 C8.5 12 13 7.5 19 6" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.1" stroke-linecap="round" opacity="0.4" />
        <rect x="13" y="33.5" width="22" height="12.5" rx="2" style="fill: var(--_dark)" />
        <rect x="13" y="33.5" width="22" height="12.5" rx="2" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" />
        <rect x="14.5" y="34.5" width="2.4" height="10.5" rx="1.2" style="fill: var(--_metal-dark)" opacity="0.7" />`;
    },
  },
];
