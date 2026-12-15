// Nanoleaf, doplnění na 20 ikon (podle uživatele): panely (trojúhelníky, mini, Ultra Black,
// Elements, Blocks), Lines Squared, Skylight, žárovky a pásek Essentials, 4D, řetěz, podhled,
// stojací lampa, Pegboard, vypínač Sense+ a ovladač. Vlastní kresby podle typického tvaru.
// Přechody m, s, g, k, b, h jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";
import { brandDef, gradient, led, shadow } from "./brand-helpers";
import { strip } from "./hue-strips";
import { bulb, screwBase } from "./lights";

const def = brandDef("Nanoleaf");

const C = ["var(--vi-color-accent-1, #35c6ff)", "var(--_on)", "var(--vi-color-accent-3, #ffb43a)"];

/** Rovnostranný trojúhelník se středem základny (x, y), stranou s, špičkou nahoru nebo dolů. */
function tri(x: number, y: number, s: number, up: boolean, color: string, dark = false): SVGTemplateResult {
  const h = (s * Math.sqrt(3)) / 2;
  const tip = up ? y - h : y + h;
  const d = `M${x - s / 2} ${y} L${x + s / 2} ${y} L${x} ${tip} Z`;
  return svg`
    <path d="${d}" style="${dark ? "fill: var(--_dark)" : "fill: url(#s)"}" />
    <path class="shade-lit" d="${d}" style="fill: ${color}" opacity="${dark ? 0.55 : 0.85}" />
    ${dark ? svg`<path class="shade-lit" d="${d}" fill="none" style="stroke: ${color}" stroke-width="1" />` : svg`<path d="${d}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" />`}`;
}

/** Sestava trojúhelníků (střídavě nahoru a dolů). */
function triangles(s: number, row: number, cols: number, dark = false): SVGTemplateResult {
  const h = (s * Math.sqrt(3)) / 2;
  const out = [];
  for (let r = 0; r < row; r++)
    for (let c = 0; c < cols; c++) {
      const up = (r + c) % 2 === 0;
      const x = 24 - ((cols - 1) * s) / 4 + (c * s) / 2;
      const y = 24 - (row * h) / 2 + (up ? (r + 1) * h : r * h);
      out.push(tri(x, y, s - 1, up, C[(r + c) % 3], dark));
    }
  return svg`${out}`;
}

