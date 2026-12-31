// Zařízení v síti (karta Mapa sítě): telefon, tablet, herní konzole, Raspberry Pi, brána Zigbee, deska ESP a neznámé
// zařízení. Vlastní kresby. Bez `aliases`: ikony mdi na hotových kartách se tím nezmění.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef, IconGroup } from "./catalog";
import { gradient, led } from "./brand-helpers";

const dev = (id: string, group: IconGroup, mdi: string, draw: () => SVGTemplateResult, model?: string): IconDef => ({ id, group, mdi, draw, ...(model ? { model } : {}) });

/** Displej: vypnutý tmavý, zapnutý svítí přechodem. */
const screen = (id: string, x: number, y: number, w: number, h: number, r: number) => svg`
  ${gradient(id, true)}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" style="fill: var(--_metal-dark)" />
  <rect class="shade-lit" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#${id})" />`;

const pins = (y: number, from: number, to: number, step: number) => {
  const d = [];
  for (let x = from; x <= to; x += step) d.push(`M${x} ${y}h1.6v1.6h-1.6z`);
  return svg`<path d="${d.join("")}" style="fill: var(--vi-icon-pin, #e8c766)" />`;
};

export const NET_DEVICES: IconDef[] = [
  dev("phone", "media", "mdi:cellphone", () => svg`
    <rect x="13" y="2" width="22" height="44" rx="5" fill="url(#s)" />
    <rect x="14.2" y="3.2" width="19.6" height="41.6" rx="4" style="fill: var(--_dark)" />
    ${screen("ph", 15.4, 4.6, 17.2, 38.8, 3)}
    <circle cx="24" cy="7.6" r="1.2" style="fill: var(--_dark)" />
    <rect x="20" y="40.4" width="8" height="1.2" rx="0.6" style="fill: var(--vi-color-light, #fff)" opacity="0.8" />`),
  dev("tablet", "media", "mdi:tablet", () => svg`
    <rect x="7" y="3" width="34" height="42" rx="4" fill="url(#s)" />
    <rect x="8.2" y="4.2" width="31.6" height="39.6" rx="3" style="fill: var(--_dark)" />
    ${screen("tb", 10.4, 7.4, 27.2, 33.2, 1.4)}
    <circle cx="24" cy="5.8" r="0.8" style="fill: var(--_metal-dark)" />`),
  // Herní konzole a ovladač před ní.
  dev("game-console", "media", "mdi:controller", () => svg`
    <path d="M9 6 H43 L40 17 H6 Z" style="fill: var(--_dark)" />
    <path d="M6 17 H40 L39.4 21.4 H5.4 Z" style="fill: var(--_metal-dark)" />
    <rect class="shade-lit" x="9" y="18.4" width="14" height="1.4" rx="0.7" style="fill: var(--_cold)" />
    <path d="M15 27 H33 Q39 27 41 35 Q43 43.5 38.6 43.8 Q35.6 44 33 38.6 H15 Q12.4 44 9.4 43.8 Q5 43.5 7 35 Q9 27 15 27 Z" fill="url(#s)" />
    <path d="M14 30.6 h2.4 v2.2 h2.2 v2.4 h-2.2 v2.2 h-2.4 v-2.2 h-2.2 v-2.4 h2.2 Z" style="fill: var(--_dark)" />
    <circle cx="32.6" cy="31.6" r="1.3" style="fill: var(--_dark)" /><circle cx="35.4" cy="34.2" r="1.3" style="fill: var(--_dark)" />
    <circle cx="29.8" cy="34.2" r="1.3" style="fill: var(--_dark)" /><circle cx="32.6" cy="36.6" r="1.3" style="fill: var(--_dark)" />`),
  // Raspberry Pi: zelená deska, kontakty nahoře, čip, vpravo konektory.
  dev("raspberry-pi", "energy", "mdi:raspberry-pi", () => svg`
    <rect x="3" y="9" width="40" height="30" rx="2.6" style="fill: var(--vi-icon-pcb, #2f8f4e)" />
    <rect x="7" y="11" width="25" height="4.4" rx="0.6" style="fill: var(--_dark)" />
    ${pins(12.4, 8.4, 30, 2.6)}
    <rect x="13" y="19.5" width="11" height="11" rx="1" style="fill: var(--_dark)" />
    <rect x="15" y="21.5" width="7" height="7" rx="0.6" style="fill: var(--_metal-dark)" />
    <rect x="35" y="11.5" width="11" height="7" rx="0.8" fill="url(#s)" /><rect x="35" y="20.5" width="11" height="7" rx="0.8" fill="url(#s)" /><rect x="34" y="29.5" width="12" height="8" rx="0.8" style="fill: var(--_metal-light)" /><rect x="42.6" y="13" width="2.2" height="4" style="fill: var(--_dark)" /><rect x="42.6" y="22" width="2.2" height="4" style="fill: var(--_dark)" /><rect x="42.6" y="31.4" width="2.2" height="4.2" style="fill: var(--_dark)" />
    <rect x="8" y="35" width="6" height="5" rx="0.8" style="fill: var(--_metal-light)" /><rect x="18" y="35" width="8" height="5" rx="0.8" style="fill: var(--_metal-light)" />
    ${led(7, 21, 1.3)}`, "Raspberry Pi"),
  // Brána Zigbee / Thread s anténou.
  dev("zigbee-gateway", "energy", "mdi:router-wireless", () => svg`
    <rect x="33.6" y="4" width="4" height="25" rx="2" style="fill: var(--_dark)" />
    <rect x="32.8" y="22" width="5.6" height="7" rx="1.2" style="fill: var(--_metal-dark)" />
    <rect x="6" y="26" width="36" height="17" rx="4" fill="url(#s)" />
    <rect x="6" y="37.6" width="36" height="5.4" rx="2.7" style="fill: var(--_metal-dark)" opacity="0.35" />
    ${led(12, 33, 1.4)}
    <path d="M18 31 H25 L18 37 H25" fill="none" style="stroke: var(--vi-icon-zigbee, #e5333f)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M29 17 A9 9 0 0 1 29 6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="2.4" stroke-linecap="round" />
    <path class="pulse" d="M29 17 A9 9 0 0 1 29 6" fill="none" style="stroke: var(--_cold)" stroke-width="2.4" stroke-linecap="round" />
    <path d="M23.6 20 A15 15 0 0 1 23.6 3" fill="none" style="stroke: var(--_metal-dark)" stroke-width="2.4" stroke-linecap="round" />
    <path class="pulse d2" d="M23.6 20 A15 15 0 0 1 23.6 3" fill="none" style="stroke: var(--_cold)" stroke-width="2.4" stroke-linecap="round" />`),
  // Deska ESP: plechový kryt čipu, anténa, kontakty po stranách, USB.
  dev("esp-board", "energy", "mdi:chip", () => svg`
    <rect x="3" y="13" width="42" height="22" rx="2.4" style="fill: var(--vi-icon-pcb-dark, #27303b)" />
    ${pins(14.4, 6, 41, 3.4)}${pins(32, 6, 41, 3.4)}
    <rect x="13" y="17.4" width="15" height="13.2" rx="0.8" fill="url(#s)" />
    <path d="M6.4 18 V30 M6.4 18 H9 V22 H6.4 M6.4 26 H9 V30 H6.4" fill="none" style="stroke: var(--vi-icon-pin, #e8c766)" stroke-width="1.2" />
    <rect x="31" y="20" width="5" height="5" rx="0.6" style="fill: var(--_dark)" />
    <rect x="39" y="19" width="8" height="10" rx="1" style="fill: var(--_metal-light)" />
    ${led(33.4, 28.6, 1.2)}`),
  // Neznámé zařízení v síti: krabička s kabelem a kontrolkou.
  dev("network-device", "energy", "mdi:help-network-outline", () => svg`
    <rect x="21.6" y="32" width="4.8" height="13" rx="1.4" style="fill: var(--_metal-dark)" />
    <rect x="6" y="9" width="36" height="25" rx="5" fill="url(#s)" />
    <path d="M19.4 17.6 Q19.4 13.4 24 13.4 Q28.6 13.4 28.6 17.2 Q28.6 19.8 26 21 Q24 22 24 24" fill="none" style="stroke: var(--_dark)" stroke-width="2.8" stroke-linecap="round" />
    <circle cx="24" cy="28.8" r="1.8" style="fill: var(--_dark)" />
    ${led(37, 29, 1.4)}`),
];
