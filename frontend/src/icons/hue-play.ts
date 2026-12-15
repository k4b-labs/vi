// Philips Hue podle katalogu z webu (docs/vyzkum/hue-katalog.md), krok 2: zábava (Play), lampy,
// závěsná Signe a Flourish, Bridge Pro. Vlastní kresby podle fotek výrobků.
// Přechody m, s, g, k, b, h jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";

const HUE = "Philips Hue";

/** Přechod barev palety; vert = shora dolů. Id musí být v rámci ikony jedinečné. */
const gradient = (id: string, vert = false) => svg`
  <defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="${vert ? 0 : 1}" y2="${vert ? 1 : 0}">
      <stop offset="0" style="stop-color: var(--vi-color-accent-1, #35c6ff)" />
      <stop offset="0.5" style="stop-color: var(--_on)" />
      <stop offset="1" style="stop-color: var(--vi-color-accent-3, #ffb43a)" />
    </linearGradient>
  </defs>`;

const led = (cx: number, cy: number, r = 1) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)" />`;

/** Play lampa (stojací i stolní): tenká svislá tyč s přechodem barev na černé podstavě. */
function playLamp(id: string, top: number, base: SVGTemplateResult) {
  return svg`
    ${gradient(id, true)}
    <ellipse class="halo" cx="24" cy="${(top + 40) / 2}" rx="13" ry="${(42 - top) / 1.6}" fill="url(#h)" />
    ${base}
    <rect x="22" y="${top}" width="4" height="${39.5 - top}" rx="2" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="22.6" y="${top + 0.8}" width="2.8" height="${37.5 - top}" rx="1.4" fill="url(#${id})" />`;
}

/** Monitor nebo televize (tmavý rám a obrazovka). */
const screen = (y: number, h: number) => svg`
  <rect x="4" y="${y}" width="40" height="${h}" rx="1.8" style="fill: var(--_dark)" />
  <rect x="5.5" y="${y + 1.5}" width="37" height="${h - 3}" rx="1" style="fill: var(--vi-color-on-light, #14161c)" opacity="0.7" />`;

