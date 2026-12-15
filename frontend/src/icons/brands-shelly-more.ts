// Shelly, druhá část (podle uživatele celkem asi 60): relé Gen1 až Gen4, Mini, Wave, Pro na DIN
// lištu, stmívače, zásuvky, žárovky, senzory a řada BLU. Podobné moduly rozlišuje nápis.
// Přechody m, s, g, k, b jsou v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, dinBox, led, relayBox, shadow, socketHoles, text, waves } from "./brand-helpers";
import { filamentBulb, screwBase } from "./lights";

const def = brandDef("Shelly");
const r = (label: string, w = 22, n = 4) => relayBox("Shelly", label, { w, n });
const INK = "var(--vi-color-on-light, #14161c)";

/** Malé zařízení BLU: černý zaoblený kvádr s modrou kontrolkou. */
const blu = (w: number, h: number) => svg`
  ${shadow(svg`<rect x="${24 - w / 2}" y="${24 - h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 4}" />`)}
  <rect x="${24 - w / 2}" y="${24 - h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 4}" style="fill: var(--_dark)" />
  <circle cx="24" cy="${24 - h / 2 + 4}" r="0.9" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="24" cy="${24 - h / 2 + 4}" r="0.9" style="fill: var(--_cold)" />`;

export const BRANDS_SHELLY_MORE: IconDef[] = [
  // ---------- relé do krabičky ----------
  def("shelly-1", "Shelly 1 (Gen1)", "mdi:electric-switch", () => r("1", 20)),
  def("shelly-1pm", "Shelly 1PM (Gen1)", "mdi:electric-switch", () => r("1PM", 20)),
  def("shelly-25", "Shelly 2.5", "mdi:electric-switch", () => r("2.5", 30, 6)),
  def("shelly-plus-1-mini", "Plus 1 Mini", "mdi:electric-switch", () => r("Plus 1 Mini", 18, 3)),
  def("shelly-plus-1pm", "Plus 1PM", "mdi:electric-switch", () => r("Plus 1PM", 24)),
  def("shelly-1-gen3", "1 Gen3", "mdi:electric-switch", () => r("1 Gen3")),
  def("shelly-1pm-gen4", "1PM Gen4", "mdi:electric-switch", () => r("1PM G4")),
  def("shelly-2pm-gen3", "2PM Gen3", "mdi:electric-switch", () => r("2PM G3", 30, 6)),
  def("shelly-1-mini-gen3", "1 Mini Gen3", "mdi:electric-switch", () => r("1 Mini", 18, 3)),
  def("shelly-pm-mini", "PM Mini Gen3", "mdi:meter-electric", () => r("PM Mini", 18, 3)),
  def("shelly-dimmer-gen3", "Dimmer Gen3", "mdi:brightness-6", () => r("Dim G3", 24, 5)),
  def("shelly-dimmer-0110", "Dimmer 0/1-10V PM", "mdi:brightness-6", () => r("0-10V", 24, 5)),
  def("shelly-wave-2pm", "Wave 2PM (Z-Wave)", "mdi:z-wave", () => r("Wave 2PM", 30, 6)),
  def("shelly-rgbw2", "RGBW2", "mdi:led-strip-variant", () => r("RGBW2", 28, 6)),
  def("shelly-i3", "i3 (inputs)", "mdi:gesture-tap-button", () => r("i3", 24, 5)),
  // Plus Wall Dimmer: nástěnný stmívač s dotykovou lištou jasu.
  def("shelly-wall-dimmer", "Plus Wall Dimmer", "mdi:brightness-6", () => svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="3" />`)}
    <rect x="6" y="6" width="36" height="36" rx="3" fill="url(#s)" />
    <rect x="21" y="10" width="6" height="28" rx="3" style="fill: var(--_metal-dark)" opacity="0.4" />
    <rect class="shade-lit" x="21" y="20" width="6" height="18" rx="3" style="fill: var(--_on)" opacity="0.8" />
    <circle cx="24" cy="20" r="3.4" fill="url(#s)" />`),

  // ---------- DIN lišta (Pro) ----------
  def("shelly-pro-1", "Pro 1", "mdi:electric-switch", () => dinBox("Pro 1", 18)),
  def("shelly-pro-1pm", "Pro 1PM", "mdi:electric-switch", () => dinBox("Pro 1PM", 18)),
  def("shelly-pro-2", "Pro 2", "mdi:electric-switch", () => dinBox("Pro 2", 22)),
  def("shelly-pro-2pm", "Pro 2PM", "mdi:electric-switch", () => dinBox("Pro 2PM", 22)),
  def("shelly-pro-3", "Pro 3", "mdi:electric-switch", () => dinBox("Pro 3", 30)),
  def("shelly-pro-dimmer-1pm", "Pro Dimmer 1PM", "mdi:brightness-6", () => dinBox("Dim 1PM", 22)),
  def("shelly-pro-dimmer-2pm", "Pro Dimmer 2PM", "mdi:brightness-6", () => dinBox("Dim 2PM", 26)),
  def("shelly-pro-dual-cover", "Pro Dual Cover PM", "mdi:window-shutter", () => dinBox("Cover", 26)),
  def("shelly-pro-em-50", "Pro EM-50", "mdi:meter-electric", () => dinBox("EM-50", 22)),
  def("shelly-3em", "3EM (Gen1)", "mdi:meter-electric", () => svg`
    ${dinBox("3EM", 26)}
    ${[34, 40, 46].map((x) => svg`<circle cx="${x - 4}" cy="42" r="2.6" fill="none" style="stroke: var(--_dark)" stroke-width="1.6" />`)}`),

  // ---------- zásuvky a světla ----------
  def("shelly-plug", "Plug (Gen1)", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="15" />`)}
    <circle cx="24" cy="24" r="15" fill="url(#s)" />
    <circle cx="24" cy="24" r="10.5" style="fill: var(--_metal-dark)" opacity="0.35" />
    ${socketHoles(24, 24, 3.6)}
    <circle class="shade-lit" cx="24" cy="24" r="12.5" fill="none" style="stroke: var(--_on)" stroke-width="1" />`),
  def("shelly-plug-s-gen3", "Plug S Gen3", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<rect x="10" y="9" width="28" height="30" rx="9" />`)}
    <rect x="10" y="9" width="28" height="30" rx="9" fill="url(#s)" />
    <circle cx="24" cy="25" r="9" style="fill: var(--_metal-dark)" opacity="0.35" />
    ${socketHoles(24, 25, 3.4)}
    <rect class="bulb" x="19" y="12" width="10" height="1.4" rx="0.7" style="fill: var(--_on)" />`),
  def("shelly-vintage", "Vintage filament bulb", "mdi:lightbulb", () =>
    filamentBulb("M24 1.5 C30.5 1.5 32.5 9.5 32.5 17 C32.5 25 28.5 28 28 31.5 H20 C19.5 28 15.5 25 15.5 17 C15.5 9.5 17.5 1.5 24 1.5 Z", "M21.5 31 V9 M24 31 V7 M26.5 31 V9", { cx: 24, cy: 16, r: 21 }, screwBase(31.5, 9)),
  ),
  def("shelly-duo-gu10", "Duo GU10", "mdi:spotlight", () => svg`
    <path class="beam" d="M13 26 H35 L44 47 H4 Z" fill="url(#b)" />
    <rect x="20" y="4" width="1.6" height="4" fill="url(#m)" />
    <rect x="26.4" y="4" width="1.6" height="4" fill="url(#m)" />
    <path d="M17 8 H31 L35 26 H13 Z" fill="url(#s)" />
    <ellipse cx="24" cy="26" rx="11" ry="2.4" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="26" rx="11" ry="2.4" fill="url(#k)" />`),

  // ---------- senzory ----------
  def("shelly-ht", "H&T (Gen1)", "mdi:thermometer", () => svg`
    ${shadow(svg`<rect x="12" y="8" width="24" height="32" rx="12" />`)}
    <rect x="12" y="8" width="24" height="32" rx="12" fill="url(#s)" />
    <rect x="17" y="16" width="14" height="10" rx="2" style="fill: var(--_metal-light)" opacity="0.85" />
    ${text(24, 23.4, 5, "21°", 700, INK)}
    ${led(24, 33)}`),
  def("shelly-gas", "Gas detector", "mdi:gas-cylinder", () => svg`
    ${waves(24, 22, 14)}
    ${shadow(svg`<circle cx="24" cy="22" r="13" />`)}
    <circle cx="24" cy="22" r="13" fill="url(#s)" />
    ${[0, 60, 120, 180, 240, 300].map((a) => svg`<circle cx="24" cy="15" r="1.1" style="fill: var(--_metal-dark)" transform="rotate(${a} 24 22)" />`)}
    ${led(24, 22, 1.4)}
    <rect x="19" y="35" width="10" height="9" rx="1" fill="url(#m)" />`),
  def("shelly-button1", "Button1", "mdi:gesture-tap-button", () => svg`
    ${shadow(svg`<rect x="12" y="10" width="24" height="28" rx="7" />`)}
    <rect x="12" y="10" width="24" height="28" rx="7" fill="url(#s)" />
    <circle cx="24" cy="24" r="7" fill="url(#g)" />
    <circle class="shade-lit" cx="24" cy="24" r="7" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />`),
  def("shelly-trv", "TRV (radiator valve)", "mdi:thermostat", () => svg`
    ${waves(24, 20, 12)}
    <rect x="20" y="38" width="8" height="6" fill="url(#m)" />
    ${shadow(svg`<rect x="14" y="4" width="20" height="35" rx="4" />`)}
    <rect x="14" y="4" width="20" height="35" rx="4" fill="url(#s)" />
    <rect x="17" y="8" width="14" height="8" rx="1.4" style="fill: var(--_dark)" />
    ${text(24, 14, 5, "21", 700, "var(--vi-color-light, #fff)")}
    <path d="M14 22 H34 M14 25 H34 M14 28 H34" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />`),

  // ---------- řada BLU ----------
  def("shelly-blu-door-window", "BLU Door/Window", "mdi:door-sensor", () => svg`
    <rect x="4" y="4" width="3" height="40" style="fill: var(--_metal-dark)" opacity="0.6" />
    <rect x="10" y="12" width="11" height="24" rx="2.5" style="fill: var(--_dark)" />
    <circle class="bulb" cx="15.5" cy="16" r="0.9" style="fill: var(--_cold)" />
    <g class="slide" style="--d: 9px">
      <rect x="23" y="18" width="5" height="12" rx="1.5" style="fill: var(--_dark)" />
      <rect x="31" y="4" width="13" height="40" style="fill: var(--_metal-dark)" opacity="0.35" />
    </g>`),
  def("shelly-blu-motion", "BLU Motion", "mdi:motion-sensor", () => svg`
    ${waves(24, 24, 13)}
    ${blu(18, 26)}
    <circle cx="24" cy="27" r="5" style="fill: var(--_metal-dark)" />`),
  def("shelly-blu-ht", "BLU H&T", "mdi:thermometer", () => svg`
    ${blu(26, 26)}
    <rect x="15" y="17" width="18" height="12" rx="1.6" style="fill: var(--_metal-light)" opacity="0.85" />
    ${text(24, 25.6, 6, "21°", 700, INK)}`),
  def("shelly-blu-rc-button-4", "BLU RC Button 4", "mdi:remote", () => svg`
    ${blu(18, 38)}
    ${[13, 20, 27, 34].map((y) => svg`<rect x="18" y="${y}" width="12" height="5.5" rx="1.4" style="fill: var(--_metal-dark)" />`)}`),
  def("shelly-blu-wall-switch-4", "BLU Wall Switch 4", "mdi:light-switch", () => svg`
    ${blu(34, 34)}
    ${[[10, 10], [24.5, 10], [10, 24.5], [24.5, 24.5]].map(([x, y]) => svg`<rect x="${x}" y="${y}" width="13.5" height="13.5" rx="1.6" style="fill: var(--_metal-dark)" />`)}`),
  def("shelly-blu-gateway", "BLU Gateway Gen3", "mdi:bluetooth-connect", () => svg`
    ${waves(24, 24, 11, 4)}
    <rect x="17" y="12" width="14" height="22" rx="3" style="fill: var(--_dark)" />
    <rect x="19" y="34" width="10" height="7" fill="url(#m)" />
    <circle class="bulb" cx="24" cy="17" r="1" style="fill: var(--_cold)" />`),
];