/** Hexagon (Elements, Blocks). */
const hexPath = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${i ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ") + " Z";

export const BRANDS_NANOLEAF: IconDef[] = [
  // ---------- panely ----------
  def("nanoleaf-triangles", "Shapes Triangles", "mdi:triangle", () => triangles(16, 2, 4)),
  def("nanoleaf-mini-triangles", "Shapes Mini Triangles", "mdi:triangle-outline", () => triangles(10, 3, 6)),
  def("nanoleaf-ultra-black", "Shapes Ultra Black Triangles", "mdi:triangle", () => triangles(16, 2, 4, true)),
  // Elements: hexagony s dřevěným dekorem, svítí teple bíle.
  def("nanoleaf-elements", "Elements Hexagons (wood)", "mdi:hexagon-multiple", () => svg`
    ${[[15, 17], [29, 17], [22, 29.1], [36, 29.1]].map(([x, y]) => svg`
      <path d="${hexPath(x, y, 7.6)}" style="fill: var(--vi-color-accent-3, #ffb43a)" opacity="0.35" />
      <path d="${hexPath(x, y, 7.6)}" fill="url(#s)" opacity="0.6" />
      <path class="shade-lit" d="${hexPath(x, y, 7.6)}" style="fill: var(--_light)" opacity="0.8" />
      <path d="M${x - 5} ${y - 2} Q${x} ${y - 4} ${x + 5} ${y - 2} M${x - 5} ${y + 2} Q${x} ${y} ${x + 5} ${y + 2}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.4" opacity="0.6" />`)}`),
  // Blocks: čtverce a malé čtverce s dotykem.
  def("nanoleaf-blocks", "Blocks", "mdi:view-grid", () => svg`
    ${[[6, 10, 16, 0], [23, 10, 16, 1], [23, 27, 7.5, 2], [31.5, 27, 7.5, 0], [6, 27, 16, 2]].map(([x, y, s, c]) => svg`
      <rect x="${x}" y="${y}" width="${s}" height="${s}" rx="1" fill="url(#s)" />
      <rect class="shade-lit" x="${x}" y="${y}" width="${s}" height="${s}" rx="1" style="fill: ${C[c]}" opacity="0.85" />`)}`),
  // Lines Squared: svítící lišty do čtverců.
  def("nanoleaf-lines-squared", "Lines Squared", "mdi:square-outline", () => {
    const d = "M6 8 H24 V26 H6 Z M24 26 H42 V44 H24 Z M24 8 H42 V26";
    return svg`
      ${gradient("ls")}
      <path class="halo" d="${d}" fill="none" style="stroke: var(--_on)" stroke-width="6" stroke-linejoin="round" opacity="0.25" />
      <path d="${d}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="2.4" stroke-linejoin="round" />
      <path class="shade-lit" d="${d}" fill="none" style="stroke: var(--_on)" stroke-width="2.4" stroke-linejoin="round" />
      ${[[6, 8], [24, 8], [42, 8], [6, 26], [24, 26], [42, 26], [24, 44], [42, 44]].map(([x, y]) => svg`<circle cx="${x}" cy="${y}" r="1.8" style="fill: var(--_dark)" />`)}`;
  }),
  // Skylight: modulární stropní čtverce.
  def("nanoleaf-skylight", "Skylight", "mdi:ceiling-light-multiple", () => svg`
    <path class="beam" d="M6 18 H42 L48 47 H0 Z" fill="url(#b)" />
    ${[[5, 6], [17.5, 6], [30, 6]].map(([x, y], i) => svg`
      <rect x="${x}" y="${y}" width="12" height="12" rx="1" fill="url(#s)" />
      <rect class="shade-lit" x="${x + 1}" y="${y + 1}" width="10" height="10" rx="0.6" style="fill: ${C[i]}" opacity="0.8" />`)}`),

  // ---------- Essentials ----------
  def("nanoleaf-bulb", "Essentials A19 bulb", "mdi:lightbulb", () =>
    bulb("M24 4 A12 12 0 0 1 35 18 L29.5 31 H18.5 L13 18 A12 12 0 0 1 24 4 Z", { cx: 24, cy: 17, r: 22 }, screwBase(31, 11)),
  ),
  def("nanoleaf-gu10", "Essentials GU10", "mdi:spotlight", () => svg`
    <path class="beam" d="M13 26 H35 L44 47 H4 Z" fill="url(#b)" />
    <rect x="20" y="4" width="1.6" height="4" fill="url(#m)" />
    <rect x="26.4" y="4" width="1.6" height="4" fill="url(#m)" />
    <path d="M18 8 H30 L35 26 H13 Z" fill="url(#s)" />
    ${[0, 1, 2].map((i) => svg`<path d="M${15 + i * 9} 26 L${24 - 3 + i * 3} 9" style="stroke: var(--_metal-dark)" stroke-width="0.4" opacity="0.5" />`)}
    <ellipse cx="24" cy="26" rx="11" ry="2.4" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="26" rx="11" ry="2.4" fill="url(#k)" />`),
  def("nanoleaf-lightstrip", "Essentials Lightstrip", "mdi:led-strip-variant", () => svg`
    ${gradient("nl")}
    ${strip("M10 32 C16 14 30 40 44 18", 3.4, "url(#nl)")}
    <rect x="2" y="27" width="9" height="10" rx="2" style="fill: var(--_dark)" />`),
  // 4D: televize s páskem kolem a kamerou nahoře.
  def("nanoleaf-4d", "4D Screen Mirror", "mdi:television-ambient-light", () => svg`
    ${gradient("n4")}
    <rect class="shade-lit" x="2.5" y="6.5" width="43" height="29" rx="3" fill="none" style="stroke: url(#n4)" stroke-width="3" opacity="0.9" />
    <rect x="5" y="9" width="38" height="24" rx="1.6" style="fill: var(--_dark)" />
    <rect x="6.5" y="10.5" width="35" height="21" rx="1" style="fill: var(--vi-color-on-light, #14161c)" opacity="0.7" />
    <rect x="20" y="4" width="8" height="5" rx="1.4" style="fill: var(--_dark)" />
    <circle cx="24" cy="6.5" r="1.2" style="fill: var(--_metal-dark)" />
    <rect x="15" y="38" width="18" height="2" rx="1" fill="url(#m)" />`),
  def("nanoleaf-string-lights", "Smart Holiday String Lights", "mdi:string-lights", () => {
    const pts = [6, 13, 20, 27, 34, 41].map((x, i) => [x, 12 + Math.sin(i * 1.1) * 4 + i * 0.5] as const);
    return svg`
      <path d="M2 10 Q12 22 24 14 T46 14" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" />
      ${pts.map(([x, y], i) => svg`
        <circle class="halo" cx="${x}" cy="${y + 4}" r="5" fill="url(#h)" />
        <ellipse cx="${x}" cy="${y + 4}" rx="2" ry="3" fill="url(#g)" />
        <ellipse class="shade-lit" cx="${x}" cy="${y + 4}" rx="2" ry="3" style="fill: ${C[i % 3]}" />`)}`;
  }),
  def("nanoleaf-downlight", "Smart Downlight", "mdi:light-recessed", () => svg`
    <path class="beam" d="M12 18 H36 L46 47 H2 Z" fill="url(#b)" />
    <ellipse cx="24" cy="16" rx="17" ry="6.5" fill="url(#s)" />
    <ellipse cx="24" cy="16.4" rx="13" ry="4.8" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="16.4" rx="13" ry="4.8" fill="url(#k)" />`),
  // Stojací lampa: tenký oblouk s přechodem barev na kulaté podstavě.
  def("nanoleaf-floor-lamp", "Smart Floor Lamp", "mdi:floor-lamp", () => svg`
    ${gradient("nf", true)}
    <ellipse class="halo" cx="24" cy="22" rx="14" ry="24" fill="url(#h)" />
    <ellipse cx="24" cy="43" rx="8" ry="2.2" style="fill: var(--_dark)" />
    <path d="M24 43 V8 Q24 4 28 4" fill="none" style="stroke: var(--_dark)" stroke-width="4" stroke-linecap="round" />
    <path class="shade-lit" d="M24 40 V8 Q24 4.5 27.5 4.5" fill="none" style="stroke: url(#nf)" stroke-width="2.4" stroke-linecap="round" />`),
  // Pegboard: děrovaná deska na stůl se světelným okrajem.
  def("nanoleaf-pegboard", "Pegboard Desk Dock", "mdi:dots-grid", () => {
    const holes = [];
    for (let y = 10; y < 34; y += 4) for (let x = 10; x < 39; x += 4) holes.push(svg`<circle cx="${x}" cy="${y}" r="0.9" style="fill: var(--_metal-dark)" />`);
    return svg`
      ${gradient("pg")}
      <rect class="shade-lit" x="4" y="4" width="40" height="34" rx="3" fill="none" style="stroke: url(#pg)" stroke-width="2.4" />
      <rect x="6" y="6" width="36" height="30" rx="2" fill="url(#s)" />
      ${holes}
      <rect x="10" y="38" width="28" height="5" rx="1.5" style="fill: var(--_dark)" />`;
  }),

  // ---------- ovládání ----------
  def("nanoleaf-sense-switch", "Sense+ Smart Light Switch", "mdi:light-switch", () => svg`
    ${shadow(svg`<rect x="12" y="6" width="24" height="36" rx="3" />`)}
    <rect x="12" y="6" width="24" height="36" rx="3" fill="url(#s)" />
    <rect x="15" y="9" width="18" height="30" rx="2" style="fill: var(--_metal-dark)" opacity="0.3" />
    ${[15, 21, 27, 33].map((y) => svg`<rect class="bulb" x="22" y="${y}" width="4" height="1" rx="0.5" style="fill: var(--_on)" />`)}
    ${led(24, 11, 0.6)}`),
  // Remote: dvanáctistěn (kostka s plochami pro scény).
  def("nanoleaf-remote", "Remote (dodecahedron)", "mdi:dice-d12", () => {
    const pent = (cx: number, cy: number, r: number, rot = -90) =>
      Array.from({ length: 5 }, (_, i) => {
        const a = ((rot + i * 72) * Math.PI) / 180;
        return `${i ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
      }).join(" ") + " Z";
    return svg`
      <path d="${pent(24, 25, 19, -90)}" style="fill: var(--_dark)" />
      <path d="${pent(24, 25, 9, 90)}" fill="url(#s)" />
      <path class="shade-lit" d="${pent(24, 25, 9, 90)}" style="fill: var(--_on)" opacity="0.8" />
      ${[0, 1, 2, 3, 4].map((i) => {
        const a = ((90 + i * 72) * Math.PI) / 180;
        const b = ((-90 + i * 72) * Math.PI) / 180;
        return svg`<path d="M${24 + 9 * Math.cos(a)} ${25 + 9 * Math.sin(a)} L${24 + 19 * Math.cos(b + Math.PI / 5)} ${25 + 19 * Math.sin(b + Math.PI / 5)}" style="stroke: var(--_metal-dark)" stroke-width="0.8" />`;
      })}`;
  }),
];
