// Obecná světla, dávka 2 (podle fotek uživatele, 21. 11. 2026): designové žárovky s vláknem,
// další lampy, závěsná a bodová světla, LED pásek do S a pod linkou.
// Přechody m, b, s, l, g, h, k jsou v catalog.ts (DEFS); dřevo = var(--_wood) v vi-icon.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { filamentBulb, screwBase, socket, globeGlass } from "./lights";

/** Malá filamentová baňka na šňůře (shluk závěsných žárovek). */
function hangingGlobe(x: number, top: number, r: number) {
  const cy = top + 4 + r - 0.6;
  return svg`
    <circle class="halo" cx="${x}" cy="${cy}" r="${r * 1.8}" fill="url(#h)" />
    ${socket(x, top)}
    <circle cx="${x}" cy="${cy}" r="${r}" fill="url(#g)" opacity="0.45" />
    <g opacity="0.3"><circle class="shade-lit" cx="${x}" cy="${cy}" r="${r}" fill="url(#k)" /></g>
    ${[
      ["var(--_metal-light)", 0.8, false],
      ["var(--_light)", 2, true],
      ["var(--vi-color-light, #fff)", 0.7, true],
    ].map(
      ([color, w, lit]) => svg`<path class="${lit ? "shade-lit" : ""}" d="M${x - 1.6} ${top + 4.4} V${cy} L${x - 0.5} ${cy - 2.2} L${x + 0.5} ${cy} L${x + 1.6} ${cy - 2.2} V${top + 4.4}" fill="none" style="stroke: ${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" />`,
    )}
  `;
}

/** Svíčka na lustru: miska, plamínková žárovka a záře. */
function candle(x: number, y: number) {
  const flame = `M${x} ${y - 7} C${x + 1.9} ${y - 4.5} ${x + 1.9} ${y - 2} ${x} ${y - 1.2} C${x - 1.9} ${y - 2} ${x - 1.9} ${y - 4.5} ${x} ${y - 7} Z`;
  return svg`
    <circle class="halo" cx="${x}" cy="${y - 4}" r="7" fill="url(#h)" />
    <path d="${flame}" fill="url(#g)" />
    <path class="shade-lit" d="${flame}" fill="url(#k)" />
    <ellipse cx="${x}" cy="${y - 0.6}" rx="2.6" ry="0.9" fill="url(#m)" />
  `;
}

const bulbLit = (cx: number, cy: number, rx: number, ry: number) =>
  svg`<ellipse class="bulb" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" style="fill: var(--vi-color-light, #fff)" />`;

