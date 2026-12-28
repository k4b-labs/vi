// Philips Hue podle katalogu z webu (docs/vyzkum/hue-katalog.md), krok 3: stropní a závěsná
// svítidla (Devote, Datura, Infuse, Xamento, Enrave, Devere, Still, Aurelle, Surimu, Tento, Amaze,
// Fair, Perifo). Kresleno podle fotek výrobků: pohled zespodu, svítící čelo dole a okraj vzadu.
// Přechody m, s, g, k, b, h jsou v catalog.ts.
import { nothing, svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";

const HUE = "Philips Hue";
type Pt = readonly [number, number];

const bodyFill = (dark: boolean) => (dark ? "fill: var(--_dark)" : "fill: url(#s)");

interface RoundOpts {
  fy: number; // střed svítícího čela
  rx: number;
  ry: number;
  h: number; // výška tělesa
  inset: number; // šířka rámečku kolem čela
  dark?: boolean;
  up?: boolean; // svítí i ke stropu
  disc?: number; // poloměr středového kotouče (Infuse, Xamento)
  metalDisc?: boolean;
  beam?: boolean;
}

/** Obrys válce jedním tvarem: zadní oblouk nahoře, boky, přední oblouk dole (střed x = 24). */
const cylinder = (rx: number, ry: number, ty: number, fy: number) =>
  `M${24 - rx} ${ty} A${rx} ${ry} 0 0 1 ${24 + rx} ${ty} V${fy} A${rx} ${ry} 0 0 1 ${24 - rx} ${fy} Z`;

/** Pás na plášti válce mezi výškami y1 a y2 (svítící plášť Fair). */
const band = (rx: number, ry: number, y1: number, y2: number) =>
  `M${24 - rx} ${y1} A${rx} ${ry} 0 0 0 ${24 + rx} ${y1} V${y2} A${rx} ${ry} 0 0 1 ${24 - rx} ${y2} Z`;

/** Kulaté svítidlo zespodu: válcové těleso a svítící čelo. */
function round(o: RoundOpts): SVGTemplateResult {
  const { fy, rx, ry, h, inset } = o;
  const ty = fy - h;
  const k = ry / rx;
  const edge = o.dark ? svg`<ellipse cx="24" cy="${fy}" rx="${rx}" ry="${ry}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.5" opacity="0.5" />` : nothing;
  return svg`
    ${o.up ? svg`<ellipse class="halo" cx="24" cy="${ty}" rx="${rx + 5}" ry="${ry + 5}" fill="url(#h)" />` : nothing}
    ${o.beam === false ? nothing : svg`<path class="beam" d="M${24 - rx + 2} ${fy} H${24 + rx - 2} L${Math.min(48, 24 + rx + 5)} 47 H${Math.max(0, 24 - rx - 5)} Z" fill="url(#b)" />`}
    <path d="${cylinder(rx, ry, ty, fy)}" style="${bodyFill(!!o.dark)}" />    ${edge}
    <ellipse cx="24" cy="${fy}" rx="${rx - inset}" ry="${(rx - inset) * k}" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="${fy}" rx="${rx - inset}" ry="${(rx - inset) * k}" fill="url(#k)" />
    ${o.disc
      ? svg`<ellipse cx="24" cy="${fy}" rx="${o.disc}" ry="${o.disc * k}" style="${o.metalDisc ? "fill: url(#m)" : "fill: url(#s)"}" />`
      : nothing}`;
}

const pts = (p: readonly Pt[]) => p.map(([x, y]) => `${x},${y}`).join(" ");

/**
 * Hranatý panel zespodu: čelo je čtyřúhelník A (vlevo), B (vpředu), C (vpravo), D (vzadu);
 * těleso tloušťky t je nad ním, rámeček zabírá podíl f z čela.
 */
function panel(face: readonly [Pt, Pt, Pt, Pt], t: number, f: number, dark = false, up = false): SVGTemplateResult {
  const [A, B, C] = face;
  const cx = face.reduce((s, p) => s + p[0], 0) / 4;
  const cy = face.reduce((s, p) => s + p[1], 0) / 4;
  const top = face.map(([x, y]) => [x, y - t] as const);
  const inner = face.map(([x, y]) => [x + (cx - x) * f, y + (cy - y) * f] as const);
  const sides = face.map((p, i) => {
    const q = face[(i + 1) % 4];
    return svg`<polygon points="${pts([p, q, top[(i + 1) % 4], top[i]])}" style="${bodyFill(dark)}" />`;
  });
  return svg`
    ${up ? svg`<ellipse class="halo" cx="${cx}" cy="${cy - t}" rx="26" ry="14" fill="url(#h)" />` : nothing}
    <path class="beam" d="M${A[0]} ${A[1]} L${B[0]} ${B[1]} L${C[0]} ${C[1]} L${Math.min(48, C[0] + 3)} 47 H${Math.max(0, A[0] - 3)} Z" fill="url(#b)" />
    <polygon points="${pts(top)}" style="${bodyFill(dark)}" />
    ${sides}
    <polygon points="${pts(face)}" style="${bodyFill(dark)}" />
    ${dark ? svg`<polygon points="${pts(face)}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.5" opacity="0.5" />` : nothing}
    <polygon points="${pts(inner)}" fill="url(#g)" />
    <polygon class="shade-lit" points="${pts(inner)}" fill="url(#k)" />`;
}

const SQUARE: [Pt, Pt, Pt, Pt] = [[5, 23], [22, 31], [43, 23], [26, 15]];
const RECT: [Pt, Pt, Pt, Pt] = [[3, 27], [13, 33], [45, 19], [35, 13]];

/** Stropní kryt a lanka k závěsnému tělesu. */
const canopy = (cords: string) => svg`
  <rect x="19" y="1.5" width="10" height="2.6" rx="1.3" fill="url(#m)" />
  <path d="${cords}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.6" />`;

/** Lišta Perifo pod stropem (nebo na zdi). */
const rail = svg`<rect x="3" y="2.5" width="42" height="3.6" rx="0.8" style="fill: var(--_dark)" />
  <rect x="3" y="5.4" width="42" height="0.7" style="fill: var(--_metal-dark)" opacity="0.8" />`;

const def = (id: string, model: string, mdi: string, aliases: string[], draw: () => SVGTemplateResult): IconDef => ({
  id,
  group: "hue",
  brand: HUE,
  model,
  mdi,
  aliases: [...aliases, `phu:${id}`],
  draw,
});

export const HUE_CEILING: IconDef[] = [
  // ---------- tenké stropní ----------
  // Devote: velmi tenký kulatý nebo čtvercový panel s úzkým bílým okrajem.
  def("hue-devote", "Devote slim ceiling light (round)", "mdi:ceiling-light", ["hue:devote"], () =>
    round({ fy: 20, rx: 20, ry: 6.5, h: 1.4, inset: 1.2 }),
  ),
  def("hue-devote-square", "Devote slim ceiling light (square)", "mdi:ceiling-light", ["hue:devote-square"], () => panel(SQUARE, 1.4, 0.06)),
  // Datura: tenký čtverec, který svítí i ke stropu (záře kolem).
  def("hue-datura", "Datura ceiling light", "mdi:ceiling-light", ["hue:datura"], () => panel(SQUARE, 2.2, 0.06, false, true)),

  // ---------- válcová stropní ----------
  // Infuse: nízký bílý válec, svítící prstenec kolem bílého středového kotouče, svítí i nahoru.
  def("hue-infuse", "Infuse ceiling lamp", "mdi:ceiling-light", ["hue:infuse", "hue:ceiling-infuse"], () =>
    round({ fy: 21, rx: 18, ry: 6, h: 5, inset: 1, disc: 9, up: true }),
  ),
  // Xamento: menší a vyšší válec do koupelny, kovový středový kotouč.
  def("hue-xamento", "Xamento ceiling lamp", "mdi:ceiling-light", ["hue:xamento", "hue:ceiling-xamento"], () =>
    round({ fy: 22, rx: 15, ry: 5.2, h: 7, inset: 1, disc: 6.5, metalDisc: true, up: true }),
  ),
  // Enrave: černý prstenec kolem bílého čela, svítí dolů i ke stropu.
  def("hue-enrave", "Enrave ceiling lamp", "mdi:ceiling-light", ["hue:enrave"], () =>
    round({ fy: 22, rx: 18, ry: 6, h: 6, inset: 1.4, dark: true, up: true }),
  ),
  // Devere: bílý válec se zaobleným okrajem, světlo dolů i do stran.
  def("hue-devere", "Devere ceiling lamp", "mdi:ceiling-light", ["hue:devere", "hue:ceiling-devere"], () =>
    round({ fy: 23, rx: 16, ry: 5.5, h: 8, inset: 0.8, up: true }),
  ),
  // Fair (strop): bílý válec s matným svítícím pláštěm.
  def("hue-fair-ceiling", "Fair ceiling light", "mdi:ceiling-light", ["hue:fair-ceiling", "hue:ceiling-fair"], () => svg`
    ${round({ fy: 25, rx: 14, ry: 5, h: 11, inset: 1 })}
    <path class="shade-lit" d="${band(14, 5, 16.5, 22.5)}" style="fill: var(--_light)" opacity="0.6" />`),
  // Still: černá mělká mísa, světlo ze středu dolů a z okraje ke stropu.
  def("hue-still", "Still ceiling light", "mdi:ceiling-light", ["hue:still", "hue:ceiling-still"], () => svg`
    <ellipse class="halo" cx="24" cy="13" rx="25" ry="10" fill="url(#h)" />
    <path class="beam" d="M18 23 H30 L38 47 H10 Z" fill="url(#b)" />
    <path d="M4 14 A20 4 0 0 1 44 14 Q41 23 32 23.6 H16 Q7 23 4 14 Z" style="fill: var(--_dark)" />
    <path d="M4 14 A20 4 0 0 0 44 14" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.6" opacity="0.6" />
    <ellipse cx="24" cy="23" rx="9" ry="2.6" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="23" rx="9" ry="2.6" fill="url(#k)" />`),

  // ---------- panely ----------
  // Aurelle: tenký panel s tmavým rámečkem (obdélník, čtverec, kruh).
  def("hue-aurelle", "Aurelle panel (rectangle)", "mdi:ceiling-light", ["hue:aurelle", "hue:aurelle-rectangle", "hue:ceiling-aurelle", "hue:ceiling-aurelle-rect"], () => panel(RECT, 1.6, 0.07, true)),
  def("hue-aurelle-square", "Aurelle panel (square)", "mdi:ceiling-light", ["hue:aurelle-square"], () => panel(SQUARE, 1.6, 0.08, true)),
  def("hue-aurelle-round", "Aurelle panel (round)", "mdi:ceiling-light", ["hue:aurelle-round", "hue:ceiling-aurelle-circle"], () =>
    round({ fy: 20, rx: 19, ry: 6.5, h: 1.8, inset: 1.6, dark: true }),
  ),
  // Surimu: panel se širším bílým rámem, barevný (obdélník, čtverec, kruh).
  def("hue-surimu", "Surimu panel (rectangle)", "mdi:ceiling-light", ["hue:surimu", "hue:surimu-rectangle"], () => panel(RECT, 2.2, 0.14)),
  def("hue-surimu-square", "Surimu panel (square)", "mdi:ceiling-light", ["hue:surimu-square"], () => panel(SQUARE, 2.2, 0.14)),
  def("hue-surimu-round", "Surimu panel (round)", "mdi:ceiling-light", ["hue:surimu-round"], () =>
    round({ fy: 20, rx: 19, ry: 6.5, h: 2.6, inset: 2.6 }),
  ),
  // Tento: panel s vyšším bílým okrajem (kulatý, hranatý).
  def("hue-tento", "Tento ceiling panel (round)", "mdi:ceiling-light", ["hue:tento", "hue:tento-round"], () =>
    round({ fy: 22, rx: 18, ry: 6, h: 4.5, inset: 1.6 }),
  ),
  def("hue-tento-square", "Tento ceiling panel (square)", "mdi:ceiling-light", ["hue:tento-square"], () => panel(SQUARE, 4, 0.08)),

  // ---------- závěsná ----------
  // Enrave pendant: černý prstenec na zkřížených lankách.
  def("hue-enrave-pendant", "Enrave pendant", "mdi:ceiling-light", ["hue:enrave-pendant"], () => svg`
    ${canopy("M22 4 L36 31 M26 4 L12 31")}
    ${round({ fy: 35, rx: 16, ry: 5.2, h: 4.5, inset: 1.3, dark: true })}`),
  // Fair (závěs): černý plochý válec na jednom lanku.
  def("hue-fair", "Fair suspension light", "mdi:ceiling-light", ["hue:fair", "hue:fair-pendant"], () => svg`
    ${canopy("M24 4 V30")}
    ${round({ fy: 35, rx: 15, ry: 5, h: 5, inset: 1.2, dark: true })}`),
  // Amaze: malá bílá mělká mísa na dlouhém lanku.
  def("hue-amaze", "Amaze suspension light", "mdi:ceiling-light", ["hue:amaze"], () => svg`
    ${canopy("M24 4 V32")}
    <path class="beam" d="M16 38 H32 L40 47 H8 Z" fill="url(#b)" />
    <path d="M20 31 H28 L35 37 Q24 39.5 13 37 Z" fill="url(#s)" />
    <ellipse cx="24" cy="37.6" rx="10.5" ry="2" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="37.6" rx="10.5" ry="2" fill="url(#k)" />`),

  // ---------- Perifo (lištový systém) ----------
  // Cylinder spotlight: černá natáčecí bodovka na liště.
  def("hue-perifo-spot", "Perifo cylinder spotlight", "mdi:spotlight", ["hue:perifo-spot", "hue:perifo-spotlight"], () => svg`
    ${rail}
    <rect x="20" y="6" width="8" height="3.5" rx="0.8" style="fill: var(--_dark)" />
    <g transform="rotate(-22 24 12)">
      <path class="beam" d="M18.5 33 H29.5 L36 48 H12 Z" fill="url(#b)" />
      <rect x="17.5" y="12" width="13" height="21" rx="2" style="fill: var(--_dark)" />
      <rect x="18.5" y="13" width="2" height="19" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
      <ellipse cx="24" cy="33" rx="5.5" ry="1.4" fill="url(#g)" />
      <ellipse class="shade-lit" cx="24" cy="33" rx="5.5" ry="1.4" fill="url(#k)" />
    </g>`),
  // Cylinder pendant: bílý štíhlý válec na kabelu z lišty.
  def("hue-perifo-pendant", "Perifo cylinder pendant", "mdi:ceiling-light", ["hue:perifo-pendant"], () => svg`
    ${rail}
    <path class="beam" d="M20 40 H28 L34 48 H14 Z" fill="url(#b)" />
    <rect x="22" y="6" width="4" height="3" style="fill: var(--_dark)" />
    <rect x="23.7" y="9" width="0.6" height="10" style="fill: var(--_metal-light)" />
    <rect x="19.5" y="18" width="9" height="22" rx="1.4" fill="url(#s)" />
    <ellipse cx="24" cy="40" rx="4.5" ry="1.2" fill="url(#g)" />
    <ellipse class="shade-lit" cx="24" cy="40" rx="4.5" ry="1.2" fill="url(#k)" />`),
  // Linear light bar: černá lišta se světelným pruhem dole.
  def("hue-perifo-bar", "Perifo linear light bar", "mdi:light-flood-down", ["hue:perifo-bar", "hue:perifo-light-bar"], () => svg`
    ${rail}
    <path class="beam" d="M5 13 H43 L48 47 H0 Z" fill="url(#b)" />
    <rect x="14" y="6" width="4" height="2.5" style="fill: var(--_dark)" />
    <rect x="30" y="6" width="4" height="2.5" style="fill: var(--_dark)" />
    <rect x="4" y="8.4" width="40" height="5" rx="1" style="fill: var(--_dark)" />
    <rect x="5" y="12" width="38" height="1.3" rx="0.6" style="fill: var(--_metal-dark)" />
    <rect class="bulb" x="5" y="12" width="38" height="1.3" rx="0.6" style="fill: var(--vi-color-light, #fff)" />`),
  // Light tube (compact, large): matná trubice pod lištou, svítí do všech stran.
  def("hue-perifo-tube", "Perifo light tube", "mdi:led-strip", ["hue:perifo-tube", "hue:perifo-light-tube"], () => svg`
    ${rail}
    <ellipse class="halo" cx="24" cy="17" rx="27" ry="14" fill="url(#h)" />
    <rect x="12" y="6" width="3" height="5" style="fill: var(--_dark)" />
    <rect x="33" y="6" width="3" height="5" style="fill: var(--_dark)" />
    <rect x="4" y="11" width="40" height="6" rx="3" fill="url(#s)" />
    <rect class="shade-lit" x="4" y="11" width="40" height="6" rx="3" fill="url(#k)" />`),
];
