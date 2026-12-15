// Bazén (návrh 36, bod 8): bazény, filtrace a úprava vody, čerpadla, ohřev, ventily a ostatní. Kreslené podle
// skutečných tvarů (pískový filtr se šesticestným ventilem nahoře, čerpadlo s průhledným předfiltrem, tepelné
// čerpadlo bazénu s bočním ventilátorem…). Voda = --_cold, teplo = --_heat, kontrolky = --_on. Animace jako
// u ostatních ikon Vi (bez aliasů na ikony HA, ať se hotové karty nezmění): spin (oběžné kolo, ventilátor), pulse (proudění vody), heatwave (teplo), bulb (kontrolka).
import { svg } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import type { IconDef } from "./catalog";

const draw = (s: string) => () => svg`${unsafeSVG(s)}`;
const P = (id: string, mdi: string, s: string, extra: Partial<IconDef> = {}): IconDef => ({ id, group: "climate", mdi, draw: draw(s), ...extra });

const LED = (cx: number, cy: number, r = 1.1) => `<circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)"/><circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)"/>`;
/** Točící se část kolem bodu (oběžné kolo, ventilátor). */
const SPIN = (cx: number, cy: number, inner: string) => `<g class="spin" style="transform-box: view-box; transform-origin: ${cx}px ${cy}px">${inner}</g>`;
const IMPELLER = (cx: number, cy: number, r: number, n = 6) => SPIN(cx, cy, Array.from({ length: n }, (_, i) => `<path d="M${cx} ${cy} Q${cx + r * 0.3} ${cy - r * 0.45} ${cx} ${cy - r}" fill="none" style="stroke: var(--_cold)" stroke-width="1.4" stroke-linecap="round" transform="rotate(${(360 / n) * i} ${cx} ${cy})"/>`).join(""));
const FAN = (cx: number, cy: number, r: number) => SPIN(cx, cy, [0, 120, 240].map((a) => `<path d="M${cx} ${cy} C${cx - r * 0.35} ${cy - r * 0.45} ${cx - r * 0.2} ${cy - r} ${cx + r * 0.15} ${cy - r} C${cx + r * 0.4} ${cy - r * 0.9} ${cx + r * 0.3} ${cy - r * 0.4} ${cx} ${cy} Z" fill="url(#s)" transform="rotate(${a} ${cx} ${cy})"/>`).join(""));
/** Vlnky vody (při běhu se vlní). */
const WAVES = (x: number, y: number, w: number, n = 2, gap = 4.5) => Array.from({ length: n }, (_, i) => `<path class="pulse ${i ? "d2" : ""}" d="M${x} ${y + i * gap} ${Array.from({ length: Math.floor(w / 5) }, () => "q1.25 -1.6 2.5 0 t2.5 0").join(" ")}" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.1" stroke-linecap="round"/>`).join("");
/** Teplo stoupající nad bodem. */
const HEAT = (xs: number[], y: number) => xs.map((x) => `<path class="shade-lit heatwave" d="M${x} ${y} q-1.2 -1.6 0 -3.2 t0 -3.2" fill="none" style="stroke: var(--_heat)" stroke-width="1.2" stroke-linecap="round"/>`).join("");
const PIPE_H = (y: number) => `<rect x="2" y="${y}" width="44" height="7" rx="2" fill="url(#m)"/>`;
/** Šesticestný ventil (pohled shora): víko s pákou a šest poloh. */
const MULTIPORT = (cx: number, cy: number, r: number) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#s)"/><circle cx="${cx}" cy="${cy}" r="${r * 0.62}" style="fill: var(--_dark)"/>${[0, 60, 120, 180, 240, 300].map((a) => `<circle cx="${cx}" cy="${cy - r * 0.8}" r="${r * 0.08}" style="fill: var(--_metal-light)" transform="rotate(${a} ${cx} ${cy})"/>`).join("")}<rect x="${cx - r * 0.13}" y="${cy - r * 0.95}" width="${r * 0.26}" height="${r * 0.95}" rx="${r * 0.12}" style="fill: var(--_on)" opacity="0.9"/><circle cx="${cx}" cy="${cy}" r="${r * 0.2}" fill="url(#m)"/>`;

