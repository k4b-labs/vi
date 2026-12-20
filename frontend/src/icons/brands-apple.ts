// Apple, doplnění na 20 ikon (podle uživatele): HomePod, Apple TV, iPhone, iPad, Macy, displej,
// hodinky, sluchátka, AirTag, Vision Pro a příslušenství. Vlastní kresby podle typického tvaru,
// bez loga. Zapnuto = používá se (svítí displej, hraje). Přechody m, s, g, k jsou v catalog.ts.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, gradient, led, shadow, text, waves } from "./brand-helpers";

const def = brandDef("Apple");

/** Displej se zaoblenými rohy (zapnutý svítí přechodem palety). */
const screen = (x: number, y: number, w: number, h: number, rx: number, id: string, bezel = 1.2) => svg`
  ${gradient(id)}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" style="fill: var(--_dark)" />
  <rect x="${x + bezel}" y="${y + bezel}" width="${w - 2 * bezel}" height="${h - 2 * bezel}" rx="${Math.max(0.4, rx - bezel)}" style="fill: var(--_metal-dark)" opacity="0.5" />
  <rect class="shade-lit" x="${x + bezel}" y="${y + bezel}" width="${w - 2 * bezel}" height="${h - 2 * bezel}" rx="${Math.max(0.4, rx - bezel)}" fill="url(#${id})" opacity="0.85" />`;

