// Počítače a servery (21. 11. 2026): PC tower (klasický i se skleněným bokem), mini PC,
// all-in-one, notebook, HP OMEN 17, serverový rack a rackový server, HP ProLiant MicroServer
// Gen8/Gen10 a Gen10 Plus (podle fotek). Zapnuto = běží (svítí displej, kontrolky, větráky).
// Přechody m, s, g, k jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, gradient, led } from "./brand-helpers";

/** Kvádr ve 3/4 pohledu: čelo (x, y, w, h), bok vpravo a vršek do hloubky d. */
function cuboid(x: number, y: number, w: number, h: number, d: number, frontFill = "fill: var(--_dark)"): SVGTemplateResult {
  const dy = d * 0.55;
  return svg`
    <polygon points="${x},${y} ${x + d},${y - dy} ${x + w + d},${y - dy} ${x + w},${y}" style="fill: var(--_metal-dark)" />
    <polygon points="${x + w},${y} ${x + w + d},${y - dy} ${x + w + d},${y + h - dy} ${x + w},${y + h}" style="fill: color-mix(in srgb, var(--_metal-dark) 75%, var(--_mback))" />
    <rect x="${x}" y="${y}" width="${w}" height="${h}" style="${frontFill}" />`;
}

/** Perforované čelo (mřížka drobných otvorů) v obdélníku. */
function perforation(x: number, y: number, w: number, h: number, step = 2.2): SVGTemplateResult {
  const holes = [];
  for (let yy = y + step / 2; yy < y + h; yy += step)
    for (let xx = x + step / 2 + (Math.round((yy - y) / step) % 2 ? step / 2 : 0); xx < x + w - 0.6; xx += step)
      holes.push(`M${xx.toFixed(1)} ${yy.toFixed(1)}h1v1h-1z`);
  return svg`<path d="${holes.join("")}" style="fill: var(--_metal-dark)" opacity="0.9" />`;
}

/** Tyrkysový pruh HPE na čele MicroServeru: vypnutý tmavý, zapnutý svítí. */
const hpeBadge = (x: number, y: number, w: number) => svg`
  <rect x="${x}" y="${y}" width="${w}" height="3" rx="0.4" style="fill: var(--_metal-dark)" />
  <rect class="bulb" x="${x}" y="${y}" width="${w}" height="3" rx="0.4" style="fill: var(--vi-color-accent-1, #35c6ff)" />
  <rect x="${x + 0.8}" y="${y + 0.8}" width="${w - 1.6}" height="1.4" rx="0.3" fill="none" style="stroke: var(--_dark)" stroke-width="0.4" opacity="0.6" />`;

/** Obrazovka (rámeček a displej, zapnutá svítí přechodem). */
const display = (x: number, y: number, w: number, h: number, id: string) => svg`
  ${gradient(id)}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.6" style="fill: var(--_dark)" />
  <rect x="${x + 1.4}" y="${y + 1.4}" width="${w - 2.8}" height="${h - 2.8}" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.5" />
  <rect class="shade-lit" x="${x + 1.4}" y="${y + 1.4}" width="${w - 2.8}" height="${h - 2.8}" rx="0.8" fill="url(#${id})" opacity="0.85" />`;

