// Sdílené díly pro kresby ikon značek (brands-*.ts). Přechody m, s, g, k, b, h jsou v catalog.ts.
import { nothing, svg, type SVGTemplateResult } from "lit";
import type { IconDef, IconGroup } from "./catalog";

/** Kontrolka: vypnutá tmavá, zapnutá v barvě stavu. */
export const led = (cx: number, cy: number, r = 0.9) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)" />`;

/** Stín pod předmětem (posunutá kopie tvaru). */
export const shadow = (shape: SVGTemplateResult) =>
  svg`<g transform="translate(0.7 0.9)" opacity="0.5" style="fill: var(--_metal-dark)">${shape}</g>`;

/** Text na výrobku (displej, nápis). */
export const text = (x: number, y: number, size: number, t: string, weight = 400, fill = "var(--_ink)") =>
  svg`<text x="${x}" y="${y}" text-anchor="middle" style="fill: ${fill}; font: ${weight} ${size}px var(--vi-font-body, sans-serif)">${t}</text>`;

/** Přechod barev palety (barevná světla); id jedinečné v rámci ikony. */
export const gradient = (id: string, vert = false) => svg`
  <defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="${vert ? 0 : 1}" y2="${vert ? 1 : 0}">
      <stop offset="0" style="stop-color: var(--vi-color-accent-1, #35c6ff)" />
      <stop offset="0.5" style="stop-color: var(--_on)" />
      <stop offset="1" style="stop-color: var(--vi-color-accent-3, #ffb43a)" />
    </linearGradient>
  </defs>`;

/** Vlny po stranách (zvuk, pohyb, proudění vzduchu). */
export const waves = (cx: number, cy: number, inner: number, h = 5) => svg`
  <path class="pulse" d="M${cx - inner} ${cy - h} Q${cx - inner - 3} ${cy} ${cx - inner} ${cy + h} M${cx + inner} ${cy - h} Q${cx + inner + 3} ${cy} ${cx + inner} ${cy + h}" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
  <path class="pulse d2" d="M${cx - inner - 4} ${cy - h * 1.5} Q${cx - inner - 8} ${cy} ${cx - inner - 4} ${cy + h * 1.5} M${cx + inner + 4} ${cy - h * 1.5} Q${cx + inner + 8} ${cy} ${cx + inner + 4} ${cy + h * 1.5}" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />`;

/** Proud vzduchu nahoru (čistička, zvlhčovač). */
export const airUp = (xs: number[], y: number) =>
  xs.map(
    (x, i) =>
      svg`<path class="pulse ${i % 2 ? "d2" : ""}" d="M${x} ${y} Q${x - 2} ${y - 3} ${x} ${y - 6}" fill="none" style="stroke: var(--_on)" stroke-width="1.4" stroke-linecap="round" />`,
  );

/** Svítící plocha (difuzor): matná vypnutá, rozsvícená zapnutá. */
export const face = (x: number, y: number, w: number, h: number, rx = 0.8) => svg`
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#g)" />
  <rect class="shade-lit" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#k)" />`;

/** Zásuvka (dvě dírky) uprostřed v bodě cx, cy. */
export const socketHoles = (cx: number, cy: number, gap = 4) => svg`
  <circle cx="${cx - gap}" cy="${cy}" r="1.3" style="fill: var(--_dark)" />
  <circle cx="${cx + gap}" cy="${cy}" r="1.3" style="fill: var(--_dark)" />`;

/** Kapky vody (únik vody), objeví se a padají jen zapnuté. */
export const drips = (pts: [number, number][]) =>
  pts.map(
    ([x, y], i) =>
      svg`<path class="drip" d="M${x} ${y - 3} C${x + 1.8} ${y - 0.6} ${x + 2.5} ${y + 0.7} ${x + 2.5} ${y + 1.7} A2.5 2.5 0 0 1 ${x - 2.5} ${y + 1.7} C${x - 2.5} ${y + 0.7} ${x - 1.8} ${y - 0.6} ${x} ${y - 3} Z" style="fill: var(--_cold); animation-delay: ${i * 0.5}s" />`,
  );

