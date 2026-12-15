// Ubiquiti UniFi, doplnění na 20 ikon (podle uživatele): Cloud Key, UniFi Express, AP do zdi,
// U6 Mesh venkovní, Switch Flex Mini, UNVR, G4 Instant, čtečka Access, Viewport.
// Modrá kontrolka UniFi = var(--_cold). Přechody m, s, g jsou v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, shadow } from "./brand-helpers";

const net = brandDef("Ubiquiti", "energy");
const sec = brandDef("Ubiquiti", "security");

/** Modrá stavová kontrolka UniFi (zapnuto svítí). */
const blue = (cx: number, cy: number, r = 0.8) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_cold)" />`;

/** Vlny Wi-Fi nad bodem. */
const wifi = (x: number, y: number) => svg`
  <path class="pulse" d="M${x - 4} ${y} Q${x} ${y - 3.5} ${x + 4} ${y}" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />
  <path class="pulse d2" d="M${x - 8} ${y - 2.5} Q${x} ${y - 9} ${x + 8} ${y - 2.5}" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />`;

export const BRANDS_UBIQUITI: IconDef[] = [
  // Cloud Key Gen2 Plus: bílý plochý klínek s malým displejem.
  net("unifi-cloud-key", "UniFi Cloud Key Gen2 Plus", "mdi:server-network", () => svg`
    ${shadow(svg`<path d="M6 30 L10 18 H42 L42 30 Z" />`)}
    <path d="M6 30 L10 18 H42 V30 Z" fill="url(#s)" />
    <rect x="13" y="21" width="9" height="5.5" rx="0.8" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="14" y="22" width="7" height="3.5" rx="0.4" style="fill: var(--_cold)" opacity="0.7" />
    ${blue(38, 24)}`),
  // UniFi Express: malá bílá kostka s displejem a Wi-Fi.
  net("unifi-express", "UniFi Express", "mdi:router-wireless", () => svg`
    ${wifi(24, 12)}
    ${shadow(svg`<rect x="12" y="16" width="24" height="24" rx="4" />`)}
    <rect x="12" y="16" width="24" height="24" rx="4" fill="url(#s)" />
    <rect x="17" y="21" width="14" height="8" rx="1" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="18" y="22" width="12" height="6" rx="0.6" style="fill: var(--_cold)" opacity="0.6" />
    ${blue(24, 35)}`),
  // U6 / U7 In-Wall: bílý panel na zeď se zásuvkami dole.
  net("unifi-ap-inwall", "UniFi In-Wall access point", "mdi:access-point", () => svg`
    ${wifi(24, 9)}
    ${shadow(svg`<rect x="14" y="10" width="20" height="34" rx="3" />`)}
    <rect x="14" y="10" width="20" height="34" rx="3" fill="url(#s)" />
    ${blue(24, 15)}
    ${[18.5, 24, 29.5].map((x) => svg`<rect x="${x - 2}" y="36" width="4" height="3.4" rx="0.5" style="fill: var(--_dark)" />`)}`),
  // U6 Mesh: štíhlý bílý válec (venku i uvnitř).
  net("unifi-u6-mesh", "UniFi U6 Mesh", "mdi:access-point", () => svg`
    ${wifi(24, 9)}
    ${shadow(svg`<rect x="18" y="10" width="12" height="34" rx="6" />`)}
    <rect x="18" y="10" width="12" height="34" rx="6" fill="url(#s)" />
    ${blue(24, 16)}`),
  // Switch Flex Mini: malý bílý switch s pěti porty.
  net("unifi-switch-flex-mini", "UniFi Switch Flex Mini", "mdi:switch", () => svg`
    ${shadow(svg`<rect x="5" y="17" width="38" height="14" rx="2.5" />`)}
    <rect x="5" y="17" width="38" height="14" rx="2.5" fill="url(#s)" />
    ${[11, 17, 23, 29, 35].map((x, i) => svg`<rect x="${x - 2.3}" y="21" width="4.6" height="4" rx="0.4" style="fill: var(--_dark)" />
      <circle class="pulse ${i % 2 ? "d2" : ""}" cx="${x}" cy="27.6" r="0.5" style="fill: var(--_cold)" />`)}`),
  // UNVR: rackový videorekordér se čtyřmi disky a displejem.
  net("unifi-unvr", "UniFi Network Video Recorder (UNVR)", "mdi:server", () => svg`
    <rect x="3" y="17" width="42" height="14" rx="1.5" fill="url(#s)" />
    <rect x="5" y="20" width="9" height="8" rx="0.8" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="6" y="21" width="7" height="6" rx="0.4" style="fill: var(--_cold)" opacity="0.6" />
    ${[0, 1, 2, 3].map((i) => svg`<rect x="${16 + i * 7}" y="19.5" width="6" height="9" rx="0.6" style="fill: var(--_metal-dark)" />
      <circle class="pulse ${i % 2 ? "d2" : ""}" cx="${19 + i * 7}" cy="26.5" r="0.5" style="fill: var(--_cold)" />`)}`),
  // G4 Instant: malá bílá kamerka na kloubovém stojánku.
  sec("unifi-g4-instant", "UniFi G4 Instant", "mdi:webcam", () => svg`
    <rect x="17" y="40" width="14" height="4" rx="2" fill="url(#s)" />
    <rect x="22.8" y="30" width="2.4" height="11" fill="url(#m)" />
    <rect x="12" y="10" width="24" height="21" rx="6" fill="url(#s)" />
    <circle cx="24" cy="20" r="6" style="fill: var(--_dark)" />
    <circle cx="24" cy="20" r="2.4" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="20" r="0.9" style="fill: var(--_metal-light)" />
    <circle class="pulse" cx="31" cy="14" r="0.8" style="fill: var(--_cold)" />`),
  // Access Reader G2: černá úzká čtečka karet s kruhem NFC.
  sec("unifi-access-reader", "UniFi Access Reader G2", "mdi:card-account-details", () => svg`
    ${shadow(svg`<rect x="16" y="5" width="16" height="38" rx="3" />`)}
    <rect x="16" y="5" width="16" height="38" rx="3" style="fill: var(--_dark)" />
    <circle cx="24" cy="18" r="5.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.2" />
    <circle class="shade-lit" cx="24" cy="18" r="5.5" fill="none" style="stroke: var(--_cold)" stroke-width="1.2" />
    <circle cx="24" cy="32" r="2.5" style="fill: var(--_metal-dark)" />`),
  // Protect Viewport: malá krabička pro zobrazení kamer na televizi.
  sec("unifi-viewport", "UniFi Protect Viewport", "mdi:television", () => svg`
    <rect x="4" y="5" width="40" height="25" rx="1.8" style="fill: var(--_dark)" />
    ${[[6, 7], [25, 7], [6, 18.5], [25, 18.5]].map(([x, y]) => svg`<rect x="${x}" y="${y}" width="17" height="9.5" rx="0.6" style="fill: var(--_metal-dark)" />
      <rect class="shade-lit" x="${x}" y="${y}" width="17" height="9.5" rx="0.6" style="fill: var(--_cold)" opacity="0.45" />`)}
    ${shadow(svg`<rect x="16" y="34" width="16" height="8" rx="2" />`)}
    <rect x="16" y="34" width="16" height="8" rx="2" fill="url(#s)" />
    ${blue(24, 38)}`),
];
