// Ubiquiti UniFi, druhá dvacítka (podle uživatele): Dream Machine a Cloud Gateway, switche,
// přístupové body U6 a U7, NanoBeam, kamery G5 a AI 360, zvonek, senzor, reflektor, telefon
// Talk a záložní zdroj. Modrá kontrolka UniFi = var(--_cold). Přechody m, s, g v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, shadow, waves } from "./brand-helpers";

const net = brandDef("Ubiquiti", "energy");
const sec = brandDef("Ubiquiti", "security");

const blue = (cx: number, cy: number, r = 0.8) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_cold)" />`;
const wifi = (x: number, y: number) => svg`
  <path class="pulse" d="M${x - 4} ${y} Q${x} ${y - 3.5} ${x + 4} ${y}" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />
  <path class="pulse d2" d="M${x - 8} ${y - 2.5} Q${x} ${y - 9} ${x + 8} ${y - 2.5}" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />`;
/** Rackové zařízení: plochý pruh s porty a displejem. */
const rack = (ports: number, display: boolean) => svg`
  <rect x="2" y="18" width="44" height="12" rx="1" fill="url(#s)" />
  ${display ? svg`<rect x="4" y="20" width="7" height="8" rx="0.6" style="fill: var(--_dark)" /><rect class="shade-lit" x="5" y="21" width="5" height="6" rx="0.3" style="fill: var(--_cold)" opacity="0.6" />` : svg``}
  ${Array.from({ length: ports }, (_, i) => svg`<rect x="${(display ? 13 : 5) + i * ((display ? 31 : 38) / ports)}" y="21" width="${(display ? 31 : 38) / ports - 0.8}" height="3" rx="0.3" style="fill: var(--_dark)" />
    <rect x="${(display ? 13 : 5) + i * ((display ? 31 : 38) / ports)}" y="25" width="${(display ? 31 : 38) / ports - 0.8}" height="3" rx="0.3" style="fill: var(--_dark)" />`)}`;
/** Kulatý strop AP: bílý disk (zespodu) s modrým kroužkem. */
const apRound = (r: number) => svg`
  ${wifi(24, 40)}
  ${shadow(svg`<circle cx="24" cy="20" r="${r}" />`)}
  <circle cx="24" cy="20" r="${r}" fill="url(#s)" />
  <circle cx="24" cy="20" r="${r * 0.35}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" />
  <circle class="shade-lit" cx="24" cy="20" r="${r * 0.35}" fill="none" style="stroke: var(--_cold)" stroke-width="1" />`;

