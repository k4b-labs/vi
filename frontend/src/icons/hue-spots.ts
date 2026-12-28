// Philips Hue podle katalogu z webu (docs/vyzkum/hue-katalog.md), krok 4: bodovky (zápustné,
// přisazené Fugato, Argenta, Runner, nástěnné Struana a Muscari) a venkovní nástěnná Resonate
// a Appear. Kresleno podle fotek výrobků. Přechody m, s, g, k, b, h jsou v catalog.ts.
import { nothing, svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";

const HUE = "Philips Hue";

const body = (dark: boolean) => (dark ? "fill: var(--_dark)" : "fill: url(#s)");

/** Svítící čočka (elipsa): matná vypnutá, rozsvícená zapnutá. */
const lens = (cx: number, cy: number, rx: number, ry: number) => svg`
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#g)" />
  <ellipse class="shade-lit" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#k)" />`;

// ---------- zápustné bodovky (pohled zespodu do stropu) ----------
interface RecessedOpts {
  rim: string; // výplň vnějšího rámečku
  outer: number;
  inner?: { rx: number; fill: string; dy?: number };
  lens: number;
  lensDx?: number; // vyklopená čočka (Milliskin)
  rimEdge?: boolean; // lesklá hrana (Centura)
}

function recessed(o: RecessedOpts): SVGTemplateResult {
  const cy = 17;
  const k = 0.4;
  const lx = 24 + (o.lensDx ?? 0);
  return svg`
    <path class="beam" d="M${lx - o.lens} ${cy} H${lx + o.lens} L${lx + o.lens + 11} 47 H${lx - o.lens - 11} Z" fill="url(#b)" />
    <ellipse cx="24" cy="${cy}" rx="${o.outer}" ry="${o.outer * k}" style="${o.rim}" />
    ${o.rimEdge ? svg`<ellipse cx="24" cy="${cy}" rx="${o.outer - 0.6}" ry="${(o.outer - 0.6) * k}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.9" opacity="0.8" />` : nothing}
    ${o.inner ? svg`<ellipse cx="24" cy="${cy + (o.inner.dy ?? 0)}" rx="${o.inner.rx}" ry="${o.inner.rx * k}" style="${o.inner.fill}" />` : nothing}
    ${lens(lx, cy + 0.4, o.lens, o.lens * k)}`;
}

// ---------- přisazené bodovky ----------
type Style = "fugato" | "argenta" | "runner";

/** Válcová bodovka zavěšená v bodě (x, y), natočená o úhel a; čočka dole. */
function cylinderSpot(x: number, y: number, a: number, w: number, len: number, dark: boolean, ring: boolean): SVGTemplateResult {
  const bottom = y + len;
  return svg`
    <g transform="rotate(${a} ${x} ${y})">
      <path class="beam" d="M${x - w / 2 + 1} ${bottom} H${x + w / 2 - 1} L${x + w / 2 + 6} ${bottom + 22} H${x - w / 2 - 6} Z" fill="url(#b)" />
      <rect x="${x - w / 2}" y="${y}" width="${w}" height="${len}" rx="1.6" style="${body(dark)}" />
      ${ring ? svg`<rect x="${x - w / 2}" y="${bottom - 2.2}" width="${w}" height="2.2" style="fill: var(--_dark)" />` : nothing}
      ${lens(x, bottom, w / 2 - 0.8, 1.1)}
    </g>`;
}

/** Jedna hlava podle řady: Fugato na tyčce, Argenta s kloubem na boku, Runner ve třmenu. */
function head(style: Style, x: number, y: number, a: number, n: number, dark: boolean): SVGTemplateResult {
  const w = n === 1 ? 12 : n === 4 ? 7.5 : 9.5;
  const len = n === 1 ? 21 : n === 4 ? 14 : 17;
  if (style === "fugato") {
    return svg`
      <rect x="${x - 0.8}" y="${y}" width="1.6" height="4" style="${body(dark)}" />
      ${cylinderSpot(x, y + 3.5, a, w, len, dark, false)}
      <circle cx="${x}" cy="${y + 3.6}" r="${n === 1 ? 2.2 : 1.7}" style="${body(dark)}" />`;
  }
  if (style === "argenta") {
    return svg`
      <rect x="${x - 0.9}" y="${y}" width="1.8" height="${len / 2 + 3}" style="${body(dark)}" />
      <g transform="rotate(${a} ${x} ${y + len / 2 + 3})">${cylinderSpot(x, y + 3, 0, w, len, dark, true)}</g>
      <circle cx="${x}" cy="${y + len / 2 + 3}" r="1.3" style="fill: var(--_metal-dark)" />`;
  }
  // runner: třmen do U a válec otočný v jeho středu
  const py = y + 3 + len / 2;
  return svg`
    <rect x="${x - 0.8}" y="${y}" width="1.6" height="3" style="${body(dark)}" />
    <g transform="rotate(${a} ${x} ${py})">${cylinderSpot(x, y + 3.5, 0, w, len, dark, false)}</g>
    <path d="M${x - w / 2 - 1.2} ${py} V${y + 3} H${x + w / 2 + 1.2} V${py}" fill="none" style="stroke: ${dark ? "var(--_dark)" : "var(--_metal-light)"}" stroke-width="1.4" stroke-linejoin="round" />`;
}

const POS: Record<number, number[]> = { 1: [24], 2: [14, 34], 3: [10, 24, 38], 4: [7, 18.5, 29.5, 41] };
const ANG: Record<number, number[]> = { 1: [22], 2: [-18, 18], 3: [-18, 0, 18], 4: [-14, 10, -10, 14] };

/** Bodovka s n hlavami: jedna na kulaté (Fugato) či čtvercové základně, více na liště. */
function spots(style: Style, n: number, dark = false): SVGTemplateResult {
  const xs = POS[n];
  const base =
    n === 1
      ? style === "fugato"
        ? svg`<ellipse cx="24" cy="4" rx="8" ry="2.2" style="${body(dark)}" />`
        : svg`<rect x="18" y="2" width="12" height="4" rx="1" style="${body(dark)}" />`
      : svg`<rect x="${xs[0] - 5}" y="2" width="${xs[n - 1] - xs[0] + 10}" height="3.6" rx="1.4" style="${body(dark)}" />`;
  return svg`${base}${xs.map((x, i) => head(style, x, 5, ANG[n][i], n, dark))}`;
}

// ---------- nástěnná ----------
/** Kužel světla nahoru od y (zrcadlený). */
const beamUp = (x0: number, x1: number, y: number, spread: number) =>
  svg`<g transform="matrix(1 0 0 -1 0 ${2 * y})"><path class="beam" d="M${x0} ${y} H${x1} L${x1 + spread} ${y + y} H${x0 - spread} Z" fill="url(#b)" /></g>`;

const beamDown = (x0: number, x1: number, y: number, spread: number) =>
  svg`<path class="beam" d="M${x0} ${y} H${x1} L${x1 + spread} 48 H${x0 - spread} Z" fill="url(#b)" />`;

/** Svítící štěrbina (horní nebo dolní hrana). */
const slit = (x: number, y: number, w: number) =>
  svg`<rect class="bulb" x="${x}" y="${y}" width="${w}" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />`;

/** Zeď vlevo a držák (boční pohled jako Impress). */
const wall = (y: number, h: number) => svg`
  <rect x="8" y="0" width="1.2" height="48" style="fill: var(--_metal-dark)" opacity="0.6" />
  <rect x="9.2" y="${y}" width="4" height="${h}" rx="1" style="fill: var(--_dark)" />`;

/** Resonate zepředu: černý hranol, světlo nahoru (up) a dolů (down) po zdi; zhasnutá část je tmavá. */
function drawResonate(up: boolean, down: boolean): SVGTemplateResult {
  const off = (x: number, y: number, w: number) =>
    svg`<rect x="${x}" y="${y}" width="${w}" height="1" rx="0.5" style="fill: var(--_metal-dark)" />`;
  return svg`
    ${up ? beamUp(17, 31, 11, 9) : nothing}
    ${down ? svg`<path class="beam p2" d="M17 37 H31 L40 48 H8 Z" fill="url(#b2)" />` : nothing}
    <rect x="16" y="11" width="16" height="26" rx="1.4" style="fill: var(--_dark)" />
    <rect x="16" y="11" width="16" height="26" rx="1.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" />
    <rect x="17" y="12" width="2" height="24" rx="1" style="fill: var(--_metal-dark)" opacity="0.5" />
    ${up ? slit(17, 10.6, 14) : off(17, 10.6, 14)}
    ${down ? svg`<rect class="bulb p2" x="17" y="36.4" width="14" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />` : off(17, 36.4, 14)}`;
}

const def = (id: string, model: string, mdi: string, aliases: string[], draw: () => SVGTemplateResult): IconDef => ({
  id,
  group: "hue",
  brand: HUE,
  model,
  mdi,
  aliases: [...aliases, `phu:${id}`],
  draw,
});

export const HUE_SPOTS: IconDef[] = [
  // ---------- zápustné ----------
  // Centura: černý kroužek s lesklou hranou, čočka zapuštěná uvnitř.
  def("hue-centura", "Centura recessed spotlight", "mdi:light-recessed", ["hue:centura"], () =>
    recessed({ rim: "fill: var(--_dark)", outer: 19, rimEdge: true, inner: { rx: 13, fill: "fill: var(--_metal-dark)", dy: -0.6 }, lens: 8.5 }),
  ),
  // Milliskin: bílý kroužek, uvnitř vyklopená bílá hlava s čočkou.
  def("hue-milliskin", "Milliskin recessed spotlight", "mdi:light-recessed", ["hue:milliskin"], () =>
    recessed({ rim: "fill: url(#s)", outer: 19, inner: { rx: 14, fill: "fill: var(--_metal-dark)" }, lens: 8, lensDx: -2.5 }),
  ),
  // Adore (koupelna): široký lesklý rámeček a malá čočka.
  def("hue-adore-recessed", "Adore bathroom recessed downlight", "mdi:light-recessed", ["hue:adore-recessed"], () =>
    recessed({ rim: "fill: url(#m)", outer: 21, inner: { rx: 11.5, fill: "fill: url(#s)" }, lens: 7.5 }),
  ),
  // Xamento zápustná: široký černý rámeček a větší čočka.
  def("hue-xamento-recessed", "Xamento recessed spotlight", "mdi:light-recessed", ["hue:xamento-recessed"], () =>
    recessed({ rim: "fill: var(--_dark)", outer: 21, lens: 11 }),
  ),

  // ---------- přisazené ----------
  // Fugato: bílé válcové bodovky na krátké tyčce, kulatá základna (1) nebo lišta (2–4, čtyřka černá).
  def("hue-fugato", "Fugato single spotlight", "mdi:spotlight", ["hue:fugato", "hue:fugato-1"], () => spots("fugato", 1)),
  def("hue-fugato-2", "Fugato double spotlight", "mdi:spotlight", ["hue:fugato-2"], () => spots("fugato", 2)),
  def("hue-fugato-3", "Fugato triple spotlight", "mdi:spotlight", ["hue:fugato-3"], () => spots("fugato", 3)),
  def("hue-fugato-4", "Fugato quadruple spotlight", "mdi:spotlight", ["hue:fugato-4"], () => spots("fugato", 4, true)),
  // Argenta: bílý válec s černým kroužkem u čočky, kloub na boku.
  def("hue-argenta", "Argenta single spotlight", "mdi:spotlight", ["hue:argenta", "hue:argenta-1"], () => spots("argenta", 1)),
  def("hue-argenta-2", "Argenta double spotlight", "mdi:spotlight", ["hue:argenta-2"], () => spots("argenta", 2)),
  def("hue-argenta-3", "Argenta triple spotlight", "mdi:spotlight", ["hue:argenta-3"], () => spots("argenta", 3)),
  def("hue-argenta-4", "Argenta quadruple spotlight", "mdi:spotlight", ["hue:argenta-4"], () => spots("argenta", 4)),
  // Runner: válec otočný ve třmenu do U.
  def("hue-runner", "Runner single spotlight", "mdi:spotlight", ["hue:runner", "hue:runner-1"], () => spots("runner", 1)),
  def("hue-runner-2", "Runner double spotlight", "mdi:spotlight", ["hue:runner-2"], () => spots("runner", 2)),
  def("hue-runner-3", "Runner triple spotlight", "mdi:spotlight", ["hue:runner-3"], () => spots("runner", 3)),

  // ---------- nástěnné bodovky ----------
  // Struana: černý válec se zaobleným vrškem na zdi, svítí dolů.
  def("hue-struana", "Struana wall spotlight", "mdi:wall-sconce-round", ["hue:struana"], () => svg`
    ${wall(16, 9)}
    ${beamDown(16, 30, 32, 7)}
    <path d="M14 32 V18 A8 8 0 0 1 30 18 V32 Z" style="fill: var(--_dark)" />
    <rect x="15" y="12" width="2" height="19" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${lens(22, 32, 7, 1.5)}`),
  // Muscari: větší černý válec, svítí dolů.
  def("hue-muscari", "Muscari wall spotlight", "mdi:wall-sconce-round", ["hue:muscari"], () => svg`
    ${wall(15, 10)}
    ${beamDown(16, 34, 35, 7)}
    <rect x="13.5" y="9" width="21" height="26" rx="2.5" style="fill: var(--_dark)" />
    <rect x="15" y="10" width="2.2" height="24" rx="1.1" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${lens(24, 35, 9.5, 1.6)}`),

  // ---------- venkovní nástěnná (zepředu) ----------
  // Resonate: černý hranol, světlo nahoru i dolů po zdi.
  // V HA má Resonate dvě entity (horní a dolní světlo); varianty -upper a -lower svítí jen tou svou
  // částí, celá ikona (obě) se hodí pro skupinu nebo kartu se dvěma entitami.
  def("hue-resonate", "Resonate outdoor wall light", "mdi:wall-sconce-flat", ["hue:resonate", "hue:wall-resonate"], () => drawResonate(true, true)),
  { ...def("hue-resonate-upper", "", "mdi:wall-sconce-flat", ["hue:resonate-upper"], () => drawResonate(true, false)), model: undefined },
  { ...def("hue-resonate-lower", "", "mdi:wall-sconce-flat", ["hue:resonate-lower"], () => drawResonate(false, true)), model: undefined },
  // Resonate Downward: černá kostka, svítí jen dolů.
  def("hue-resonate-down", "Resonate Downward", "mdi:wall-sconce-flat", ["hue:resonate-downward", "hue:resonate-down"], () => svg`
    ${beamDown(15, 33, 33, 10)}
    <rect x="14" y="13" width="20" height="20" rx="1.4" style="fill: var(--_dark)" />
    <rect x="14" y="13" width="20" height="20" rx="1.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" />
    <rect x="15" y="14" width="2" height="18" rx="1" style="fill: var(--_metal-dark)" opacity="0.5" />
    ${slit(15, 32.4, 18)}`),
  // Appear: štíhlý černý válec, úzké světlo nahoru i dolů.
  def("hue-appear", "Appear outdoor wall light", "mdi:wall-sconce-flat", ["hue:appear", "hue:wall-appear"], () => svg`
    ${beamUp(20, 28, 9, 6)}
    ${beamDown(20, 28, 39, 6)}
    <rect x="19" y="9" width="10" height="30" rx="2.5" style="fill: var(--_dark)" />
    <rect x="20" y="10" width="2" height="28" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${slit(20, 8.6, 8)}
    ${slit(20, 38.4, 8)}`),
];
