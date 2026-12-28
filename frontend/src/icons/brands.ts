// Dávka 8: venkovní svítidla Philips Hue a další značky (Nanoleaf, IKEA, Aqara), vlastní kresby
// podle tvarů výrobků. Přechody m, s, g, k, b, h jsou v catalog.ts (DEFS); animace v vi-icon.
import { svg } from "lit";
import type { IconDef } from "./catalog";

const HUE = "Philips Hue";

const led = (cx: number, cy: number, r = 1) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)" />`;

/** Zem (trávník nebo dlažba) pod venkovním svítidlem. */
const ground = (y = 45) => svg`<rect x="0" y="${y}" width="48" height="1.6" rx="0.8" style="fill: var(--_metal-dark)" opacity="0.6" />`;

/** Kužel světla nahoru od y (zrcadlený kužel, roste zdola nahoru). */
const beamUp = (x0: number, x1: number, y: number, spread: number) =>
  svg`<g transform="matrix(1 0 0 -1 0 ${2 * y})"><path class="beam" d="M${x0} ${y} H${x1} L${x1 + spread} ${y + y} H${x0 - spread} Z" fill="url(#b)" /></g>`;

/** Šestiúhelník (Nanoleaf Shapes) se středem cx, cy a poloměrem r. */
const hex = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${i ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ") + " Z";

export const BRANDS: IconDef[] = [
  // ---------- Philips Hue venku ----------
  {
    // Hue Lily: bodovka na zapichovacím hrotu, natočená šikmo nahoru, svítí na stěnu nebo strom.
    id: "hue-lily",
    group: "hue",
    brand: HUE,
    model: "Lily",
    mdi: "mdi:spotlight",
    aliases: ["hue:lily", "hue:floor-spot", "phu:hue-lily"],
    draw: () => svg`
      ${ground()}
      <path d="M22.6 37 H25.4 L24 45 Z" fill="url(#m)" />
      <rect x="23.1" y="31" width="1.8" height="7" fill="url(#m)" />
      <circle cx="24" cy="31" r="1.7" fill="url(#m)" />
      <g transform="rotate(28 24 31)">
        ${beamUp(19.5, 28.5, 16, 7)}
        <rect x="19" y="16" width="10" height="15" rx="2.5" style="fill: var(--_dark)" />
        <ellipse cx="24" cy="16.3" rx="4.6" ry="1.4" fill="url(#g)" />
        <ellipse class="bulb" cx="24" cy="16.3" rx="4.6" ry="1.4" style="fill: var(--vi-color-light, #fff)" />
      </g>
    `,
  },
  {
    // Hue Calla: štíhlý sloupek u cesty, svítí z hlavy nahoře do okolí.
    id: "hue-calla",
    group: "hue",
    brand: HUE,
    model: "Calla",
    mdi: "mdi:outdoor-lamp",
    aliases: ["hue:calla", "hue:bollard", "phu:hue-calla"],
    draw: () => svg`
      ${ground()}
      <g opacity="0.5"><path class="beam" d="M19 16 H29 L42 45 H6 Z" fill="url(#b)" /></g>
      <circle class="halo" cx="24" cy="13" r="12" fill="url(#h)" />
      <rect x="19.5" y="16" width="9" height="29" rx="1.5" style="fill: var(--_dark)" />
      <rect x="19" y="6" width="10" height="2.4" rx="1" style="fill: var(--_dark)" />
      <rect x="19.5" y="8.2" width="9" height="8" fill="url(#g)" />
      <rect class="shade-lit" x="19.5" y="8.2" width="9" height="8" fill="url(#k)" />
    `,
  },
  {
    // Hue Impress: nástěnné svítidlo, štíhlý hranol, svítí nahoru i dolů po zdi.
    id: "hue-impress",
    group: "hue",
    brand: HUE,
    model: "Impress",
    mdi: "mdi:wall-sconce-flat",
    aliases: ["hue:impress", "phu:hue-impress"],
    draw: () => svg`
      <rect x="8" y="0" width="1.2" height="48" style="fill: var(--_metal-dark)" opacity="0.6" />
      ${beamUp(20, 28, 13, 6)}
      <path class="beam" d="M20 35 H28 L34 48 H14 Z" fill="url(#b)" />
      <rect x="9.2" y="21" width="9" height="6" rx="1" style="fill: var(--_dark)" />
      <rect x="18" y="13" width="12" height="22" rx="2" style="fill: var(--_dark)" />
      <rect class="bulb" x="19" y="12.6" width="10" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />
      <rect class="bulb" x="19" y="34.4" width="10" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    // Hue Econic (nástěnná lucerna): válec z matného skla se stříškou na držáku.
    id: "hue-econic",
    group: "hue",
    brand: HUE,
    model: "Econic",
    mdi: "mdi:coach-lamp",
    aliases: ["hue:econic", "hue:wall-lantern", "phu:hue-econic", "mdi:coach-lamp"],
    draw: () => svg`
      <rect x="6" y="14" width="1.2" height="22" style="fill: var(--_metal-dark)" opacity="0.6" />
      <circle class="halo" cx="27" cy="25" r="16" fill="url(#h)" />
      <rect x="7.2" y="21" width="8" height="5" rx="1" style="fill: var(--_dark)" />
      <path d="M17 12 Q27 7 37 12 V14 H17 Z" style="fill: var(--_dark)" />
      <rect x="19" y="14" width="16" height="22" fill="url(#g)" />
      <rect class="shade-lit" x="19" y="14" width="16" height="22" fill="url(#k)" />
      <rect x="18" y="36" width="18" height="3" rx="1" style="fill: var(--_dark)" />
    `,
  },
  {
    // Hue Inara: černá lucerna s čirým sklem a filamentovou žárovkou uvnitř.
    id: "hue-inara",
    group: "hue",
    brand: HUE,
    model: "Inara",
    mdi: "mdi:coach-lamp",
    aliases: ["hue:inara", "hue:wall-inara", "phu:hue-inara"],
    draw: () => svg`
      <rect x="6" y="12" width="1.2" height="26" style="fill: var(--_metal-dark)" opacity="0.6" />
      <circle class="halo" cx="27" cy="25" r="16" fill="url(#h)" />
      <rect x="7.2" y="22" width="8" height="4" rx="1" style="fill: var(--_dark)" />
      <rect x="17" y="10" width="20" height="3" rx="1" style="fill: var(--_dark)" />
      <rect x="18" y="13" width="18" height="24" fill="url(#g)" opacity="0.35" />
      <circle cx="27" cy="24" r="4.4" fill="url(#g)" opacity="0.5" />
      <path class="shade-lit" d="M25.5 28 V23 L27 20.5 L28.5 23 V28" fill="none" style="stroke: var(--_light)" stroke-width="1.4" stroke-linejoin="round" />
      <rect x="18" y="13" width="18" height="24" fill="none" style="stroke: var(--_dark)" stroke-width="1.6" />
      <path d="M27 13 V37" style="stroke: var(--_dark)" stroke-width="0.8" opacity="0.8" />
      <rect x="17" y="37" width="20" height="3" rx="1" style="fill: var(--_dark)" />
    `,
  },
  // Čelní pohled: svítidlo na zdi zepředu, světlo se rozlévá po zdi.
  {
    id: "hue-impress-front",
    group: "hue",
    brand: HUE,
    mdi: "mdi:wall-sconce-flat",
    draw: () => svg`
      ${beamUp(18.5, 29.5, 13, 10)}
      <path class="beam" d="M18.5 35 H29.5 L39.5 48 H8.5 Z" fill="url(#b)" />
      <rect x="18" y="13" width="12" height="22" rx="1.6" style="fill: var(--_dark)" />
      <rect x="18" y="13" width="12" height="22" rx="1.6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" />
      <rect class="bulb" x="19" y="12.6" width="10" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />
      <rect class="bulb" x="19" y="34.4" width="10" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    id: "hue-econic-front",
    group: "hue",
    brand: HUE,
    mdi: "mdi:coach-lamp",
    draw: () => svg`
      <circle class="halo" cx="24" cy="25" r="20" fill="url(#h)" />
      <rect x="20" y="20" width="8" height="10" rx="1" style="fill: var(--_dark)" opacity="0.7" />
      <path d="M14 13 Q24 7 34 13 V15 H14 Z" style="fill: var(--_dark)" />
      <rect x="16" y="15" width="16" height="22" fill="url(#g)" />
      <rect class="shade-lit" x="16" y="15" width="16" height="22" fill="url(#k)" />
      <rect x="15" y="37" width="18" height="3" rx="1" style="fill: var(--_dark)" />
    `,
  },
  {
    id: "hue-inara-front",
    group: "hue",
    brand: HUE,
    mdi: "mdi:coach-lamp",
    draw: () => svg`
      <circle class="halo" cx="24" cy="25" r="20" fill="url(#h)" />
      <rect x="14" y="10" width="20" height="3" rx="1" style="fill: var(--_dark)" />
      <rect x="15" y="13" width="18" height="24" fill="url(#g)" opacity="0.35" />
      <circle cx="24" cy="24" r="4.4" fill="url(#g)" opacity="0.5" />
      <path class="shade-lit" d="M22.5 28 V23 L24 20.5 L25.5 23 V28" fill="none" style="stroke: var(--_light)" stroke-width="1.4" stroke-linejoin="round" />
      <rect x="15" y="13" width="18" height="24" fill="none" style="stroke: var(--_dark)" stroke-width="1.6" />
      <rect x="14" y="37" width="20" height="3" rx="1" style="fill: var(--_dark)" />
    `,
  },
  {
    // Hue Discover: obdélníkový reflektor na noze, svítí šikmo na fasádu.
    id: "hue-discover",
    group: "hue",
    brand: HUE,
    model: "Discover",
    mdi: "mdi:light-flood-up",
    aliases: ["hue:discover", "phu:hue-discover"],
    draw: () => svg`
      ${ground()}
      <rect x="22.8" y="32" width="2.4" height="13" fill="url(#m)" />
      <g transform="rotate(-20 24 30)">
        ${beamUp(13, 35, 20, 8)}
        <rect x="12" y="20" width="24" height="11" rx="2" style="fill: var(--_dark)" />
        <rect class="bulb" x="13.5" y="19.4" width="21" height="1.6" rx="0.8" style="fill: var(--vi-color-light, #fff)" />
      </g>
    `,
  },
  {
    // Hue Amarant: dlouhý lineární reflektor na nožkách u zdi, svítí po zdi nahoru.
    id: "hue-amarant",
    group: "hue",
    brand: HUE,
    model: "Amarant",
    mdi: "mdi:light-flood-up",
    aliases: ["hue:amarant", "phu:hue-amarant"],
    draw: () => svg`
      ${ground()}
      ${beamUp(6, 42, 36, 4)}
      <rect x="8" y="40" width="2" height="5" fill="url(#m)" />
      <rect x="38" y="40" width="2" height="5" fill="url(#m)" />
      <rect x="4" y="36" width="40" height="5" rx="2" style="fill: var(--_dark)" />
      <rect class="bulb" x="6" y="35.5" width="36" height="1.4" rx="0.7" style="fill: var(--vi-color-light, #fff)" />
    `,
  },

  // ---------- Nanoleaf ----------
  {
    // Nanoleaf Shapes: skládané šestiúhelníkové panely, zapnuté svítí barvami palety.
    id: "nanoleaf-shapes",
    group: "brands",
    brand: "Nanoleaf",
    model: "Shapes Hexagons",
    mdi: "mdi:hexagon-multiple",
    aliases: ["mdi:hexagon-multiple", "mdi:hexagon-multiple-outline", "phu:nanoleaf-shapes"],
    draw: () => {
      const cells: [number, number, string][] = [
        [15, 16, "var(--vi-color-accent-1, #35c6ff)"],
        [28.9, 16, "var(--_on)"],
        [21.95, 28, "var(--vi-color-accent-3, #ffb43a)"],
        [35.85, 28, "var(--vi-color-accent-1, #35c6ff)"],
      ];
      return svg`
        ${cells.map(
          ([x, y, c]) => svg`<path d="${hex(x, y, 7.6)}" fill="url(#s)" />
            <path class="shade-lit" d="${hex(x, y, 7.6)}" style="fill: ${c}" opacity="0.85" />
            <path d="${hex(x, y, 7.6)}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" />`,
        )}
      `;
    },
  },
  {
    // Nanoleaf Lines: svítící lišty spojené do šestiúhelníkového vzoru.
    id: "nanoleaf-lines",
    group: "brands",
    brand: "Nanoleaf",
    model: "Lines",
    mdi: "mdi:vector-polyline",
    aliases: ["phu:nanoleaf-lines"],
    draw: () => {
      const d = "M8 30 L16 16 H32 L40 30 L32 44 M16 16 L8 2 M32 16 L40 2 M8 30 H20";
      return svg`
        <path class="halo" d="${d}" fill="none" style="stroke: var(--_on)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0.3" />
        <path d="${d}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        <path class="shade-lit" d="${d}" fill="none" style="stroke: var(--_on)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        ${[
          [16, 16],
          [32, 16],
          [8, 30],
          [40, 30],
        ].map(([x, y]) => svg`<circle cx="${x}" cy="${y}" r="2" style="fill: var(--_dark)" />`)}
      `;
    },
  },
  {
    // Nanoleaf Canvas: čtvercové dotykové panely.
    id: "nanoleaf-canvas",
    group: "brands",
    brand: "Nanoleaf",
    model: "Canvas",
    mdi: "mdi:view-grid",
    aliases: ["phu:nanoleaf-canvas"],
    draw: () => svg`
      ${[
        [6, 14, "var(--vi-color-accent-1, #35c6ff)"],
        [20, 14, "var(--_on)"],
        [20, 28, "var(--vi-color-accent-3, #ffb43a)"],
        [34, 28, "var(--_on)"],
        [20, 0.5, "var(--vi-color-accent-3, #ffb43a)"],
      ].map(
        ([x, y, c]) => svg`<rect x="${x}" y="${y}" width="13.2" height="13.2" rx="1" fill="url(#s)" />
          <rect class="shade-lit" x="${x}" y="${y}" width="13.2" height="13.2" rx="1" style="fill: ${c}" opacity="0.85" />`,
      )}
    `,
  },

  // ---------- IKEA ----------
  {
    // IKEA Symfonisk stolní lampa s reproduktorem: látkový válec a skleněné stínidlo nahoře.
    id: "ikea-symfonisk-lamp",
    group: "brands",
    brand: "IKEA",
    model: "Symfonisk lamp speaker",
    mdi: "mdi:lamp",
    aliases: ["phu:ikea-symfonisk-lamp"],
    draw: () => svg`
      <circle class="halo" cx="24" cy="14" r="15" fill="url(#h)" />
      <path d="M14 18 Q14 5 24 5 Q34 5 34 18 Z" fill="url(#g)" />
      <path class="shade-lit" d="M14 18 Q14 5 24 5 Q34 5 34 18 Z" fill="url(#k)" />
      <rect x="14" y="18" width="20" height="26" rx="3" style="fill: var(--_dark)" />
      <path d="M14 24 H34 M14 30 H34 M14 36 H34" style="stroke: var(--_metal-dark)" stroke-width="0.5" stroke-dasharray="0.4 0.8" />
      <rect x="22" y="40" width="4" height="1.2" rx="0.6" style="fill: var(--_metal-light)" opacity="0.6" />
    `,
  },
  {
    // IKEA Symfonisk reproduktor do police: kvádr potažený látkou.
    id: "ikea-symfonisk-shelf",
    group: "brands",
    brand: "IKEA",
    model: "Symfonisk bookshelf speaker",
    mdi: "mdi:speaker",
    aliases: ["phu:ikea-symfonisk-shelf"],
    draw: () => svg`
      <path class="pulse" d="M5 18 Q2 24 5 30 M43 18 Q46 24 43 30" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="8" y="12" width="32" height="24" rx="2" style="fill: var(--_dark)" />
      ${[15, 18, 21, 24, 27, 30, 33].map((y) => svg`<path d="M9.5 ${y} H38.5" style="stroke: var(--_metal-dark)" stroke-width="0.5" stroke-dasharray="0.4 0.8" />`)}
      <circle cx="36" cy="15" r="0.8" style="fill: var(--_metal-light)" opacity="0.7" />
    `,
  },
  {
    // IKEA Starkvind: čistička vzduchu, zaoblený kvádr s mřížkou nahoře a ovladačem.
    id: "ikea-starkvind",
    group: "brands",
    brand: "IKEA",
    model: "Starkvind",
    mdi: "mdi:air-purifier",
    aliases: ["phu:ikea-starkvind"],
    draw: () => svg`
      <path class="pulse" d="M16 6 Q24 2 32 6" fill="none" style="stroke: var(--_cold)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="11" y="9" width="26" height="35" rx="5" fill="url(#s)" />
      <rect x="13" y="10.5" width="22" height="4" rx="2" style="fill: var(--_dark)" />
      ${[12, 13.5].map((y) => svg`<path d="M15 ${y} H33" style="stroke: var(--_metal-dark)" stroke-width="0.4" />`)}
      <circle cx="31" cy="20" r="2.2" fill="url(#m)" />
      <rect x="13" y="24" width="22" height="18" rx="2" style="fill: var(--_metal-dark)" opacity="0.25" />
      ${led(16, 20, 0.8)}
    `,
  },
  {
    // IKEA Styrbar: ovladač se čtyřmi tlačítky (nahoru, dolů, vlevo, vpravo).
    id: "ikea-styrbar",
    group: "brands",
    brand: "IKEA",
    model: "Styrbar",
    mdi: "mdi:remote",
    aliases: ["phu:ikea-styrbar"],
    draw: () => svg`
      <rect x="14.6" y="4.8" width="20" height="40" rx="5" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect x="14" y="4" width="20" height="40" rx="5" fill="url(#s)" />
      <path d="M14.5 15.5 H33.5 M14.5 32.5 H33.5 M24 15.5 V32.5" fill="none" style="stroke: var(--_ink)" stroke-width="0.8" opacity="0.5" />
      <g opacity="0.55">
        <path d="M22 11 L24 8.6 L26 11 M22 37 L24 39.4 L26 37 M19.5 22 L17.5 24 L19.5 26 M28.5 22 L30.5 24 L28.5 26" fill="none" style="stroke: var(--_ink)" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round" />
      </g>
      ${led(24, 42, 0.6)}
    `,
  },
  {
    // IKEA Rodret: malý čtvercový stmívač se dvěma tlačítky (I a O).
    id: "ikea-rodret",
    group: "brands",
    brand: "IKEA",
    model: "Rodret",
    mdi: "mdi:remote",
    aliases: ["phu:ikea-rodret"],
    draw: () => svg`
      <rect x="8.6" y="8.8" width="32" height="32" rx="4" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect x="8" y="8" width="32" height="32" rx="4" fill="url(#s)" />
      <rect x="13" y="13" width="22" height="22" rx="3" fill="url(#g)" />
      <path d="M13.4 24 H34.6" fill="none" style="stroke: var(--_ink)" stroke-width="0.8" opacity="0.5" />
      <g opacity="0.55">
        <path d="M24 16.5 V20.5" style="stroke: var(--_ink)" stroke-width="0.9" stroke-linecap="round" />
        <circle cx="24" cy="29.5" r="2.2" fill="none" style="stroke: var(--_ink)" stroke-width="0.9" />
      </g>
    `,
  },
  {
    // IKEA Vindstyrka: měřič kvality vzduchu s displejem.
    id: "ikea-vindstyrka",
    group: "brands",
    brand: "IKEA",
    model: "Vindstyrka",
    mdi: "mdi:molecule-co2",
    aliases: ["phu:ikea-vindstyrka"],
    draw: () => svg`
      <path d="M9 40 L12 12 Q12.5 9 15.5 9 H32.5 Q35.5 9 36 12 L39 40 Z" fill="url(#s)" />
      <rect x="15" y="14" width="18" height="12" rx="1.5" style="fill: var(--_dark)" />
      <text x="24" y="22.5" text-anchor="middle" style="fill: var(--_cold); font: 700 6px var(--vi-font-body, sans-serif)">21°</text>
      <rect class="bulb" x="17" y="23.8" width="14" height="1" rx="0.5" style="fill: var(--_on)" />
      ${[30, 33, 36].map((y) => svg`<path d="M14 ${y} H34" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />`)}
    `,
  },

  // ---------- Aqara ----------
  {
    // Aqara Cube T1: kostka (pohled zešikma) s logem; zapnutá = otočena/zatřesena.
    id: "aqara-cube",
    group: "brands",
    brand: "Aqara",
    model: "Cube T1 Pro",
    mdi: "mdi:cube-outline",
    aliases: ["mdi:cube-outline", "mdi:cube", "phu:aqara-cube"],
    draw: () => svg`
      <path class="pulse" d="M6 12 Q4 18 6 24 M42 24 Q44 30 42 36" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <path d="M24 6 L39 13 L24 20 L9 13 Z" fill="url(#g)" />
      <path d="M9 13 L24 20 V40 L9 33 Z" fill="url(#s)" />
      <path d="M39 13 L24 20 V40 L39 33 Z" fill="url(#s)" />
      <path d="M39 13 L24 20 V40 L39 33 Z" style="fill: var(--_metal-dark)" opacity="0.4" />
      <circle cx="24" cy="13" r="2" fill="none" style="stroke: var(--_ink)" stroke-width="0.7" opacity="0.5" />
    `,
  },
  {
    // Aqara Door and Window Sensor P2: dva bílé kvádry (čidlo a magnet).
    id: "aqara-door",
    group: "brands",
    brand: "Aqara",
    model: "Door and Window Sensor P2",
    mdi: "mdi:door-sensor",
    aliases: ["phu:aqara-door"],
    draw: () => svg`
      <rect x="9" y="8" width="13" height="32" rx="3" fill="url(#s)" />
      ${led(15.5, 12, 0.8)}
      <g class="slide" style="--d: 9px">
        <rect x="24" y="14" width="9" height="20" rx="2.5" fill="url(#s)" />
      </g>
    `,
  },
  {
    // Aqara Motion Sensor P1: kulové tělo s kopulí čočky na otočném podstavci.
    id: "aqara-motion",
    group: "brands",
    brand: "Aqara",
    model: "Motion Sensor P1",
    mdi: "mdi:motion-sensor",
    aliases: ["phu:aqara-motion"],
    draw: () => svg`
      <path class="pulse" d="M8 14 Q5 20 8 26 M40 14 Q43 20 40 26" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse d2" d="M4 11 Q0 20 4 29 M44 11 Q48 20 44 29" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="20.5" y="31" width="7" height="6" fill="url(#s)" />
      <path d="M17 44 Q17 36 24 36 Q31 36 31 44 Z" fill="url(#s)" />
      <circle cx="24" cy="21" r="13" fill="url(#s)" />
      <circle cx="24" cy="21" r="6" fill="url(#g)" />
      <circle cx="24" cy="21" r="6" fill="none" style="stroke: var(--_ink)" stroke-width="0.5" opacity="0.4" />
    `,
  },
  {
    // Aqara Temperature and Humidity Sensor: malý čtvercový senzor se zaoblenými rohy.
    id: "aqara-temp",
    group: "brands",
    brand: "Aqara",
    model: "Temperature and Humidity Sensor T1",
    mdi: "mdi:thermometer",
    aliases: ["phu:aqara-temp"],
    draw: () => svg`
      <rect x="10.6" y="10.8" width="27" height="27" rx="7" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect x="10" y="10" width="27" height="27" rx="7" fill="url(#s)" />
      <g opacity="0.5">
        <path d="M18 19 V25.5" style="stroke: var(--_ink)" stroke-width="1.2" stroke-linecap="round" />
        <circle cx="18" cy="27" r="1.8" fill="none" style="stroke: var(--_ink)" stroke-width="1" />
        <path d="M29 18.5 C30.8 21 31.6 22.4 31.6 23.6 A2.6 2.6 0 0 1 26.4 23.6 C26.4 22.4 27.2 21 29 18.5 Z" fill="none" style="stroke: var(--_ink)" stroke-width="0.9" />
      </g>
      ${led(23.5, 32, 0.7)}
    `,
  },
  {
    // Aqara Presence Sensor FP2: zaoblený čtverec s tmavým čelem radaru.
    id: "aqara-fp2",
    group: "brands",
    brand: "Aqara",
    model: "Presence Sensor FP2",
    mdi: "mdi:account-search",
    aliases: ["phu:aqara-fp2"],
    draw: () => svg`
      <path class="pulse" d="M37 16 Q42 24 37 32" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse d2" d="M41 12 Q48 24 41 36" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="8" y="10" width="28" height="28" rx="8" fill="url(#s)" />
      <rect x="12" y="14" width="20" height="20" rx="5" style="fill: var(--_dark)" />
      ${led(22, 30, 0.7)}
    `,
  },
];