export const BRANDS_UBIQUITI_MORE: IconDef[] = [
  // ---------- brány a switche ----------
  net("unifi-udm", "UniFi Dream Machine", "mdi:router-wireless", () => svg`
    ${wifi(24, 7)}
    <rect x="14" y="8" width="20" height="36" rx="10" fill="url(#s)" />
    <ellipse cx="24" cy="9" rx="9" ry="2.6" style="fill: var(--_metal-dark)" opacity="0.4" />
    <ellipse class="shade-lit" cx="24" cy="9" rx="9" ry="2.6" fill="none" style="stroke: var(--_cold)" stroke-width="1" />`),
  net("unifi-udm-se", "UniFi Dream Machine SE", "mdi:router-network", () => rack(8, true)),
  net("unifi-cg-max", "UniFi Cloud Gateway Max", "mdi:router-network", () => svg`
    ${shadow(svg`<rect x="10" y="12" width="28" height="26" rx="4" />`)}
    <rect x="10" y="12" width="28" height="26" rx="4" fill="url(#s)" />
    <rect x="14" y="16" width="20" height="8" rx="1" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="15" y="17" width="18" height="6" rx="0.6" style="fill: var(--_cold)" opacity="0.6" />
    ${[14, 18.5, 23, 27.5].map((x) => svg`<rect x="${x}" y="29" width="3.6" height="3" rx="0.3" style="fill: var(--_dark)" />`)}`),
  net("unifi-cg-fiber", "UniFi Cloud Gateway Fiber", "mdi:router-network", () => svg`
    ${shadow(svg`<rect x="4" y="16" width="40" height="16" rx="3" />`)}
    <rect x="4" y="16" width="40" height="16" rx="3" fill="url(#s)" />
    <rect x="7" y="19" width="8" height="10" rx="1" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="8" y="20" width="6" height="8" rx="0.5" style="fill: var(--_cold)" opacity="0.6" />
    ${[18, 22, 26, 30, 34].map((x) => svg`<rect x="${x}" y="21" width="3.2" height="3" rx="0.3" style="fill: var(--_dark)" />`)}
    <rect x="38" y="21" width="4" height="3" rx="0.3" style="fill: var(--_metal-dark)" />`),
  net("unifi-usw-pro-24", "UniFi Switch Pro 24 PoE", "mdi:switch", () => rack(12, true)),
  net("unifi-usw-flex", "UniFi Switch Flex", "mdi:switch", () => svg`
    ${shadow(svg`<rect x="8" y="14" width="32" height="20" rx="3" />`)}
    <rect x="8" y="14" width="32" height="20" rx="3" fill="url(#s)" />
    ${[12, 17, 22, 27, 32].map((x) => svg`<rect x="${x}" y="24" width="4" height="4" rx="0.4" style="fill: var(--_dark)" />`)}
    ${blue(36, 18)}`),
  net("unifi-usw-ultra", "UniFi Switch Ultra", "mdi:switch", () => svg`
    ${shadow(svg`<rect x="12" y="8" width="24" height="32" rx="4" />`)}
    <rect x="12" y="8" width="24" height="32" rx="4" fill="url(#s)" />
    ${[0, 1, 2, 3].map((r) => [0, 1].map((c) => svg`<rect x="${17 + c * 8}" y="${14 + r * 6}" width="6" height="4.4" rx="0.4" style="fill: var(--_dark)" />`))}
    ${blue(24, 11)}`),
  // ---------- Wi-Fi ----------
  net("unifi-u6-lite", "UniFi U6 Lite", "mdi:access-point", () => apRound(13)),
  net("unifi-u6-lr", "UniFi U6 Long-Range", "mdi:access-point", () => apRound(17)),
  net("unifi-u7-pro-max", "UniFi U7 Pro Max", "mdi:access-point", () => svg`
    ${wifi(24, 42)}
    ${shadow(svg`<rect x="8" y="4" width="32" height="32" rx="7" />`)}
    <rect x="8" y="4" width="32" height="32" rx="7" fill="url(#s)" />
    <circle cx="24" cy="20" r="5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" />
    <circle class="shade-lit" cx="24" cy="20" r="5" fill="none" style="stroke: var(--_cold)" stroke-width="1" />`),
  net("unifi-u7-outdoor", "UniFi U7 Outdoor", "mdi:access-point", () => svg`
    ${wifi(24, 9)}
    ${shadow(svg`<rect x="16" y="10" width="16" height="34" rx="4" />`)}
    <rect x="16" y="10" width="16" height="34" rx="4" fill="url(#s)" />
    <path d="M14 38 H34" style="stroke: var(--_metal-dark)" stroke-width="2" stroke-linecap="round" />
    ${blue(24, 16)}`),
  net("unifi-nanobeam", "NanoBeam (airMAX)", "mdi:satellite-uplink", () => svg`
    <rect x="34" y="20" width="10" height="4" fill="url(#m)" />
    <ellipse cx="22" cy="22" rx="15" ry="17" fill="url(#s)" />
    <ellipse cx="22" cy="22" rx="11" ry="13" fill="url(#g)" opacity="0.6" />
    ${blue(22, 22, 1)}
    <path class="pulse" d="M4 16 Q2 22 4 28" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />`),
  // ---------- Protect ----------
  sec("unifi-g5-pro", "UniFi G5 Pro", "mdi:cctv", () => svg`
    <rect x="38" y="8" width="7" height="16" rx="2" fill="url(#s)" />
    <path d="M38 16 H33" style="stroke: var(--_metal-light)" stroke-width="2.6" />
    <g transform="rotate(-16 33 16)">
      <rect x="6" y="10" width="28" height="13" rx="3" fill="url(#s)" />
      <rect x="4" y="8.5" width="31" height="3" rx="1.2" fill="url(#s)" />
      <rect x="6" y="11.5" width="7" height="11.5" rx="2.4" style="fill: var(--_dark)" />
      <circle cx="9.5" cy="17" r="2.4" style="fill: var(--_metal-dark)" />
      <circle class="pulse" cx="16" cy="14" r="0.8" style="fill: var(--_cold)" />
    </g>`),
  sec("unifi-g5-ptz", "UniFi G5 PTZ", "mdi:cctv", () => svg`
    <rect x="17" y="3" width="14" height="6" rx="1.5" fill="url(#s)" />
    <rect x="22" y="9" width="4" height="5" fill="url(#s)" />
    <path d="M10 14 H38 V24 A14 14 0 0 1 10 24 Z" fill="url(#s)" />
    <path d="M14 20 H34 V25 A10 10 0 0 1 14 25 Z" style="fill: var(--_dark)" />
    <circle cx="24" cy="26" r="3" style="fill: var(--_metal-dark)" />
    <circle class="pulse" cx="34" cy="17" r="0.8" style="fill: var(--_cold)" />`),
  sec("unifi-ai-360", "UniFi AI 360", "mdi:cctv", () => svg`
    <rect x="2" y="9" width="44" height="1.4" style="fill: var(--_metal-dark)" opacity="0.5" />
    <path d="M8 10 H40 V14 Q40 20 24 20 Q8 20 8 14 Z" fill="url(#s)" />
    <ellipse cx="24" cy="18.5" rx="8" ry="3" style="fill: var(--_dark)" />
    <ellipse cx="24" cy="18.5" rx="3.6" ry="1.4" style="fill: var(--_metal-dark)" />
    <g opacity="0.3"><path class="beam" d="M16 20 L2 46 H46 L32 20 Z" fill="url(#b)" /></g>`),
  sec("unifi-chime", "UniFi Protect Chime", "mdi:bell-ring", () => svg`
    ${waves(24, 24, 13)}
    ${shadow(svg`<rect x="13" y="8" width="22" height="32" rx="4" />`)}
    <rect x="13" y="8" width="22" height="32" rx="4" fill="url(#s)" />
    <circle cx="24" cy="22" r="6" style="fill: var(--_metal-dark)" opacity="0.4" />
    ${blue(24, 34)}`),
  sec("unifi-up-sense", "UniFi Protect Sensor (UP-Sense)", "mdi:motion-sensor", () => svg`
    ${waves(24, 24, 12)}
    ${shadow(svg`<rect x="15" y="12" width="18" height="24" rx="4" />`)}
    <rect x="15" y="12" width="18" height="24" rx="4" fill="url(#s)" />
    <circle cx="24" cy="21" r="4.5" fill="url(#g)" />
    ${blue(24, 31)}`),
  sec("unifi-floodlight", "UniFi Protect Floodlight", "mdi:light-flood-down", () => svg`
    <path class="beam" d="M8 24 H40 L48 47 H0 Z" fill="url(#b)" />
    <rect x="20" y="4" width="8" height="6" rx="1.5" fill="url(#s)" />
    <rect x="6" y="10" width="36" height="14" rx="3" fill="url(#s)" />
    <rect x="9" y="19" width="30" height="4" rx="2" fill="url(#g)" />
    <rect class="shade-lit" x="9" y="19" width="30" height="4" rx="2" fill="url(#k)" />
    ${blue(38, 14)}`),
  // ---------- ostatní ----------
  net("unifi-talk-phone", "UniFi Talk Phone", "mdi:phone-voip", () => svg`
    <path d="M6 40 L10 14 H40 L42 40 Z" fill="url(#s)" />
    <rect x="15" y="16" width="20" height="12" rx="1" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="16" y="17" width="18" height="10" rx="0.6" style="fill: var(--_cold)" opacity="0.5" />
    <rect x="3" y="12" width="7" height="30" rx="3" style="fill: var(--_dark)" />
    ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => svg`<rect x="${18 + c * 5}" y="${30 + r * 3}" width="4" height="2" rx="0.4" style="fill: var(--_metal-dark)" />`))}`),
  net("unifi-ups", "UniFi UPS Tower", "mdi:battery-charging-high", () => svg`
    ${shadow(svg`<rect x="13" y="5" width="22" height="39" rx="3" />`)}
    <rect x="13" y="5" width="22" height="39" rx="3" fill="url(#s)" />
    <rect x="16" y="9" width="16" height="8" rx="1" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="17" y="10" width="11" height="6" rx="0.4" style="fill: var(--_cold)" opacity="0.7" />
    <path d="M16 24 H32 M16 28 H32 M16 32 H32" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.5" />
    ${blue(24, 39)}`),
];
