// Řada Philips Hue, dávka 3: lampy a svítidla do interiéru. Vlastní kresby podle tvaru výrobků.
// Ikony hue:… se na ně převádějí samy (aliasy; u neznámých názvů modelů jde o odhad, který nevadí).
import { nothing, svg } from "lit";
import type { IconDef } from "./catalog";

const BRAND = "Philips Hue";

const lit = (cx: number, cy: number, rx: number, ry: number) =>
  svg`<ellipse class="bulb" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" style="fill: var(--vi-color-light, #fff)" />`;

/** Svítící čelo (matné sklo, po zapnutí rozsvícené). */
const face = (cx: number, cy: number, rx: number, ry: number) => svg`
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#g)" />
  <ellipse class="shade-lit" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#k)" />`;

/** Stín pod přenosnou lampou. */
const floorShadow = (cy = 42, rx = 13) =>
  svg`<ellipse cx="24" cy="${cy}" rx="${rx}" ry="1.6" style="fill: var(--_metal-dark)" opacity="0.4" />`;

/** Pásek se světlem po celé délce a září kolem (Lightstrip, Festavia). */
const glowPath = (d: string, width: number) => svg`
  <path class="halo" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="${width * 2.6}" stroke-linecap="round" stroke-opacity="0.22" />
  <path d="${d}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="${width}" stroke-linecap="round" />
  <path class="shade-lit" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="${width}" stroke-linecap="round" />`;

/**
 * Hue Ensis (podle fotky výrobku): oválný stropní kryt, dvě lanka, černá hranatá lišta se světelným
 * pruhem nahoře i dole. up/down = které světlo ikona ukazuje (druhý pruh zůstane zhasnutý).
 */
function drawEnsis(up: boolean, down: boolean) {
  const strip = (y: number, h: number, on: boolean, color: string, cls = "") => svg`
    <rect x="3" y="${y}" width="42" height="${h}" rx="${h / 2}" style="fill: var(--_metal-dark)" />
    ${on ? svg`<rect class="bulb ${cls}" x="3" y="${y}" width="42" height="${h}" rx="${h / 2}" style="fill: ${color}" />` : nothing}`;
  return svg`
    ${up ? svg`<g transform="matrix(1 0 0 -1 0 52)"><path class="beam" d="M4 26 H44 L47.5 41 H0.5 Z" fill="url(#b)" /></g>` : nothing}
    ${down ? svg`<path class="beam p2" d="M3 31.5 H45 L48 48 H0 Z" fill="url(#b2)" />` : nothing}
    <rect x="15" y="1.5" width="18" height="4.6" rx="2.3" style="fill: var(--_dark)" />
    <rect x="15" y="1.5" width="18" height="1.4" rx="0.7" style="fill: var(--_metal-dark)" opacity="0.7" />
    <rect x="18.8" y="6" width="0.5" height="20.5" style="fill: var(--_metal-light)" />
    <rect x="28.7" y="6" width="0.5" height="20.5" style="fill: var(--_metal-light)" />
    <rect x="2" y="26" width="44" height="5.6" rx="1.3" style="fill: var(--_dark)" />
    ${strip(25.6, 0.9, up, "var(--_light)")}
    ${strip(30.6, 1.1, down, "var(--vi-icon-light-2, var(--vi-color-light, #fff))", "p2")}
  `;
}

