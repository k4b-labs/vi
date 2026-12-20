// Aqara, doplnění na 20 ikon (podle uživatele): huby, kamera a zvonek, zámek, vypínače a ovladače,
// senzory, zásuvka, pohony rolet a závěsů, hlavice a čidlo kvality vzduchu. Vlastní kresby
// podle typického tvaru výrobku. Přechody m, s, g, k, b jsou v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, drips, led, shadow, socketHoles, text, waves } from "./brand-helpers";

const def = brandDef("Aqara");

export const BRANDS_AQARA: IconDef[] = [
  // ---------- huby a zabezpečení ----------
  // Hub M2: nízký kulatý hub se světelným prstencem dole.
  def("aqara-hub-m2", "Hub M2", "mdi:router-wireless", () => svg`
    <ellipse class="halo" cx="24" cy="34" rx="20" ry="7" fill="url(#h)" />
    <ellipse cx="24" cy="32" rx="16" ry="5.5" style="fill: var(--_metal-dark)" />
    <ellipse class="shade-lit" cx="24" cy="32.4" rx="15.4" ry="5" fill="none" style="stroke: var(--_on)" stroke-width="1.4" />
    <rect x="8" y="22" width="32" height="9" fill="url(#s)" />
    <path d="M8 31 A16 5.5 0 0 0 40 31" fill="url(#s)" />
    <ellipse cx="24" cy="22" rx="16" ry="5.5" fill="url(#s)" />
    <ellipse cx="24" cy="22" rx="13" ry="4.2" fill="url(#g)" opacity="0.6" />`),
  // Hub M3: hranatý hub s matnou plochou nahoře a stavovým pruhem.
  def("aqara-hub-m3", "Hub M3", "mdi:router-wireless", () => svg`
    ${shadow(svg`<rect x="8" y="12" width="32" height="26" rx="6" />`)}
    <rect x="8" y="12" width="32" height="26" rx="6" fill="url(#s)" />
    <rect x="12" y="16" width="24" height="15" rx="3" fill="url(#g)" opacity="0.7" />
    <rect x="18" y="33" width="12" height="1.4" rx="0.7" style="fill: var(--_metal-dark)" />
    <rect class="bulb" x="18" y="33" width="12" height="1.4" rx="0.7" style="fill: var(--_on)" />`),
  // Camera Hub G3: kulová otočná kamera na stojánku.
  def("aqara-camera-g3", "Camera Hub G3", "mdi:cctv", () => svg`
    <rect x="14" y="33" width="20" height="11" rx="3" fill="url(#s)" />
    <circle cx="24" cy="21" r="14" fill="url(#s)" />
    <circle cx="24" cy="21" r="9" style="fill: var(--_dark)" />
    <circle cx="24" cy="21" r="4" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="21" r="1.5" style="fill: var(--_metal-light)" />
    <circle class="pulse" cx="24" cy="14.5" r="0.8" style="fill: var(--_on)" />`),
  // Video Doorbell G4: zaoblený obdélník, kamera nahoře, kulaté tlačítko dole.
  def("aqara-doorbell-g4", "Video Doorbell G4", "mdi:doorbell-video", () => svg`
    ${waves(24, 32, 12)}
    <rect x="15" y="4" width="18" height="40" rx="6" style="fill: var(--_dark)" />
    <circle cx="24" cy="13" r="4.5" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="13" r="1.6" style="fill: var(--_metal-light)" />
    <circle cx="24" cy="32" r="5" fill="url(#m)" />
    <circle class="shade-lit" cx="24" cy="32" r="5.6" fill="none" style="stroke: var(--_on)" stroke-width="1" />`),
  // Smart Lock U200: kulatý otočný knoflík na zámku dveří.
  def("aqara-lock-u200", "Smart Lock U200", "mdi:lock-smart", () => svg`
    <rect x="4" y="2" width="40" height="44" rx="1" style="fill: var(--_metal-dark)" opacity="0.25" />
    ${shadow(svg`<rect x="14" y="6" width="20" height="36" rx="10" />`)}
    <rect x="14" y="6" width="20" height="36" rx="10" style="fill: var(--_dark)" />
    <circle cx="24" cy="17" r="7" fill="url(#m)" />
    <g class="turn"><rect x="23" y="11" width="2" height="12" rx="1" style="fill: var(--_dark)" opacity="0.6" /></g>
    <rect x="18" y="29" width="12" height="9" rx="2" style="fill: var(--_metal-dark)" />
    ${led(24, 33.5, 0.7)}`),

  // ---------- ovladače ----------
  def("aqara-mini-switch", "Wireless Mini Switch", "mdi:gesture-tap-button", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="16" />`)}
    <circle cx="24" cy="24" r="16" fill="url(#s)" />
    <circle cx="24" cy="24" r="12" fill="url(#g)" />
    <circle class="shade-lit" cx="24" cy="24" r="12" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />`),
  def("aqara-remote-h1", "Wireless Remote Switch H1 (double)", "mdi:light-switch", () => svg`
    ${shadow(svg`<rect x="7" y="7" width="34" height="34" rx="4" />`)}
    <rect x="7" y="7" width="34" height="34" rx="4" fill="url(#s)" />
    <rect x="10" y="10" width="13.5" height="28" rx="2" fill="url(#g)" />
    <rect x="24.5" y="10" width="13.5" height="28" rx="2" fill="url(#g)" />
    ${led(16.75, 34)}${led(31.25, 34)}`),
  // Smart Wall Switch H1: skleněný čtvercový vypínač se dvěma tlačítky.
  def("aqara-wall-switch-h1", "Smart Wall Switch H1", "mdi:light-switch", () => svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="3" />`)}
    <rect x="6" y="6" width="36" height="36" rx="3" style="fill: var(--_dark)" />
    <rect x="8" y="8" width="32" height="32" rx="2" style="fill: var(--_metal-dark)" opacity="0.5" />
    <path d="M24 10 V38" style="stroke: var(--_dark)" stroke-width="1" />
    <rect class="bulb" x="14" y="31" width="4" height="0.9" rx="0.45" style="fill: var(--_on)" />
    <rect x="30" y="31" width="4" height="0.9" rx="0.45" style="fill: var(--_metal-light)" opacity="0.6" />`),

  // ---------- senzory ----------
  def("aqara-water-leak", "Water Leak Sensor", "mdi:water-alert", () => svg`
    ${drips([[17, 11], [31, 9]])}
    <ellipse cx="24" cy="37" rx="13" ry="4.4" style="fill: var(--_metal-dark)" />
    <rect x="11" y="31" width="26" height="6" fill="url(#s)" />
    <ellipse cx="24" cy="31" rx="13" ry="4.4" fill="url(#s)" />
    ${led(24, 31)}
    <rect x="0" y="42" width="48" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />`),
  def("aqara-vibration", "Vibration Sensor", "mdi:vibrate", () => svg`
    ${waves(24, 24, 11, 4)}
    ${shadow(svg`<rect x="16" y="13" width="16" height="22" rx="4" />`)}
    <rect x="16" y="13" width="16" height="22" rx="4" fill="url(#s)" />
    ${led(24, 18)}`),
  def("aqara-light-sensor", "Light Detection Sensor T1", "mdi:brightness-6", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="14" />`)}
    <circle cx="24" cy="24" r="14" fill="url(#s)" />
    <circle cx="24" cy="24" r="5" fill="url(#g)" />
    <circle class="shade-lit" cx="24" cy="24" r="5" style="fill: var(--_light)" />`),
  def("aqara-tvoc", "TVOC Air Quality Monitor", "mdi:air-filter", () => svg`
    ${shadow(svg`<rect x="8" y="11" width="32" height="26" rx="4" />`)}
    <rect x="8" y="11" width="32" height="26" rx="4" fill="url(#s)" />
    <rect x="11" y="14" width="26" height="20" rx="2" style="fill: var(--_metal-light)" opacity="0.8" />
    ${text(20, 25.5, 7, "22°", 600, "var(--vi-color-on-light, #14161c)")}
    ${text(31, 25.5, 5, "45%", 500, "var(--vi-color-on-light, #14161c)")}
    <path d="M14 30 H34" style="stroke: var(--vi-color-on-light, #14161c)" stroke-width="0.6" stroke-dasharray="1.4 0.8" opacity="0.6" />`),

  // ---------- energie a pohony ----------
  def("aqara-plug", "Smart Plug (EU)", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="16" />`)}
    <circle cx="24" cy="24" r="16" fill="url(#s)" />
    <circle cx="24" cy="25" r="10" style="fill: var(--_metal-dark)" opacity="0.35" />
    ${socketHoles(24, 25, 4)}
    ${led(24, 11.5, 0.7)}`),
  // Roller Shade Driver E1: válcový motor s kuličkovým řetízkem.
  def("aqara-roller-e1", "Roller Shade Driver E1", "mdi:roller-shade", () => svg`
    <rect x="6" y="4" width="36" height="5" rx="2.5" fill="url(#m)" />
    <g class="open-y"><rect x="8" y="9" width="24" height="33" style="fill: var(--_metal-dark)" opacity="0.8" /></g>
    <path d="M37 9 V40 M39 9 V40" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" stroke-dasharray="0.8 0.8" />
    <rect x="34" y="14" width="8" height="14" rx="4" fill="url(#s)" />
    ${led(38, 18, 0.6)}`),
  // Curtain Driver E1: robot zavěšený na tyči, posouvá závěs.
  def("aqara-curtain-e1", "Curtain Driver E1", "mdi:curtains", () => svg`
    <rect x="3" y="6" width="42" height="2.4" rx="1.2" fill="url(#m)" />
    <g class="slide" style="--d: -10px">
      <path d="M24 8 V44 H40 V8 Z" style="fill: color-mix(in srgb, var(--_metal-dark) 70%, var(--_mback))" />
      ${[27, 31, 35].map((x) => svg`<path d="M${x} 11 V43" style="stroke: var(--_dark)" stroke-width="0.6" opacity="0.6" />`)}
      <rect x="19" y="5" width="9" height="14" rx="3" fill="url(#s)" />
      ${led(23.5, 15, 0.6)}
    </g>`),
  // Smart Radiator Thermostat E1: bílá hlavice s displejem.
  def("aqara-radiator-e1", "Smart Radiator Thermostat E1", "mdi:thermostat", () => svg`
    ${waves(24, 20, 12)}
    <rect x="20" y="38" width="8" height="6" fill="url(#m)" />
    ${shadow(svg`<rect x="14" y="6" width="20" height="33" rx="5" />`)}
    <rect x="14" y="6" width="20" height="33" rx="5" fill="url(#s)" />
    <rect x="17" y="10" width="14" height="10" rx="2" style="fill: var(--_dark)" />
    ${text(24, 17.6, 6, "21", 600, "var(--vi-color-light, #fff)")}
    <path d="M14 26 H34 M14 29 H34 M14 32 H34" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />`),
];