export const LIGHTS_MORE: IconDef[] = [
  // ---------- designové žárovky s vláknem ----------
  {
    id: "bulb-edison",
    group: "lights",
    mdi: "mdi:lightbulb",
    aliases: ["mdi:lightbulb-cfl", "mdi:lightbulb-cfl-spiral"],
    draw: () =>
      filamentBulb(
        "M19 5 Q19 3 24 3 Q29 3 29 5 L29.5 26 Q29.5 29 28 31 H20 Q18.5 29 18.5 26 Z",
        "M21.5 30 V8 M24 30 V7 M26.5 30 V8 M21.5 8 L24 7 L26.5 8",
        { cx: 24, cy: 17, r: 19 },
        screwBase(31, 9),
      ),
  },
  {
    id: "bulb-globe",
    group: "lights",
    mdi: "mdi:lightbulb",
    draw: () =>
      filamentBulb(
        globeGlass(14, 4, 29.5, 31, 4.5),
        "M21.5 30 V20 M26.5 30 V20 M21.5 20 L23 15 L24 20 L25 15 L26.5 20",
        { cx: 24, cy: 16, r: 23 },
        screwBase(31, 9),
      ),
  },
  {
    // Baňka (zaoblený válec) se srdíčkovým vláknem.
    id: "bulb-jar",
    group: "lights",
    mdi: "mdi:lightbulb",
    draw: () =>
      filamentBulb(
        "M19.5 4 H28.5 Q30 4 30 5.5 V7.5 Q36 8 36 13 V25 Q36 30 31 30.5 L29 31 H19 L17 30.5 Q12 30 12 25 V13 Q12 8 18 7.5 V5.5 Q18 4 19.5 4 Z",
        "M21 30 V24 M27 30 V24 M21 24 C16.5 15 22.5 12 24 18 C25.5 12 31.5 15 27 24",
        { cx: 24, cy: 18, r: 22 },
        screwBase(31, 10),
      ),
  },
  {
    // Spirálové vlákno (dekorativní „prasátkový ocásek“).
    id: "bulb-spiral",
    group: "lights",
    mdi: "mdi:lightbulb",
    draw: () =>
      filamentBulb(
        "M24 4 A12 12 0 0 1 33.5 23.3 Q30 26.5 29.5 31 H18.5 Q18 26.5 14.5 23.3 A12 12 0 0 1 24 4 Z",
        "M24 30 V26 C19 26 19 22 24 22 C29 22 29 18 24 18 C19 18 19 14 24 14 C29 14 29 10 24 10",
        { cx: 24, cy: 16, r: 21 },
        screwBase(31, 11),
      ),
  },
  {
    id: "bulb-candle-filament",
    group: "lights",
    mdi: "mdi:lightbulb",
    draw: () =>
      filamentBulb(
        "M24 4 C27 9 31 14 31 21 C31 26 28 29 27.5 31 H20.5 C20 29 17 26 17 21 C17 14 21 9 24 4 Z",
        "M22 30 V18 M26 30 V18 M22 18 L24 12.5 L26 18",
        { cx: 24, cy: 20, r: 18 },
        screwBase(31, 8),
      ),
  },
  {
    // Trubice T30: dlouhé úzké sklo s rovným vláknem.
    id: "bulb-tube",
    group: "lights",
    mdi: "mdi:lightbulb",
    draw: () =>
      filamentBulb(
        "M21 4 Q24 2 27 4 V29 Q27 31 25.5 31 H22.5 Q21 31 21 29 Z",
        "M23 30 V5.5 M25 30 V5.5 M23 5.5 H25",
        { cx: 24, cy: 17, r: 17 },
        screwBase(31, 7),
      ),
  },

  // ---------- stolní lampy ----------
  {
    // Válcové stínidlo na tenké noze s kulatou podstavou.
    id: "lamp-drum",
    group: "lights",
    mdi: "mdi:lamp",
    draw: () => svg`
      <path class="beam" d="M13 17 H35 L44 47 H4 Z" fill="url(#b)" />
      <rect x="23.3" y="17" width="1.4" height="22" fill="url(#m)" />
      <rect x="22.4" y="16.5" width="3.2" height="2.4" rx="0.8" fill="url(#m)" />
      <ellipse cx="24" cy="40.8" rx="9" ry="2.2" fill="url(#m)" />
      <ellipse cx="24" cy="40" rx="8" ry="1.3" style="fill: var(--_metal-light)" opacity="0.5" />
      <path d="M13 4 Q24 2.6 35 4 V17 Q24 18.6 13 17 Z" fill="url(#s)" />
      <path class="shade-lit" d="M13 4 Q24 2.6 35 4 V17 Q24 18.6 13 17 Z" fill="url(#l)" />
      ${bulbLit(24, 17.4, 11, 1.4)}
    `,
  },
  {
    // Lampa s kloubovým ramenem a válcovou hlavou (stůl, čtení).
    id: "lamp-arm",
    group: "lights",
    mdi: "mdi:desk-lamp",
    aliases: ["hue:desk-lamp", "mdi:desk-lamp-on"],
    draw: () => svg`
      <ellipse cx="33" cy="42.5" rx="10" ry="2.6" fill="url(#m)" />
      <path d="M35 41 L39 25 L16.5 12.2" fill="none" style="stroke: var(--_metal-light)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="39" cy="25" r="2" fill="url(#m)" />
      <circle cx="35" cy="41" r="1.8" fill="url(#m)" />
      <g transform="rotate(-12 14 13)">
        <path class="beam" d="M9.5 19.5 H18.5 L27 46 H1 Z" fill="url(#b)" />
        <rect x="9" y="6" width="10" height="13.5" rx="2.5" fill="url(#s)" />
        ${bulbLit(14, 19.4, 4.6, 1.2)}
      </g>
    `,
  },
  {
    // Skleněná koule na nízké podstavě.
    id: "lamp-globe",
    group: "lights",
    mdi: "mdi:lamp",
    aliases: ["hue:table-wash"],
    draw: () => svg`
      <circle class="halo" cx="24" cy="20" r="22" fill="url(#h)" />
      <circle cx="24" cy="20" r="13" fill="url(#g)" />
      <circle class="shade-lit" cx="24" cy="20" r="13" fill="url(#k)" />
      <rect x="20.5" y="31" width="7" height="4" style="fill: var(--_metal-dark)" />
      <path d="M17 41 Q17 33 24 33 Q31 33 31 41 Z" fill="url(#m)" />
      <ellipse cx="24" cy="41" rx="9" ry="2" fill="url(#m)" />
    `,
  },
  {
    // Houbová lampa: kupolovité stínidlo a kónická noha.
    id: "lamp-mushroom",
    group: "lights",
    mdi: "mdi:lamp",
    draw: () => svg`
      <path class="beam" d="M10 21 H38 L46 47 H2 Z" fill="url(#b)" />
      <path d="M21.5 21 H26.5 L28.5 40 H19.5 Z" fill="url(#s)" />
      <ellipse cx="24" cy="41" rx="10" ry="2.2" fill="url(#s)" />
      <path d="M10 21 Q10 8 24 8 Q38 8 38 21 Z" fill="url(#s)" />
      <path class="shade-lit" d="M10 21 Q10 8 24 8 Q38 8 38 21 Z" fill="url(#l)" />
      ${bulbLit(24, 21.2, 13.6, 1.6)}
    `,
  },

  // ---------- stojací lampy ----------
  {
    // Trojnožka ze dřeva s velkým válcovým stínidlem.
    id: "floor-tripod",
    group: "lights",
    mdi: "mdi:floor-lamp",
    aliases: ["mdi:floor-lamp-torchiere-variant"],
    draw: () => svg`
      <path class="beam" d="M10 15 H38 L46 46 H2 Z" fill="url(#b)" />
      <path d="M23.2 17 H24.8 V44 H23.2 Z" style="fill: var(--_wood)" opacity="0.7" />
      <path d="M22.2 17 H24.4 L13.4 45 H11.2 Z" style="fill: var(--_wood)" />
      <path d="M23.6 17 H25.8 L36.8 45 H34.6 Z" style="fill: var(--_wood)" />
      <rect x="20" y="15.5" width="8" height="2.2" rx="0.6" style="fill: var(--_wood)" />
      <path d="M10 3 Q24 1.6 38 3 V15 Q24 16.6 10 15 Z" fill="url(#s)" />
      <path class="shade-lit" d="M10 3 Q24 1.6 38 3 V15 Q24 16.6 10 15 Z" fill="url(#l)" />
      ${bulbLit(24, 15.4, 13.5, 1.5)}
    `,
  },
  {
    // Oblouková lampa: těžká podstava, oblouk a kupole nad místem.
    id: "floor-arc",
    group: "lights",
    mdi: "mdi:floor-lamp",
    draw: () => svg`
      <path class="beam" d="M27 13 H41 L47 46 H21 Z" fill="url(#b)" />
      <rect x="4" y="40" width="11" height="5" rx="1.5" fill="url(#m)" />
      <path d="M9.5 40 V30 Q9.5 3 30 3 H34" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.8" stroke-linecap="round" />
      <rect x="32.8" y="2" width="2.4" height="6" rx="0.6" fill="url(#m)" />
      <path d="M27 13 Q27 6 34 6 Q41 6 41 13 Z" fill="url(#s)" />
      <path class="shade-lit" d="M27 13 Q27 6 34 6 Q41 6 41 13 Z" fill="url(#l)" />
      ${bulbLit(34, 13.1, 7, 1.2)}
    `,
  },
  {
    // Lampa svítící nahoru (miska nahoře rozlévá světlo ke stropu).
    id: "floor-uplight",
    group: "lights",
    mdi: "mdi:floor-lamp-torchiere",
    aliases: ["mdi:floor-lamp-torchiere", "mdi:floor-lamp-torchiere-outline"],
    draw: () => svg`
      <ellipse class="halo" cx="24" cy="4" rx="22" ry="8" fill="url(#h)" />
      <rect x="23.2" y="11" width="1.6" height="32" fill="url(#m)" />
      <ellipse cx="24" cy="44" rx="8" ry="2" fill="url(#m)" />
      <path d="M13 6 H35 Q33 12.5 24 12.5 Q15 12.5 13 6 Z" fill="url(#s)" />
      <path class="shade-lit" d="M13 6 H35 Q33 12.5 24 12.5 Q15 12.5 13 6 Z" fill="url(#l)" />
      ${bulbLit(24, 6, 11, 1.3)}
    `,
  },

  // ---------- závěsná světla ----------
  {
    // Lineární závěsné světlo (dřevěná lišta na dvou lankách, svítí dolů).
    id: "pendant-linear",
    group: "lights",
    mdi: "mdi:ceiling-light",
    aliases: ["hue:pendant-long", "mdi:light-strip"],
    draw: () => svg`
      <path class="beam" d="M5 24.5 H43 L48 48 H0 Z" fill="url(#b)" />
      <rect x="13.7" y="0" width="0.6" height="20" style="fill: var(--_metal-light)" />
      <rect x="33.7" y="0" width="0.6" height="20" style="fill: var(--_metal-light)" />
      <rect x="3" y="20" width="42" height="4.8" rx="2.4" style="fill: var(--_wood)" />
      <rect x="5" y="23.6" width="38" height="1.2" rx="0.6" style="fill: var(--_metal-dark)" />
      <rect class="bulb" x="5" y="23.6" width="38" height="1.2" rx="0.6" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    id: "pendant-globe",
    group: "lights",
    mdi: "mdi:ceiling-light",
    aliases: ["hue:pendant-round", "mdi:globe-light", "mdi:globe-light-outline"],
    draw: () => svg`
      <circle class="halo" cx="24" cy="26" r="21" fill="url(#h)" />
      <rect x="23.4" y="0" width="1.2" height="13" style="fill: var(--_metal-dark)" />
      <rect x="21.5" y="12" width="5" height="3.4" rx="1" fill="url(#m)" />
      <circle cx="24" cy="26" r="11" fill="url(#g)" />
      <circle class="shade-lit" cx="24" cy="26" r="11" fill="url(#k)" />
    `,
  },
  {
    id: "pendant-bell",
    group: "lights",
    mdi: "mdi:ceiling-light",
    draw: () => svg`
      <path class="beam" d="M10 27 H38 L46 48 H2 Z" fill="url(#b)" />
      <rect x="23.4" y="0" width="1.2" height="10.5" style="fill: var(--_metal-dark)" />
      <path d="M20 10 H28 Q30 10 30.5 14 Q31 22 38 27 Q24 29.5 10 27 Q17 22 17.5 14 Q18 10 20 10 Z" fill="url(#s)" />
      <path class="shade-lit" d="M20 10 H28 Q30 10 30.5 14 Q31 22 38 27 Q24 29.5 10 27 Q17 22 17.5 14 Q18 10 20 10 Z" fill="url(#l)" />
      ${bulbLit(24, 27.3, 13.6, 1.7)}
    `,
  },
  {
    // Lustr: pět svíček na zahnutých ramenech.
    id: "chandelier",
    group: "lights",
    mdi: "mdi:ceiling-light",
    aliases: ["mdi:chandelier"],
    draw: () => {
      const arms: [number, number][] = [
        [7, 21],
        [15.5, 26],
        [24, 28],
        [32.5, 26],
        [41, 21],
      ];
      return svg`
        <rect x="23.4" y="0" width="1.2" height="13" style="fill: var(--_metal-dark)" />
        ${arms.map(([x, y]) => svg`<path d="M24 16 Q${x} ${y + 9} ${x} ${y}" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.2" />`)}
        <circle cx="24" cy="15.5" r="2.6" fill="url(#m)" />
        ${arms.map(([x, y]) => candle(x, y))}
      `;
    },
  },
  {
    // Shluk závěsných filamentových žárovek na šňůrách různé délky.
    id: "pendant-cluster",
    group: "lights",
    mdi: "mdi:string-lights",
    aliases: ["mdi:string-lights", "mdi:string-lights-off"],
    draw: () => svg`${hangingGlobe(12, 9, 6)} ${hangingGlobe(36, 4, 6)} ${hangingGlobe(24, 17, 6.6)}`,
  },

  // ---------- bodová světla ----------
  {
    id: "spot-recessed",
    group: "lights",
    mdi: "mdi:light-recessed",
    aliases: ["hue:recessed-ceiling", "mdi:light-recessed"],
    draw: () => svg`
      <path class="beam" d="M18.4 7 H29.6 L41 47 H7 Z" fill="url(#b)" />
      <rect x="2" y="3.5" width="44" height="2" style="fill: var(--_metal-dark)" opacity="0.6" />
      <ellipse cx="24" cy="6" rx="8.5" ry="2.2" fill="url(#m)" />
      ${bulbLit(24, 6.4, 5.6, 1.3)}
    `,
  },
  {
    id: "spot-surface",
    group: "lights",
    mdi: "mdi:spotlight",
    aliases: ["hue:single-spot"],
    draw: () => svg`
      <path class="beam" d="M17.5 19 H30.5 L41 47 H7 Z" fill="url(#b)" />
      <rect x="17" y="3" width="14" height="16" rx="2" fill="url(#s)" />
      <rect x="2" y="3" width="44" height="2" style="fill: var(--_metal-dark)" opacity="0.6" />
      ${bulbLit(24, 19, 6.5, 1.4)}
    `,
  },
  {
    // Tři bodovky na liště, krajní natočené do stran.
    id: "spot-track",
    group: "lights",
    mdi: "mdi:track-light",
    aliases: ["hue:double-spot", "mdi:track-light"],
    draw: () => svg`
      <rect x="3" y="3" width="42" height="3" rx="1.5" fill="url(#m)" />
      ${[10, 24, 38].map((x) => svg`<circle cx="${x}" cy="6.6" r="1.7" fill="url(#m)" />`)}
      ${([
        [10, 18],
        [24, 0],
        [38, -18],
      ] as const).map(
        ([x, a]) => svg`<g transform="rotate(${a} ${x} 7)">
          <path class="beam" d="M${x - 3.6} 20 H${x + 3.6} L${x + 9} 50 H${x - 9} Z" fill="url(#b)" />
          <rect x="${x - 0.8}" y="6" width="1.6" height="4" fill="url(#m)" />
          <rect x="${x - 4}" y="10" width="8" height="10" rx="2" fill="url(#s)" />
          ${bulbLit(x, 20, 3.6, 1)}
        </g>`,
      )}
    `,
  },
  {
    // Venkovní reflektor na držáku.
    id: "floodlight",
    group: "lights",
    mdi: "mdi:light-flood-down",
    aliases: ["mdi:light-flood-down", "mdi:light-flood-up", "mdi:outdoor-lamp"],
    draw: () => svg`
      <g transform="rotate(-10 24 16)">
        <path class="beam" d="M13.5 24.5 H34.5 L45 50 H3 Z" fill="url(#b)" />
        <path d="M14 16 H7 V27" fill="none" style="stroke: var(--_metal-light)" stroke-width="2" />
        <rect x="12" y="8" width="24" height="16.5" rx="2.5" fill="url(#m)" />
        ${[15, 19, 23, 27, 31].map((x) => svg`<rect x="${x}" y="9.5" width="1.4" height="9" rx="0.7" style="fill: var(--_metal-dark)" opacity="0.6" />`)}
        <rect x="13.5" y="22.6" width="21" height="2" rx="1" style="fill: var(--_metal-dark)" />
        <rect class="bulb" x="13.5" y="22.6" width="21" height="2" rx="1" style="fill: var(--vi-color-light, #fff)" />
      </g>
    `,
  },

  // ---------- LED pásky ----------
  {
    // LED pásek složený na tři pruhy (koment O23): široký plochý pásek se zahnutými konci a viditelnými diodami.
    id: "led-strip-s",
    group: "lights",
    mdi: "mdi:led-strip-variant",
    draw: () => {
      // Krajní pruhy s ohybem, prostřední šikmo přes ně, konce ohybů jsou schované pod ním.
      const bands = ["M5 10 H35 A5 5 0 0 1 35 20", "M13 28 A5 5 0 0 0 13 38 H43", "M9.6 28 L38.4 20"];
      const leds = [[10, 10], [17.5, 10], [25, 10], [32.5, 10], [12, 27.3], [20, 25.1], [28, 22.9], [36, 20.7], [15.5, 38], [23, 38], [30.5, 38], [38, 38]];
      const cap = (i: number) => (i === 2 ? "round" : "butt");
      return svg`
        ${bands.map((d) => svg`<path class="halo" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="15" stroke-linecap="round" stroke-opacity="0.16" />`)}
        ${bands.map(
          (d, i) => svg`
            ${i === 2 ? svg`<path d="${d}" fill="none" style="stroke: var(--_dark)" stroke-width="11.4" stroke-linecap="round" />` : ""}
            <path d="${d}" fill="none" style="stroke: var(--_shade)" stroke-width="9" stroke-linecap="${cap(i)}" />
            <path class="shade-lit" d="${d}" fill="none" style="stroke: var(--_light)" stroke-width="9" stroke-linecap="${cap(i)}" />`,
        )}
        ${leds.map(([x, y]) => svg`<circle cx="${x}" cy="${y}" r="1.7" style="fill: var(--_dark)" /><circle class="bulb" cx="${x}" cy="${y}" r="1.7" style="fill: var(--vi-color-light, #fff)" />`)}
      `;
    },
  },
  {
    // LED pásek pod kuchyňskou linkou: skříňka, světlo dolů na pracovní desku.
    id: "led-under-cabinet",
    group: "lights",
    mdi: "mdi:led-strip",
    draw: () => svg`
      <path class="beam" d="M5 19.5 H43 L48 44 H0 Z" fill="url(#b)" />
      <rect x="2" y="3" width="44" height="15" rx="2" fill="url(#s)" />
      <rect x="23.6" y="5" width="0.8" height="11" style="fill: var(--_metal-dark)" opacity="0.6" />
      <rect x="20" y="9" width="2.6" height="1.2" rx="0.6" fill="url(#m)" />
      <rect x="25.4" y="9" width="2.6" height="1.2" rx="0.6" fill="url(#m)" />
      <rect x="5" y="18" width="38" height="1.5" rx="0.75" style="fill: var(--_metal-dark)" />
      <rect class="bulb" x="5" y="18" width="38" height="1.5" rx="0.75" style="fill: var(--vi-color-light, #fff)" />
      <rect x="0" y="44" width="48" height="2.5" rx="1" style="fill: var(--_metal-dark)" />
    `,
  },
];