export const HUE_LAMPS: IconDef[] = [
  {
    // Hue Go: přenosná kupole položená na stole, světlo z kulatého čela.
    id: "hue-go",
    group: "hue",
    brand: BRAND,
    model: "Go",
    mdi: "mdi:lamp",
    aliases: ["hue:go", "phu:hue-go"],
    draw: () => svg`
      <circle class="halo" cx="20" cy="22" r="22" fill="url(#h)" />
      ${floorShadow()}
      <g transform="rotate(-28 24 28)">
        <path d="M9 28 A15 15 0 0 0 39 28 Z" fill="url(#s)" />
        ${face(24, 28, 15, 4.2)}
      </g>
    `,
  },
  {
    // Hue Iris: kulaté svítidlo s průsvitným okrajem v kruhovém podstavci, světlo šikmo nahoru.
    id: "hue-iris",
    group: "hue",
    brand: BRAND,
    model: "Iris",
    mdi: "mdi:lamp",
    aliases: ["hue:iris", "phu:hue-iris"],
    draw: () => svg`
      <circle class="halo" cx="21" cy="19" r="22" fill="url(#h)" />
      <ellipse cx="24" cy="41" rx="11" ry="2.6" fill="url(#m)" />
      <g transform="rotate(-18 24 26)">
        <path d="M10 24 Q11 38 24 38 Q37 38 38 24 Z" fill="url(#s)" />
        ${face(24, 24, 14, 3.8)}
        <ellipse cx="24" cy="24" rx="15.4" ry="4.6" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.2" opacity="0.55" />
        <ellipse class="shade-lit" cx="24" cy="24" rx="15.4" ry="4.6" fill="none" style="stroke: var(--_light)" stroke-width="1.2" />
      </g>
    `,
  },
  {
    // Hue Bloom: malý válec položený šikmo, svítí na stěnu.
    id: "hue-bloom",
    group: "hue",
    brand: BRAND,
    model: "Bloom",
    mdi: "mdi:lamp",
    aliases: ["hue:bloom", "phu:hue-bloom"],
    draw: () => svg`
      <circle class="halo" cx="19" cy="17" r="21" fill="url(#h)" />
      ${floorShadow(42, 11)}
      <g transform="rotate(-32 24 30)">
        <rect x="15" y="22" width="18" height="17" rx="5" fill="url(#s)" />
        ${face(24, 22.6, 9, 2.8)}
      </g>
    `,
  },
  {
    // Hue Signe stojací: tenká svislá lišta na kulaté podstavě, světlo se rozlévá po stěně.
    id: "hue-signe-floor",
    group: "hue",
    brand: BRAND,
    model: "Signe Floor",
    mdi: "mdi:floor-lamp",
    aliases: ["hue:signe", "hue:signe-floor", "phu:hue-signe-floor"],
    draw: () => svg`
      <ellipse class="halo" cx="24" cy="22" rx="14" ry="25" fill="url(#h)" />
      <ellipse cx="24" cy="43" rx="7" ry="1.8" fill="url(#m)" />
      <rect x="22.2" y="3" width="3.6" height="39.5" rx="1.8" fill="url(#m)" />
      <rect class="bulb" x="23.2" y="5" width="1.6" height="35" rx="0.8" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    id: "hue-signe-table",
    group: "hue",
    brand: BRAND,
    model: "Signe Table",
    mdi: "mdi:lamp",
    aliases: ["hue:signe-table", "phu:hue-signe-table"],
    draw: () => svg`
      <ellipse class="halo" cx="24" cy="28" rx="12" ry="17" fill="url(#h)" />
      <ellipse cx="24" cy="42" rx="6.5" ry="1.7" fill="url(#m)" />
      <rect x="22.2" y="15" width="3.6" height="27.5" rx="1.8" fill="url(#m)" />
      <rect class="bulb" x="23.2" y="17" width="1.6" height="23" rx="0.8" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    // Hue Play gradient light tube: trubice pod televizí s přechodem barev.
    id: "hue-gradient-tube",
    group: "hue",
    brand: BRAND,
    model: "Play gradient light tube",
    mdi: "mdi:television-ambient-light",
    aliases: ["hue:gradient-tube", "hue:play-gradient-tube", "hue:play-gradient-lightstrip", "phu:hue-gradient-tube", "mdi:television-ambient-light"],
    draw: () => svg`
      <defs>
        <linearGradient id="gt" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style="stop-color: var(--vi-color-accent-1, #35c6ff)" />
          <stop offset="0.5" style="stop-color: var(--_light)" />
          <stop offset="1" style="stop-color: var(--vi-color-accent-3, #ffb43a)" />
        </linearGradient>
      </defs>
      <rect x="21" y="27" width="6" height="7" style="fill: var(--_metal-dark)" />
      <rect x="5" y="4" width="38" height="24" rx="1.8" style="fill: var(--_metal-dark)" />
      <rect x="6.5" y="5.5" width="35" height="21" rx="1" style="fill: var(--vi-color-on-light, #14161c)" opacity="0.7" />
      <ellipse class="halo" cx="24" cy="35" rx="27" ry="10" fill="url(#h)" />
      <rect x="3" y="33" width="42" height="4.2" rx="2.1" fill="url(#s)" />
      <rect class="shade-lit" x="3" y="33" width="42" height="4.2" rx="2.1" fill="url(#gt)" />
    `,
  },
  {
    // Hue Play light bar: černá svislá lišta na nožce; světlo jde dozadu na stěnu (záře za ní
    // a světlý lem po stranách), čelo zůstává tmavé.
    id: "hue-play-bar",
    group: "hue",
    brand: BRAND,
    model: "Play light bar",
    mdi: "mdi:light-flood-up",
    aliases: ["hue:play-bar", "hue:play", "phu:hue-play"],
    draw: () => svg`
      <ellipse class="halo" cx="24" cy="20" rx="22" ry="24" fill="url(#h)" />
      <rect class="shade-lit" x="16.6" y="4.6" width="14.8" height="32.8" rx="3.2" style="fill: var(--_light)" />
      <rect x="17.5" y="5.5" width="13" height="31" rx="2.5" style="fill: var(--_dark)" />
      <rect x="18.5" y="6.5" width="2" height="29" rx="1" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect x="22.5" y="36.5" width="3" height="2.5" style="fill: var(--_dark)" />
      <rect x="16" y="38.5" width="16" height="3" rx="1.5" style="fill: var(--_dark)" />
    `,
  },
  {
    // Hue Lightstrip: napájecí krabička a zvlněný pásek.
    id: "hue-lightstrip",
    group: "hue",
    brand: BRAND,
    model: "Lightstrip Plus",
    mdi: "mdi:led-strip-variant",
    aliases: ["hue:lightstrip", "hue:lightstrip-plus", "phu:hue-lightstrip"],
    draw: () => svg`
      ${glowPath("M10 24 C17 13 23 35 30 24 S41 14 45.5 21", 4)}
      <rect x="2" y="19" width="9" height="10" rx="2" fill="url(#m)" />
      <circle cx="6.5" cy="24" r="1.2" style="fill: var(--_metal-dark)" />
    `,
  },
  {
    // Hue Ensis (podle fotky výrobku): oválný stropní kryt, dvě tenká lanka a dlouhá černá
    // hranatá lišta se světelným pruhem dole i nahoře; svítí dolů na stůl i ke stropu.
    id: "hue-ensis",
    group: "hue",
    brand: BRAND,
    model: "Ensis",
    mdi: "mdi:ceiling-light",
    aliases: ["hue:ensis", "phu:hue-ensis"],
    draw: () => drawEnsis(true, true),
  },
  {
    // Ensis má dvě samostatná světla (nahoru a dolů); v HA jsou to obvykle dvě entity.
    // Každé entitě jde dát ikonu jen s jejím světlem.
    id: "hue-ensis-down",
    group: "hue",
    brand: BRAND,
    mdi: "mdi:ceiling-light",
    aliases: ["hue:ensis-down", "phu:hue-ensis-down"],
    draw: () => drawEnsis(false, true),
  },
  {
    id: "hue-ensis-up",
    group: "hue",
    brand: BRAND,
    mdi: "mdi:ceiling-light",
    aliases: ["hue:ensis-up", "phu:hue-ensis-up"],
    draw: () => drawEnsis(true, false),
  },
  {
    // Hue Being: plochý hranatý stropní panel.
    id: "hue-being",
    group: "hue",
    brand: BRAND,
    model: "Being",
    mdi: "mdi:ceiling-light",
    aliases: ["hue:being", "hue:ceiling-square", "phu:hue-being"],
    draw: () => svg`
      <path class="beam" d="M7 11.5 H41 L47 47 H1 Z" fill="url(#b)" />
      <rect x="18" y="2" width="12" height="2.4" rx="1" fill="url(#m)" />
      <rect x="6" y="4" width="36" height="7.5" rx="2" fill="url(#s)" />
      <rect class="bulb" x="7" y="10.6" width="34" height="1.3" rx="0.6" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    // Hue Centris: stropní lišta se středovým světlem a dvěma natáčecími bodovkami.
    id: "hue-centris",
    group: "hue",
    brand: BRAND,
    model: "Centris",
    mdi: "mdi:ceiling-light-multiple",
    aliases: ["hue:centris", "phu:hue-centris"],
    draw: () => svg`
      <path class="beam" d="M16.5 8.5 H31.5 L37 46 H11 Z" fill="url(#b)" />
      ${([
        [9.5, 22],
        [38.5, -22],
      ] as const).map(
        ([x, a]) => svg`<g transform="rotate(${a} ${x} 7)">
          <path class="beam" d="M${x - 3} 16 H${x + 3} L${x + 8} 48 H${x - 8} Z" fill="url(#b)" />
          <rect x="${x - 3.6}" y="7" width="7.2" height="9" rx="1.6" fill="url(#s)" />
          ${lit(x, 16, 3, 0.9)}
        </g>`,
      )}
      <rect x="4" y="3" width="40" height="4.5" rx="2.2" fill="url(#s)" />
      ${lit(24, 8, 7.5, 1.5)}
    `,
  },
  {
    // Hue Twilight: noční lampa s kulatým diskem, svítí dopředu i za sebe.
    id: "hue-twilight",
    group: "hue",
    brand: BRAND,
    model: "Twilight",
    mdi: "mdi:lamp",
    aliases: ["hue:twilight", "phu:hue-twilight"],
    draw: () => svg`
      <circle class="halo" cx="24" cy="19" r="23" fill="url(#h)" />
      <ellipse cx="24" cy="42" rx="9" ry="2" fill="url(#m)" />
      <rect x="23" y="30" width="2" height="12" fill="url(#m)" />
      <circle cx="24" cy="19" r="12" fill="url(#s)" />
      <circle cx="24" cy="19" r="12" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.4" />
      <circle class="shade-lit" cx="24" cy="19" r="12" fill="none" style="stroke: var(--_light)" stroke-width="2.6" />
      <circle class="shade-lit" cx="24" cy="19" r="7" fill="url(#k)" />
    `,
  },
  {
    // Hue Festavia: světelný řetěz s drobnými diodami (dva oblouky).
    id: "hue-festavia",
    group: "hue",
    brand: BRAND,
    model: "Festavia",
    mdi: "mdi:string-lights",
    aliases: ["hue:festavia", "phu:hue-festavia"],
    draw: () => {
      const a = "M3 9 C13 22 20 4 28 14 S41 22 45 9";
      const b = "M3 29 C13 42 20 24 28 34 S41 42 45 29";
      return svg`
        ${[a, b].map(
          (d) => svg`
            <path class="halo" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="9" stroke-linecap="round" stroke-opacity="0.18" />
            <path d="${d}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1" />
            <path d="${d}" fill="none" style="stroke: var(--_metal-light)" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="0.1 4.6" />
            <path class="bulb" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="0.1 4.6" />`,
        )}
      `;
    },
  },
];
