// Obecná světla (bez značky) a společné kresby žárovek, které používá i řada Hue.
// Přechody m, b, s, l, g, h, k jsou v catalog.ts (DEFS).
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";

/** Závit žárovky (E27, E14…) od výšky y, šířka w (střed 24). */
export function screwBase(y: number, w: number): SVGTemplateResult {
  const x = (d: number) => 24 - (w - d) / 2;
  // Jádro pod kroužky a rovný horní okraj: mezi kroužky ani u skla neprosvítá pozadí (spoje ikon, 7. 12. 2026).
  return svg`
    <rect x="${x(2)}" y="${y + 0.5}" width="${w - 2}" height="7.8" style="fill: var(--_metal-dark)" />
    <rect x="${x(0)}" y="${y}" width="${w}" height="1.2" fill="url(#m)" />
    <rect x="${x(0)}" y="${y}" width="${w}" height="2.3" rx="1" fill="url(#m)" />
    <rect x="${x(1)}" y="${y + 2.6}" width="${w - 1}" height="2.3" rx="1" fill="url(#m)" />
    <rect x="${x(2)}" y="${y + 5.2}" width="${w - 2}" height="2.3" rx="1" fill="url(#m)" />
    <path d="M${x(3)} ${y + 7.7} H${x(3) + w - 3} L${24 + (w - 6) / 4} ${y + 10.2} H${24 - (w - 6) / 4} Z" style="fill: var(--_metal-dark)" />
  `;
}

/**
 * Kulové sklo s krčkem: koule o poloměru r, krček (polovina šířky hw) končí na y = neck, sklo sahá do bottom.
 * Krček do koule přechází oblým zaoblením a dole je široký jako závit (hb): u spoje neprosvítá pozadí.
 */
export function globeGlass(r: number, hw: number, neck: number, bottom: number, hb: number): string {
  const cy = neck - Math.sqrt(r * r - hw * hw);
  const f = hw + 2;
  const yf = +(cy + Math.sqrt(r * r - f * f)).toFixed(2);
  const k = +(neck + 0.2).toFixed(2);
  return `M${24 - hb} ${bottom} Q${24 - hb} ${k} ${24 - f} ${yf} A${r} ${r} 0 1 1 ${24 + f} ${yf} Q${24 + hb} ${k} ${24 + hb} ${bottom} Z`;
}

/** Žárovka: záře kolem, sklo (vypnuté matné, zapnuté rozsvícené) a závit. */
export function bulb(glass: string, halo: { cx: number; cy: number; r: number }, base: SVGTemplateResult): SVGTemplateResult {
  return svg`
    <circle class="halo" cx="${halo.cx}" cy="${halo.cy}" r="${halo.r}" fill="url(#h)" />
    <path d="${glass}" fill="url(#g)" />
    <path class="shade-lit" d="${glass}" fill="url(#k)" />
    ${base}
  `;
}

/**
 * Filamentová žárovka: čiré sklo (jen nádech), viditelné vlákno, které se po zapnutí rozžhaví
 * (barevný obal a bílé jádro), a záře kolem.
 */
export function filamentBulb(
  glass: string,
  filament: string,
  halo: { cx: number; cy: number; r: number },
  base: SVGTemplateResult,
): SVGTemplateResult {
  return svg`
    <circle class="halo" cx="${halo.cx}" cy="${halo.cy}" r="${halo.r}" fill="url(#h)" />
    <path d="${glass}" fill="url(#g)" opacity="0.45" />
    <g opacity="0.3"><path class="shade-lit" d="${glass}" fill="url(#k)" /></g>
    <path d="${filament}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round" />
    <path class="shade-lit" d="${filament}" fill="none" style="stroke: var(--_light)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    <path class="shade-lit" d="${filament}" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round" />
    ${base}
  `;
}

/** Objímka závěsné žárovky (kovový válec) na šňůře od stropu. */
export function socket(x: number, top: number, w = 4.6): SVGTemplateResult {
  return svg`
    <rect x="${x - 0.4}" y="0" width="0.8" height="${top}" style="fill: var(--_metal-dark)" />
    <rect x="${x - w / 2}" y="${top}" width="${w}" height="4.2" rx="1" fill="url(#m)" />
    <rect x="${x - w / 2 - 0.5}" y="${top + 3.4}" width="${w + 1}" height="1.2" rx="0.6" fill="url(#m)" />
  `;
}

/** Klasická hruška A60 (E27). */
export const BULB_A60 = "M24 6 A12 12 0 0 1 33.5 25.3 Q30 28 29.5 31 H18.5 Q18 28 14.5 25.3 A12 12 0 0 1 24 6 Z";
export const drawA60 = () => bulb(BULB_A60, { cx: 24, cy: 18, r: 22 }, screwBase(31, 11));

