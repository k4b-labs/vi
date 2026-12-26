// Bezdrátové sítě a protokoly (koment O286): Wi-Fi, Bluetooth, Zigbee, Z-Wave, Thread, Matter, LAN, internet, RF 433.
// Vlastní zjednodušené kresby. Barva podle významu (nikdy akcent palety): vypnuté kovové, zapnuté se rozsvítí.
// Přechody m, s jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";

/** Barvy protokolů (výchozí hodnoty, jdou přepsat vlastními CSS proměnnými). */
const BLUE = "var(--vi-icon-bluetooth, #2f7df6)";
const RED = "var(--vi-icon-zigbee, #e5333f)";
const TEAL = "var(--vi-icon-zwave, #14a3c7)";
const INK = "var(--vi-icon-protocol, #3b4252)";

/** Kulatý odznak: vypnutý kovový, zapnutý v barvě protokolu, na něm bílý znak. */
const badge = (color: string, glyph: SVGTemplateResult) => svg`
  <circle cx="24" cy="24" r="20" style="fill: var(--_metal-dark)" />
  <circle class="shade-lit" cx="24" cy="24" r="20" style="fill: ${color}" />
  <path d="M8 17 A18 18 0 0 1 40 17 Q24 9.5 8 17 Z" style="fill: var(--vi-color-light, #fff)" opacity="0.14" />
  <g fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>`;

/** Oblouk vln: spodní kovový je vidět i vypnutý, barevný svítí a pulzuje. */
const arc = (d: string, width: number, late = false) => svg`
  <path d="${d}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="${width}" stroke-linecap="round" />
  <path class="${late ? "pulse d2" : "pulse"}" d="${d}" fill="none" style="stroke: var(--_cold)" stroke-width="${width}" stroke-linecap="round" />`;

const net = (id: string, mdi: string, aliases: string[], draw: () => SVGTemplateResult): IconDef => ({ id, group: "energy", mdi, aliases, draw });

export const NETWORK: IconDef[] = [
  net("wifi", "mdi:wifi", ["mdi:wifi", "mdi:wifi-strength-4", "mdi:wifi-check"], () => svg`
    ${arc("M5 19.5 Q24 1.5 43 19.5", 4.4, true)}
    ${arc("M11.5 27 Q24 15 36.5 27", 4.4)}
    ${arc("M18 34 Q24 28.2 30 34", 4.4)}
    <circle cx="24" cy="40.5" r="3.3" style="fill: var(--_metal-light)" />
    <circle class="shade-lit" cx="24" cy="40.5" r="3.3" style="fill: var(--_cold)" />`),
  net("bluetooth", "mdi:bluetooth", ["mdi:bluetooth", "mdi:bluetooth-connect", "mdi:bluetooth-audio"], () => svg`
    <rect x="9" y="3" width="30" height="42" rx="15" style="fill: var(--_metal-dark)" />
    <rect class="shade-lit" x="9" y="3" width="30" height="42" rx="15" style="fill: ${BLUE}" />
    <path d="M16 17 L32 31 L24 38 V10 L32 17 L16 31" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`),
  net("zigbee", "mdi:zigbee", ["mdi:zigbee"], () => badge(RED, svg`<path d="M13.5 15.5 Q24 12.6 34 16 L14.5 32 Q24 35.4 34.5 32.5" />`)),
  net("z-wave", "mdi:z-wave", ["mdi:z-wave"], () => badge(TEAL, svg`<path d="M14 24 H24 L14 35 H24" /><path d="M24 13 A11.5 11.5 0 0 1 35 24" /><path d="M24 19.4 A5 5 0 0 1 28.6 24" />`)),
  net("thread", "mdi:hexagon-multiple-outline", [], () => badge(INK, svg`<path d="M24 37 V18.5 A5.6 5.6 0 1 1 29.6 24 H16.4 A4.8 4.8 0 0 0 16.4 33.6" />`)),
  net("matter", "mdi:molecule", [], () => badge(INK, svg`${[0, 120, 240].map((a) => svg`<path d="M24 10 V17 M16.8 12.6 Q18.6 18.6 24 19 Q29.4 18.6 31.2 12.6" stroke-width="2.7" transform="rotate(${a} 24 24)" />`)}`)),
  // Síť kabelem: konektor RJ45 s kontakty a kontrolkou.
  net("lan", "mdi:ethernet", ["mdi:ethernet", "mdi:ethernet-cable", "mdi:lan", "mdi:lan-connect"], () => svg`
    <rect x="21.4" y="35" width="5.2" height="11" rx="1.6" style="fill: var(--_metal-dark)" />
    <path d="M9 10 Q9 7 12 7 H36 Q39 7 39 10 V30 H33 V36.5 H15 V30 H9 Z" fill="url(#s)" />
    ${[14, 18, 22, 26, 30, 34].map((x) => svg`<rect x="${x - 1}" y="7" width="2" height="9" rx="0.6" style="fill: var(--_dark)" />`)}
    <circle cx="19" cy="25" r="2.1" style="fill: var(--_dark)" /><circle class="pulse" cx="19" cy="25" r="2.1" style="fill: var(--vi-status-ok, #3fcf7a)" />
    <circle cx="29" cy="25" r="2.1" style="fill: var(--_dark)" /><circle class="pulse d2" cx="29" cy="25" r="2.1" style="fill: var(--vi-status-warn, #ffb43a)" />`),
  net("internet", "mdi:web", ["mdi:web", "mdi:earth", "mdi:wan"], () => svg`
    <circle cx="24" cy="24" r="20" style="fill: var(--_metal-dark)" />
    <circle class="shade-lit" cx="24" cy="24" r="20" style="fill: var(--_cold)" />
    <g fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="2.2"><ellipse cx="24" cy="24" rx="9" ry="20" /><path d="M4 24 H44 M7 14 H41 M7 34 H41" /></g>`),
  // Rádio 433 MHz: anténa s vlnami do stran.
  net("rf-433", "mdi:radio-tower", ["mdi:radio-tower", "mdi:antenna"], () => svg`
    ${arc("M15.5 10 Q11 16.5 15.5 23", 3)}${arc("M32.5 10 Q37 16.5 32.5 23", 3)}
    ${arc("M9.5 5.5 Q2.5 16.5 9.5 27.5", 3, true)}${arc("M38.5 5.5 Q45.5 16.5 38.5 27.5", 3, true)}
    <path d="M20.8 16.5 H27.2 L32 44 H28.4 L25.4 31 H22.6 L19.6 44 H16 Z" fill="url(#m)" />
    <rect x="18" y="35" width="12" height="2.6" rx="1" fill="url(#m)" />
    <circle cx="24" cy="16.5" r="3.4" style="fill: var(--_metal-light)" /><circle class="shade-lit" cx="24" cy="16.5" r="3.4" style="fill: var(--_cold)" />`),
];