/** Zápis ikony značky. */
export const brandDef =
  (brand: string, group: IconGroup = "brands") =>
  (id: string, model: string, mdi: string, draw: () => SVGTemplateResult): IconDef => ({ id, group, brand, model, mdi, draw });

/**
 * Modul do krabičky (relé, stmívač): krabička, nápis značky a modelu, svorky dole, kontrolka.
 * light = bílý plast (Sonoff), jinak tmavý (Shelly).
 */
export function relayBox(brand: string, label: string, o: { w?: number; h?: number; n?: number; light?: boolean; button?: boolean } = {}) {
  const w = o.w ?? 24;
  const h = o.h ?? 30;
  const n = o.n ?? 4;
  const x = 24 - w / 2;
  const y = 40 - h;
  const step = (w - 6) / Math.max(1, n - 1);
  const ink = o.light ? "var(--vi-color-on-light, #14161c)" : "var(--_metal-light)";
  return svg`
    ${shadow(svg`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" />`)}
    ${Array.from({ length: n }, (_, i) => x + 3 + i * step).map((cx) => svg`<rect x="${cx - 1.6}" y="38" width="3.2" height="7" rx="0.6" fill="url(#m)" />`)}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" style="${o.light ? "fill: url(#s)" : "fill: var(--_dark)"}" />
    ${text(24, y + h * 0.36, 4, brand, 600, ink)}
    ${text(24, y + h * 0.58, Math.min(4.4, (w - 4) / Math.max(2.4, label.length * 0.62)), label, 700, ink)}
    ${o.button ? svg`<circle cx="${x + w - 4}" cy="${y + 4}" r="1.6" style="fill: var(--_metal-dark)" />` : nothing}
    ${led(24, y + h * 0.8)}`;
}

/** Modul na DIN lištu s nápisem (display = malý displej). */
export function dinBox(label: string, w: number, o: { light?: boolean; display?: boolean } = {}) {
  const x = 24 - w / 2;
  const ink = o.light ? "var(--vi-color-on-light, #14161c)" : "var(--_metal-light)";
  return svg`
    <rect x="2" y="21" width="44" height="6" style="fill: var(--_metal-dark)" opacity="0.5" />
    <path d="M${x + 4} 8 H${x + w - 4} V14 H${x + w} V40 H${x} V14 H${x + 4} Z" style="${o.light ? "fill: url(#s)" : "fill: var(--_dark)"}" />
    ${o.display
      ? svg`<rect x="${x + 3}" y="16" width="${w - 6}" height="9" rx="1" style="fill: var(--_dark)" />
        <g class="shade-lit">${text(24, 22.6, 4.4, label, 700, "var(--_cold)")}</g>`
      : svg`<rect x="${x + 3}" y="17" width="${w - 6}" height="7" rx="1" style="fill: var(--_metal-dark)" opacity="${o.light ? 0.25 : 1}" />
        ${text(24, 22.6, Math.min(4.2, (w - 6) / Math.max(2, label.length * 0.6)), label, 700, ink)}`}
    ${led(24, 31)}`;
}

/** Dotykový nástěnný vypínač: čtvercové sklo s gangs tlačítky (1–4), kontrolky. */
export function touchPanel(gangs: number, o: { dark?: boolean; screen?: boolean } = {}) {
  const cols = gangs === 4 ? 2 : gangs;
  const rows = gangs === 4 ? 2 : 1;
  const bw = 28 / cols;
  const bh = 28 / rows;
  const cells = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const cx = 10 + bw * c + bw / 2;
      const cy = 10 + bh * r + bh / 2;
      cells.push(svg`<circle cx="${cx}" cy="${cy}" r="${Math.min(bw, bh) * 0.22}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.6" opacity="0.6" />
        <circle class="bulb" cx="${cx}" cy="${cy}" r="${Math.min(bw, bh) * 0.22}" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />`);
    }
  return svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="3" />`)}
    <rect x="6" y="6" width="36" height="36" rx="3" style="${o.dark ? "fill: var(--_dark)" : "fill: url(#s)"}" />
    ${o.screen ? nothing : cells}
    ${Array.from({ length: cols - 1 }, (_, i) => svg`<path d="M${10 + bw * (i + 1)} 10 V38" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.5" />`)}`;
}
