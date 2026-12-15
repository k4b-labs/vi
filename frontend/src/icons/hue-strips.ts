// Philips Hue, doplnění podle katalogu z webu (docs/vyzkum/hue-katalog.md): žárovky, pásky a
// řetězy. Vlastní kresby podle tvarů výrobků. Přechody m, s, g, k, b, h jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";
import { bulb, filamentBulb, screwBase, globeGlass } from "./lights";

const HUE = "Philips Hue";

/** Přechod barev palety pro barevné (gradient) pásky; id je v rámci ikony jedinečné. */
export const gradient = (id: string) => svg`
  <defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" style="stop-color: var(--vi-color-accent-1, #35c6ff)" />
      <stop offset="0.5" style="stop-color: var(--_on)" />
      <stop offset="1" style="stop-color: var(--vi-color-accent-3, #ffb43a)" />
    </linearGradient>
  </defs>`;

/** Pásek po celé délce: září kolem, tmavý vypnutý, rozsvícený zapnutý (barva nebo přechod). */
export function strip(d: string, width: number, lit = "var(--_light)"): SVGTemplateResult {
  return svg`
    <path class="halo" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="${width * 3}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.22" />
    <path d="${d}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />
    <path class="shade-lit" d="${d}" fill="none" style="stroke: ${lit}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />`;
}

/** Řada světýlek (Festavia): tečky po dráze, vypnuté tlumené, zapnuté svítí. */
function dots(d: string, gap = 3.4, r = 2): SVGTemplateResult {
  return svg`
    <path d="${d}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" />
    <path d="${d}" fill="none" style="stroke: var(--_metal-light)" stroke-width="${r}" stroke-linecap="round" stroke-dasharray="0.1 ${gap}" opacity="0.7" />
    <path class="bulb" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="${r * 1.15}" stroke-linecap="round" stroke-dasharray="0.1 ${gap}" />`;
}