/** Větrák s RGB kroužkem (zapnutý svítí a točí se). */
const fan = (cx: number, cy: number, r: number) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="shade-lit" cx="${cx}" cy="${cy}" r="${r - 0.6}" fill="none" style="stroke: var(--_on)" stroke-width="1.2" />
  <g class="spin">
    <circle cx="${cx}" cy="${cy}" r="${r - 0.8}" fill="none" />
    ${[0, 120, 240].map((a) => svg`<path d="M${cx} ${cy} Q${cx + r * 0.5} ${cy - r * 0.6} ${cx + r * 0.15} ${cy - r * 0.85} Z" style="fill: var(--_metal-light)" opacity="0.6" transform="rotate(${a} ${cx} ${cy})" />`)}
  </g>
  <circle cx="${cx}" cy="${cy}" r="${r * 0.22}" style="fill: var(--_dark)" />`;

const gen: (id: string, model: string, mdi: string, draw: () => SVGTemplateResult) => IconDef = (id, model, mdi, draw) => ({
  id,
  group: "energy",
  model,
  mdi,
  draw,
});
const hp = brandDef("HP");

export const COMPUTERS: IconDef[] = [
  // ---------- počítače ----------
  // PC tower: černá skříň, vpředu tlačítko, kontrolka a větrací drážky.
  gen("pc-tower", "PC tower", "mdi:desktop-tower", () => svg`
    ${cuboid(13, 7, 17, 37, 8)}
    <rect x="15" y="10" width="13" height="4" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    <circle cx="21.5" cy="18" r="1.8" fill="url(#m)" />
    ${led(25.5, 18, 0.7)}
    ${[24, 27, 30, 33, 36, 39].map((y) => svg`<path d="M16 ${y} H27" style="stroke: var(--_metal-dark)" stroke-width="0.9" />`)}`),
  // Herní PC se skleněným bokem: RGB větráky a grafická karta.
  gen("pc-tower-rgb", "Gaming PC (glass side panel)", "mdi:desktop-tower", () => svg`
    <rect x="7" y="4" width="34" height="40" rx="2" style="fill: var(--_dark)" />
    <rect x="9.5" y="6.5" width="29" height="35" rx="1" style="fill: var(--_metal-dark)" opacity="0.45" />
    ${fan(34, 13, 4.2)}${fan(34, 23, 4.2)}${fan(34, 33, 4.2)}
    <rect x="12" y="9" width="14" height="10" rx="1" style="fill: var(--_dark)" />
    ${fan(19, 14, 3.4)}
    <rect x="11.5" y="25" width="17" height="5" rx="1" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="11.5" y="29.4" width="17" height="0.8" style="fill: var(--_on)" />
    <rect x="9.5" y="6.5" width="29" height="35" rx="1" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.5" opacity="0.5" />`),
  // Mini PC (NUC): malá krabička s porty a kontrolkou.
  gen("mini-pc", "Mini PC", "mdi:desktop-classic", () => svg`
    ${cuboid(8, 20, 26, 16, 10, "fill: url(#s)")}
    <rect x="11" y="26" width="3" height="2" rx="0.4" style="fill: var(--_dark)" />
    <rect x="15.5" y="26" width="3" height="2" rx="0.4" style="fill: var(--_dark)" />
    <circle cx="28" cy="27" r="1.6" style="fill: var(--_metal-dark)" />
    ${led(28, 27, 0.8)}`),
  // All-in-one: obrazovka s bradou a stojanem.
  gen("pc-all-in-one", "All-in-one PC", "mdi:monitor", () => svg`
    ${display(4, 5, 40, 26, "aio")}
    <rect x="4" y="29" width="40" height="5" rx="1.6" fill="url(#s)" />
    <path d="M20 34 L18 43 H30 L28 34 Z" fill="url(#m)" />
    <rect x="15" y="42.5" width="18" height="2" rx="1" fill="url(#m)" />`),
  // Notebook: otevřený, displej a klávesnice.
  gen("laptop", "Laptop", "mdi:laptop", () => svg`
    ${display(9, 7, 30, 22, "lp")}
    <path d="M7 30 H41 L46 38 H2 Z" fill="url(#s)" />
    <path d="M12 32 H36 L38 35.5 H10 Z" style="fill: var(--_metal-dark)" opacity="0.5" />
    <rect x="2" y="38" width="44" height="1.6" rx="0.8" fill="url(#m)" />`),
  // HP OMEN 17: černý herní notebook s podsvícenou klávesnicí.
  hp("hp-omen-17", "OMEN 17 laptop", "mdi:laptop", () => svg`
    ${display(8, 5, 32, 23, "om")}
    <path d="M6 29 H42 L47 39 H1 Z" style="fill: var(--_dark)" />
    ${[31.5, 33.6, 35.7].map((y, i) => svg`<path d="M${11 - i} ${y} H${37 + i}" style="stroke: var(--_metal-dark)" stroke-width="1.2" stroke-dasharray="1.6 0.6" />
      <path class="shade-lit" d="M${11 - i} ${y} H${37 + i}" style="stroke: var(--_on)" stroke-width="1.2" stroke-dasharray="1.6 0.6" />`)}
    <rect x="1" y="39" width="46" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" />`),

  // ---------- servery ----------
  // Serverový rack: skříň s jednotkami a blikajícími kontrolkami.
  gen("server-rack", "Server rack", "mdi:server", () => svg`
    <rect x="10" y="3" width="28" height="42" rx="1.5" style="fill: var(--_dark)" />
    ${[6, 13, 20, 27, 34].map((y, i) => svg`<rect x="12.5" y="${y}" width="23" height="5.6" rx="0.6" style="fill: var(--_metal-dark)" />
      <path d="M15 ${y + 2.8} H26" style="stroke: var(--_dark)" stroke-width="2.4" stroke-dasharray="1.4 0.6" opacity="0.7" />
      <circle class="pulse ${i % 2 ? "d2" : ""}" cx="31" cy="${y + 2.8}" r="0.8" style="fill: var(--_on)" />
      <circle class="bulb" cx="33.4" cy="${y + 2.8}" r="0.8" style="fill: var(--vi-color-accent-1, #35c6ff)" />`)}
    <rect x="14" y="44" width="4" height="2" style="fill: var(--_dark)" />
    <rect x="30" y="44" width="4" height="2" style="fill: var(--_dark)" />`),
  // Rackový server 2U: široké čelo s pozicemi disků.
  gen("server-rack-unit", "Rack server (2U)", "mdi:server", () => svg`
    ${cuboid(3, 20, 34, 11, 9)}
    ${[0, 1, 2, 3, 4, 5].map((i) => svg`<rect x="${9 + i * 4.3}" y="22" width="3.6" height="7" rx="0.4" style="fill: var(--_metal-dark)" />
      <circle class="pulse ${i % 2 ? "d2" : ""}" cx="${10.8 + i * 4.3}" cy="27.6" r="0.5" style="fill: var(--_on)" />`)}
    <rect x="4.5" y="22" width="3" height="7" rx="0.4" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${led(6, 25.5, 0.6)}`),
  // HPE ProLiant MicroServer Gen10 (Gen8 má stejnou skříň): černá kostka, mechanika nahoře,
  // perforované čelo, tyrkysový pruh, USB vlevo dole, tlačítko vpravo dole.
  hp("hp-microserver-gen10", "ProLiant MicroServer Gen8 / Gen10", "mdi:server", () => svg`
    ${cuboid(8, 8, 28, 34, 8)}
    <rect x="10" y="10" width="24" height="3" rx="0.5" style="fill: var(--_metal-dark)" />
    <rect x="14" y="11.2" width="16" height="0.6" style="fill: var(--_dark)" />
    ${perforation(10, 14.5, 24, 22)}
    ${hpeBadge(16, 21, 12)}
    <rect x="10.5" y="38" width="2.6" height="1.6" rx="0.3" style="fill: var(--_metal-dark)" />
    <rect x="14" y="38" width="2.6" height="1.6" rx="0.3" style="fill: var(--_metal-dark)" />
    <circle cx="31.5" cy="38.8" r="1.3" fill="url(#m)" />
    ${led(28.5, 38.8, 0.5)}`),
  // HPE ProLiant MicroServer Gen10 Plus: nižší a širší, perforované čelo, pruh uprostřed.
  hp("hp-microserver-gen10-plus", "ProLiant MicroServer Gen10 Plus", "mdi:server", () => svg`
    ${cuboid(4, 17, 32, 22, 10)}
    ${perforation(6, 19, 28, 13)}
    ${hpeBadge(14, 24, 12)}
    <rect x="6.5" y="34.5" width="2.6" height="1.6" rx="0.3" style="fill: var(--_metal-dark)" />
    <rect x="10" y="34.5" width="2.6" height="1.6" rx="0.3" style="fill: var(--_metal-dark)" />
    <circle cx="31.5" cy="35.3" r="1.3" fill="url(#m)" />
    ${led(28.5, 35.3, 0.5)}`),
];
