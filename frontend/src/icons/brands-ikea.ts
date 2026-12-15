// IKEA, doplnění na 20+ ikon (podle uživatele): žárovky Trådfri, panely a lampy, rolety Fyrtur
// a Praktlysing, senzory, zásuvky, ovladače, čističky a reproduktor. Vlastní kresby podle
// typického tvaru výrobku. Přechody m, s, g, k, b, h jsou v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { airUp, brandDef, drips, face, led, shadow, socketHoles, text, waves } from "./brand-helpers";
import { strip } from "./hue-strips";
import { bulb, screwBase, globeGlass } from "./lights";

const def = brandDef("IKEA");

/** Bílý plastový krček IKEA žárovek nad závitem. */
const neck = (y: number, w: number) => svg`<rect x="${24 - w / 2}" y="${y}" width="${w}" height="3.2" rx="1" fill="url(#s)" />`;

/** Roleta: kazeta nahoře, látka (pleats = buňková Praktlysing) a spodní lišta; zapnuto = vytažená. */
const blind = (pleats: boolean) => svg`
  <rect x="5" y="4" width="38" height="6" rx="1.5" fill="url(#s)" />
  <g class="open-y">
    <rect x="7" y="10" width="34" height="31" style="fill: var(--_metal-dark)" opacity="0.85" />
    ${pleats ? [14, 18, 22, 26, 30, 34, 38].map((y) => svg`<path d="M7 ${y} H41" style="stroke: var(--_metal-light)" stroke-width="0.7" opacity="0.6" />`) : svg`<rect x="9" y="11" width="2" height="29" style="fill: var(--_metal-light)" opacity="0.25" />`}
    <rect x="6" y="40" width="36" height="2.6" rx="1.3" fill="url(#m)" />
  </g>`;

