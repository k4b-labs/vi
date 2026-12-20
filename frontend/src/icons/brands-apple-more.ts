// Apple, druhá dvacítka (podle uživatele): iPad mini a Pro s klávesnicí, iPhone zezadu, Pencil,
// Siri Remote, AirPods, Watch Ultra, adaptér, Pro Display XDR, Mac Pro 2013, Mac mini M4,
// klasické Macintosh, iMac G3 a G4, iPod classic a shuffle, AirPort Extreme, Express,
// Time Capsule a Magic Trackpad. Vlastní kresby bez loga. Přechody m, s, g, k jsou v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, gradient, led, shadow, text, waves } from "./brand-helpers";

const def = brandDef("Apple");

const screen = (x: number, y: number, w: number, h: number, rx: number, id: string, bezel = 1.2) => svg`
  ${gradient(id)}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" style="fill: var(--_dark)" />
  <rect x="${x + bezel}" y="${y + bezel}" width="${w - 2 * bezel}" height="${h - 2 * bezel}" rx="${Math.max(0.4, rx - bezel)}" style="fill: var(--_metal-dark)" opacity="0.5" />
  <rect class="shade-lit" x="${x + bezel}" y="${y + bezel}" width="${w - 2 * bezel}" height="${h - 2 * bezel}" rx="${Math.max(0.4, rx - bezel)}" fill="url(#${id})" opacity="0.85" />`;

