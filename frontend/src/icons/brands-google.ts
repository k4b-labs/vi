// Google, doplnění na 20 ikon (podle uživatele): reproduktory a displeje Nest, Wi-Fi, Chromecast
// a Google TV Streamer, kamery a zvonek Nest, Nest Protect, zámek, termostat a čidlo,
// telefon, tablet a hodinky Pixel. Vlastní kresby podle typického tvaru, bez loga.
// Přechody m, s, g, k jsou v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, gradient, led, shadow, text, waves } from "./brand-helpers";

const def = brandDef("Google");

/** Čtyři barevné tečky Asistenta (svítí při poslechu). */
const dots = (x: number, y: number, gap: number) =>
  ["var(--vi-color-accent-1, #35c6ff)", "var(--_on)", "var(--vi-color-accent-3, #ffb43a)", "var(--vi-color-accent-2, #ff4fa3)"].map(
    (c, i) => svg`<circle class="bulb" cx="${x + i * gap}" cy="${y}" r="1" style="fill: ${c}" />`,
  );

/** Kamera Nest: zaoblené tělo, černé čelo s objektivem. */
const cam = (x: number, y: number, w: number, h: number) => svg`
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="url(#s)" />
  <rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${w - 4}" rx="${(w - 4) / 2}" style="fill: var(--_dark)" />
  <circle cx="${x + w / 2}" cy="${y + w / 2}" r="${w / 6}" style="fill: var(--_metal-dark)" />
  <circle cx="${x + w / 2}" cy="${y + w / 2}" r="${w / 14}" style="fill: var(--_metal-light)" />
  <circle class="pulse" cx="${x + w / 2}" cy="${y + w - 0.6}" r="0.7" style="fill: var(--_on)" />`;

