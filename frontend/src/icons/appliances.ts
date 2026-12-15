// Spotřebiče a média (dávka 4). Zapnuté: kontrolka a obrazovka v barvě stavu (--_on), teplo
// do oranžova (--_heat); animace: spin (buben), pulse (vlny), steam (pára), move (robot).
// Přechody m, s, g, k, b, h jsou v catalog.ts (DEFS).
import { svg } from "lit";
import type { IconDef } from "./catalog";

/** Kontrolka v barvě stavu (vypnutá jen tmavá tečka). */
const led = (cx: number, cy: number, r = 1.1) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)" />
  <circle class="hub-glow" cx="${cx}" cy="${cy}" r="${r * 2.4}" style="fill: var(--_on)" opacity="0.5" />`;

/** Displej spotřebiče (po zapnutí svítí v barvě stavu). */
const display = (x: number, y: number, w: number, h: number) => svg`
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" style="fill: var(--_metal-dark)" />
  <rect class="bulb" x="${x}" y="${y}" width="${w}" height="${h}" rx="1" style="fill: var(--_on)" />`;

/** Pračka a sušička: tělo, ovládací panel, dvířka s bubnem, který se po zapnutí točí. */
function laundry(dryer: boolean) {
  return svg`
    <rect x="8" y="3" width="32" height="42" rx="4" fill="url(#s)" />
    <rect x="8" y="11.4" width="32" height="1" style="fill: var(--_metal-dark)" opacity="0.6" />
    ${dryer ? display(26, 6, 10, 3) : display(12, 6, 10, 3)}
    <circle cx="${dryer ? 14 : 33}" cy="7.5" r="2.2" fill="url(#m)" />
    <circle cx="24" cy="28" r="11.5" fill="url(#m)" />
    <circle cx="24" cy="28" r="${dryer ? 8 : 8.8}" fill="url(#g)" />
    <g opacity="0.35"><circle class="shade-lit" cx="24" cy="28" r="${dryer ? 8 : 8.8}" style="fill: ${dryer ? "var(--_heat)" : "var(--_on)"}" /></g>
    <g class="spin">
      <circle cx="24" cy="28" r="7.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" />
      ${[0, 120, 240].map((a) => svg`<rect x="23" y="20.8" width="2" height="3" rx="1" style="fill: var(--_metal-dark)" transform="rotate(${a} 24 28)" />`)}
    </g>
    ${dryer ? svg`<rect x="12" y="14" width="24" height="1" rx="0.5" style="fill: var(--_metal-dark)" opacity="0.5" />` : ""}
  `;
}

/** Zvukové vlny po stranách (reproduktor, soundbar). */
const waves = (cx: number, cy: number, inner: number, outer: number, h: number) => svg`
  <path class="pulse" d="M${cx - inner} ${cy - h} Q${cx - inner - 3} ${cy} ${cx - inner} ${cy + h} M${cx + inner} ${cy - h} Q${cx + inner + 3} ${cy} ${cx + inner} ${cy + h}" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />
  <path class="pulse d2" d="M${cx - outer} ${cy - h * 1.5} Q${cx - outer - 4} ${cy} ${cx - outer} ${cy + h * 1.5} M${cx + outer} ${cy - h * 1.5} Q${cx + outer + 4} ${cy} ${cx + outer} ${cy + h * 1.5}" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />`;

/** Pára: tři obláčky stoupající z bodu. */
const steam = (x: number, y: number) => svg`
  ${[-3, 0, 3].map(
    (dx, i) => svg`<path class="steam" d="M${x + dx} ${y} q-1.6 -2.5 0 -5 q1.6 -2.5 0 -5" fill="none" style="stroke: var(--_metal-light); animation-delay: ${i * 0.5}s" stroke-width="1.2" stroke-linecap="round" />`,
  )}`;

/** Boční kartáček robotického vysavače (pět štětin kolem středu; rev = točí se opačně). */
const brush = (x: number, y: number, rev: boolean) => svg`
  <g class="spin ${rev ? "rev" : ""}">
    ${[0, 72, 144, 216, 288].map((a) => svg`<path d="M${x} ${y} l0 -5.5" style="stroke: var(--_metal-light)" stroke-width="0.9" stroke-linecap="round" transform="rotate(${a} ${x} ${y})" />`)}
  </g>`;

/** Robotický vysavač shora, otočený o 180°: boční kartáče dole, věžička lidaru nahoře. */
function robotVacuum(dual: boolean) {
  return svg`
    <g transform="rotate(180 24 24)"><g class="move">
      ${brush(9.5, 14, false)}
      ${dual ? brush(38.5, 14, true) : ""}
      <circle cx="24" cy="26" r="17" fill="url(#s)" />
      <circle cx="24" cy="26" r="12.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.6" />
      <path d="M12 14 A17 17 0 0 1 36 14" fill="none" style="stroke: var(--_metal-dark)" stroke-width="2.4" opacity="0.5" />
      <circle cx="24" cy="18" r="4.2" style="fill: var(--_dark)" />
      ${led(24, 32)}
    </g></g>
  `;
}

/** Automatický kávovar: displej nahoře, výpusť a pod ní šálky (x = středy šálků). */
function coffeeMachine(cups: number[]) {
  const w = cups.length > 1 ? 3.4 : 4.5;
  return svg`
    <rect x="9" y="3" width="30" height="41" rx="4" fill="url(#s)" />
    <rect x="14" y="7" width="20" height="5" rx="1.5" style="fill: var(--_dark)" />
    <rect class="bulb" x="16" y="8.6" width="9" height="1.8" rx="0.9" style="fill: var(--_on)" />
    <circle cx="30" cy="9.5" r="1.3" fill="url(#m)" />
    <rect x="12" y="20" width="24" height="18" rx="2" style="fill: var(--_metal-dark)" opacity="0.5" />
    <rect x="${cups.length > 1 ? 16 : 19}" y="15.5" width="${cups.length > 1 ? 16 : 10}" height="5" rx="1.5" style="fill: var(--_dark)" />
    ${cups.map(
      (x) => svg`
        <rect class="bulb" x="${x - 0.45}" y="20.5" width="0.9" height="${cups.length > 1 ? 11 : 10}" style="fill: var(--_wood)" />
        <path d="M${x - w} ${cups.length > 1 ? 31.5 : 30.5} H${x + w} V34.5 Q${x + w} 37.5 ${x + 1} 37.5 H${x - 1} Q${x - w} 37.5 ${x - w} 34.5 Z" fill="url(#g)" />
        <path d="M${x + w} ${cups.length > 1 ? 32.5 : 31.5} Q${x + w + 2.4} ${cups.length > 1 ? 32.5 : 31.5} ${x + w + 2.4} 34 Q${x + w + 2.4} 35.5 ${x + w} 35.5" fill="none" style="stroke: var(--_metal-light)" stroke-width="1" />`,
    )}
    <rect x="11" y="38" width="26" height="3" rx="1" fill="url(#m)" />
  `;
}

export const APPLIANCES: IconDef[] = [
  // ---------- zásuvky a vypínače ----------
  {
    id: "outlet",
    group: "appliances",
    mdi: "mdi:power-socket-eu",
    aliases: ["mdi:power-socket-eu", "mdi:power-socket", "mdi:power-socket-de", "mdi:power-socket-fr", "mdi:power-socket-uk", "mdi:power-socket-us"],
    draw: () => svg`
      <rect x="7" y="7" width="34" height="34" rx="8" fill="url(#s)" />
      <circle cx="24" cy="24" r="10.5" style="fill: var(--_metal-dark)" opacity="0.35" />
      <circle cx="19.5" cy="24" r="1.9" style="fill: var(--_dark)" />
      <circle cx="28.5" cy="24" r="1.9" style="fill: var(--_dark)" />
      <rect x="23" y="14.5" width="2" height="3.2" rx="0.8" fill="url(#m)" />
      ${led(24, 36.5)}
    `,
  },
  {
    // Chytrá zásuvka: adaptér zastrčený do zásuvky ve zdi (deska vzadu), na čele vlastní zásuvka,
    // nahoře tlačítko se světelným kroužkem; zapnutá vysílá signál (vlny Wi-Fi/Zigbee).
    id: "smart-plug",
    group: "appliances",
    mdi: "mdi:power-plug",
    aliases: ["mdi:power-plug", "mdi:power-plug-outline", "mdi:power-socket-eu-outline", "hue:plug", "phu:hue-smart-plug"],
    draw: () => svg`
      <path class="pulse" d="M34.5 6.5 Q38.5 9 38.5 13.5" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />
      <path class="pulse d2" d="M36 2.5 Q42.5 6 42.5 13.5" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />
      <rect x="5" y="14" width="34" height="32" rx="6" style="fill: var(--_metal-dark)" opacity="0.45" />
      <rect x="9" y="10" width="28" height="31" rx="9" fill="url(#s)" />
      <rect x="9" y="10" width="28" height="31" rx="9" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.6" />
      <circle cx="23" cy="27" r="8.5" style="fill: var(--_metal-dark)" opacity="0.3" />
      <circle cx="19.6" cy="27" r="1.6" style="fill: var(--_dark)" />
      <circle cx="26.4" cy="27" r="1.6" style="fill: var(--_dark)" />
      <rect x="22.2" y="19.6" width="1.6" height="2.4" rx="0.6" fill="url(#m)" />
      <rect x="22.2" y="32" width="1.6" height="2.4" rx="0.6" fill="url(#m)" />
      <rect x="17" y="10.6" width="12" height="3" rx="1.5" fill="url(#g)" />
      <rect class="bulb" x="18" y="11.3" width="10" height="1.6" rx="0.8" style="fill: var(--_on)" />
    `,
  },
  {
    id: "wall-switch",
    group: "appliances",
    mdi: "mdi:light-switch",
    aliases: ["mdi:light-switch", "mdi:light-switch-off", "mdi:toggle-switch", "mdi:toggle-switch-outline", "mdi:toggle-switch-off", "mdi:toggle-switch-off-outline", "mdi:electric-switch"],
    draw: () => svg`
      <rect x="9" y="5" width="30" height="38" rx="7" fill="url(#s)" />
      <rect x="15" y="11" width="18" height="26" rx="3.5" fill="url(#g)" />
      <rect x="15" y="11" width="18" height="26" rx="3.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.6" />
      <rect x="21" y="14" width="6" height="1.4" rx="0.7" style="fill: var(--_metal-dark)" />
      <rect class="bulb" x="21" y="14" width="6" height="1.4" rx="0.7" style="fill: var(--_on)" />
    `,
  },

  // ---------- média ----------
  {
    id: "tv",
    group: "media",
    mdi: "mdi:television",
    aliases: ["mdi:television", "mdi:television-classic", "mdi:television-box", "mdi:television-play", "mdi:youtube-tv"],
    draw: () => svg`
      <defs>
        <linearGradient id="sc" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color: var(--vi-color-accent-1, #35c6ff)" />
          <stop offset="0.55" style="stop-color: var(--_on)" />
          <stop offset="1" style="stop-color: var(--vi-color-accent-3, #ffb43a)" />
        </linearGradient>
      </defs>
      <path d="M17 41 L20.5 36 V33 H27.5 V36 L31 41 Z" fill="url(#m)" />
      <rect x="3" y="7" width="42" height="27" rx="2" style="fill: var(--_dark)" />
      <rect x="5" y="9" width="38" height="23" rx="1" style="fill: var(--_metal-dark)" opacity="0.5" />
      <rect class="shade-lit" x="5" y="9" width="38" height="23" rx="1" fill="url(#sc)" />
    `,
  },
  {
    id: "speaker",
    group: "media",
    mdi: "mdi:speaker",
    aliases: ["mdi:speaker", "mdi:speaker-wireless", "mdi:speaker-play", "mdi:speaker-bluetooth", "mdi:cast-audio", "mdi:audio-video"],
    draw: () => svg`
      ${waves(24, 24, 15, 20, 5)}
      <rect x="13" y="4" width="22" height="40" rx="5" style="fill: var(--_dark)" />
      <circle cx="24" cy="13" r="3.6" style="fill: var(--_metal-dark)" />
      <circle cx="24" cy="30" r="8" style="fill: var(--_metal-dark)" />
      <circle cx="24" cy="30" r="3" fill="url(#m)" />
      ${led(24, 40.5, 0.8)}
    `,
  },
  {
    id: "soundbar",
    group: "media",
    mdi: "mdi:soundbar",
    aliases: ["mdi:soundbar", "mdi:speaker-multiple"],
    draw: () => svg`
      <path class="pulse" d="M14 15 Q24 10 34 15" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />
      <path class="pulse d2" d="M9 10 Q24 3 39 10" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />
      <rect x="2" y="21" width="44" height="10" rx="5" style="fill: var(--_dark)" />
      <path d="M7 26 H41" fill="none" style="stroke: var(--_metal-dark)" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 1.6" />
      ${led(24, 34.5, 0.8)}
    `,
  },

  // ---------- praní a kuchyně ----------
  { id: "washer", group: "appliances", mdi: "mdi:washing-machine", aliases: ["mdi:washing-machine", "mdi:washing-machine-alert", "mdi:washing-machine-off"], draw: () => laundry(false) },
  { id: "dryer", group: "appliances", mdi: "mdi:tumble-dryer", aliases: ["mdi:tumble-dryer", "mdi:tumble-dryer-alert", "mdi:tumble-dryer-off"], draw: () => laundry(true) },
  {
    id: "dishwasher",
    group: "appliances",
    mdi: "mdi:dishwasher",
    aliases: ["mdi:dishwasher", "mdi:dishwasher-alert", "mdi:dishwasher-off"],
    draw: () => svg`
      <rect x="8" y="3" width="32" height="42" rx="3.5" fill="url(#s)" />
      <rect x="8" y="3" width="32" height="7" rx="3.5" style="fill: var(--_metal-dark)" opacity="0.45" />
      ${display(12, 5, 9, 3)}
      <circle cx="33" cy="6.5" r="1.4" fill="url(#m)" />
      <rect x="14" y="13" width="20" height="2" rx="1" fill="url(#m)" />
      ${[[18, 28], [24, 34], [30, 27], [21, 38], [28, 36]].map(
        ([x, y], i) => svg`<circle class="pulse ${i % 2 ? "d2" : ""}" cx="${x}" cy="${y}" r="${1.4 + (i % 3) * 0.5}" fill="none" style="stroke: var(--_on)" stroke-width="1" />`,
      )}
    `,
  },
  {
    id: "fridge",
    group: "appliances",
    mdi: "mdi:fridge",
    aliases: ["mdi:fridge", "mdi:fridge-outline", "mdi:fridge-alert", "mdi:fridge-industrial", "mdi:fridge-variant"],
    draw: () => svg`
      <rect x="11" y="2" width="26" height="44" rx="4" fill="url(#s)" />
      <rect x="11" y="16.5" width="26" height="1" style="fill: var(--_metal-dark)" opacity="0.6" />
      <rect x="31" y="6" width="1.8" height="8" rx="0.9" fill="url(#m)" />
      <rect x="31" y="20.5" width="1.8" height="13" rx="0.9" fill="url(#m)" />
      ${led(15.5, 6)}
    `,
  },
  {
    id: "oven",
    group: "appliances",
    mdi: "mdi:stove",
    aliases: ["mdi:stove", "mdi:toaster-oven", "mdi:oven"],
    draw: () => svg`
      <rect x="5" y="5" width="38" height="38" rx="4" fill="url(#s)" />
      <rect x="5" y="5" width="38" height="8" rx="4" style="fill: var(--_metal-dark)" opacity="0.45" />
      ${[11, 17, 31, 37].map((x) => svg`<circle cx="${x}" cy="9" r="1.8" fill="url(#m)" />`)}
      ${display(21, 7.5, 6, 3)}
      <rect x="10" y="14.5" width="28" height="1.6" rx="0.8" fill="url(#m)" />
      <rect x="10" y="18" width="28" height="19" rx="2" style="fill: var(--_metal-dark)" />
      <g opacity="0.75"><rect class="shade-lit" x="10" y="18" width="28" height="19" rx="2" style="fill: var(--_heat)" /></g>
      <path d="M13 22 H35 M13 33 H35" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" opacity="0.6" />
    `,
  },
  {
    id: "microwave",
    group: "appliances",
    mdi: "mdi:microwave",
    aliases: ["mdi:microwave", "mdi:microwave-off"],
    draw: () => svg`
      <rect x="3" y="9" width="42" height="30" rx="4" fill="url(#s)" />
      <rect x="7" y="13" width="26" height="22" rx="2" style="fill: var(--_metal-dark)" />
      <g opacity="0.7"><rect class="shade-lit" x="7" y="13" width="26" height="22" rx="2" style="fill: var(--_heat)" /></g>
      <ellipse cx="20" cy="30.5" rx="9" ry="2" style="fill: var(--_metal-light)" opacity="0.35" />
      <path d="M16 30 Q16 25.5 20 25.5 Q24 25.5 24 30 Z" style="fill: var(--_metal-light)" opacity="0.55" />
      <ellipse class="orbit" cx="20" cy="30.5" rx="9" ry="2" pathLength="50" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.4" stroke-linecap="round" />
      ${display(36, 14, 6, 3)}
      ${[21, 25, 29].map((y) => svg`<circle cx="37.5" cy="${y}" r="0.9" fill="url(#m)" /><circle cx="40.5" cy="${y}" r="0.9" fill="url(#m)" />`)}
    `,
  },
  {
    id: "cooktop",
    group: "appliances",
    mdi: "mdi:stove",
    draw: () => svg`
      <rect x="3" y="10" width="42" height="28" rx="4" style="fill: var(--_dark)" />
      ${[
        [14, 24, 7],
        [34, 20, 5],
        [34, 31, 4],
      ].map(
        ([x, y, r], i) => svg`
          <circle cx="${x}" cy="${y}" r="${r}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1" />
          ${i === 0 ? svg`<circle class="halo" cx="${x}" cy="${y}" r="${r + 2}" style="fill: var(--_heat)" opacity="0.5" />
            <circle class="shade-lit" cx="${x}" cy="${y}" r="${r}" fill="none" style="stroke: var(--_heat)" stroke-width="1.8" />` : ""}`,
      )}
      ${display(19, 33, 8, 2)}
    `,
  },
  {
    // Digestoř nad varnou deskou s hrncem: zapnutá odsává páru z hrnce nahoru do krytu
    // (pára stoupá a mizí) a svítí jen slabě na desku.
    id: "range-hood",
    group: "appliances",
    mdi: "mdi:fan",
    draw: () => svg`
      <g opacity="0.45"><path class="beam" d="M13 23.5 H35 L38 42 H10 Z" fill="url(#b)" /></g>
      <rect x="19" y="1.5" width="10" height="11" fill="url(#s)" />
      <path d="M6 23 L14 12 H34 L42 23 Z" fill="url(#s)" />
      <rect x="6" y="22" width="36" height="2.2" rx="1.1" style="fill: var(--_metal-dark)" />
      <rect class="bulb" x="14" y="22.6" width="7" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />
      <rect class="bulb" x="27" y="22.6" width="7" height="1" rx="0.5" style="fill: var(--vi-color-light, #fff)" />
      ${[18, 24, 30].map(
        (x, i) => svg`<path class="steam" d="M${x} 34 q-1.8 -2.6 0 -5.2 q1.8 -2.6 0 -5.2" fill="none" style="stroke: var(--_metal-light); animation-delay: ${i * 0.6}s" stroke-width="1.3" stroke-linecap="round" />`,
      )}
      <path d="M15 36 H33 V41.5 Q33 43.5 31 43.5 H17 Q15 43.5 15 41.5 Z" fill="url(#m)" />
      <rect x="13.5" y="35" width="21" height="1.6" rx="0.8" fill="url(#m)" />
      <rect x="2" y="44" width="44" height="2.2" rx="1" style="fill: var(--_dark)" />
    `,
  },
  {
    // Automatický kávovar zepředu: displej, výpusť a pod ní jeden šálek, do kterého teče káva.
    id: "coffee-maker",
    group: "appliances",
    mdi: "mdi:coffee-maker",
    aliases: ["mdi:coffee-maker", "mdi:coffee-maker-outline", "mdi:coffee-maker-check", "mdi:coffee", "mdi:coffee-outline"],
    draw: () => coffeeMachine([24]),
  },
  {
    // Kávovar se dvěma šálky (výpusť do dvou šálků najednou).
    id: "coffee-maker-2",
    group: "appliances",
    mdi: "mdi:coffee-maker",
    draw: () => coffeeMachine([19, 29]),
  },
  {
    // Kuchyňský robot: podstava, sloup s hlavou, metla v míse; zapnutý míchá (značka obíhá mísu).
    id: "kitchen-robot",
    group: "appliances",
    mdi: "mdi:blender",
    aliases: ["mdi:blender", "mdi:blender-outline"],
    draw: () => svg`
      <rect x="29" y="15" width="10" height="28" rx="3.5" fill="url(#s)" />
      <rect x="11.5" y="36" width="10" height="5" fill="url(#m)" />
      <rect x="5" y="40" width="37" height="4" rx="2" fill="url(#s)" />
      <path d="M9 12 Q9 6.5 15 6.5 H36 Q41 6.5 41 11 V16.5 Q41 20 37 20 H13 Q9 20 9 16 Z" fill="url(#s)" />
      <circle cx="34" cy="27" r="1.6" fill="url(#m)" />
      <rect x="14.5" y="20" width="4" height="3.5" rx="1" fill="url(#m)" />
      <path d="M16.5 23 V27 M16.5 27 C12 30 13 37 16.5 37 C20 37 21 30 16.5 27" fill="none" style="stroke: var(--_metal-light)" stroke-width="1" />
      <ellipse cx="16.5" cy="28" rx="10.5" ry="2.2" fill="url(#m)" />
      <path d="M6 28 H27 Q27 40 16.5 40 Q6 40 6 28 Z" fill="url(#m)" />
      <ellipse class="orbit" cx="16.5" cy="28" rx="9" ry="1.6" pathLength="50" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.2" stroke-linecap="round" />
      ${led(37, 10)}
    `,
  },
  {
    id: "kettle",
    group: "appliances",
    mdi: "mdi:kettle",
    aliases: ["mdi:kettle", "mdi:kettle-steam", "mdi:kettle-outline", "mdi:kettle-steam-outline", "mdi:kettle-alert"],
    draw: () => svg`
      ${steam(9, 13)}
      <path d="M34 19 Q43 21 40.5 35" fill="none" style="stroke: var(--_dark)" stroke-width="3" stroke-linecap="round" />
      <path d="M14.5 22 L7 15.5 L8.6 13.8 L16 19" fill="url(#s)" />
      <path d="M12 41 L14 18 Q15 13 24 13 Q33 13 34 18 L36 41 Z" fill="url(#s)" />
      <rect x="21" y="10.5" width="6" height="3" rx="1.5" style="fill: var(--_dark)" />
      <rect x="22" y="20" width="4" height="16" rx="2" style="fill: var(--_metal-dark)" />
      <g opacity="0.6"><rect class="shade-lit" x="22" y="20" width="4" height="16" rx="2" style="fill: var(--_on)" /></g>
      <rect x="10" y="40.5" width="28" height="3.5" rx="1.5" style="fill: var(--_dark)" />
      <rect class="bulb" x="13" y="40.5" width="22" height="1" rx="0.5" style="fill: var(--_on)" />
    `,
  },

  // ---------- roboti ----------
  {
    // Robotický vysavač shora: kulaté tělo, věžička lidaru, boční kartáček vpředu vlevo se točí.
    id: "robot-vacuum",
    group: "appliances",
    mdi: "mdi:robot-vacuum",
    aliases: ["mdi:robot-vacuum", "mdi:robot-vacuum-variant", "mdi:robot-vacuum-alert", "mdi:vacuum", "mdi:vacuum-outline"],
    draw: () => robotVacuum(false),
  },
  {
    // Varianta se dvěma bočními kartáči (vlevo i vpravo, točí se proti sobě).
    id: "robot-vacuum-dual",
    group: "appliances",
    mdi: "mdi:robot-vacuum",
    draw: () => robotVacuum(true),
  },
  {
    // Robotická sekačka z boku, jak jede trávou: nízké klínovité tělo, velké zadní kolo se vzorkem,
    // malé přední kolo, nahoře stopka a kontrolka. Před ní vysoká tráva, za ní posekaná; pod tělem
    // nůž, který se po zapnutí otáčí (oběh značky po elipse).
    id: "robot-mower",
    group: "appliances",
    mdi: "mdi:robot-mower",
    aliases: ["mdi:robot-mower", "mdi:robot-mower-outline", "mdi:mower", "mdi:mower-bag", "mdi:mower-on"],
    // Jede doleva: kola se točí proti směru hodinových ručiček stejně rychle, jak ubíhá posekaná
    // tráva (6 jednotek za 0,9 s → doba otáčky = obvod kola / 6,67), vysoká tráva čeká vpředu.
    // Nůž pod tělem: značka obíhající po kotouči.
    draw: () => {
      const tuft = (x: number, h: number) =>
        svg`<path d="M${x} 45 l0.8 -${h} l0.8 ${h} l0.9 -${h * 0.8} l0.8 ${h * 0.8} l0.8 -${h * 0.9} l0.8 ${h * 0.9}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.9" stroke-linejoin="round" opacity="0.75" />`;
      const wheel = (cx: number, cy: number, r: number) => svg`
        <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_dark)" />
        <g class="spin rev" style="animation-duration: ${((2 * Math.PI * r) / (6 / 0.9)).toFixed(2)}s">
          <circle cx="${cx}" cy="${cy}" r="${r - 0.8}" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.6" stroke-dasharray="1.2 1.4" />
          ${[0, 60, 120].map((a) => svg`<rect x="${cx - 0.5}" y="${cy - r + 1.8}" width="1" height="${(r - 1.8) * 2}" rx="0.5" style="fill: var(--_metal-dark)" transform="rotate(${a} ${cx} ${cy})" />`)}
          <circle cx="${cx}" cy="${cy}" r="${r * 0.32}" fill="url(#m)" />
        </g>`;
      // Kresba zabírá y 16–46; posun o 6 nahoru ji vystředí ve čtverci 48 (jako ostatní ikony).
      return svg`<g transform="translate(0 -6)">
        ${tuft(0.5, 9)} ${tuft(5.2, 7.5)}
        <g class="scroll">${[16, 22, 28, 34, 40, 46].map((x) => tuft(x - 6, 2.4))}</g>
        <ellipse cx="22" cy="39.5" rx="8" ry="1.5" style="fill: var(--_metal-dark)" />
        <ellipse class="orbit" cx="22" cy="39.5" rx="8" ry="1.5" pathLength="50" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.2" stroke-linecap="round" />
        <path d="M8 37 L12 27 Q14 22.5 21 22 L33 21.5 Q42 21.5 44.5 30 L45.5 37 Z" fill="url(#s)" />
        <path d="M12 27 Q14 22.5 21 22 L33 21.5 Q42 21.5 44.5 30" fill="none" style="stroke: var(--_dark)" stroke-width="1.6" opacity="0.6" />
        <rect x="26" y="17.5" width="5" height="4.5" rx="1.5" style="fill: var(--_dark)" />
        <ellipse cx="28.5" cy="17.5" rx="3.2" ry="1.3" style="fill: var(--_dark)" />
        ${led(19, 26)}
        ${wheel(37.5, 37.5, 7)}
        ${wheel(12, 40.5, 3.4)}
      </g>`;
    },
  },
];