export const BRANDS_APPLE_MORE: IconDef[] = [
  def("apple-ipad-mini", "iPad mini", "mdi:tablet", () => svg`${shadow(svg`<rect x="11" y="4" width="26" height="40" rx="3" />`)}${screen(11, 4, 26, 40, 3, "am", 1.8)}`),
  def("apple-ipad-pro-keyboard", "iPad Pro with Magic Keyboard", "mdi:tablet", () => svg`
    ${screen(8, 3, 34, 25, 2, "ak", 1.4)}
    <path d="M10 28 L6 40 H42 L40 28 Z" style="fill: var(--_dark)" />
    <path d="M10 41 H44 V44 H4 V41 Z" style="fill: var(--_metal-dark)" />
    ${[31, 34, 37].map((y, i) => svg`<path d="M${11 - i} ${y} H${39 + i}" style="stroke: var(--_metal-dark)" stroke-width="1.6" stroke-dasharray="1.8 0.6" />`)}`),
  def("apple-iphone-back", "iPhone (back)", "mdi:cellphone", () => svg`
    ${shadow(svg`<rect x="14" y="3" width="20" height="42" rx="4.5" />`)}
    <rect x="14" y="3" width="20" height="42" rx="4.5" fill="url(#m)" />
    <rect x="16" y="5" width="11" height="11" rx="3" style="fill: var(--_metal-dark)" />
    <circle cx="19" cy="8.2" r="2" style="fill: var(--_dark)" />
    <circle cx="19" cy="12.8" r="2" style="fill: var(--_dark)" />
    <circle cx="23.8" cy="10.5" r="2" style="fill: var(--_dark)" />
    <circle class="bulb" cx="24.2" cy="6.6" r="0.7" style="fill: var(--vi-color-light, #fff)" />`),
  def("apple-pencil", "Apple Pencil", "mdi:pencil", () => svg`
    <g transform="rotate(-45 24 24)">
      <rect x="21.5" y="4" width="5" height="34" rx="1.2" fill="url(#s)" />
      <path d="M21.5 38 H26.5 L24 45 Z" fill="url(#s)" />
      <path d="M23.2 43 H24.8 L24 45 Z" style="fill: var(--_dark)" />
      <rect x="21.5" y="4" width="5" height="3" rx="1.2" style="fill: var(--_metal-dark)" opacity="0.5" />
    </g>`),
  def("apple-siri-remote", "Siri Remote", "mdi:remote", () => svg`
    ${shadow(svg`<rect x="16" y="3" width="16" height="42" rx="4" />`)}
    <rect x="16" y="3" width="16" height="42" rx="4" fill="url(#m)" />
    <circle cx="24" cy="12" r="6" style="fill: var(--_dark)" />
    <circle cx="24" cy="12" r="2.6" style="fill: var(--_metal-dark)" />
    ${[[20.5, 22], [27.5, 22], [20.5, 28], [27.5, 28]].map(([x, y]) => svg`<circle cx="${x}" cy="${y}" r="2.2" style="fill: var(--_dark)" />`)}
    <rect x="25.5" y="31.5" width="4" height="9" rx="2" style="fill: var(--_dark)" />`),
  def("apple-airpods", "AirPods", "mdi:earbuds", () => svg`
    ${shadow(svg`<rect x="12" y="8" width="24" height="32" rx="8" />`)}
    <rect x="12" y="8" width="24" height="32" rx="8" fill="url(#s)" />
    <path d="M12 18 H36" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
    ${led(24, 24, 0.7)}`),
  def("apple-watch-ultra", "Apple Watch Ultra", "mdi:watch", () => svg`
    <rect x="16" y="2" width="16" height="10" rx="2" style="fill: var(--_metal-dark)" />
    <rect x="16" y="36" width="16" height="10" rx="2" style="fill: var(--_metal-dark)" />
    <rect x="11" y="9" width="26" height="30" rx="6" fill="url(#m)" />
    ${screen(13, 11, 22, 26, 4.5, "wu", 1)}
    <rect x="37" y="15" width="2.4" height="7" rx="1.2" fill="url(#m)" />
    <rect x="8.6" y="17" width="2.4" height="9" rx="1" style="fill: var(--vi-color-accent-3, #ffb43a)" />
    <g class="shade-lit">${text(24, 27, 7, "10:09", 600, "var(--vi-color-light, #fff)")}</g>`),
  def("apple-usb-c-adapter", "USB-C power adapter", "mdi:power-plug", () => svg`
    <rect x="18" y="38" width="3" height="7" rx="1" fill="url(#m)" />
    <rect x="27" y="38" width="3" height="7" rx="1" fill="url(#m)" />
    ${shadow(svg`<rect x="12" y="10" width="24" height="29" rx="4" />`)}
    <rect x="12" y="10" width="24" height="29" rx="4" fill="url(#s)" />
    <rect x="20" y="13" width="8" height="3" rx="1.5" style="fill: var(--_dark)" />`),
  def("apple-pro-display-xdr", "Pro Display XDR", "mdi:monitor", () => svg`
    ${screen(2, 4, 44, 28, 1, "xd", 1.4)}
    <path d="M22 32 L18 44 H30 L26 32 Z" fill="url(#m)" />
    <path d="M20.5 36 H27.5 M20 39 H28" style="stroke: var(--_metal-dark)" stroke-width="0.6" />`),
  // Mac Pro 2013: lesklý černý válec s otvorem nahoře.
  def("apple-mac-pro-2013", "Mac Pro (2013)", "mdi:desktop-tower", () => svg`
    <ellipse cx="24" cy="42" rx="11" ry="3" style="fill: var(--_dark)" />
    <rect x="13" y="8" width="22" height="34" style="fill: var(--_dark)" />
    <rect x="15" y="9" width="3" height="32" style="fill: var(--_metal-light)" opacity="0.35" />
    <ellipse cx="24" cy="8" rx="11" ry="3" style="fill: var(--_metal-dark)" />
    <ellipse cx="24" cy="8" rx="7" ry="1.8" style="fill: var(--_dark)" />
    ${led(24, 36, 0.6)}`),
  def("apple-mac-mini-m4", "Mac mini (M4)", "mdi:desktop-classic", () => svg`
    ${shadow(svg`<rect x="13" y="16" width="22" height="16" rx="4" />`)}
    <rect x="13" y="16" width="22" height="16" rx="4" fill="url(#m)" />
    <rect x="14" y="17" width="20" height="2.4" rx="1.2" style="fill: var(--_metal-light)" opacity="0.6" />
    ${[18, 21].map((x) => svg`<rect x="${x}" y="26" width="2" height="1.2" rx="0.6" style="fill: var(--_dark)" />`)}
    ${led(31, 28, 0.5)}`),
  // Macintosh 128K: béžová skříňka s malou obrazovkou a mechanikou.
  def("apple-macintosh", "Macintosh (1984)", "mdi:desktop-classic", () => svg`
    ${shadow(svg`<rect x="10" y="3" width="28" height="40" rx="3" />`)}
    <rect x="10" y="3" width="28" height="40" rx="3" fill="url(#s)" />
    <rect x="13" y="7" width="22" height="18" rx="2" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="15" y="9" width="18" height="14" rx="1" style="fill: var(--vi-color-light, #fff)" opacity="0.8" />
    <rect x="23" y="31" width="11" height="1.6" rx="0.8" style="fill: var(--_dark)" />
    <rect x="12" y="43" width="24" height="2" rx="1" style="fill: var(--_metal-dark)" />`),
  // iMac G3: průsvitná barevná „kapka“ s obrazovkou.
  def("apple-imac-g3", "iMac G3", "mdi:desktop-classic", () => svg`
    <path d="M8 10 Q8 4 14 4 H34 Q40 4 40 10 V34 Q40 42 32 42 H16 Q8 42 8 34 Z" style="fill: color-mix(in srgb, var(--vi-color-accent-1, #35c6ff) 55%, var(--_mback))" />
    <path d="M8 10 Q8 4 14 4 H34 Q40 4 40 10 V34 Q40 42 32 42 H16 Q8 42 8 34 Z" fill="url(#s)" opacity="0.5" />
    <rect x="12" y="8" width="24" height="20" rx="2" style="fill: var(--_dark)" />
    <rect class="shade-lit" x="14" y="10" width="20" height="16" rx="1" fill="url(#k)" opacity="0.8" />
    <path d="M18 34 H30" style="stroke: var(--_metal-dark)" stroke-width="1.4" stroke-linecap="round" />`),
  // iMac G4: displej na rameni nad bílou polokoulí.
  def("apple-imac-g4", "iMac G4", "mdi:desktop-classic", () => svg`
    <path d="M10 44 Q10 30 24 30 Q38 30 38 44 Z" fill="url(#s)" />
    <path d="M24 31 L28 22" style="stroke: url(#m)" stroke-width="2" stroke-linecap="round" />
    <g transform="rotate(-8 28 14)">${screen(13, 4, 30, 19, 2, "g4", 1.6)}</g>`),
  def("apple-ipod-classic", "iPod classic", "mdi:ipod", () => svg`
    ${shadow(svg`<rect x="12" y="3" width="24" height="42" rx="4" />`)}
    <rect x="12" y="3" width="24" height="42" rx="4" fill="url(#m)" />
    ${screen(15, 6, 18, 14, 1, "ip2", 0.8)}
    <circle cx="24" cy="33" r="8" fill="url(#s)" />
    <circle cx="24" cy="33" r="3" fill="url(#m)" />`),
  def("apple-ipod-shuffle", "iPod shuffle", "mdi:ipod", () => svg`
    ${shadow(svg`<rect x="12" y="12" width="24" height="24" rx="3" />`)}
    <rect x="12" y="12" width="24" height="24" rx="3" style="fill: color-mix(in srgb, var(--vi-color-accent-1, #35c6ff) 70%, var(--_mback))" />
    <circle cx="24" cy="24" r="8" style="fill: var(--_metal-light)" opacity="0.8" />
    <circle cx="24" cy="24" r="3" style="fill: var(--vi-color-accent-1, #35c6ff)" opacity="0.7" />
    <path class="pulse" d="M8 20 Q6 24 8 28 M40 20 Q42 24 40 28" fill="none" style="stroke: var(--_on)" stroke-width="1.4" stroke-linecap="round" />`),
  // AirPort Extreme (věž) a Time Capsule (nízký čtverec): bílé, kontrolka dole.
  def("apple-airport-extreme", "AirPort Extreme", "mdi:router-wireless", () => svg`
    ${waves(24, 12, 10, 4)}
    ${shadow(svg`<rect x="15" y="8" width="18" height="36" rx="3" />`)}
    <rect x="15" y="8" width="18" height="36" rx="3" fill="url(#s)" />
    ${led(24, 38, 0.7)}`),
  def("apple-airport-express", "AirPort Express", "mdi:router-wireless", () => svg`
    ${shadow(svg`<rect x="12" y="12" width="24" height="24" rx="6" />`)}
    <rect x="12" y="12" width="24" height="24" rx="6" fill="url(#s)" />
    ${led(24, 30, 0.7)}`),
  def("apple-time-capsule", "Time Capsule", "mdi:harddisk", () => svg`
    ${shadow(svg`<rect x="6" y="18" width="36" height="14" rx="4" />`)}
    <rect x="6" y="18" width="36" height="14" rx="4" fill="url(#s)" />
    <rect x="8" y="19" width="32" height="3" rx="1.5" style="fill: var(--_metal-dark)" opacity="0.3" />
    ${led(36, 28, 0.6)}`),
  def("apple-magic-trackpad", "Magic Trackpad", "mdi:gesture-tap", () => svg`
    ${shadow(svg`<path d="M6 36 L9 12 H39 L42 36 Z" />`)}
    <path d="M6 36 L9 12 H39 L42 36 Z" fill="url(#m)" />
    <path d="M9 34.5 L11.4 14 H36.6 L39 34.5 Z" style="fill: var(--_metal-light)" opacity="0.35" />`),
];