export const BRANDS_GOOGLE: IconDef[] = [
  // ---------- reproduktory a displeje ----------
  def("google-nest-hub-max", "Nest Hub Max", "mdi:tablet", () => svg`
    ${gradient("hm")}
    <rect x="9" y="27" width="30" height="17" rx="5" fill="url(#s)" />
    <rect x="3" y="5" width="42" height="29" rx="3" style="fill: var(--_dark)" />
    <rect x="5" y="8" width="38" height="24" rx="1.5" style="fill: var(--_metal-dark)" opacity="0.5" />
    <rect class="shade-lit" x="5" y="8" width="38" height="24" rx="1.5" fill="url(#hm)" opacity="0.85" />
    <circle cx="24" cy="6.4" r="0.7" style="fill: var(--_metal-dark)" />`),
  def("google-nest-audio", "Nest Audio", "mdi:speaker", () => svg`
    ${waves(24, 24, 14)}
    ${shadow(svg`<rect x="14" y="5" width="20" height="38" rx="9" />`)}
    <rect x="14" y="5" width="20" height="38" rx="9" fill="url(#s)" />
    <rect x="14" y="5" width="20" height="38" rx="9" fill="url(#g)" opacity="0.35" />
    ${dots(19.5, 24, 3)}`),
  // Google Home (1. gen.): bílý šikmo seříznutý válec.
  def("google-home", "Google Home", "mdi:google-home", () => svg`
    <path d="M14 18 L34 12 V42 Q34 44 32 44 H16 Q14 44 14 42 Z" style="fill: var(--_metal-dark)" />
    <path d="M14 18 L34 12 V26 H14 Z" fill="url(#s)" />
    <path d="M14 26 H34 V42 Q34 44 32 44 H16 Q14 44 14 42 Z" fill="url(#g)" opacity="0.7" />
    <ellipse cx="24" cy="15" rx="10" ry="3" transform="rotate(-16 24 15)" fill="url(#s)" />
    ${dots(19.5, 15.4, 3)}`),
  // ---------- síť a televize ----------
  def("google-nest-wifi-pro", "Nest Wifi Pro", "mdi:router-wireless", () => svg`
    ${shadow(svg`<path d="M14 42 Q12 42 12 38 L16 10 Q17 6 24 6 Q31 6 32 10 L36 38 Q36 42 34 42 Z" />`)}
    <path d="M14 42 Q12 42 12 38 L16 10 Q17 6 24 6 Q31 6 32 10 L36 38 Q36 42 34 42 Z" fill="url(#s)" />
    ${led(24, 35)}`),
  def("google-chromecast", "Chromecast with Google TV", "mdi:cast", () => svg`
    <path d="M24 30 Q24 42 34 44 H46" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.6" />
    ${shadow(svg`<ellipse cx="22" cy="20" rx="17" ry="12" />`)}
    <ellipse cx="22" cy="20" rx="17" ry="12" fill="url(#s)" />
    ${led(22, 28, 0.6)}
    <rect x="38" y="10" width="7" height="22" rx="3.5" fill="url(#s)" />
    <circle cx="41.5" cy="15" r="2.2" style="fill: var(--_metal-dark)" opacity="0.5" />`),
  def("google-tv-streamer", "Google TV Streamer", "mdi:television-box", () => svg`
    ${shadow(svg`<path d="M6 34 L10 20 Q11 17 15 17 H38 Q42 17 42 21 V34 Z" />`)}
    <path d="M6 34 L10 20 Q11 17 15 17 H38 Q42 17 42 21 V34 Z" fill="url(#s)" />
    <path d="M6 34 H42 V36 H6 Z" style="fill: var(--_metal-dark)" />
    ${led(38, 30, 0.6)}`),
  // ---------- zabezpečení ----------
  def("google-nest-cam", "Nest Cam (battery)", "mdi:cctv", () => svg`
    <rect x="21" y="36" width="6" height="9" rx="2" fill="url(#m)" />
    ${cam(15, 4, 18, 33)}`),
  def("google-nest-cam-indoor", "Nest Cam (indoor, wired)", "mdi:webcam", () => svg`
    <ellipse cx="24" cy="43" rx="10" ry="2.4" fill="url(#s)" />
    <path d="M21.5 42 Q22 34 22 29 H26 Q26 34 26.5 42 Z" fill="url(#s)" />
    ${cam(15, 6, 18, 24)}`),
  def("google-nest-cam-floodlight", "Nest Cam with floodlight", "mdi:cctv", () => svg`
    <path class="beam" d="M6 20 H42 L48 47 H0 Z" fill="url(#b)" />
    <rect x="20" y="2" width="8" height="6" rx="1.5" fill="url(#s)" />
    <rect x="4" y="8" width="40" height="11" rx="5.5" fill="url(#s)" />
    <rect x="6" y="15" width="36" height="3" rx="1.5" fill="url(#g)" />
    <rect class="shade-lit" x="6" y="15" width="36" height="3" rx="1.5" fill="url(#k)" />
    <rect x="22" y="18" width="4" height="5" fill="url(#s)" />
    ${cam(18, 21, 12, 22)}`),
  def("google-nest-doorbell", "Nest Doorbell (battery)", "mdi:doorbell-video", () => svg`
    ${waves(24, 33, 12)}
    <rect x="15" y="3" width="18" height="42" rx="9" fill="url(#s)" />
    <circle cx="24" cy="13" r="6" style="fill: var(--_dark)" />
    <circle cx="24" cy="13" r="2" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="33" r="4.6" fill="url(#g)" />
    <circle class="shade-lit" cx="24" cy="33" r="5.2" fill="none" style="stroke: var(--_on)" stroke-width="1" />`),
  def("google-nest-protect", "Nest Protect (smoke and CO)", "mdi:smoke-detector", () => svg`
    ${shadow(svg`<rect x="6" y="6" width="36" height="36" rx="9" />`)}
    <rect x="6" y="6" width="36" height="36" rx="9" fill="url(#s)" />
    <circle cx="24" cy="24" r="11" style="fill: var(--_metal-dark)" opacity="0.4" />
    <circle cx="24" cy="24" r="8" fill="url(#s)" />
    <circle class="shade-lit" cx="24" cy="24" r="9.6" fill="none" style="stroke: var(--_on)" stroke-width="1.6" />`),
  def("google-nest-yale-lock", "Nest x Yale Lock", "mdi:lock-smart", () => svg`
    <rect x="4" y="2" width="40" height="44" rx="1" style="fill: var(--_metal-dark)" opacity="0.25" />
    ${shadow(svg`<rect x="14" y="4" width="20" height="40" rx="3" />`)}
    <rect x="14" y="4" width="20" height="40" rx="3" style="fill: var(--_dark)" />
    ${[0, 1, 2, 3, 4].map((r) => [0, 1].map((c) => svg`<circle class="bulb" cx="${20.5 + c * 7}" cy="${10 + r * 5}" r="0.9" style="fill: var(--vi-color-light, #fff)" />`))}
    <circle cx="24" cy="37" r="3.6" fill="url(#m)" />`),
  // ---------- klima ----------
  def("google-nest-learning-thermostat", "Nest Learning Thermostat", "mdi:thermostat", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="18" />`)}
    <circle cx="24" cy="24" r="18" fill="url(#m)" />
    <circle cx="24" cy="24" r="14" style="fill: var(--_dark)" />
    <circle class="shade-lit" cx="24" cy="24" r="12" style="fill: var(--vi-color-accent-3, #ffb43a)" opacity="0.6" />
    ${text(24, 28, 10, "21", 300, "var(--vi-color-light, #fff)")}`),
  def("google-nest-temp-sensor", "Nest Temperature Sensor", "mdi:thermometer", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="13" />`)}
    <circle cx="24" cy="24" r="13" fill="url(#s)" />
    <circle cx="24" cy="24" r="9" fill="url(#g)" opacity="0.6" />
    ${led(24, 24)}`),
  // ---------- Pixel ----------
  def("google-pixel", "Pixel phone", "mdi:cellphone", () => svg`
    ${gradient("gp")}
    <rect x="14" y="3" width="20" height="42" rx="4" style="fill: var(--_dark)" />
    <rect x="15.2" y="4.2" width="17.6" height="39.6" rx="3" style="fill: var(--_metal-dark)" opacity="0.5" />
    <rect class="shade-lit" x="15.2" y="4.2" width="17.6" height="39.6" rx="3" fill="url(#gp)" opacity="0.85" />
    <circle cx="24" cy="6.6" r="0.9" style="fill: var(--_dark)" />`),
  def("google-pixel-tablet", "Pixel Tablet with dock", "mdi:tablet", () => svg`
    ${gradient("gt")}
    <rect x="9" y="28" width="30" height="16" rx="5" fill="url(#s)" />
    <rect x="4" y="6" width="40" height="28" rx="3" style="fill: var(--_dark)" />
    <rect x="6" y="8" width="36" height="24" rx="1.6" style="fill: var(--_metal-dark)" opacity="0.5" />
    <rect class="shade-lit" x="6" y="8" width="36" height="24" rx="1.6" fill="url(#gt)" opacity="0.85" />`),
  def("google-pixel-watch", "Pixel Watch", "mdi:watch", () => svg`
    <rect x="17" y="2" width="14" height="12" rx="3" style="fill: var(--_metal-dark)" />
    <rect x="17" y="34" width="14" height="12" rx="3" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="24" r="13" fill="url(#m)" />
    <circle cx="24" cy="24" r="11" style="fill: var(--_dark)" />
    <rect x="37" y="21.5" width="2.4" height="5" rx="1.2" fill="url(#m)" />
    <g class="shade-lit">${text(24, 27, 7, "10:09", 600, "var(--vi-color-light, #fff)")}</g>`),
];
