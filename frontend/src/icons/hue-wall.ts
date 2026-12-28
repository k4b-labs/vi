// Philips Hue podle katalogu z webu (docs/vyzkum/hue-katalog.md), krok 5: nástěnná svítidla
// dovnitř (Scenova, Semeru, Liane, Sana, Dymera) a zbylá venkovní (Lily XL, sloupky, Turaco,
// Daylo, Lucca, Nyro, Welcome, venkovní pásky). Kresleno zepředu podle fotek výrobků.
// Přechody m, s, g, k, b, h jsou v catalog.ts.
import { svg, type SVGTemplateResult } from "lit";
import type { IconDef } from "./catalog";
import { gradient, strip } from "./hue-strips";

const HUE = "Philips Hue";

/** Svítící plocha (difuzor): matná vypnutá, rozsvícená zapnutá. */
const face = (x: number, y: number, w: number, h: number, rx = 0.8) => svg`
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#g)" />
  <rect class="shade-lit" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#k)" />`;

/** Černý kvádr v pohledu zepředu mírně zleva: čelo, levý bok a vršek. */
function box(x: number, y: number, w: number, h: number, d: number): SVGTemplateResult {
  const dy = d * 0.55;
  return svg`
    <polygon points="${x},${y} ${x - d},${y - dy} ${x - d},${y + h - dy} ${x},${y + h}" style="fill: var(--_metal-dark)" />
    <polygon points="${x},${y} ${x - d},${y - dy} ${x + w - d},${y - dy} ${x + w},${y}" style="fill: var(--_metal-dark)" opacity="0.7" />
    <rect x="${x}" y="${y}" width="${w}" height="${h}" style="fill: var(--_dark)" />`;
}

/** Záře na zdi kolem svítidla. */
const wallGlow = (cx: number, cy: number, rx: number, ry: number) =>
  svg`<ellipse class="halo" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#h)" />`;

const beamUp = (x0: number, x1: number, y: number, spread: number) =>
  svg`<g transform="matrix(1 0 0 -1 0 ${2 * y})"><path class="beam" d="M${x0} ${y} H${x1} L${x1 + spread} ${y + y} H${x0 - spread} Z" fill="url(#b)" /></g>`;
const beamDown = (x0: number, x1: number, y: number, spread: number, to = 48) =>
  svg`<path class="beam" d="M${x0} ${y} H${x1} L${x1 + spread} ${to} H${x0 - spread} Z" fill="url(#b)" />`;

const slit = (x: number, y: number, w: number) =>
  svg`<rect class="bulb" x="${x}" y="${y}" width="${w}" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />`;

/** Zem pod venkovním svítidlem. */
const ground = svg`<rect x="0" y="45" width="48" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />`;

/** Scenova (hladký difuzor) a Semeru (žebrovaný difuzor). */
function panelBox(x: number, y: number, w: number, h: number, ribs: boolean): SVGTemplateResult {
  const lines = [];
  if (ribs) for (let ly = y + 2.6; ly < y + h - 1.5; ly += 2) lines.push(svg`<path d="M${x + 1.2} ${ly} H${x + w - 1.2}" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />`);
  return svg`
    ${wallGlow(x + w / 2, y + h / 2, w * 1.2, h * 0.9)}
    ${box(x, y, w, h, 4)}
    ${face(x + 1.2, y + 1.2, w - 2.4, h - 2.4)}
    ${lines}`;
}

/** Sloupek: tělo, svítící okno nahoře a patka. */
function post(top: number, win: [number, number], w = 9, round = false): SVGTemplateResult {
  const x = 24 - w / 2;
  return svg`
    ${ground}
    ${wallGlow(24, win[0] + win[1] / 2, 12, win[1])}
    <rect x="${x}" y="${top}" width="${w}" height="${45 - top}" rx="${round ? w / 2.6 : 1}" style="fill: var(--_dark)" />
    <rect x="${x + 1}" y="${top + 1}" width="1.6" height="${43 - top}" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${face(x + 1.2, win[0], w - 2.4, win[1])}`;
}

/** Vodorovné svítící pruhy (Lucca). */
const bands = (x: number, w: number, ys: number[], h: number) => ys.map((y) => face(x, y, w, h, h / 2));

const def = (id: string, model: string, mdi: string, aliases: string[], draw: () => SVGTemplateResult): IconDef => ({
  id,
  group: "hue",
  brand: HUE,
  model,
  mdi,
  aliases: [...aliases, `phu:${id}`],
  draw,
});

