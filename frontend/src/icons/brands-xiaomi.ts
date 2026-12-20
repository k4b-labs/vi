// Xiaomi, doplnění na 20 ikon (podle uživatele): světla, vysavač, ventilátory, zvlhčovač, topení,
// konvice, fritéza, krmítko a fontána pro zvířata, senzory, ovladač, kamera, zásuvka, váha,
// koloběžka. Vlastní kresby podle typického tvaru, bez loga. Přechody m, s, g, k, b, h v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { airUp, brandDef, led, shadow, socketHoles, text, waves } from "./brand-helpers";
import { bulb, screwBase } from "./lights";

const def = brandDef("Xiaomi");

/** Bílý stojanový / sloupový ventilátor: lopatky se točí. */
const blades = (cx: number, cy: number, r: number) => svg`
  <g class="spin">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" />
    ${[0, 72, 144, 216, 288].map((a) => svg`<path d="M${cx} ${cy} Q${cx + r * 0.55} ${cy - r * 0.5} ${cx + r * 0.2} ${cy - r * 0.92} Q${cx - r * 0.1} ${cy - r * 0.5} ${cx} ${cy} Z" style="fill: color-mix(in srgb, var(--_metal-light) 70%, var(--_mback))" transform="rotate(${a} ${cx} ${cy})" />`)}
  </g>`;

