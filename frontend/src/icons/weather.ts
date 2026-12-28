// Počasí (karta Počasí, 8. 12. 2026): podmínky HA kreslené stejným jazykem jako ostatní ikony Vi.
// Slunce v barvě tepla (--_heat), měsíc ve světle (--_light), mrak stínidlo (url(#s)), déšť --_cold.
// Animace (core/vi-icon.ts): wsun (slunce se otáčí), wfall (padá), wflash (blesk), move (mrak, vítr).
import { svg } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import type { IconDef } from "./catalog";

const draw = (s: string) => () => svg`${unsafeSVG(s)}`;

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315].map((r) => `<rect transform="rotate(${r} 24 24)" x="22.4" y="3.5" width="3.2" height="7.5" rx="1.6" style="fill: var(--_heat)"/>`).join("");
const SUN = `<g class="wsun">${RAYS}<circle cx="24" cy="24" r="9.5" style="fill: var(--_heat)"/></g>`;
const MOON = `<path d="M29 7 C19 8 11.5 15.5 11.5 25 C11.5 34.5 19.5 42 29 42 C33.5 42 37.5 40.5 40.5 37.5 C28 38 21 31 21 22.5 C21 16 23.5 11 29 7 Z" style="fill: var(--_light)"/>`;
/** Mrak (střed 24, spodní hrana y = 36); posun a zmenšení přes transform. */
const CLOUD = `<path d="M13.5 36 C8.5 36 5 32.5 5 28 C5 23.8 8 20.6 12.2 20.2 C13.6 14.4 18.4 11 24.2 11 C30.8 11 36 15.7 36.6 22 C40.4 22.4 43 25.2 43 29 C43 33 39.8 36 35.6 36 Z" fill="url(#s)"/>`;
const cloud = (t = "") => (t ? `<g transform="${t}">${CLOUD}</g>` : CLOUD);
const UP = cloud("translate(0 -6)");
const drop = (x: number, y: number, cls = "") => `<g class="wfall ${cls}"><path d="M${x} ${y} l-2.6 6.4" style="stroke: var(--_cold); stroke-width: 3; stroke-linecap: round; fill: none"/></g>`;
const flake = (x: number, y: number, cls = "") => `<g class="wfall ${cls}"><circle cx="${x}" cy="${y}" r="2.3" style="fill: var(--vi-color-light, #fff)"/></g>`;
const hail = (x: number, y: number, cls = "") => `<g class="wfall ${cls}"><circle cx="${x}" cy="${y}" r="2.6" style="fill: var(--_cold)"/></g>`;
const BOLT = `<path class="wflash" d="M25.5 27 L18 39 H23.5 L21 47 L31.5 34 H25.5 L29 27 Z" style="fill: var(--_heat)"/>`;
const bar = (x: number, y: number, w: number) => `<rect x="${x}" y="${y}" width="${w}" height="3.2" rx="1.6" fill="url(#s)"/>`;
const wind = (d: string) => `<path d="${d}" style="stroke: var(--vi-icon-line, var(--_shade)); stroke-width: 3.4; stroke-linecap: round; fill: none"/>`;

const W = (id: string, mdi: string, s: string): IconDef => ({ id: `weather-${id}`, group: "weather", mdi, draw: draw(s) });

export const WEATHER: IconDef[] = [
  W("sunny", "mdi:weather-sunny", SUN),
  W("clear-night", "mdi:weather-night", MOON),
  W("partlycloudy", "mdi:weather-partly-cloudy", `<g transform="translate(9 -7) scale(0.78)">${SUN}</g><g class="move">${cloud("translate(-2 6) scale(0.94)")}</g>`),
  W("cloudy", "mdi:weather-cloudy", `<g transform="translate(14 -3) scale(0.68)">${CLOUD.replace('fill="url(#s)"', `style="fill: color-mix(in srgb, var(--_metal-light) 50%, var(--_mback))"`)}</g><g class="move">${cloud("translate(-1 3)")}</g>`),
  W("fog", "mdi:weather-fog", `${cloud("translate(0 -9)")}<g class="move">${bar(8, 31, 32)}${bar(13, 37, 27)}${bar(7, 43, 24)}</g>`),
  W("rainy", "mdi:weather-rainy", `${UP}${drop(18, 33)}${drop(27, 35, "d2")}${drop(36, 33)}`),
  W("pouring", "mdi:weather-pouring", `${UP}${drop(14, 33)}${drop(22, 36, "d2")}${drop(30, 33)}${drop(38, 36, "d2")}`),
  W("lightning", "mdi:weather-lightning", `${UP}${BOLT}`),
  W("lightning-rainy", "mdi:weather-lightning-rainy", `${UP}${BOLT}${drop(15, 33)}${drop(38, 33, "d2")}`),
  W("snowy", "mdi:weather-snowy", `${UP}${flake(15, 36)}${flake(24, 41, "d2")}${flake(33, 36)}`),
  W("snowy-rainy", "mdi:weather-snowy-rainy", `${UP}${drop(17, 33)}${flake(26, 39, "d2")}${drop(36, 33)}`),
  W("hail", "mdi:weather-hail", `${UP}${hail(15, 36)}${hail(24, 42, "d2")}${hail(33, 36)}`),
  W("windy", "mdi:weather-windy", `<g class="move">${wind("M5 17 H27 C33 17 33 8 27 8 C24.5 8 23 9.5 23 11.5")}${wind("M5 25 H37 C44 25 44 15 37 15")}${wind("M5 33 H29 C36 33 36 42 29 42 C26.5 42 25 40.5 25 38.5")}</g>`),
  W("exceptional", "mdi:alert-circle-outline", `<path d="M24 5 L45 41 H3 Z" fill="url(#s)"/><rect x="22.2" y="17" width="3.6" height="13" rx="1.8" style="fill: var(--_dark)"/><circle cx="24" cy="35" r="2.3" style="fill: var(--_dark)"/>`),
];