export const POOL: IconDef[] = [
  // ---------- bazény ----------
  P(
    "pool-round",
    "mdi:pool",
    `<ellipse cx="24" cy="38" rx="21" ry="6" style="fill: var(--_metal-dark)" opacity="0.4"/><path d="M3 20 V36 A21 6 0 0 0 45 36 V20" fill="url(#s)"/>${[9, 16, 24, 32, 39].map((x) => `<rect x="${x - 0.6}" y="20" width="1.2" height="${x === 24 ? 21.5 : 20}" style="fill: var(--_metal-dark)" opacity="0.35"/>`).join("")}<ellipse cx="24" cy="20" rx="21" ry="6" fill="url(#m)"/><ellipse cx="24" cy="20.5" rx="18.5" ry="4.6" style="fill: var(--_cold)" opacity="0.55"/>${WAVES(12, 20.5, 22, 1)}`,
  ),
  P(
    "hot-tub",
    "mdi:hot-tub",
    `<rect x="3" y="22" width="42" height="21" rx="4" fill="url(#s)"/>${[9, 15, 21, 27, 33, 39].map((x) => `<rect x="${x}" y="27" width="1.2" height="14" style="fill: var(--_metal-dark)" opacity="0.35"/>`).join("")}<rect x="3" y="19" width="42" height="6" rx="3" fill="url(#m)"/><rect x="7" y="20.5" width="34" height="3.2" rx="1.6" style="fill: var(--_cold)" opacity="0.6"/>${[12, 20, 28, 36].map((x, i) => `<circle class="pulse ${i % 2 ? "d2" : ""}" cx="${x}" cy="15" r="1.4" style="fill: var(--_cold)" opacity="0.8"/>`).join("")}${HEAT([14, 24, 34], 12)}`,
  ),
  // ---------- filtrace a úprava vody ----------
  P(
    "sand-filter",
    "mdi:filter",
    `<rect x="17" y="37" width="14" height="8" rx="1" fill="url(#m)"/><path d="M12 16 Q12 10 18 10 H30 Q36 10 36 16 V36 A12 6 0 0 1 12 36 Z" fill="url(#s)"/><rect x="14" y="27" width="20" height="9" rx="2" style="fill: var(--_dark)" opacity="0.55"/>${[16, 19.5, 23, 26.5, 30].map((x, i) => `<circle cx="${x}" cy="${33 - (i % 2) * 2}" r="1.1" style="fill: var(--_heat)" opacity="0.55"/>`).join("")}<path class="pulse" d="M17 29.5 h14" style="stroke: var(--_cold)" stroke-width="1.3" stroke-linecap="round" opacity="0.8"/><rect x="4" y="12" width="40" height="4" rx="1" fill="url(#m)"/>${MULTIPORT(24, 11, 8)}`,
  ),
  P(
    "cartridge-filter",
    "mdi:filter-variant",
    `<rect x="4" y="18" width="14" height="4.5" rx="1" fill="url(#m)"/><rect x="30" y="30" width="14" height="4.5" rx="1" fill="url(#m)"/><rect x="18" y="38" width="12" height="7" rx="1" fill="url(#m)"/><rect x="15" y="3" width="18" height="39" rx="6" fill="url(#s)"/><rect x="14" y="4" width="20" height="5" rx="2" fill="url(#m)"/><rect x="18" y="12" width="12" height="26" rx="3" style="fill: var(--_dark)" opacity="0.6"/>${[14, 17, 20, 23, 26, 29, 32, 35].map((y) => `<rect x="18.5" y="${y}" width="11" height="1.1" rx="0.5" style="fill: var(--vi-color-light, #fff)" opacity="0.55"/>`).join("")}<circle class="pulse" cx="9" cy="20.2" r="1.3" style="fill: var(--_cold)"/><circle class="pulse d2" cx="39" cy="32.2" r="1.3" style="fill: var(--_cold)"/>`,
  ),
  P(
    "glass-filter",
    "mdi:filter",
    `<rect x="17" y="37" width="14" height="8" rx="1" fill="url(#m)"/><path d="M12 16 Q12 10 18 10 H30 Q36 10 36 16 V36 A12 6 0 0 1 12 36 Z" fill="url(#s)"/><rect x="14" y="26" width="20" height="10" rx="2" style="fill: var(--_dark)" opacity="0.55"/>${[[16, 34], [19, 31], [22, 34.5], [25, 31.5], [28, 34], [31, 31], [18, 28.5], [24, 28], [30, 28.5]].map(([x, y]) => `<path d="M${x} ${y} l1.5 -2 l1.5 2 z" style="fill: var(--_cold)" opacity="0.75"/>`).join("")}<rect x="4" y="12" width="40" height="4" rx="1" fill="url(#m)"/>${MULTIPORT(24, 11, 8)}`,
  ),
  P(
    "uv-lamp",
    "mdi:lightbulb-fluorescent-tube",
    `${PIPE_H(31)}<rect x="38" y="10" width="7" height="10" rx="1.5" fill="url(#m)"/><rect x="6" y="14" width="36" height="12" rx="6" fill="url(#s)"/><rect x="9" y="17" width="30" height="6" rx="3" style="fill: var(--_dark)"/><rect class="bulb" x="9" y="17" width="30" height="6" rx="3" style="fill: #9b8cff" opacity="0.85"/><g opacity="0.5"><rect class="halo" x="7" y="15" width="34" height="10" rx="5" style="fill: #9b8cff"/></g><rect x="10" y="26" width="4" height="5" fill="url(#m)"/><rect x="34" y="26" width="4" height="5" fill="url(#m)"/>${LED(42.5, 13)}`,
  ),
  P(
    "salt-chlorinator",
    "mdi:shaker-outline",
    `${PIPE_H(32)}<rect x="10" y="26" width="28" height="13" rx="6" style="fill: var(--_cold)" opacity="0.35"/><rect x="10" y="26" width="28" height="13" rx="6" fill="none" style="stroke: var(--_metal-light)" stroke-width="1"/>${[15, 19, 23, 27, 31].map((x) => `<rect x="${x}" y="28" width="1.4" height="9" style="fill: var(--_metal-light)" opacity="0.8"/>`).join("")}${[17, 25, 29].map((x, i) => `<circle class="pulse ${i % 2 ? "d2" : ""}" cx="${x}" cy="${30 + i}" r="0.9" style="fill: var(--vi-color-light, #fff)"/>`).join("")}<rect x="14" y="4" width="20" height="17" rx="3" fill="url(#s)"/><rect x="17" y="7" width="14" height="6" rx="1" style="fill: var(--_dark)"/><rect class="bulb" x="17" y="7" width="14" height="6" rx="1" style="fill: var(--_on)" opacity="0.6"/>${LED(20, 17)}${LED(24, 17)}${LED(28, 17)}<path d="M24 21 V26" style="stroke: var(--_metal-dark)" stroke-width="1.2"/>`,
  ),
  P(
    "dosing-pump",
    "mdi:beaker-outline",
    `<path d="M5 22 H11 V43 Q11 45 13 45 H19 Q21 45 21 43 V22 H27" fill="none" style="stroke: var(--_metal-light)" stroke-width="1"/><rect x="11" y="28" width="10" height="16" rx="1.5" style="fill: var(--_cold)" opacity="0.4"/><rect x="11" y="21" width="10" height="4" rx="1" fill="url(#m)"/><rect x="24" y="8" width="20" height="20" rx="3" fill="url(#s)"/><circle cx="34" cy="18" r="6" style="fill: var(--_dark)"/>${SPIN(34, 18, `<path d="M34 18 L34 13.5" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round"/>`)}<rect x="26" y="10" width="5" height="2.5" rx="1" style="fill: var(--_dark)"/>${LED(41, 11)}<path d="M16 21 V14 Q16 11 19 11 H24" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.2"/><path d="M44 22 H46 V40" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.2"/><circle class="pulse" cx="46" cy="42" r="1.3" style="fill: var(--_cold)"/>`,
  ),
  // ---------- čerpadla ----------
  P(
    "pool-pump",
    "mdi:pump",
    `<rect x="3" y="20" width="26" height="16" rx="4" fill="url(#s)"/><rect x="23" y="31" width="8" height="5" fill="url(#m)"/><rect x="30" y="19" width="6" height="17" fill="url(#m)"/>${[7, 10.5, 14, 17.5].map((x) => `<rect x="${x}" y="20" width="1.1" height="15" style="fill: var(--_metal-dark)" opacity="0.45"/>`).join("")}<circle cx="27" cy="27.5" r="8" fill="url(#m)"/><circle cx="27" cy="27.5" r="5.4" style="fill: var(--_dark)"/>${IMPELLER(27, 27.5, 4.5)}<rect x="34" y="9.5" width="11" height="26" rx="3" style="fill: var(--_cold)" opacity="0.25"/><rect x="34" y="9.5" width="11" height="26" rx="3" fill="none" style="stroke: var(--_metal-light)" stroke-width="1"/><rect x="36" y="18" width="7" height="13" rx="2" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" stroke-dasharray="1 1"/><rect x="33" y="8" width="13" height="4.5" rx="2" fill="url(#m)"/><rect x="25" y="13" width="4" height="8" fill="url(#m)"/><rect x="4" y="35" width="40" height="3" rx="1.5" fill="url(#m)"/>${LED(7, 24)}`,
  ),
  P(
    "pump-variable",
    "mdi:pump",
    `<rect x="3" y="20" width="26" height="16" rx="4" fill="url(#s)"/><rect x="23" y="31" width="8" height="5" fill="url(#m)"/><rect x="30" y="19" width="6" height="17" fill="url(#m)"/><rect x="6" y="11" width="13" height="11" rx="2" fill="url(#s)"/><rect x="8" y="13" width="9" height="4.5" rx="1" style="fill: var(--_dark)"/><rect class="bulb" x="8" y="13" width="9" height="4.5" rx="1" style="fill: var(--_on)" opacity="0.6"/><path d="M9 16.5 v-1 M11 16.5 v-2 M13 16.5 v-3 M15 16.5 v-3" style="stroke: var(--vi-color-light, #fff)" stroke-width="0.8"/>${[7, 11, 15].map((x) => `<rect x="${x}" y="22" width="1.1" height="13" style="fill: var(--_metal-dark)" opacity="0.45"/>`).join("")}<circle cx="27" cy="27.5" r="8" fill="url(#m)"/><circle cx="27" cy="27.5" r="5.4" style="fill: var(--_dark)"/>${IMPELLER(27, 27.5, 4.5)}<rect x="34" y="11.5" width="11" height="24" rx="3" style="fill: var(--_cold)" opacity="0.25"/><rect x="34" y="11.5" width="11" height="24" rx="3" fill="none" style="stroke: var(--_metal-light)" stroke-width="1"/><rect x="33" y="10" width="13" height="4.5" rx="2" fill="url(#m)"/><rect x="4" y="35" width="40" height="3" rx="1.5" fill="url(#m)"/>`,
  ),
  // ---------- ohřev ----------
  P(
    "pool-heat-pump",
    "mdi:heat-pump",
    `<rect x="3" y="9" width="42" height="30" rx="3" fill="url(#s)"/><rect x="5" y="12" width="24" height="24" rx="2" style="fill: var(--_metal-dark)" opacity="0.55"/>${[14, 17, 20, 23, 26, 29, 32].map((y) => `<rect x="5.5" y="${y}" width="23" height="0.8" style="fill: var(--_metal-light)" opacity="0.5"/>`).join("")}<circle cx="17" cy="24" r="10" style="fill: var(--_dark)" opacity="0.8"/>${FAN(17, 24, 8.5)}<circle cx="17" cy="24" r="1.8" fill="url(#m)"/><rect x="32" y="13" width="10" height="6" rx="1" style="fill: var(--_dark)"/><rect class="bulb" x="32" y="13" width="10" height="6" rx="1" style="fill: var(--_on)" opacity="0.6"/>${LED(34, 23)}<rect x="31" y="28" width="12" height="3.5" rx="1" style="fill: var(--_cold)" opacity="0.8"/><rect x="31" y="33" width="12" height="3.5" rx="1" style="fill: var(--_heat)" opacity="0.8"/><rect x="7" y="39" width="6" height="4" fill="url(#m)"/><rect x="35" y="39" width="6" height="4" fill="url(#m)"/>${HEAT([37, 41], 7)}`,
  ),
  P(
    "solar-heater",
    "mdi:solar-panel",
    `<path d="M4 38 L12 12 H44 L36 38 Z" fill="url(#s)"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${10.5 + i * 3.9} 37 L${17.5 + i * 3.9} 13" style="stroke: var(--_dark)" stroke-width="2.2" stroke-linecap="round"/>`).join("")}<path d="M5 38 H37" style="stroke: var(--_cold)" stroke-width="2.2" stroke-linecap="round"/><path d="M12 12 H44" style="stroke: var(--_heat)" stroke-width="2.2" stroke-linecap="round"/><rect x="2" y="37" width="6" height="7" rx="1" fill="url(#m)"/><rect x="40" y="10" width="6" height="4" rx="1" fill="url(#m)"/>${HEAT([20, 30, 40], 9)}`,
  ),
  P(
    "heat-exchanger",
    "mdi:sync",
    `<rect x="6" y="10" width="36" height="28" rx="5" fill="url(#s)"/><rect x="2" y="14" width="6" height="5" rx="1" style="fill: var(--_heat)" opacity="0.85"/><rect x="40" y="29" width="6" height="5" rx="1" style="fill: var(--_heat)" opacity="0.85"/><rect x="2" y="29" width="6" height="5" rx="1" style="fill: var(--_cold)" opacity="0.85"/><rect x="40" y="14" width="6" height="5" rx="1" style="fill: var(--_cold)" opacity="0.85"/><path d="M10 16.5 H34 Q38 16.5 38 20.5 Q38 24 34 24 H14 Q10 24 10 27.5 Q10 31.5 14 31.5 H38" fill="none" style="stroke: var(--_heat)" stroke-width="1.8" stroke-linecap="round"/><path class="pulse" d="M10 16.5 H34 Q38 16.5 38 20.5 Q38 24 34 24 H14 Q10 24 10 27.5 Q10 31.5 14 31.5 H38" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="0.8" stroke-dasharray="2 4" stroke-linecap="round"/>`,
  ),
  P(
    "pool-electric-heater",
    "mdi:heating-coil",
    `${PIPE_H(33)}<rect x="8" y="10" width="32" height="20" rx="4" fill="url(#s)"/><rect x="12" y="14" width="24" height="12" rx="2" style="fill: var(--_dark)"/><g opacity="0.35"><rect class="halo" x="12" y="14" width="24" height="12" rx="2" style="fill: var(--_heat)"/></g><path d="M14 20 q2 -4 4 0 t4 0 t4 0 t4 0 t4 0" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.5" stroke-linecap="round"/><path class="shade-lit heatwave" d="M14 20 q2 -4 4 0 t4 0 t4 0 t4 0 t4 0" fill="none" style="stroke: var(--_heat)" stroke-width="1.6" stroke-linecap="round"/><rect x="12" y="30" width="4" height="3" fill="url(#m)"/><rect x="32" y="30" width="4" height="3" fill="url(#m)"/><path d="M28 4 l-3 4 h3 l-3 4" fill="none" style="stroke: var(--_on)" stroke-width="1.3" stroke-linejoin="round"/>`,
  ),
  // ---------- ventily a armatury ----------
  P("multiport-valve", "mdi:valve", `${PIPE_H(30)}<rect x="20" y="30" width="8" height="15" fill="url(#m)"/><rect x="13" y="22" width="22" height="9" fill="url(#m)"/>${MULTIPORT(24, 18, 13)}`),
  P(
    "check-valve",
    "mdi:valve",
    `${PIPE_H(24)}<path d="M13 18 H35 L37 21 V33 L35 36 H13 L11 33 V21 Z" fill="url(#s)"/><path d="M17 27.5 H31" style="stroke: var(--_dark)" stroke-width="1.6"/><path d="M26 22 L31 27.5 L26 33" fill="none" style="stroke: var(--_on)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle class="pulse" cx="6" cy="27.5" r="1.4" style="fill: var(--_cold)"/><circle class="pulse d2" cx="42" cy="27.5" r="1.4" style="fill: var(--_cold)"/>`,
  ),
  // ---------- ostatní ----------
  P(
    "skimmer",
    "mdi:tray-arrow-down",
    `<rect x="2" y="20" width="44" height="24" rx="2" style="fill: var(--_cold)" opacity="0.35"/>${WAVES(4, 22, 14, 1)}<rect x="18" y="8" width="24" height="7" rx="2" fill="url(#m)"/><rect x="20" y="13" width="20" height="27" rx="2" fill="url(#s)"/><rect x="22" y="19" width="16" height="9" rx="1" style="fill: var(--_dark)"/><path class="pulse" d="M8 25 H20" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.2" stroke-dasharray="2 2" stroke-linecap="round"/><path d="M26 22 L30 26 L34 22" fill="none" style="stroke: var(--_cold)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="28" y="40" width="5" height="6" fill="url(#m)"/>`,
  ),
  P(
    "pool-nozzle",
    "mdi:water-outline",
    `<rect x="2" y="6" width="10" height="38" rx="1.5" fill="url(#s)"/><circle cx="12" cy="25" r="6" fill="url(#m)"/><circle cx="13" cy="25" r="3" style="fill: var(--_dark)"/><circle cx="14" cy="25" r="1.4" style="fill: var(--_cold)"/>${[0, 1, 2].map((i) => `<path class="pulse ${i === 1 ? "d2" : ""}" d="M19 ${25 + (i - 1) * 4} q6 ${(i - 1) * 1.5} 12 ${(i - 1) * 3} t12 ${(i - 1) * 3}" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-dasharray="3 2.5" stroke-linecap="round"/>`).join("")}`,
  ),
  P(
    "counter-current",
    "mdi:swim",
    `<rect x="2" y="6" width="9" height="38" rx="1.5" fill="url(#s)"/><rect x="9" y="14" width="10" height="22" rx="3" fill="url(#m)"/><circle cx="15" cy="20" r="2.6" style="fill: var(--_dark)"/><circle cx="15" cy="30" r="2.6" style="fill: var(--_dark)"/><circle class="bulb" cx="15" cy="25" r="1.1" style="fill: var(--_on)"/>${[18, 24, 30, 36].map((y, i) => `<path class="pulse ${i % 2 ? "d2" : ""}" d="M21 ${y} H45" style="stroke: var(--_cold)" stroke-width="1.6" stroke-dasharray="4 3" stroke-linecap="round"/>`).join("")}<circle cx="40" cy="13" r="2.6" style="fill: var(--vi-color-light, #fff)" opacity="0.8"/>`,
  ),
  P(
    "pool-light",
    "mdi:lightbulb",
    `<g opacity="0.45"><circle class="halo" cx="24" cy="24" r="21" style="fill: var(--_on)"/></g><circle cx="24" cy="24" r="16" fill="url(#m)"/><circle cx="24" cy="24" r="12.5" style="fill: var(--_dark)"/><circle class="bulb" cx="24" cy="24" r="12.5" style="fill: var(--_on)" opacity="0.85"/>${[0, 45, 90, 135].map((a) => `<path d="M24 12 V36" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.6" transform="rotate(${a} 24 24)"/>`).join("")}<circle cx="24" cy="24" r="3.5" style="fill: var(--vi-color-light, #fff)" opacity="0.8"/>`,
  ),
  P(
    "pool-thermometer",
    "mdi:pool-thermometer",
    `<rect x="2" y="28" width="44" height="16" rx="2" style="fill: var(--_cold)" opacity="0.35"/>${WAVES(4, 31, 40, 2)}<ellipse cx="24" cy="29" rx="11" ry="4" fill="url(#s)"/><rect x="21.5" y="5" width="5" height="25" rx="2.5" fill="url(#m)"/><rect x="23" y="13" width="2" height="16" rx="1" style="fill: var(--_heat)"/><circle cx="24" cy="5.5" r="2.5" fill="url(#s)"/>`,
  ),
];