export const BRANDS_XIAOMI: IconDef[] = [
  // ---------- světla ----------
  def("xiaomi-bulb", "Mi Smart LED Bulb", "mdi:lightbulb", () =>
    bulb("M24 6 A12 12 0 0 1 33.5 25.3 Q30 28 29.5 29 H18.5 Q18 28 14.5 25.3 A12 12 0 0 1 24 6 Z", { cx: 24, cy: 17, r: 22 }, svg`<rect x="18" y="29" width="12" height="4" rx="1" fill="url(#s)" />${screwBase(33, 10)}`),
  ),
  // Mi Bedside Lamp 2: válec, který svítí po celém obvodu.
  def("xiaomi-bedside-lamp", "Mi Bedside Lamp 2", "mdi:lamp", () => svg`
    <circle class="halo" cx="24" cy="20" r="22" fill="url(#h)" />
    <ellipse cx="24" cy="41" rx="9" ry="2.6" fill="url(#s)" />
    <rect x="15" y="36" width="18" height="5" fill="url(#s)" />
    <rect x="15" y="8" width="18" height="29" rx="3" fill="url(#g)" />
    <rect class="shade-lit" x="15" y="8" width="18" height="29" rx="3" fill="url(#k)" />
    <ellipse cx="24" cy="8.5" rx="9" ry="2.4" fill="url(#s)" />`),

  // ---------- spotřebiče ----------
  def("xiaomi-robot-vacuum", "Robot Vacuum X10+", "mdi:robot-vacuum", () => svg`
    <ellipse cx="24" cy="34" rx="20" ry="7" style="fill: var(--_metal-dark)" />
    <rect x="4" y="29" width="40" height="5" fill="url(#s)" />
    <ellipse cx="24" cy="29" rx="20" ry="7" fill="url(#s)" />
    <ellipse cx="24" cy="26.6" rx="5" ry="1.8" style="fill: var(--_metal-dark)" />
    <rect x="19" y="23.6" width="10" height="3" style="fill: var(--_metal-dark)" />
    <ellipse cx="24" cy="23.6" rx="5" ry="1.8" fill="url(#m)" />
    <circle class="pulse" cx="12" cy="29" r="0.9" style="fill: var(--_on)" />`),
  def("xiaomi-standing-fan", "Smart Standing Fan 2", "mdi:fan", () => svg`
    <ellipse cx="24" cy="43" rx="9" ry="2.2" fill="url(#s)" />
    <rect x="23" y="27" width="2" height="16" fill="url(#s)" />
    <circle cx="24" cy="16" r="13" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.4" />
    ${blades(24, 16, 11)}
    <circle cx="24" cy="16" r="3" fill="url(#s)" />`),
  def("xiaomi-tower-fan", "Smart Tower Fan", "mdi:fan", () => svg`
    ${waves(24, 20, 9)}
    <ellipse cx="24" cy="43" rx="9" ry="2.2" fill="url(#s)" />
    <rect x="18" y="4" width="12" height="38" rx="6" fill="url(#s)" />
    ${[12, 15, 18, 21, 24, 27, 30].map((y) => svg`<path d="M20.5 ${y} H27.5" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.6" />`)}
    ${led(24, 36, 0.7)}`),
  def("xiaomi-humidifier", "Smart Humidifier 2 Lite", "mdi:air-humidifier", () => svg`
    ${airUp([20, 24, 28], 8)}
    ${shadow(svg`<path d="M14 14 Q14 10 18 10 H30 Q34 10 34 14 V40 Q34 43 31 43 H17 Q14 43 14 40 Z" />`)}
    <path d="M14 14 Q14 10 18 10 H30 Q34 10 34 14 V40 Q34 43 31 43 H17 Q14 43 14 40 Z" fill="url(#s)" />
    <rect x="16" y="24" width="16" height="12" rx="2" style="fill: var(--_cold)" opacity="0.35" />
    <ellipse cx="24" cy="11" rx="4" ry="1.2" style="fill: var(--_metal-dark)" />`),
  def("xiaomi-heater", "Smart Space Heater S", "mdi:radiator", () => svg`
    ${shadow(svg`<rect x="6" y="12" width="36" height="26" rx="4" />`)}
    <rect x="6" y="12" width="36" height="26" rx="4" fill="url(#s)" />
    ${[11, 15, 19, 23, 27, 31, 35].map((x) => svg`<path d="M${x} 16 V34" style="stroke: var(--_metal-dark)" stroke-width="1" opacity="0.5" />
      <path class="shade-lit" d="M${x} 16 V34" style="stroke: var(--_heat)" stroke-width="1" />`)}
    <rect x="12" y="38" width="4" height="5" rx="1" fill="url(#s)" />
    <rect x="32" y="38" width="4" height="5" rx="1" fill="url(#s)" />`),
  def("xiaomi-kettle", "Smart Kettle Pro", "mdi:kettle", () => svg`
    ${airUp([20, 26], 8)}
    <ellipse cx="22" cy="42" rx="14" ry="2.6" fill="url(#s)" />
    <path d="M12 12 H32 L33 40 H11 Z" fill="url(#s)" />
    <path d="M32 15 Q40 15 40 23 Q40 31 33 31" fill="none" style="stroke: url(#s)" stroke-width="3" />
    <rect x="15" y="20" width="14" height="6" rx="1.4" style="fill: var(--_dark)" />
    ${text(22, 24.8, 4.4, "80°", 600, "var(--vi-color-light, #fff)")}`),
  def("xiaomi-air-fryer", "Smart Air Fryer", "mdi:pot-steam", () => svg`
    ${shadow(svg`<rect x="10" y="6" width="28" height="36" rx="7" />`)}
    <rect x="10" y="6" width="28" height="36" rx="7" fill="url(#s)" />
    <rect x="14" y="10" width="20" height="9" rx="2" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="15" y="11" width="18" height="7" rx="1.4" style="fill: var(--_heat)" opacity="0.6" />
    <path d="M12 24 H36" style="stroke: var(--_metal-dark)" stroke-width="0.8" />
    <rect x="19" y="27" width="10" height="3" rx="1.5" style="fill: var(--_metal-dark)" />`),
  def("xiaomi-pet-feeder", "Smart Pet Food Feeder", "mdi:bowl-mix", () => svg`
    ${shadow(svg`<rect x="12" y="4" width="24" height="34" rx="8" />`)}
    <rect x="12" y="4" width="24" height="34" rx="8" fill="url(#s)" />
    <rect x="15" y="8" width="18" height="16" rx="5" style="fill: var(--_metal-dark)" opacity="0.4" />
    <ellipse cx="24" cy="40" rx="15" ry="4" fill="url(#s)" />
    <ellipse cx="24" cy="39" rx="9" ry="2.4" style="fill: var(--_metal-dark)" />
    ${led(24, 30)}`),
  def("xiaomi-pet-fountain", "Smart Pet Fountain", "mdi:fountain", () => svg`
    <path class="pulse" d="M24 14 Q22 9 24 5 M24 14 Q27 10 28 7" fill="none" style="stroke: var(--_cold)" stroke-width="1.4" stroke-linecap="round" />
    <path d="M8 24 H40 L37 42 H11 Z" fill="url(#s)" />
    <ellipse cx="24" cy="24" rx="16" ry="4" style="fill: var(--_cold)" opacity="0.4" />
    <rect x="21" y="14" width="6" height="10" rx="2" fill="url(#s)" />`),

  // ---------- senzory, ovladače, zabezpečení ----------
  def("xiaomi-door-sensor", "Mi Door and Window Sensor 2", "mdi:door-sensor", () => svg`
    <rect x="4" y="4" width="3" height="40" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${shadow(svg`<rect x="10" y="11" width="10" height="26" rx="2" />`)}
    <rect x="10" y="11" width="10" height="26" rx="2" fill="url(#s)" />
    ${led(15, 15)}
    <g class="slide" style="--d: 9px">
      <rect x="22" y="17" width="5" height="14" rx="1.5" fill="url(#s)" />
      <rect x="30" y="4" width="14" height="40" style="fill: var(--_metal-dark)" opacity="0.35" />
    </g>`),
  def("xiaomi-motion-sensor", "Mi Motion Sensor 2", "mdi:motion-sensor", () => svg`
    ${waves(24, 22, 14)}
    <rect x="18" y="38" width="12" height="5" rx="1.5" fill="url(#s)" />
    <rect x="23" y="33" width="2" height="6" fill="url(#m)" />
    ${shadow(svg`<rect x="12" y="8" width="24" height="26" rx="6" />`)}
    <rect x="12" y="8" width="24" height="26" rx="6" fill="url(#s)" />
    <circle cx="24" cy="20" r="6" fill="url(#g)" />`),
  def("xiaomi-wireless-switch", "Mi Wireless Switch", "mdi:gesture-tap-button", () => svg`
    ${shadow(svg`<circle cx="24" cy="24" r="16" />`)}
    <circle cx="24" cy="24" r="16" fill="url(#s)" />
    <circle cx="24" cy="24" r="11" fill="url(#g)" />
    <circle class="shade-lit" cx="24" cy="24" r="11" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />`),
  def("xiaomi-camera-c300", "Smart Camera C300", "mdi:webcam", () => svg`
    <rect x="13" y="31" width="22" height="13" rx="4" fill="url(#s)" />
    <rect x="15" y="6" width="18" height="31" rx="9" fill="url(#s)" />
    <circle cx="24" cy="17" r="6.5" style="fill: var(--_dark)" />
    <circle cx="24" cy="17" r="2.6" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="17" r="1" style="fill: var(--_metal-light)" />
    <circle class="pulse" cx="24" cy="28" r="0.8" style="fill: var(--_on)" />`),
  def("xiaomi-plug", "Smart Plug 2", "mdi:power-socket-eu", () => svg`
    ${shadow(svg`<rect x="10" y="10" width="28" height="28" rx="7" />`)}
    <rect x="10" y="10" width="28" height="28" rx="7" fill="url(#s)" />
    <circle cx="24" cy="25" r="9" style="fill: var(--_metal-dark)" opacity="0.35" />
    ${socketHoles(24, 25, 3.6)}
    ${led(31, 14, 0.7)}`),
  // ---------- ostatní ----------
  def("xiaomi-scale", "Mi Body Composition Scale", "mdi:scale-bathroom", () => svg`
    <path d="M4 34 L10 22 H38 L44 34 Z" fill="url(#s)" />
    <path d="M4 34 H44 V36 H4 Z" style="fill: var(--_metal-dark)" />
    <rect class="shade-lit" x="20" y="25" width="8" height="3" rx="0.6" style="fill: var(--_on)" />
    <circle cx="12.5" cy="31" r="1.2" style="fill: var(--_metal-dark)" />
    <circle cx="35.5" cy="31" r="1.2" style="fill: var(--_metal-dark)" />`),
  def("xiaomi-scooter", "Electric Scooter", "mdi:scooter-electric", () => svg`
    <circle cx="10" cy="38" r="5.5" fill="none" style="stroke: var(--_dark)" stroke-width="3" />
    <circle cx="38" cy="38" r="5.5" fill="none" style="stroke: var(--_dark)" stroke-width="3" />
    <path d="M10 38 H32 L36 8" fill="none" style="stroke: url(#m)" stroke-width="2.6" stroke-linejoin="round" />
    <path d="M31 8 H41" style="stroke: var(--_dark)" stroke-width="2.6" stroke-linecap="round" />
    <path d="M37 38 L36 30" style="stroke: url(#m)" stroke-width="2" />
    <rect class="bulb" x="34" y="11" width="2.6" height="1.2" rx="0.6" style="fill: var(--vi-color-light, #fff)" />`),
];