export const LIGHTS: IconDef[] = [
  {
    id: "bulb",
    group: "lights",
    mdi: "mdi:lightbulb",
    aliases: ["mdi:lightbulb", "mdi:lightbulb-outline", "mdi:lightbulb-on", "mdi:lightbulb-on-outline", "mdi:lightbulb-variant", "mdi:lightbulb-variant-outline"],
    draw: drawA60,
  },
  {
    // Stojací lampa: válcové stínidlo nahoře, dlouhá tyč, podstava; světlo dolů podél tyče.
    id: "floor-lamp",
    group: "lights",
    mdi: "mdi:floor-lamp",
    aliases: ["hue:floor-shade", "mdi:floor-lamp", "mdi:floor-lamp-outline", "mdi:floor-lamp-dual", "mdi:floor-lamp-dual-outline"],
    draw: () => svg`
      <path class="beam" d="M13.5 15 H34.5 L43 44 H5 Z" fill="url(#b)" />
      <rect x="23.2" y="14" width="1.6" height="30" rx="0.8" fill="url(#m)" />
      <ellipse cx="24" cy="44.5" rx="8" ry="2" fill="url(#m)" />
      <path d="M15.5 3.5 H32.5 L34.5 15 Q24 16.6 13.5 15 Z" fill="url(#s)" />
      <path class="shade-lit" d="M15.5 3.5 H32.5 L34.5 15 Q24 16.6 13.5 15 Z" fill="url(#l)" />
      <ellipse class="bulb" cx="24" cy="15.4" rx="10.5" ry="1.5" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    // Bodovka na liště: držák u stropu, natočené tělo, kužel světla šikmo dolů.
    id: "spot",
    group: "lights",
    mdi: "mdi:spotlight",
    aliases: ["mdi:spotlight", "mdi:spotlight-beam"],
    draw: () => svg`
      <rect x="10" y="2.5" width="28" height="3" rx="1.5" fill="url(#m)" />
      <rect x="23" y="4" width="2" height="9" fill="url(#m)" />
      <circle cx="24" cy="12.6" r="2.3" fill="url(#m)" />
      <g transform="rotate(-18 24 14)">
        <path class="beam" d="M18.5 27 H29.5 L38 52 H10 Z" fill="url(#b)" />
        <rect x="18" y="12" width="12" height="15" rx="3" fill="url(#s)" />
        <rect x="18" y="12" width="12" height="4" rx="2" style="fill: var(--_metal-dark)" opacity="0.6" />
        <ellipse class="bulb" cx="24" cy="27" rx="5.6" ry="1.5" style="fill: var(--vi-color-light, #fff)" />
      </g>
    `,
  },
  {
    // LED pásek: tenký pásek s diodami, zapnutý svítí po celé délce a kolem se rozlije záře.
    id: "led-strip",
    group: "lights",
    mdi: "mdi:led-strip-variant",
    aliases: ["mdi:led-strip", "mdi:led-strip-variant", "mdi:led-strip-variant-off"],
    draw: () => svg`
      <ellipse class="halo" cx="24" cy="26" rx="26" ry="13" fill="url(#h)" />
      <rect x="3" y="23.5" width="42" height="5" rx="2.5" style="fill: var(--_metal-dark)" />
      <rect class="shade-lit" x="3" y="23.5" width="42" height="5" rx="2.5" style="fill: var(--_light)" />
      ${[7, 13, 19, 25, 31, 37, 41].map(
        (x) => svg`<rect x="${x - 1.5}" y="24.8" width="3" height="2.4" rx="0.6" style="fill: var(--_metal-light)" />
          <rect class="bulb" x="${x - 1.5}" y="24.8" width="3" height="2.4" rx="0.6" style="fill: var(--vi-color-light, #fff)" />`,
      )}
    `,
  },
  {
    // Závěsné světlo: šňůra ze stropu, kuželové stínidlo, široký kužel světla.
    id: "pendant",
    group: "lights",
    mdi: "mdi:lamps",
    aliases: ["mdi:lamps", "mdi:lamps-outline"],
    draw: () => svg`
      <path class="beam" d="M10 27 H38 L47 48 H1 Z" fill="url(#b)" />
      <rect x="19" y="0.5" width="10" height="2" rx="1" fill="url(#m)" />
      <rect x="23.4" y="2" width="1.2" height="12" style="fill: var(--_metal-dark)" />
      <path d="M20 13.5 H28 L38.5 27 Q24 29 9.5 27 Z" fill="url(#s)" />
      <path class="shade-lit" d="M20 13.5 H28 L38.5 27 Q24 29 9.5 27 Z" fill="url(#l)" />
      <ellipse class="bulb" cx="24" cy="27.4" rx="14" ry="1.8" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    // Nástěnné světlo: deska na zdi, rameno, válec svítící nahoru i dolů.
    id: "wall-light",
    group: "lights",
    mdi: "mdi:wall-sconce",
    aliases: ["hue:wall-shade", "hue:wall-spot", "mdi:wall-sconce", "mdi:wall-sconce-flat", "mdi:wall-sconce-round", "mdi:wall-sconce-flat-variant", "mdi:wall-sconce-round-variant"],
    draw: () => svg`
      <g transform="matrix(1 0 0 -1 0 24)"><path class="beam" d="M18 12 H32 L38 24 H12 Z" fill="url(#b)" /></g>
      <path class="beam" d="M18 35 H32 L38 48 H12 Z" fill="url(#b)" />
      <rect x="4" y="11" width="4.5" height="26" rx="1.5" fill="url(#m)" />
      <rect x="8.5" y="22.5" width="9" height="3" rx="1" fill="url(#m)" />
      <rect x="17" y="12" width="16" height="24" rx="4" fill="url(#s)" />
      <rect class="shade-lit" x="17" y="12" width="16" height="24" rx="4" fill="url(#l)" />
      <ellipse class="bulb" cx="25" cy="12.4" rx="6.5" ry="1.3" style="fill: var(--vi-color-light, #fff)" />
      <ellipse class="bulb" cx="25" cy="35.6" rx="6.5" ry="1.3" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
];