export const HUE_WALL: IconDef[] = [
  // ---------- nástěnná dovnitř ----------
  def("hue-scenova", "Scenova wall light (rectangular)", "mdi:wall-sconce-flat", ["hue:scenova", "hue:scenova-rectangular"], () => panelBox(16, 9, 18, 30, false)),
  def("hue-scenova-square", "Scenova wall light (square)", "mdi:wall-sconce-flat", ["hue:scenova-square"], () => panelBox(14, 13, 22, 22, false)),
  def("hue-semeru", "Semeru wall light (rectangular)", "mdi:wall-sconce-flat", ["hue:semeru", "hue:semeru-rectangular"], () => panelBox(16, 9, 18, 30, true)),
  def("hue-semeru-square", "Semeru wall light (square)", "mdi:wall-sconce-flat", ["hue:semeru-square"], () => panelBox(14, 13, 22, 22, true)),
  // Liane: tenká svislá černá lišta, světlo se rozlévá po zdi nahoru.
  def("hue-liane-wall", "Liane wall light", "mdi:wall-sconce-flat", ["hue:liane-wall"], () => svg`
    ${beamUp(21, 27, 14, 8)}
    ${wallGlow(24, 16, 10, 16)}
    <rect x="21.5" y="12" width="5.5" height="32" rx="1.2" style="fill: var(--_dark)" />
    <rect x="22.4" y="13" width="1.4" height="30" rx="0.7" style="fill: var(--_metal-dark)" opacity="0.7" />
    <rect class="shade-lit" x="20.6" y="12" width="0.9" height="30" rx="0.4" style="fill: var(--_light)" />
    ${slit(22.2, 11.6, 4.1)}`),
  // Sana: černý kruh na zdi, svítí dozadu (zář kolem) i z vnitřní hrany.
  def("hue-sana", "Sana wall light", "mdi:circle-outline", ["hue:sana"], () => svg`
    <circle class="halo" cx="24" cy="21" r="22" fill="url(#h)" />
    <circle cx="24" cy="21" r="14.5" fill="none" style="stroke: var(--_dark)" stroke-width="3.6" />
    <circle class="shade-lit" cx="24" cy="21" r="12.4" fill="none" style="stroke: var(--_light)" stroke-width="1.2" />
    <circle cx="24" cy="21" r="16.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.4" opacity="0.6" />
    <path d="M24 35.5 Q25 41 28 46" fill="none" style="stroke: var(--_dark)" stroke-width="1" />`),
  // Dymera: černý půlválec, světlo nahoru i dolů (dovnitř i ven).
  def("hue-dymera", "Dymera wall light", "mdi:wall-sconce-flat", ["hue:dymera"], () => svg`
    ${beamUp(10, 38, 15, 6)}
    ${beamDown(10, 38, 33, 6)}
    <rect x="8" y="15" width="32" height="18" rx="2.5" style="fill: var(--_dark)" />
    <rect x="8" y="17" width="32" height="2" style="fill: var(--_metal-dark)" opacity="0.5" />
    ${slit(10, 14.6, 28)}
    ${slit(10, 32.4, 28)}`),

  // ---------- venkovní ----------
  // Lily XL: velká bodovka s límcem na zapichovacím hrotu.
  def("hue-lily-xl", "Lily XL outdoor spot light", "mdi:spotlight", ["hue:lily-xl"], () => svg`
    ${ground}
    <path d="M22.4 38 H25.6 L24 45 Z" fill="url(#m)" />
    <rect x="23" y="31" width="2" height="8" fill="url(#m)" />
    <g transform="rotate(30 24 31)">
      <g transform="matrix(1 0 0 -1 0 26)"><path class="beam" d="M17 13 H31 L40 26 H8 Z" fill="url(#b)" /></g>
      <rect x="17" y="14" width="14" height="17" rx="3" style="fill: var(--_dark)" />
      <path d="M15.5 9 H32.5 L31 14.5 H17 Z" style="fill: var(--_dark)" />
      <ellipse cx="24" cy="13.6" rx="6.4" ry="1.6" fill="url(#g)" />
      <ellipse class="bulb" cx="24" cy="13.6" rx="6.4" ry="1.6" style="fill: var(--vi-color-light, #fff)" />
    </g>`),
  // Impress sloupek: hranatý sloupek se svítícím oknem nahoře.
  def("hue-impress-pedestal", "Impress pedestal", "mdi:outdoor-lamp", ["hue:impress-pedestal"], () => post(5, [8, 16])),
  // Turaco: černá lucerna se svítícím panelem (nástěnná i sloupek).
  def("hue-turaco", "Turaco outdoor wall light", "mdi:wall-sconce-flat", ["hue:turaco", "hue:wall-turaco", "hue:turaco-wall"], () => svg`
    ${wallGlow(24, 23, 16, 16)}
    ${box(17, 9, 15, 29, 4)}
    ${face(19, 11.5, 11, 24)}
    <rect x="16" y="8" width="17" height="2" rx="0.6" style="fill: var(--_dark)" />`),
  def("hue-turaco-pedestal", "Turaco outdoor pedestal", "mdi:outdoor-lamp", ["hue:turaco-pedestal"], () => post(7, [10, 11], 10)),
  // Daylo: kulaté nástěnné svítidlo, svítící kruhové čelo v černém rámu.
  def("hue-daylo", "Daylo outdoor wall light", "mdi:wall-sconce-round", ["hue:daylo"], () => svg`
    <circle class="halo" cx="24" cy="24" r="22" fill="url(#h)" />
    <circle cx="22.5" cy="25" r="15" style="fill: var(--_metal-dark)" />
    <circle cx="24" cy="24" r="15" style="fill: var(--_dark)" />
    <circle cx="24" cy="24" r="11" fill="url(#g)" />
    <circle class="shade-lit" cx="24" cy="24" r="11" fill="url(#k)" />`),
  // Lucca: zaoblená černá lucerna s vodorovnými svítícími pruhy (nástěnná i sloupek).
  def("hue-lucca", "Lucca outdoor wall light", "mdi:wall-sconce-flat", ["hue:lucca", "hue:wall-lucca", "hue:lucca-wall"], () => svg`
    ${wallGlow(24, 24, 16, 15)}
    <rect x="14" y="9" width="20" height="29" rx="5" style="fill: var(--_dark)" />
    ${bands(16, 16, [12.5, 18, 23.5, 29], 3.4)}`),
  def("hue-lucca-pedestal", "Lucca outdoor pedestal", "mdi:outdoor-lamp", ["hue:lucca-pedestal"], () => svg`
    ${ground}
    ${wallGlow(24, 13, 12, 10)}
    <rect x="19" y="5" width="10" height="40" rx="3.5" style="fill: var(--_dark)" />
    <rect x="20" y="6" width="1.6" height="38" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${bands(20.2, 7.6, [8, 12, 16], 2.4)}`),
  // Nyro: černé tělo se stříškou, světlo jen dolů po zdi (nástěnná i sloupek).
  def("hue-nyro", "Nyro outdoor wall light", "mdi:wall-sconce-flat", ["hue:nyro", "hue:wall-nyro", "hue:nyro-wall"], () => svg`
    ${beamDown(12, 36, 15, 4, 46)}
    <rect x="15" y="13" width="18" height="24" rx="1" style="fill: color-mix(in srgb, var(--_dark) 85%, var(--_metal-light))" />
    <path d="M10 9 H38 L37 15 H11 Z" style="fill: var(--_dark)" />
    <path d="M10 9 H38" style="stroke: var(--_metal-dark)" stroke-width="0.6" />
    ${face(11.5, 14.4, 25, 1.4, 0.7)}`),
  def("hue-nyro-pedestal", "Nyro outdoor pedestal", "mdi:outdoor-lamp", ["hue:nyro-pedestal"], () => svg`
    ${ground}
    ${beamDown(18, 30, 11, 3, 45)}
    <rect x="20" y="10" width="8" height="35" rx="1" style="fill: var(--_dark)" />
    <path d="M16 6 H32 L31.4 10.5 H16.6 Z" style="fill: var(--_dark)" />
    ${face(17.5, 10, 13, 1.2, 0.6)}`),
  // Welcome: plochý reflektor na kloubovém držáku.
  def("hue-welcome", "Welcome outdoor floodlight", "mdi:light-flood-down", ["hue:welcome", "hue:welcome-floodlight"], () => svg`
    <rect x="21" y="6" width="6" height="5" rx="1" style="fill: var(--_dark)" />
    <rect x="23" y="10" width="2" height="5" style="fill: var(--_dark)" />
    <g transform="rotate(-12 24 20)">
      <path class="beam" d="M12 27 H36 L46 48 H2 Z" fill="url(#b)" />
      <rect x="9" y="14" width="30" height="13" rx="2" style="fill: var(--_dark)" />
      ${face(11, 16, 26, 9, 1)}
    </g>`),

  // ---------- venkovní a základní pásky ----------
  // Flux outdoor: silnější pásek s přechodem barev a napájením.
  def("hue-flux-outdoor", "Flux outdoor strip light", "mdi:led-strip-variant", ["hue:flux-outdoor"], () => svg`
    ${gradient("fo")}
    ${strip("M8 34 C14 18 26 40 32 24 S42 12 44 20", 4.4, "url(#fo)")}
    <rect x="3" y="31" width="7" height="9" rx="2" style="fill: var(--_dark)" />`),
  // Lightstrip Outdoor: silikonová trubice s napájecí krabičkou.
  def("hue-lightstrip-outdoor", "Lightstrip Outdoor", "mdi:led-strip-variant", ["hue:lightstrip-outdoor"], () => svg`
    ${strip("M11 28 C20 16 28 38 44 24", 5)}
    <rect x="2" y="23" width="10" height="10" rx="2" style="fill: var(--_dark)" />
    <circle cx="7" cy="28" r="1.3" style="fill: var(--_metal-dark)" />`),
  // Essential strip: tenký pásek s diodami.
  def("hue-essential-strip", "Essential strip light", "mdi:led-strip", ["hue:essential-strip"], () => svg`
    ${strip("M9 30 C18 14 30 40 45 20", 2.6)}
    <path d="M9 30 C18 14 30 40 45 20" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="0.1 3.4" opacity="0.6" />
    <rect x="2" y="26" width="8" height="8" rx="1.6" fill="url(#m)" />`),
  // Essential flex strip: tenký ohebný pásek se souvislým světlem.
  def("hue-essential-flex", "Essential flex strip light", "mdi:led-strip-variant", ["hue:essential-flex-strip"], () => svg`
    ${strip("M9 30 C12 10 24 12 26 24 S38 40 45 18", 2.4)}
    <rect x="2" y="26" width="8" height="8" rx="1.6" fill="url(#m)" />`),
];