export const HUE_STRIPS: IconDef[] = [
  // ---------- žárovky ----------
  {
    id: "hue-bulb-lustre",
    group: "hue",
    brand: HUE,
    model: "Lustre P45 (E14)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-lustre", "phu:hue-lustre"],
    draw: () => bulb("M24 8 A10 10 0 0 1 31 25 Q28.5 27.5 28 31 H20 Q19.5 27.5 17 25 A10 10 0 0 1 24 8 Z", { cx: 24, cy: 18, r: 17 }, screwBase(31, 8)),
  },
  {
    id: "hue-bulb-globe",
    group: "hue",
    brand: HUE,
    model: "Globe G93 / G95 (E27)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-globe", "hue:bulb-g93", "phu:hue-globe"],
    draw: () => bulb(globeGlass(13.5, 4, 30.5, 32, 4.5), { cx: 24, cy: 17, r: 23 }, screwBase(32, 9)),
  },
  {
    id: "hue-bulb-g125",
    group: "hue",
    brand: HUE,
    model: "Filament Globe G125 (E27)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-filament-globe", "hue:bulb-g125", "phu:hue-g125"],
    draw: () =>
      filamentBulb(
        globeGlass(15.5, 4, 32.2, 34, 4.5),
        "M21.5 33 V22 M26.5 33 V22 M21.5 22 L23 16.5 L24 22 L25 16.5 L26.5 22",
        { cx: 24, cy: 17, r: 24 },
        screwBase(34, 9),
      ),
  },
  {
    id: "hue-bulb-st72",
    group: "hue",
    brand: HUE,
    model: "Filament ST72 Edison (E27)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-st72", "hue:bulb-filament-st72", "phu:hue-st72"],
    draw: () =>
      filamentBulb(
        "M24 1.5 C30.5 1.5 32.5 9.5 32.5 17 C32.5 25 28.5 28 28 31.5 H20 C19.5 28 15.5 25 15.5 17 C15.5 9.5 17.5 1.5 24 1.5 Z",
        "M21.5 31 V9 M24 31 V7 M26.5 31 V9 M21.5 9 L24 7 L26.5 9",
        { cx: 24, cy: 16, r: 21 },
        screwBase(31.5, 9),
      ),
  },
  {
    // Hue Lightguide Triangle: trojúhelníková dekorativní žárovka.
    id: "hue-bulb-triangle",
    group: "hue",
    brand: HUE,
    model: "Triangle (E27)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-triangle", "hue:lightguide-triangle", "phu:hue-triangle"],
    draw: () =>
      bulb(
        "M24 3 Q26.5 3 28 6 L38.5 24 Q40 27.5 36 28 L29 28.8 Q28.5 30 28 31 H20 Q19.5 30 19 28.8 L12 28 Q8 27.5 9.5 24 L20 6 Q21.5 3 24 3 Z",
        { cx: 24, cy: 19, r: 22 },
        screwBase(31, 9),
      ),
  },
  {
    // Hue Lightguide Ellipse: vysoká oválná dekorativní žárovka.
    id: "hue-bulb-ellipse",
    group: "hue",
    brand: HUE,
    model: "Ellipse (E27)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-ellipse", "hue:lightguide-ellipse", "phu:hue-ellipse"],
    draw: () =>
      bulb("M24 2 A10.5 14.5 0 0 1 30.5 28.5 Q28.5 30 28 31 H20 Q19.5 30 17.5 28.5 A10.5 14.5 0 0 1 24 2 Z", { cx: 24, cy: 16, r: 21 }, screwBase(31, 9)),
  },
  {
    // MR16: malý reflektor jako GU10, ale se dvěma tenkými kolíky.
    id: "hue-bulb-mr16",
    group: "hue",
    brand: HUE,
    model: "MR16",
    mdi: "mdi:spotlight",
    aliases: ["hue:bulb-mr16", "phu:hue-mr16"],
    draw: () => svg`
      <path class="beam" d="M13.5 26 H34.5 L44 47.5 H4 Z" fill="url(#b)" />
      <rect x="20.6" y="2.5" width="0.9" height="6" fill="url(#m)" />
      <rect x="26.5" y="2.5" width="0.9" height="6" fill="url(#m)" />
      <path d="M18 8 H30 Q31.5 8 31.8 9.5 L35 25 Q24 28 13 25 L16.2 9.5 Q16.5 8 18 8 Z" fill="url(#g)" />
      <path d="M18 8 H30 L30.6 11 H17.4 Z" style="fill: var(--_metal-dark)" opacity="0.5" />
      <ellipse class="bulb" cx="24" cy="25.6" rx="10.8" ry="2.2" style="fill: var(--vi-color-light, #fff)" />
    `,
  },

  // ---------- pásky ----------
  {
    // Hue Flux: plochý pásek se souvislým světlem (bez teček), vedený do rohu.
    id: "hue-flux",
    group: "hue",
    brand: HUE,
    model: "Flux strip light",
    mdi: "mdi:led-strip-variant",
    aliases: ["hue:flux", "phu:hue-flux"],
    draw: () => svg`${strip("M5 12 H33 Q40 12 40 19 V43", 3.6)}
      <rect x="2" y="9.5" width="5" height="5" rx="1.4" fill="url(#m)" />`,
  },
  {
    // Hue OmniGlow: kulatá silikonová hadice svítící dokola (do všech stran).
    id: "hue-omniglow",
    group: "hue",
    brand: HUE,
    model: "OmniGlow strip light",
    mdi: "mdi:led-strip-variant",
    aliases: ["hue:omniglow", "phu:hue-omniglow"],
    draw: () => svg`${strip("M5 36 C5 18 19 13 24 24 S42 32 43 12", 5.2)}
      <path class="bulb" d="M5 36 C5 18 19 13 24 24 S42 32 43 12" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.6" stroke-linecap="round" opacity="0.7" />`,
  },
  {
    // Hue Solo lightstrip: rovný pásek s ovládací krabičkou a tlačítkem.
    id: "hue-solo",
    group: "hue",
    brand: HUE,
    model: "Solo lightstrip",
    mdi: "mdi:led-strip",
    aliases: ["hue:solo-lightstrip", "phu:hue-solo"],
    draw: () => svg`${strip("M17 30 H45", 3.4)}
      <path d="M3 30 H8" style="stroke: var(--_metal-dark)" stroke-width="1.2" />
      <rect x="7" y="24" width="10" height="12" rx="3" fill="url(#s)" />
      <circle cx="12" cy="30" r="2.4" fill="url(#g)" />
      <circle class="shade-lit" cx="12" cy="30" r="2.4" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />`,
  },
  {
    // Hue Neon (venkovní): ohebná neonová trubice vytvarovaná do vlny.
    id: "hue-neon",
    group: "hue",
    brand: HUE,
    model: "Neon strip light",
    mdi: "mdi:led-strip-variant",
    aliases: ["hue:neon", "phu:hue-neon"],
    draw: () => strip("M6 38 V22 Q6 11 15 11 Q24 11 24 22 V26 Q24 37 33 37 Q42 37 42 26 V10", 3.4),
  },
  {
    // Hue Liane: 360° lanové světlo visící ze stropu se závažím na konci.
    id: "hue-liane",
    group: "hue",
    brand: HUE,
    model: "Liane 360° rope light",
    mdi: "mdi:led-strip-variant",
    aliases: ["hue:liane", "phu:hue-liane"],
    draw: () => svg`
      <rect x="20" y="1" width="8" height="2.4" rx="1.2" fill="url(#m)" />
      ${strip("M24 3 C24 12 9 13 11 23 S37 29 32 39", 2.8)}
      <rect x="29.5" y="38.5" width="5" height="7" rx="2" fill="url(#m)" />`,
  },
  {
    // Hue Gradient lightstrip: pásek s přechodem barev po celé délce.
    id: "hue-gradient-strip",
    group: "hue",
    brand: HUE,
    model: "Gradient lightstrip",
    mdi: "mdi:led-strip-variant",
    aliases: ["hue:gradient-lightstrip", "hue:lightstrip-gradient", "phu:hue-gradient-lightstrip"],
    draw: () => svg`${gradient("gs")}${strip("M4 31 C14 18 32 38 44 22", 3.6, "url(#gs)")}`,
  },
  {
    // Hue Play Gradient Lightstrip: pásek za televizí, kolem okrajů září přechod barev.
    id: "hue-play-gradient-tv",
    group: "hue",
    brand: HUE,
    model: "Play Gradient Lightstrip (TV)",
    mdi: "mdi:television-ambient-light",
    aliases: ["hue:play-gradient-lightstrip-tv", "phu:hue-play-gradient-lightstrip"],
    draw: () => svg`
      ${gradient("gt")}
      <rect class="shade-lit" x="2.5" y="5.5" width="43" height="30" rx="3" fill="none" style="stroke: url(#gt)" stroke-width="3.2" opacity="0.9" />
      <rect x="5" y="8" width="38" height="25" rx="1.6" style="fill: var(--_dark)" />
      <rect x="6.5" y="9.5" width="35" height="22" rx="1" style="fill: var(--vi-color-on-light, #14161c)" opacity="0.7" />
      <path d="M19 33 V41 M29 33 V41" style="stroke: var(--_metal-light)" stroke-width="1.4" />
      <rect x="14" y="40.5" width="20" height="1.8" rx="0.9" fill="url(#m)" />
    `,
  },
  {
    // Hue Play Gradient Lightstrip for PC: monitor se září za ním.
    id: "hue-play-gradient-pc",
    group: "hue",
    brand: HUE,
    model: "Play Gradient Lightstrip for PC",
    mdi: "mdi:monitor",
    aliases: ["hue:play-gradient-lightstrip-pc", "phu:hue-play-gradient-pc"],
    draw: () => svg`
      ${gradient("gp")}
      <rect class="shade-lit" x="5" y="7" width="38" height="23" rx="2.5" fill="none" style="stroke: url(#gp)" stroke-width="3" opacity="0.9" />
      <rect x="7.5" y="9.5" width="33" height="18" rx="1.4" style="fill: var(--_dark)" />
      <rect x="9" y="11" width="30" height="15" rx="0.8" style="fill: var(--vi-color-on-light, #14161c)" opacity="0.7" />
      <path d="M22 30 L21 38 H27 L26 30 Z" fill="url(#m)" />
      <rect x="16" y="38" width="16" height="2" rx="1" fill="url(#m)" />
    `,
  },

  // ---------- Festavia ----------
  {
    // Festavia globe: venkovní řetěz s kulatými žárovkami zavěšený v oblouku.
    id: "hue-festavia-globe",
    group: "hue",
    brand: HUE,
    model: "Festavia globe string lights",
    mdi: "mdi:string-lights",
    aliases: ["hue:festavia-globe", "phu:hue-festavia-globe"],
    draw: () => {
      const pts = [0.1, 0.27, 0.44, 0.61, 0.78, 0.95].map((t) => {
        const x = (1 - t) ** 2 * 2 + 2 * (1 - t) * t * 24 + t * t * 46;
        const y = (1 - t) ** 2 * 8 + 2 * (1 - t) * t * 30 + t * t * 8;
        return [x, y + 4.5] as const;
      });
      return svg`
        <path d="M2 8 Q24 30 46 8" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" />
        ${pts.map(
          ([x, y]) => svg`
            <circle class="halo" cx="${x}" cy="${y}" r="6" fill="url(#h)" />
            <rect x="${x - 0.5}" y="${y - 4.5}" width="1" height="2" style="fill: var(--_metal-dark)" />
            <circle cx="${x}" cy="${y}" r="2.8" fill="url(#g)" />
            <circle class="shade-lit" cx="${x}" cy="${y}" r="2.8" fill="url(#k)" />`,
        )}
      `;
    },
  },
  {
    // Festavia icicle: vodorovný kabel a z něj visící prameny světýlek různé délky.
    id: "hue-festavia-icicle",
    group: "hue",
    brand: HUE,
    model: "Festavia icicle lights",
    mdi: "mdi:string-lights",
    aliases: ["hue:festavia-icicle", "phu:hue-festavia-icicle"],
    draw: () => svg`
      <path d="M2 7 H46" style="stroke: var(--_metal-dark)" stroke-width="1" />
      ${[4, 9, 14, 19, 24, 29, 34, 39, 44].map((x, i) => dots(`M${x} 9 V${16 + ((i * 7) % 4) * 6}`, 3.6, 1.8))}
    `,
  },
  {
    // Festavia net: síť světýlek.
    id: "hue-festavia-net",
    group: "hue",
    brand: HUE,
    model: "Festavia net lights",
    mdi: "mdi:string-lights",
    aliases: ["hue:festavia-net", "phu:hue-festavia-net"],
    draw: () => svg`
      ${[8, 15, 22, 29, 36, 43].map((y) => svg`<path d="M4 ${y} H44" style="stroke: var(--_metal-dark)" stroke-width="0.5" />`)}
      ${[4, 11, 18, 25, 32, 39, 44].map((x) => svg`<path d="M${x} 8 V43" style="stroke: var(--_metal-dark)" stroke-width="0.5" />`)}
      ${[8, 15, 22, 29, 36, 43].map((y) => dots(`M4 ${y} H44`, 6.9, 2))}
    `,
  },
  {
    // Festavia curtain: závěs ze svislých pramenů světýlek stejné délky.
    id: "hue-festavia-curtain",
    group: "hue",
    brand: HUE,
    model: "Festavia curtain lights",
    mdi: "mdi:string-lights",
    aliases: ["hue:festavia-curtain", "phu:hue-festavia-curtain"],
    draw: () => svg`
      <path d="M2 5 H46" style="stroke: var(--_metal-dark)" stroke-width="1" />
      ${[5, 10.5, 16, 21.5, 27, 32.5, 38, 43.5].map((x) => dots(`M${x} 7 V45`, 4.2, 1.8))}
    `,
  },
  {
    // Festavia permanent: světelné body trvale namontované podél okapu domu.
    id: "hue-festavia-permanent",
    group: "hue",
    brand: HUE,
    model: "Festavia permanent lights",
    mdi: "mdi:home-lightbulb",
    aliases: ["hue:festavia-permanent", "phu:hue-festavia-permanent"],
    draw: () => svg`
      <path d="M8 44 V27 M40 27 V44" style="stroke: var(--_metal-dark)" stroke-width="1" opacity="0.7" />
      <path d="M2 28 L24 8 L46 28" fill="none" style="stroke: var(--_metal-light)" stroke-width="2.2" stroke-linejoin="round" />
      ${[
        [6.4, 24.2],
        [11.4, 19.6],
        [16.4, 15.1],
        [21.4, 10.6],
        [26.6, 10.6],
        [31.6, 15.1],
        [36.6, 19.6],
        [41.6, 24.2],
      ].map(
        ([x, y]) => svg`
          <circle class="halo" cx="${x}" cy="${y + 2.6}" r="4.5" fill="url(#h)" />
          <rect x="${x - 1.4}" y="${y + 1.2}" width="2.8" height="2.4" rx="0.8" fill="url(#s)" />
          <rect class="bulb" x="${x - 1}" y="${y + 3}" width="2" height="0.9" rx="0.45" style="fill: var(--_light)" />`,
      )}
    `,
  },
];