export const HUE_PLAY: IconDef[] = [
  // ---------- most ----------
  {
    // Hue Bridge Pro: černý zaoblený čtverec s kruhovým tlačítkem uprostřed.
    id: "hue-bridge-pro",
    group: "hue",
    brand: HUE,
    model: "Bridge Pro",
    mdi: "mdi:router-wireless",
    aliases: ["hue:bridge-pro", "phu:hue-bridge-pro"],
    draw: () => svg`
      <rect x="7" y="7" width="34" height="34" rx="9" style="fill: var(--_dark)" />
      <rect x="7" y="7" width="34" height="34" rx="9" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.6" opacity="0.5" />
      <circle cx="24" cy="24" r="8" style="fill: var(--_metal-dark)" />
      <circle cx="24" cy="24" r="8" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.7" opacity="0.6" />
      <circle class="shade-lit" cx="24" cy="24" r="9.2" fill="none" style="stroke: var(--_on)" stroke-width="0.9" opacity="0.8" />
      ${led(24, 36, 0.9)}
    `,
  },

  // ---------- zábava (Play) ----------
  {
    id: "hue-play-floor",
    group: "hue",
    brand: HUE,
    model: "Play gradient floor lamp (large)",
    mdi: "mdi:floor-lamp",
    aliases: ["hue:play-floor-lamp", "hue:play-gradient-floor", "phu:hue-play-floor-lamp"],
    draw: () => playLamp("pf", 3, svg`<rect x="17" y="39.5" width="14" height="3.4" rx="1.4" style="fill: var(--_dark)" />`),
  },
  {
    id: "hue-play-floor-compact",
    group: "hue",
    brand: HUE,
    model: "Play gradient floor lamp (compact)",
    mdi: "mdi:floor-lamp",
    aliases: ["hue:play-floor-lamp-compact", "phu:hue-play-floor-lamp-compact"],
    draw: () => playLamp("pc", 12, svg`<rect x="17.5" y="39.5" width="13" height="3.4" rx="1.4" style="fill: var(--_dark)" />`),
  },
  {
    // Play table lamp: krátká tyč na kónické podstavě.
    id: "hue-play-table",
    group: "hue",
    brand: HUE,
    model: "Play gradient table lamp",
    mdi: "mdi:lamp",
    aliases: ["hue:play-table-lamp", "phu:hue-play-table-lamp"],
    draw: () => playLamp("pt", 16, svg`<path d="M21 38.5 H27 L31 43 H17 Z" style="fill: var(--_dark)" />`),
  },
  {
    // Play wall washer: bílé zahnuté těleso na zemi, barevné světlo se rozlévá po zdi.
    id: "hue-play-wall-washer",
    group: "hue",
    brand: HUE,
    model: "Play wall washer",
    mdi: "mdi:wall-sconce-flat",
    aliases: ["hue:play-wall-washer", "phu:hue-play-wall-washer"],
    draw: () => svg`
      ${gradient("pw")}
      <path class="beam" d="M10 32 Q24 -4 38 32 Z" fill="url(#b)" />
      <path class="shade-lit" d="M8 33 Q24 18 40 33" fill="none" style="stroke: url(#pw)" stroke-width="2.4" stroke-linecap="round" opacity="0.9" />
      <ellipse cx="24" cy="43" rx="17" ry="1.6" style="fill: var(--_metal-dark)" opacity="0.4" />
      <path d="M8 34 Q8 43 24 43 Q40 43 40 34 Z" fill="url(#s)" />
      <ellipse cx="24" cy="34" rx="16" ry="2.6" fill="url(#g)" />
      <ellipse class="shade-lit" cx="24" cy="34" rx="16" ry="2.6" fill="url(#pw)" />
    `,
  },
  {
    // Play HDMI sync box: plochá černá krabička s kontrolkou a porty HDMI.
    id: "hue-play-sync-box",
    group: "hue",
    brand: HUE,
    model: "Play HDMI sync box (4K, 8K)",
    mdi: "mdi:video-input-hdmi",
    aliases: ["hue:play-hdmi-sync-box", "hue:sync-box", "phu:hue-sync-box"],
    draw: () => svg`
      ${gradient("ps")}
      <ellipse class="halo" cx="24" cy="25" rx="26" ry="12" fill="url(#h)" />
      <path d="M4 21 L10 15 H44 L44 21 Z" style="fill: var(--_metal-dark)" />
      <rect x="4" y="21" width="40" height="11" rx="2" style="fill: var(--_dark)" />
      <rect class="shade-lit" x="8" y="30" width="32" height="1" rx="0.5" fill="url(#ps)" />
      ${[13, 19, 25, 31].map((x) => svg`<path d="M${x - 2.2} 24.5 H${x + 2.2} L${x + 1.4} 26.8 H${x - 1.4} Z" style="fill: var(--_metal-light)" opacity="0.55" />`)}
      ${led(38.5, 25.5, 0.9)}
    `,
  },
  {
    // Play screen sync: černá kamera na rameni zavěšeném přes horní hranu obrazovky.
    id: "hue-play-screen-sync",
    group: "hue",
    brand: HUE,
    model: "Play screen sync",
    mdi: "mdi:camera",
    aliases: ["hue:play-screen-sync", "phu:hue-play-screen-sync"],
    draw: () => svg`
      ${screen(14, 24)}
      <path d="M24 38 V42 M17 43 H31" style="stroke: var(--_metal-light)" stroke-width="1.6" stroke-linecap="round" />
      <rect x="20.5" y="11" width="7" height="4.5" style="fill: var(--_dark)" />
      <rect x="18.5" y="4" width="11" height="9" rx="3" style="fill: var(--_dark)" />
      <circle cx="24" cy="8.5" r="2.6" style="fill: var(--_metal-dark)" />
      <circle cx="24" cy="8.5" r="1.4" fill="url(#g)" />
      ${led(28, 6, 0.6)}
    `,
  },

  // ---------- lampy ----------
  {
    // Go portable table lamp: bílé válcové stínidlo, tenká noha a kulatá podstava.
    id: "hue-go-table",
    group: "hue",
    brand: HUE,
    model: "Go portable table lamp",
    mdi: "mdi:lamp",
    aliases: ["hue:go-table-lamp", "hue:go-portable-table", "phu:hue-go-table-lamp"],
    draw: () => svg`
      <circle class="halo" cx="24" cy="13" r="20" fill="url(#h)" />
      <path class="beam" d="M15 22 H33 L38 40 H10 Z" fill="url(#b)" opacity="0.55" />
      <ellipse cx="24" cy="42" rx="8" ry="1.8" fill="url(#m)" />
      <rect x="23.1" y="21" width="1.8" height="21" fill="url(#m)" />
      <rect x="15" y="5" width="18" height="17" rx="3" fill="url(#s)" />
      <rect class="shade-lit" x="15" y="5" width="18" height="17" rx="3" fill="url(#k)" opacity="0.85" />
      <ellipse class="bulb" cx="24" cy="21.6" rx="8" ry="0.9" style="fill: var(--vi-color-light, #fff)" />
    `,
  },

  // ---------- závěsná ----------
  {
    // Signe gradient pendulum: svislá tyč s přechodem barev na lanku ze stropu.
    id: "hue-signe-pendulum",
    group: "hue",
    brand: HUE,
    model: "Signe gradient pendulum",
    mdi: "mdi:ceiling-light",
    aliases: ["hue:signe-pendulum", "phu:hue-signe-pendulum"],
    draw: () => svg`
      ${gradient("sp", true)}
      <rect x="19" y="1.5" width="10" height="2.6" rx="1.3" fill="url(#m)" />
      <rect x="23.75" y="4" width="0.5" height="10" style="fill: var(--_metal-light)" />
      <ellipse class="halo" cx="24" cy="29" rx="12" ry="19" fill="url(#h)" />
      <rect x="22" y="14" width="4" height="32" rx="2" style="fill: var(--_dark)" />
      <rect class="shade-lit" x="22.6" y="14.8" width="2.8" height="30.4" rx="1.4" fill="url(#sp)" />
    `,
  },
  {
    // Signe gradient pendant: vodorovná tyč s přechodem barev na dvou lankách, svítí dolů.
    id: "hue-signe-pendant",
    group: "hue",
    brand: HUE,
    model: "Signe gradient pendant",
    mdi: "mdi:ceiling-light",
    aliases: ["hue:signe-pendant", "phu:hue-signe-pendant"],
    draw: () => svg`
      ${gradient("sh")}
      <path class="beam" d="M4 24 H44 L48 47 H0 Z" fill="url(#b)" />
      <rect x="15" y="1.5" width="18" height="3" rx="1.5" fill="url(#m)" />
      <rect x="17.75" y="4" width="0.5" height="16" style="fill: var(--_metal-light)" />
      <rect x="29.75" y="4" width="0.5" height="16" style="fill: var(--_metal-light)" />
      <rect x="3" y="19.5" width="42" height="4.4" rx="2.2" style="fill: var(--_dark)" />
      <rect class="shade-lit" x="4" y="22.6" width="40" height="1.6" rx="0.8" fill="url(#sh)" />
    `,
  },
  {
    // Flourish pendant: zploštělá svítící koule na lanku.
    id: "hue-flourish-pendant",
    group: "hue",
    brand: HUE,
    model: "Flourish pendant",
    mdi: "mdi:ceiling-light",
    aliases: ["hue:flourish-pendant", "phu:hue-flourish-pendant"],
    draw: () => svg`
      <rect x="19" y="1.5" width="10" height="2.6" rx="1.3" fill="url(#m)" />
      <rect x="23.75" y="4" width="0.5" height="15" style="fill: var(--_metal-light)" />
      <circle class="halo" cx="24" cy="30" r="20" fill="url(#h)" />
      <rect x="21.5" y="18" width="5" height="3" rx="1" fill="url(#m)" />
      <ellipse cx="24" cy="30" rx="15" ry="10" fill="url(#g)" />
      <ellipse class="shade-lit" cx="24" cy="30" rx="15" ry="10" fill="url(#k)" />
    `,
  },
  {
    // Flourish table: zploštělá svítící koule (vejce) položená na stole.
    id: "hue-flourish-table",
    group: "hue",
    brand: HUE,
    model: "Flourish table lamp",
    mdi: "mdi:lamp",
    aliases: ["hue:flourish-table", "phu:hue-flourish-table"],
    draw: () => svg`
      <circle class="halo" cx="24" cy="27" r="22" fill="url(#h)" />
      <ellipse cx="24" cy="43" rx="13" ry="1.6" style="fill: var(--_metal-dark)" opacity="0.4" />
      <ellipse cx="24" cy="41.5" rx="6" ry="1.5" fill="url(#m)" />
      <ellipse cx="24" cy="29" rx="16" ry="12.5" fill="url(#g)" />
      <ellipse class="shade-lit" cx="24" cy="29" rx="16" ry="12.5" fill="url(#k)" />
    `,
  },
];
