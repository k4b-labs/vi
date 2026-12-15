// Shelly, doplnění na 20 ikon (podle uživatele): relé a stmívače do krabičky (rozlišené nápisem),
// moduly na DIN lištu, senzory (i řada BLU), venkovní zásuvka, žárovka, hlavice a nástěnný
// displej. Vlastní kresby podle typického tvaru. Přechody m, s, g, k, b jsou v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, drips, led, shadow, socketHoles, text, waves } from "./brand-helpers";
import { bulb, screwBase } from "./lights";

const def = brandDef("Shelly");

/** Modul do krabičky za vypínač: tmavá krabička, nápis, svorky dole (n = počet). */
const relay = (label: string, n: number, w = 24) => {
  const x = 24 - w / 2;
  const step = (w - 6) / Math.max(1, n - 1);
  return svg`
    ${shadow(svg`<rect x="${x}" y="8" width="${w}" height="30" rx="3" />`)}
    ${Array.from({ length: n }, (_, i) => x + 3 + i * step).map((cx) => svg`<rect x="${cx - 1.6}" y="36" width="3.2" height="7" rx="0.6" fill="url(#m)" />`)}
    <rect x="${x}" y="8" width="${w}" height="30" rx="3" style="fill: var(--_dark)" />
    ${text(24, 19, 4.2, "Shelly", 600, "var(--_metal-light)")}
    ${text(24, 26, 4.2, label, 700, "var(--_metal-light)")}
    ${led(24, 32)}`;
};

/** Modul na DIN lištu s nápisem. */
const din = (label: string, w: number) => {
  const x = 24 - w / 2;
  return svg`
    <rect x="2" y="21" width="44" height="6" style="fill: var(--_metal-dark)" opacity="0.5" />
    <path d="M${x + 4} 8 H${x + w - 4} V14 H${x + w} V40 H${x} V14 H${x + 4} Z" style="fill: var(--_dark)" />
    <rect x="${x + 3}" y="17" width="${w - 6}" height="7" rx="1" style="fill: var(--_metal-dark)" />
    ${text(24, 22.6, 4.2, label, 700, "var(--_metal-light)")}
    ${led(24, 31)}`;
};