export const BRANDS_APPLE: IconDef[] = [
  // ---------- domácnost a zábava ----------
  // HomePod (2. gen.): vysoký látkový válec se svítící dotykovou plochou nahoře.
  def("apple-homepod", "HomePod", "mdi:speaker", () => svg`
    ${gradient("ah")}
    ${waves(24, 27, 15)}
    <rect x="12" y="8" width="24" height="36" rx="10" fill="url(#s)" />
    <rect x="12" y="8" width="24" height="36" rx="10" fill="url(#g)" opacity="0.3" />
    <ellipse cx="24" cy="11" rx="9" ry="2.6" style="fill: var(--_metal-dark)" />
    <ellipse class="shade-lit" cx="24" cy="11" rx="6" ry="1.7" fill="url(#ah)" />`),
  // Apple TV 4K: malá černá čtvercová krabička a ovladač.
  def("apple-tv", "Apple TV 4K", "mdi:apple-tv", () => svg`
    ${shadow(svg`<rect x="5" y="20" width="28" height="12" rx="4" />`)}
    <rect x="5" y="20" width="28" height="12" rx="4" style="fill: var(--_dark)" />
    <rect x="7" y="21" width="24" height="2" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${led(29, 28, 0.6)}
    <rect x="37" y="12" width="7" height="24" rx="2.4" fill="url(#m)" />
    <circle cx="40.5" cy="17" r="2.4" style="fill: var(--_metal-dark)" />`),
  // ---------- mobilní ----------
  def("apple-iphone", "iPhone", "mdi:cellphone", () => svg`
    ${shadow(svg`<rect x="14" y="3" width="20" height="42" rx="4.5" />`)}
    ${screen(14, 3, 20, 42, 4.5, "ip", 1.1)}
    <rect x="20.5" y="5.2" width="7" height="2" rx="1" style="fill: var(--_dark)" />`),
  def("apple-ipad", "iPad", "mdi:tablet", () => svg`
    ${shadow(svg`<rect x="6" y="5" width="36" height="38" rx="3" />`)}
    ${screen(6, 5, 36, 38, 3, "ia", 2)}`),
  def("apple-watch", "Apple Watch", "mdi:watch", () => svg`
    <rect x="17" y="2" width="14" height="10" rx="2" style="fill: var(--_metal-dark)" />
    <rect x="17" y="36" width="14" height="10" rx="2" style="fill: var(--_metal-dark)" />
    ${screen(13, 10, 22, 28, 6, "aw", 1.6)}
    <rect x="35" y="17" width="2" height="5" rx="1" fill="url(#m)" />
    <g class="shade-lit">${text(24, 27, 7, "10:09", 600, "var(--vi-color-light, #fff)")}</g>`),
  // AirPods Pro: bílé pouzdro s víčkem a sluchátky.
  def("apple-airpods-pro", "AirPods Pro", "mdi:earbuds", () => svg`
    ${shadow(svg`<rect x="9" y="14" width="30" height="24" rx="8" />`)}
    <rect x="9" y="14" width="30" height="24" rx="8" fill="url(#s)" />
    <path d="M9 22 H39" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
    ${led(24, 28, 0.7)}`),
  // AirPods Max: sluchátka přes hlavu, oválné mušle.
  def("apple-airpods-max", "AirPods Max", "mdi:headphones", () => svg`
    <path d="M10 26 V20 A14 14 0 0 1 38 20 V26" fill="none" style="stroke: var(--_metal-dark)" stroke-width="3" />
    <path d="M10 26 V20 A14 14 0 0 1 38 20 V26" fill="none" style="stroke: url(#m)" stroke-width="2" />
    <rect x="5" y="25" width="10" height="17" rx="4.5" fill="url(#m)" />
    <rect x="33" y="25" width="10" height="17" rx="4.5" fill="url(#m)" />
    <rect x="11.5" y="28" width="3" height="11" rx="1.5" style="fill: var(--_metal-dark)" />
    <rect x="33.5" y="28" width="3" height="11" rx="1.5" style="fill: var(--_metal-dark)" />
    ${waves(24, 33, 4, 3)}`),
  // AirTag: bílý kulatý přívěsek s kovovou zadní stranou.
  def("apple-airtag", "AirTag", "mdi:map-marker-radius", () => svg`
    ${waves(24, 24, 16)}
    <circle cx="25" cy="25" r="13" fill="url(#m)" />
    <circle cx="24" cy="24" r="13" fill="url(#s)" />
    <circle cx="24" cy="24" r="10" fill="url(#g)" opacity="0.5" />`),
  // Vision Pro: brýle se skleněným čelem a látkovým páskem.
  def("apple-vision-pro", "Vision Pro", "mdi:virtual-reality", () => svg`
    <path d="M6 24 Q2 30 8 33 M42 24 Q46 30 40 33" fill="none" style="stroke: var(--_metal-dark)" stroke-width="3" stroke-linecap="round" />
    <path d="M7 18 Q24 12 41 18 Q44 26 40 31 Q32 34 27 30 Q24 28 21 30 Q16 34 8 31 Q4 26 7 18 Z" fill="url(#m)" />
    <path d="M9 19 Q24 14 39 19 Q41 25 38 29 Q32 31 27 28 Q24 26.5 21 28 Q16 31 10 29 Q7 25 9 19 Z" style="fill: var(--_dark)" />
    <path class="shade-lit" d="M9 19 Q24 14 39 19 Q41 25 38 29 Q32 31 27 28 Q24 26.5 21 28 Q16 31 10 29 Q7 25 9 19 Z" fill="url(#k)" opacity="0.4" />`),

  // ---------- Mac ----------
  def("apple-macbook", "MacBook Pro", "mdi:laptop", () => svg`
    ${screen(9, 7, 30, 21, 1.8, "mb", 1.3)}
    <rect x="21" y="7.6" width="6" height="1.4" rx="0.7" style="fill: var(--_dark)" />
    <path d="M6 28 H42 L44 32 H4 Z" fill="url(#m)" />
    <rect x="20" y="28" width="8" height="1" rx="0.5" style="fill: var(--_metal-dark)" />`),
  // MacBook Air zboku: tenký klín.
  def("apple-macbook-air", "MacBook Air (side)", "mdi:laptop", () => svg`
    <path d="M6 34 L42 34 L42 32.5 L8 31.6 Z" fill="url(#m)" />
    <path d="M8 31.4 L40 6 L41.2 7 L10 32 Z" fill="url(#m)" />
    <path class="shade-lit" d="M10 31 L39.6 7.4" style="stroke: var(--_on)" stroke-width="0.8" opacity="0.8" />`),
  // iMac: tenký barevný displej s bradou a stojanem.
  def("apple-imac", "iMac", "mdi:monitor", () => svg`
    ${screen(4, 5, 40, 26, 1.6, "im", 1.6)}
    <rect x="4" y="29" width="40" height="5" rx="1.6" style="fill: color-mix(in srgb, var(--vi-color-accent-1, #35c6ff) 75%, var(--_mback))" />
    <path d="M19 34 L17.5 43 H30.5 L29 33 H19 Z" style="fill: color-mix(in srgb, var(--vi-color-accent-1, #35c6ff) 60%, var(--_mback))" />
    <rect x="15" y="42.5" width="18" height="2" rx="1" style="fill: color-mix(in srgb, var(--vi-color-accent-1, #35c6ff) 60%, var(--_mback))" />`),
  // Mac mini: malá hliníková čtvercová krabička.
  def("apple-mac-mini", "Mac mini", "mdi:desktop-classic", () => svg`
    ${shadow(svg`<rect x="8" y="16" width="32" height="20" rx="4" />`)}
    <rect x="8" y="16" width="32" height="20" rx="4" fill="url(#m)" />
    <rect x="9" y="17" width="30" height="3" rx="1.5" style="fill: var(--_metal-light)" opacity="0.6" />
    ${led(35, 31, 0.6)}`),
  // Mac Studio: vyšší hliníkový kvádr s porty vpředu.
  def("apple-mac-studio", "Mac Studio", "mdi:desktop-classic", () => svg`
    ${shadow(svg`<rect x="9" y="12" width="30" height="27" rx="4" />`)}
    <rect x="9" y="12" width="30" height="27" rx="4" fill="url(#m)" />
    <rect x="10" y="13" width="28" height="3" rx="1.5" style="fill: var(--_metal-light)" opacity="0.6" />
    ${[14, 17.5].map((x) => svg`<rect x="${x}" y="31" width="2.2" height="1.4" rx="0.7" style="fill: var(--_dark)" />`)}
    <rect x="27" y="30.6" width="6" height="2" rx="0.6" style="fill: var(--_dark)" />
    ${led(35, 35, 0.5)}`),
  // Mac Pro: věž s děrovaným čelem („struhadlo“) a madly.
  def("apple-mac-pro", "Mac Pro", "mdi:desktop-tower", () => {
    const holes = [];
    for (let y = 9; y < 41; y += 2.6) for (let x = 15 + ((y / 2.6) % 2 ? 1.3 : 0); x < 34; x += 2.6) holes.push(`M${x.toFixed(1)} ${y.toFixed(1)}m-0.8 0a0.8 0.8 0 1 0 1.6 0a0.8 0.8 0 1 0 -1.6 0`);
    return svg`
      <path d="M14 5 Q14 2 17 2 H31 Q34 2 34 5 M14 43 Q14 46 17 46 H31 Q34 46 34 43" fill="none" style="stroke: url(#m)" stroke-width="2" />
      <rect x="13" y="5" width="22" height="38" rx="2" fill="url(#m)" />
      <path d="${holes.join("")}" style="fill: var(--_metal-dark)" />`;
  }),
  // Studio Display: displej na hliníkovém stojanu.
  def("apple-studio-display", "Studio Display", "mdi:monitor", () => svg`
    <path d="M21 31 V34 L19 44 H29 L27 34 V31 Z" fill="url(#m)" />
    ${screen(3, 5, 42, 27, 1.6, "sd", 1.8)}
    <rect x="15" y="43" width="18" height="2" rx="1" fill="url(#m)" />`),
  // ---------- příslušenství ----------
  def("apple-magic-keyboard", "Magic Keyboard", "mdi:keyboard", () => svg`
    ${shadow(svg`<path d="M3 30 L6 18 H42 L45 30 Z" />`)}
    <path d="M3 30 L6 18 H42 L45 30 Z" fill="url(#m)" />
    ${[20.5, 23.5, 26.5].map((y, i) => svg`<path d="M${8 - i} ${y} H${40 + i}" style="stroke: var(--_metal-light)" stroke-width="2" stroke-dasharray="2.2 0.7" />`)}`),
  def("apple-magic-mouse", "Magic Mouse", "mdi:mouse", () => svg`
    ${shadow(svg`<rect x="14" y="6" width="20" height="36" rx="10" />`)}
    <rect x="14" y="6" width="20" height="36" rx="10" fill="url(#s)" />
    <path d="M24 8 V20" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />`),
  // MagSafe nabíječka: kulatý puk na kabelu.
  def("apple-magsafe", "MagSafe charger", "mdi:battery-charging-wireless", () => svg`
    <path d="M24 30 Q24 42 36 44 H46" fill="none" style="stroke: url(#s)" stroke-width="2.4" stroke-linecap="round" />
    <circle cx="24" cy="20" r="14" fill="url(#m)" />
    <circle cx="24" cy="20" r="11" fill="url(#s)" />
    <circle class="shade-lit" cx="24" cy="20" r="11.6" fill="none" style="stroke: var(--_on)" stroke-width="1" />`),
];