export const BRANDS_IKEA: IconDef[] = [
  // ---------- světla ----------
  def("ikea-tradfri-bulb", "TRÅDFRI bulb E27 (opal globe)", "mdi:lightbulb", () =>
    bulb(globeGlass(13, 4, 28.6, 30, 4.5), { cx: 24, cy: 17, r: 22 }, svg`${neck(30, 9)}${screwBase(33, 9)}`),
  ),
  def("ikea-tradfri-candle", "TRÅDFRI bulb E14 (opal candle)", "mdi:lightbulb", () =>
    bulb("M24 5 C27 10 30.5 15 30.5 21.5 C30.5 26 28.5 28.5 28 30 H20 C19.5 28.5 17.5 26 17.5 21.5 C17.5 15 21 10 24 5 Z", { cx: 24, cy: 20, r: 18 }, svg`${neck(30, 8)}${screwBase(33, 7)}`),
  ),
  def("ikea-tradfri-gu10", "TRÅDFRI GU10 spot", "mdi:spotlight", () => svg`
    <path class="beam" d="M13 26 H35 L44 47 H4 Z" fill="url(#b)" />
    <rect x="20" y="4" width="1.6" height="4" fill="url(#m)" />
    <rect x="26.4" y="4" width="1.6" height="4" fill="url(#m)" />
    <path d="M17 8 H31 L35 26 H13 Z" fill="url(#s)" />
    <ellipse cx="24" cy="26" rx="11" ry="2.4" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="26" rx="11" ry="2.4" fill="url(#k)" />`),
  def("ikea-floalt", "FLOALT light panel", "mdi:ceiling-light", () => svg`
    <rect class="halo" x="2" y="2" width="44" height="44" rx="6" fill="url(#h)" />
    ${shadow(svg`<rect x="7" y="7" width="34" height="34" rx="1.5" />`)}
    <rect x="7" y="7" width="34" height="34" rx="1.5" fill="url(#s)" />
    ${face(9.5, 9.5, 29, 29, 0.6)}`),
  // VARMBLIXT: oranžový skleněný prstenec na malé podstavě.
  def("ikea-varmblixt", "VARMBLIXT lamp", "mdi:lamp", () => svg`
    <circle class="halo" cx="24" cy="21" r="22" fill="url(#h)" />
    <rect x="18" y="39" width="12" height="4" rx="1.4" style="fill: var(--_dark)" />
    <circle cx="24" cy="21" r="13" fill="none" style="stroke: var(--_metal-dark)" stroke-width="8" opacity="0.7" />
    <circle cx="24" cy="21" r="13" fill="none" style="stroke: url(#g)" stroke-width="8" opacity="0.6" />
    <circle class="shade-lit" cx="24" cy="21" r="13" fill="none" style="stroke: var(--_light)" stroke-width="8" />
    <circle cx="24" cy="21" r="16.6" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.5" opacity="0.6" />`),
  def("ikea-ormanas", "ORMANÄS LED strip", "mdi:led-strip-variant", () => svg`
    ${strip("M10 30 C18 16 28 40 44 22", 3.2)}
    <rect x="2" y="25" width="9" height="10" rx="2" fill="url(#s)" />`),

  // ---------- stínění ----------
  def("ikea-fyrtur", "FYRTUR roller blind", "mdi:roller-shade", () => blind(false)),
  def("ikea-praktlysing", "PRAKTLYSING cellular blind", "mdi:blinds-horizontal", () => blind(true)),

  // ---------- chytrá domácnost ----------
  // DIRIGERA: bílý zaoblený „trojúhelník“ (hub).
  def("ikea-dirigera", "DIRIGERA hub", "mdi:router-wireless", () => svg`
    ${shadow(svg`<path d="M24 6 C29 6 41 33 41 38 C41 42 38 43 35 43 H13 C10 43 7 42 7 38 C7 33 19 6 24 6 Z" />`)}
    <path d="M24 6 C29 6 41 33 41 38 C41 42 38 43 35 43 H13 C10 43 7 42 7 38 C7 33 19 6 24 6 Z" fill="url(#s)" />
    ${led(24, 36)}`),
  def("ikea-parasoll", "PARASOLL door/window sensor", "mdi:door-sensor", () => svg`
    <rect x="4" y="4" width="3" height="40" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${shadow(svg`<rect x="10" y="12" width="11" height="24" rx="2.5" />`)}
    <rect x="10" y="12" width="11" height="24" rx="2.5" fill="url(#s)" />
    ${led(15.5, 16)}
    <g class="slide" style="--d: 9px">
      <rect x="23" y="17" width="6" height="14" rx="2" fill="url(#s)" />
      <rect x="31" y="4" width="13" height="40" style="fill: var(--_metal-dark)" opacity="0.35" />
    </g>`),
  def("ikea-vallhorn", "VALLHORN motion sensor", "mdi:motion-sensor", () => svg`
    ${waves(24, 24, 15)}
    ${shadow(svg`<circle cx="24" cy="24" r="13" />`)}
    <circle cx="24" cy="24" r="13" fill="url(#s)" />
    <circle cx="24" cy="24" r="6.5" fill="url(#g)" />
    <circle cx="24" cy="24" r="6.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />
    ${led(24, 34)}`),
  def("ikea-badring", "BADRING water leak sensor", "mdi:water-alert", () => svg`
    ${drips([[16, 12], [31, 10]])}
    <ellipse cx="24" cy="37" rx="15" ry="5" style="fill: var(--_metal-dark)" />
    <rect x="9" y="31" width="30" height="6" fill="url(#s)" />
    <ellipse cx="24" cy="31" rx="15" ry="5" fill="url(#s)" />
    <ellipse cx="24" cy="31" rx="10" ry="3" fill="url(#g)" />
    ${led(24, 31)}
    <rect x="0" y="42" width="48" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />`),
  def("ikea-timmerflotte", "TIMMERFLOTTE temperature/humidity sensor", "mdi:thermometer", () => svg`
    ${shadow(svg`<rect x="10" y="10" width="28" height="28" rx="5" />`)}
    <rect x="10" y="10" width="28" height="28" rx="5" fill="url(#s)" />
    <rect x="13.5" y="13.5" width="21" height="21" rx="2" style="fill: var(--_metal-light)" opacity="0.8" />
    ${text(24, 24, 7.5, "21°", 600, "var(--vi-color-on-light, #14161c)")}
    ${text(24, 31.5, 5, "48%", 500, "var(--vi-color-on-light, #14161c)")}`),
  def("ikea-vindriktning", "VINDRIKTNING air quality sensor", "mdi:air-filter", () => svg`
    ${shadow(svg`<rect x="12" y="8" width="24" height="32" rx="3" />`)}
    <rect x="12" y="8" width="24" height="32" rx="3" fill="url(#s)" />
    ${[13, 16, 19, 22].map((y) => svg`<path d="M16 ${y} H32" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.6" />`)}
    <rect x="16" y="31" width="16" height="3" rx="1.5" style="fill: var(--_metal-dark)" />
    <rect class="bulb" x="16" y="31" width="5.3" height="3" rx="1.5" style="fill: var(--vi-color-accent-1, #35c6ff)" />
    <rect class="bulb" x="21.3" y="31" width="5.3" height="3" style="fill: var(--vi-color-accent-3, #ffb43a)" />
    <rect class="bulb" x="26.6" y="31" width="5.4" height="3" rx="1.5" style="fill: var(--_on)" />`),
  def("ikea-tretakt", "TRETAKT smart plug", "mdi:power-plug", () => svg`
    ${shadow(svg`<rect x="12" y="8" width="24" height="32" rx="6" />`)}
    <rect x="12" y="8" width="24" height="32" rx="6" fill="url(#s)" />
    <rect x="19" y="10.5" width="10" height="3" rx="1.5" style="fill: var(--_metal-dark)" opacity="0.5" />
    <circle cx="24" cy="27" r="8" style="fill: var(--_metal-dark)" opacity="0.35" />
    ${socketHoles(24, 27, 3.5)}
    ${led(24, 16.5, 0.7)}`),
  def("ikea-inspelning", "INSPELNING smart plug with energy monitor", "mdi:power-plug-battery", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="16" />`)}
    <circle cx="24" cy="24" r="16" fill="url(#s)" />
    <circle cx="24" cy="24" r="10" style="fill: var(--_metal-dark)" opacity="0.35" />
    <circle class="shade-lit" cx="24" cy="24" r="12.5" fill="none" style="stroke: var(--_on)" stroke-width="1" />
    ${socketHoles(24, 24, 4)}`),

  // ---------- ovladače ----------
  def("ikea-somrig", "SOMRIG shortcut button", "mdi:gesture-tap-button", () => svg`
    ${shadow(svg`<rect x="10" y="10" width="28" height="28" rx="9" />`)}
    <rect x="10" y="10" width="28" height="28" rx="9" fill="url(#s)" />
    <path d="M14 24 H34" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
    <circle cx="24" cy="17" r="1.1" style="fill: var(--_ink)" opacity="0.5" />
    <circle cx="22" cy="31" r="1.1" style="fill: var(--_ink)" opacity="0.5" />
    <circle cx="26" cy="31" r="1.1" style="fill: var(--_ink)" opacity="0.5" />
    <rect class="shade-lit" x="10" y="10" width="28" height="28" rx="9" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />`),
  def("ikea-tradfri-remote", "TRÅDFRI remote control", "mdi:remote", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="17" />`)}
    <circle cx="24" cy="24" r="17" fill="url(#s)" />
    <circle cx="24" cy="24" r="6" fill="url(#g)" />
    <circle class="shade-lit" cx="24" cy="24" r="6" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />
    <g opacity="0.55" style="fill: var(--_ink)">
      <path d="M24 9.5 L26 12.5 H22 Z" /><path d="M24 38.5 L26 35.5 H22 Z" />
      <path d="M9.5 24 L12.5 22 V26 Z" /><path d="M38.5 24 L35.5 22 V26 Z" />
    </g>`),

  // ---------- vzduch a zvuk ----------
  def("ikea-fornuftig", "FÖRNUFTIG air purifier", "mdi:air-purifier", () => svg`
    ${airUp([17, 24, 31], 6)}
    ${shadow(svg`<rect x="12" y="8" width="24" height="36" rx="2" />`)}
    <rect x="12" y="8" width="24" height="36" rx="2" fill="url(#s)" />
    ${[12, 15, 18, 21, 24, 27, 30, 33, 36, 39].map((y) => svg`<path d="M15 ${y} H33" style="stroke: var(--_metal-dark)" stroke-width="0.9" opacity="0.5" />`)}
    <circle cx="31" cy="41" r="1.6" fill="url(#m)" />`),
  def("ikea-symfonisk-frame", "SYMFONISK picture frame speaker", "mdi:speaker", () => svg`
    ${waves(24, 22, 19)}
    <rect x="7" y="4" width="34" height="38" rx="1.5" style="fill: var(--_dark)" />
    <rect x="9.5" y="6.5" width="29" height="33" style="fill: var(--_metal-dark)" />
    <path d="M9.5 30 Q18 18 26 26 T38.5 20 V39.5 H9.5 Z" fill="url(#s)" opacity="0.7" />
    <circle cx="30" cy="14" r="4" style="fill: var(--vi-color-accent-3, #ffb43a)" opacity="0.6" />
    <rect x="9" y="42" width="30" height="2" rx="1" style="fill: var(--_dark)" opacity="0.7" />
    ${led(36, 44, 0.6)}`),
];