export const BRANDS_SHELLY: IconDef[] = [
  // ---------- do krabičky ----------
  def("shelly-1pm-mini", "1PM Mini", "mdi:electric-switch", () => relay("1PM", 4, 20)),
  def("shelly-plus-2pm", "Plus 2PM", "mdi:electric-switch", () => relay("2PM", 6, 30)),
  def("shelly-dimmer-2", "Dimmer 2", "mdi:brightness-6", () => relay("DIM", 5, 26)),
  def("shelly-i4", "Plus i4 (inputs)", "mdi:gesture-tap-button", () => relay("i4", 6, 28)),
  def("shelly-rgbw", "Plus RGBW PM", "mdi:led-strip-variant", () => relay("RGBW", 6, 28)),
  // ---------- DIN lišta ----------
  def("shelly-pro-4pm", "Pro 4PM", "mdi:electric-switch", () => din("4PM", 26)),
  def("shelly-em", "Pro EM", "mdi:meter-electric", () => din("EM", 18)),
  // ---------- zásuvky a světla ----------
  def("shelly-outdoor-plug", "Outdoor Plug S", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<rect x="9" y="8" width="30" height="32" rx="6" />`)}
    <rect x="9" y="8" width="30" height="32" rx="6" style="fill: var(--_dark)" />
    <path d="M11 13 Q24 5 37 13 V17 H11 Z" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="28" r="8" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${socketHoles(24, 28, 3.4)}
    ${led(24, 21, 0.7)}`),
  def("shelly-duo-bulb", "Duo bulb", "mdi:lightbulb", () =>
    bulb("M24 6 A12 12 0 0 1 33.5 25.3 Q30 28 29.5 31 H18.5 Q18 28 14.5 25.3 A12 12 0 0 1 24 6 Z", { cx: 24, cy: 17, r: 22 }, screwBase(31, 11)),
  ),
  // ---------- senzory ----------
  def("shelly-ht-gen3", "H&T Gen3", "mdi:thermometer", () => svg`
    ${shadow(svg`<rect x="10" y="10" width="28" height="28" rx="4" />`)}
    <rect x="10" y="10" width="28" height="28" rx="4" fill="url(#s)" />
    <rect x="13" y="13" width="22" height="22" rx="2" style="fill: var(--_metal-light)" opacity="0.85" />
    ${text(24, 24, 8, "21.5", 700, "var(--vi-color-on-light, #14161c)")}
    ${text(24, 31.5, 5, "52%", 500, "var(--vi-color-on-light, #14161c)")}`),
  def("shelly-door-window", "Door/Window 2", "mdi:door-sensor", () => svg`
    <rect x="4" y="4" width="3" height="40" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${shadow(svg`<rect x="10" y="9" width="12" height="30" rx="2" />`)}
    <rect x="10" y="9" width="12" height="30" rx="2" fill="url(#s)" />
    <circle cx="16" cy="15" r="2" style="fill: var(--_metal-dark)" />
    ${led(16, 15, 0.8)}
    <g class="slide" style="--d: 9px">
      <rect x="24" y="18" width="5" height="12" rx="1.5" fill="url(#s)" />
      <rect x="31" y="4" width="13" height="40" style="fill: var(--_metal-dark)" opacity="0.35" />
    </g>`),
  def("shelly-motion-2", "Motion 2", "mdi:motion-sensor", () => svg`
    ${waves(24, 22, 14)}
    ${shadow(svg`<rect x="12" y="8" width="24" height="30" rx="5" />`)}
    <rect x="12" y="8" width="24" height="30" rx="5" fill="url(#s)" />
    <circle cx="24" cy="20" r="7" fill="url(#g)" />
    ${led(24, 32)}`),
  def("shelly-flood", "Flood", "mdi:water-alert", () => svg`
    ${drips([[17, 9], [31, 11]])}
    <ellipse cx="24" cy="38" rx="14" ry="4.6" style="fill: var(--_metal-dark)" />
    <rect x="10" y="22" width="28" height="16" fill="url(#s)" />
    <ellipse cx="24" cy="22" rx="14" ry="4.6" fill="url(#s)" />
    ${led(24, 22)}
    <rect x="0" y="43" width="48" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />`),
  def("shelly-smoke", "Plus Smoke", "mdi:smoke-detector", () => svg`
    <rect x="2" y="4" width="44" height="1.4" style="fill: var(--_metal-dark)" opacity="0.5" />
    <path d="M8 6 H40 V12 Q40 20 24 20 Q8 20 8 12 Z" fill="url(#s)" />
    ${[14, 19, 24, 29, 34].map((x) => svg`<path d="M${x} 9 V14" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.5" />`)}
    ${led(24, 17)}
    <path class="pulse" d="M18 30 Q24 34 30 30 M14 36 Q24 42 34 36" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />`),
  // ---------- řada BLU (Bluetooth) ----------
  def("shelly-blu-button", "BLU Button1", "mdi:gesture-tap-button", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="14" />`)}
    <circle cx="24" cy="24" r="14" style="fill: var(--_dark)" />
    <circle cx="24" cy="24" r="10" style="fill: var(--_metal-dark)" />
    <circle class="shade-lit" cx="24" cy="24" r="10" fill="none" style="stroke: var(--_cold)" stroke-width="1" />
    <circle cx="24" cy="6" r="2.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1" />`),
  def("shelly-blu-trv", "BLU TRV (radiator valve)", "mdi:thermostat", () => svg`
    ${waves(24, 20, 12)}
    <rect x="20" y="39" width="8" height="6" fill="url(#m)" />
    ${shadow(svg`<rect x="15" y="5" width="18" height="35" rx="9" />`)}
    <rect x="15" y="5" width="18" height="35" rx="9" fill="url(#s)" />
    <rect x="18" y="11" width="12" height="8" rx="1.6" style="fill: var(--_dark)" />
    ${text(24, 17.2, 5, "21", 700, "var(--vi-color-light, #fff)")}`),
  // ---------- displej ----------
  def("shelly-wall-display", "Wall Display", "mdi:tablet-dashboard", () => svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="3" />`)}
    <rect x="6" y="6" width="36" height="36" rx="3" fill="url(#s)" />
    <rect x="9" y="9" width="30" height="24" rx="1.5" style="fill: var(--_dark)" />
    <g class="shade-lit">
      <rect x="10" y="10" width="28" height="22" rx="1" fill="url(#k)" opacity="0.5" />
      ${text(24, 24, 8, "22°", 600, "var(--vi-color-on-light, #14161c)")}
    </g>
    ${led(24, 38, 0.7)}`),
];
