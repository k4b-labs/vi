// Sdílený díl: vystouplý a zapuštěný tvar na desce (knoflíky ovladače, přepínače).
// Podle předloh (22. 11. 2026): ostré hrany, světlo dopadá zleva shora.
//  - vystouplý: horní levá hrana světlá, dole vpravo vrhá jemný stín ven,
//  - zapuštěný: horní levá hrana vrhá jemný stín dovnitř, dolní pravá hrana je světlá,
//    zapuštění má úzký lem a malý rádius do prohlubně.
// Deska může být kruh, zaoblený obdélník, hranatý obdélník nebo pilulka (rx = poloměr rohů).
import { svg, type SVGTemplateResult } from "lit";

export type BevelKind = "raised" | "sunken" | "ring-sunken";
export const BEVEL_KINDS: readonly string[] = ["raised", "sunken", "ring-sunken"];

/** Velikost tvaru vůči desce: zapuštěný má úzký lem, vystouplý širší. */
const RING_OUT = 0.9;
const RING_IN = 0.6;
const SUNKEN = 0.88;
const RAISED = 0.78;

const f = (n: number) => n.toFixed(2);

/** Cesta zaobleného obdélníku (kruh = čtverec s rx = polovina strany). */
export function roundRect(x: number, y: number, w: number, h: number, rx: number): string {
  const r = Math.max(0, Math.min(rx, w / 2, h / 2));
  if (r === 0) return `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
  return (
    `M${f(x + r)} ${f(y)}h${f(w - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${f(h - 2 * r)}` +
    `a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${f(2 * r - w)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}` +
    `v${f(2 * r - h)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}Z`
  );
}

/** Obdélník zmenšený o okraj m na každé straně (rohy se zmenší s ním). */
function inset(b: Box, m: number): Box {
  return { x: b.x + m, y: b.y + m, w: b.w - 2 * m, h: b.h - 2 * m, rx: Math.max(0, b.rx - m) };
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
}
const path = (b: Box) => roundRect(b.x, b.y, b.w, b.h, b.rx);

/** Okraj vnitřního tvaru (lem) pro druh stínování: podíl z menší strany desky. */
const margin = (b: Box, k: number) => ((1 - k) * Math.min(b.w, b.h)) / 2;

/** Poloměr horní plochy kulatého knoflíku (na ní je ryska): vnitřní kruh, u prstence prstenec. */
export const bevelTop = (kind: string, r: number): number =>
  kind.startsWith("ring") ? r * RING_OUT : kind === "sunken" ? r * SUNKEN : r * RAISED;

/** Přechody a filtry jednoho použití (p = předpona id, každé použití v SVG má vlastní). */
function defs(p: string, s: number, clip?: string): SVGTemplateResult {
  const blur = Math.max(0.8, s * 0.05);
  return svg`<defs>
    <linearGradient id="${p}-up" x1="0.15" y1="0.15" x2="0.85" y2="0.85">
      <stop offset="0" class="bv-hi"></stop>
      <stop offset="1" class="bv-lo"></stop>
    </linearGradient>
    <linearGradient id="${p}-down" x1="0.15" y1="0.15" x2="0.85" y2="0.85">
      <stop offset="0" class="bv-lo"></stop>
      <stop offset="1" class="bv-hi"></stop>
    </linearGradient>
    <linearGradient id="${p}-face" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" class="bv-face-1"></stop>
      <stop offset="1" class="bv-face-2"></stop>
    </linearGradient>
    <filter id="${p}-blur" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation=${f(blur)}></feGaussianBlur>
    </filter>
    <filter id="${p}-soft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation=${f(blur * 0.45)}></feGaussianBlur>
    </filter>
    ${clip ? svg`<clipPath id="${p}-clip"><path d=${clip} clip-rule="evenodd"></path></clipPath>` : ""}
  </defs>`;
}

/** Vystouplý tvar bez desky (palec posuvného přepínače, vystouplý knoflík). s = měřítko stínu. */
export function raisedShape(d: string, s: number, p: string): SVGTemplateResult {
  const off = s * 0.06;
  return svg`
    <path class="bv-shadow" d=${d} fill-rule="evenodd" transform="translate(${f(off)} ${f(off)})" filter="url(#${p}-blur)"></path>
    <path class="bv-face" d=${d} fill-rule="evenodd" fill="url(#${p}-face)"></path>
    <path d=${d} fill="none" stroke="url(#${p}-up)" stroke-width=${f(Math.max(0.8, s * 0.028))}></path>`;
}

/**
 * Deska s vystouplým nebo zapuštěným tvarem stejného obrysu (u prstence deska, prstenec
 * a uvnitř zase deska). Vrací i přechody a filtry (předpona p).
 */
export function bevelBox(kind: BevelKind, b: Box, p: string, plate = true, glow = false): SVGTemplateResult {
  const ring = kind.startsWith("ring");
  const raised = kind === "raised";
  const s = Math.min(b.w, b.h) / 2;
  const outer = inset(b, margin(b, ring ? RING_OUT : raised ? RAISED : SUNKEN));
  const inner = ring ? inset(b, margin(b, RING_IN)) : undefined;
  const shape = path(outer) + (inner ? path(inner) : "");
  const edge = Math.max(0.8, s * 0.028);
  const off = s * 0.06;
  // Malý rádius do zapuštění: měkký přechod podél hrany uvnitř prohlubně. Vnější stěna je
  // nahoře vlevo ve stínu (dole vpravo světlá), stěna vnitřní desky prstence naopak.
  const fw = s * 0.07;
  const fillet = (bx: Box, grad: string) =>
    svg`<path class="bv-fillet" d=${path(bx)} fill="none" stroke="url(#${p}-${grad})" stroke-width=${f(fw)} filter="url(#${p}-soft)"></path>`;
  const big = `M${f(b.x - b.w)} ${f(b.y - b.h)}h${f(3 * b.w)}v${f(3 * b.h)}h${f(-3 * b.w)}Z`;
  return svg`
    ${defs(p, s, raised ? undefined : shape)}
    ${plate ? svg`<path class="bv-plate" d=${path(b)} stroke="url(#${p}-up)" stroke-width=${f(edge)}></path>` : ""}
    ${raised
      ? raisedShape(shape, s, p)
      : svg`
        <path class="bv-sunk" d=${shape} fill-rule="evenodd"></path>
        <g clip-path="url(#${p}-clip)">
          ${glow ? svg`<path class="bv-glow" d=${shape} fill-rule="evenodd" filter="url(#${p}-soft)"></path>` : ""}
          ${fillet(inset(outer, fw / 2), "down")}
          ${inner ? fillet(inset(inner, -fw / 2), "up") : ""}
          <path class="bv-inner" d="${big}${shape}" fill-rule="evenodd" transform="translate(${f(off)} ${f(off)})" filter="url(#${p}-blur)"></path>
        </g>
        <path d=${shape} fill="none" stroke="url(#${p}-down)" stroke-width=${f(edge)}></path>`}
  `;
}

/** Kulatá deska (knoflík ovladače). */
export const bevel = (kind: BevelKind, cx: number, cy: number, r: number, p: string): SVGTemplateResult =>
  bevelBox(kind, { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, rx: r }, p);

/** Jen přechody a filtry (pro samostatný vystouplý tvar). */
export const bevelDefs = (p: string, s: number): SVGTemplateResult => defs(p, s);

/** Ikona napájení (střed cx, cy; r = poloměr oblouku). */
export const powerGlyph = (cx: number, cy: number, r: number): SVGTemplateResult => {
  const a = (deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * 0.12 + r * Math.sin((deg * Math.PI) / 180)];
  const [x0, y0] = a(-130);
  const [x1, y1] = a(-50);
  return svg`<g class="sw-glyph" fill="none" stroke-linecap="round" stroke-width=${f(r * 0.26)}>
    <path d="M${f(x0)} ${f(y0)}A${r} ${r} 0 1 0 ${f(x1)} ${f(y1)}"></path>
    <path d="M${cx} ${f(cy - r * 1.05)}V${f(cy + r * 0.05)}"></path>
  </g>`;
};
