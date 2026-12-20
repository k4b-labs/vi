// Stínění, dveře, brány a zabezpečení (dávka 6). Zapnuto = otevřeno / odemčeno (stav open,
// unlocked): roleta a vrata se vytáhnou, dveře a okno se otevřou, lamely se natočí, brána
// odjede, zámek se odemkne. Přechody m, s, g, k jsou v catalog.ts (DEFS); animace v vi-icon.
import { svg } from "lit";
import type { IconDef } from "./catalog";

const led = (cx: number, cy: number, r = 1.1) => svg`
  <circle cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_metal-dark)" />
  <circle class="bulb" cx="${cx}" cy="${cy}" r="${r}" style="fill: var(--_on)" />`;

/** Výhled ven (sklo); po otevření prosvítí denní světlo. */
const outside = (x: number, y: number, w: number, h: number, rx = 1) => svg`
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#g)" opacity="0.45" />
  <g opacity="0.55"><rect class="shade-lit" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#k)" /></g>`;

type PergolaMode = "louvers" | "light" | "perimeter" | "screens";

/**
 * Bioklimatická pergola zepředu a lehce zespodu (podle fotek uživatele): antracitový rám, bílé lamely
 * vedoucí zepředu dozadu, dlažba. wide = obdélníková pergola ze dvou polí (vpředu 3 sloupy,
 * vzadu 2). mode = co ikona ukazuje:
 *  louvers – otevřené lamely se natočí (zúží) a mezi nimi je prázdno, žádné světlo;
 *  light – tři svítící lamely; perimeter – LED pod lamelami po obvodu stropu;
 *  screens – screenové rolety vpředu i po stranách (zapnuto = otevřeno = vytažené nahoru).
 */
function pergola(mode: PergolaMode, wide = false) {
  const yF = 14;
  const yB = 5.5;
  const [fL, fR, bL, bR] = wide ? [3, 45, 9.5, 38.5] : [5, 43, 9.5, 38.5];
  const bays = wide ? 2 : 1;
  const perBay = wide ? 8 : 12;
  const lit = wide ? [3, 8, 12] : [2, 6, 10];
  const front = (u: number) => fL + u * (fR - fL);
  const back = (u: number) => bL + u * (bR - bL);
  const slat = (n: number) => {
    const bay = Math.floor(n / perBay);
    const i = n % perBay;
    const u0 = (bay + (i + 0.08) / perBay) / bays;
    const u1 = (bay + (i + 0.92) / perBay) / bays;
    return `M${front(u0)} ${yF} H${front(u1)} L${back(u1)} ${yB} H${back(u0)} Z`;
  };
  const frontPosts = wide ? [1, 22.5, 44] : [2, 42];
  const postW = wide ? 3 : 4;
  // Pole mezi sloupy (pro přední screeny).
  const fields = wide
    ? [
        [4, 22.5],
        [25.5, 44],
      ]
    : [[6, 42]];
  const screen = (d: string) => svg`
    <g class="open-y">
      <path d="${d}" style="fill: var(--_metal-dark)" opacity="0.92" />
      <path d="${d}" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.35" stroke-dasharray="0.3 1.4" opacity="0.6" />
    </g>`;
  return svg`
    <rect x="0" y="44.5" width="48" height="2" style="fill: var(--_metal-dark)" opacity="0.5" />
    ${mode === "light" || mode === "perimeter"
      ? svg`<g opacity="0.4"><path class="beam" d="M5 18 H43 L47 44.5 H1 Z" fill="url(#b)" /></g>`
      : ""}
    <rect x="${bL - 1}" y="${yB}" width="1.6" height="31.5" style="fill: var(--_dark)" opacity="0.85" />
    <rect x="${bR - 0.6}" y="${yB}" width="1.6" height="31.5" style="fill: var(--_dark)" opacity="0.85" />
    ${Array.from({ length: bays * perBay }, (_, n) => n).map(
      (n) => svg`<path class="${mode === "louvers" ? "tilt-x" : ""}" d="${slat(n)}" fill="url(#s)" />
        ${mode === "light" && lit.includes(n) ? svg`<path class="bulb" d="${slat(n)}" style="fill: var(--vi-color-light, #fff)" />` : ""}`,
    )}
    ${wide ? svg`<path d="M23.4 ${yF} L23.4 ${yB} H24.6 L24.6 ${yF} Z" style="fill: var(--_dark)" />` : ""}
    <rect x="${bL - 1.5}" y="${yB - 1.5}" width="${bR - bL + 3}" height="2" style="fill: var(--_dark)" />
    ${mode === "perimeter"
      ? svg`<path class="bulb" d="M${fL + 0.9} ${yF - 0.5} L${bL + 0.6} ${yB + 0.4} H${bR - 0.6} L${fR - 0.9} ${yF - 0.5} Z" fill="none" style="stroke: var(--_light)" stroke-width="0.9" stroke-linejoin="round" />`
      : ""}
    ${mode === "screens"
      ? svg`
        ${screen(`M${bL + 0.6} ${yB + 0.5} L${frontPosts[0] + postW} 18 V44.5 L${bL + 0.6} 37 Z`)}
        ${screen(`M${bR - 0.6} ${yB + 0.5} L${frontPosts[frontPosts.length - 1]} 18 V44.5 L${bR - 0.6} 37 Z`)}
        ${fields.map(([a, b]) => screen(`M${a} 18 H${b} V44.5 H${a} Z`))}
        ${fields.map(([a, b]) => svg`<rect class="open-y" x="${a}" y="43.4" width="${b - a}" height="1.1" style="fill: var(--_metal-light)" opacity="0.8" />`)}`
      : ""}
    <rect x="${frontPosts[0]}" y="13.5" width="${frontPosts[frontPosts.length - 1] + postW - frontPosts[0]}" height="4.5" style="fill: var(--_dark)" />
    ${frontPosts.map((x) => svg`<rect x="${x}" y="13.5" width="${postW}" height="31.5" style="fill: var(--_dark)" />`)}
  `;
}

export const COVERS: IconDef[] = [
  // ---------- stínění ----------
  {
    // Venkovní žaluzie: lamely před oknem; otevřené se natočí (zúží) a prosvítí světlo.
    id: "blinds",
    group: "covers",
    mdi: "mdi:blinds-horizontal",
    aliases: ["mdi:blinds", "mdi:blinds-open", "mdi:blinds-horizontal", "mdi:blinds-horizontal-closed"],
    draw: () => svg`
      ${outside(7, 6, 34, 37)}
      <rect x="5" y="3" width="38" height="3.4" rx="1.2" fill="url(#m)" />
      ${[8.5, 12.5, 16.5, 20.5, 24.5, 28.5, 32.5, 36.5].map((y) => svg`<rect class="tilt" x="8" y="${y}" width="32" height="3.4" rx="1" fill="url(#s)" />`)}
      <rect x="7.5" y="40.5" width="33" height="2.6" rx="1" fill="url(#m)" />
      <path d="M13 6 V41 M35 6 V41" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.7" />
    `,
  },
  {
    // Venkovní roleta: box nahoře, pancíř s lamelami; otevřená se vytáhne do boxu.
    id: "roller-shutter",
    group: "covers",
    mdi: "mdi:window-shutter",
    aliases: ["mdi:window-shutter", "mdi:window-shutter-open", "mdi:window-shutter-alert", "mdi:roller-shade", "mdi:roller-shade-closed"],
    draw: () => svg`
      <rect x="6" y="6" width="36" height="38" rx="1" style="fill: var(--_metal-dark)" opacity="0.6" />
      ${outside(8, 7, 32, 36)}
      <path d="M24 7 V43 M8 25 H40" style="stroke: var(--_metal-dark)" stroke-width="1.2" />
      <g class="open-y">
        <rect x="7" y="6" width="34" height="37.5" fill="url(#s)" />
        ${Array.from({ length: 12 }, (_, i) => 8.8 + i * 3).map((y) => svg`<rect x="7" y="${y}" width="34" height="0.6" style="fill: var(--_metal-dark)" opacity="0.55" />`)}
      </g>
      <rect x="4" y="1.5" width="40" height="5.5" rx="1.6" fill="url(#m)" />
    `,
  },
  {
    // Markýza: kazeta na zdi, pruhovaná látka s volánem; otevřená se vysune.
    id: "awning",
    group: "covers",
    mdi: "mdi:awning",
    aliases: ["mdi:awning", "mdi:awning-outline"],
    draw: () => svg`
      <rect x="3" y="4" width="42" height="5" rx="2.5" fill="url(#m)" />
      <g class="grow-y">
        <path d="M5 8 H43 L46 32 H2 Z" fill="url(#s)" />
        ${[0, 1, 2, 3].map((i) => svg`<path d="M${9.75 + i * 9.5} 8 H${14.5 + i * 9.5} L${15.6 + i * 11} 32 H${10.1 + i * 11} Z" style="fill: var(--_on)" opacity="0.55" />`)}
        <path d="M2 32 H46 V35 ${Array.from({ length: 8 }, (_, i) => `Q${43.25 - i * 5.5} 38.5 ${40.5 - i * 5.5} 35`).join(" ")} Z" fill="url(#s)" />
        <path d="M5 9 L3 32 M43 9 L45 32" style="stroke: var(--_metal-dark)" stroke-width="0.9" />
      </g>
    `,
  },
  // Bioklimatická pergola podle fotek uživatele: antracitový rám, bílé naklápěcí lamely (vedou
  // zepředu dozadu), tři lamely svítí, pod lamelami po obvodu stropu LED, screenové rolety.
  // V HA je to několik entit, proto má každá funkce svou ikonu (reaguje na svou entitu), a to
  // pro jedno pole i pro obdélníkovou pergolu ze dvou polí (vpředu 3 sloupy, vzadu 2).
  ...([false, true] as const).flatMap((wide) =>
    (["louvers", "light", "perimeter", "screens"] as const).map(
      (mode): IconDef => ({
        id: `pergola${wide ? "-wide" : ""}${mode === "louvers" ? "" : `-${mode}`}`,
        group: "covers",
        mdi: "mdi:pergola",
        ...(mode === "louvers" && !wide ? { aliases: ["mdi:pergola"] } : {}),
        draw: () => pergola(mode, wide),
      }),
    ),
  ),
  {
    // Závěs: tyč a dva zřasené závěsy; otevřené se rozhrnou do stran a prosvítí okno.
    id: "curtain",
    group: "covers",
    mdi: "mdi:curtains",
    aliases: ["mdi:curtains", "mdi:curtains-closed"],
    draw: () => {
      return svg`
        ${outside(8, 7, 32, 36)}
        <path class="open-x" d="M4 7 H23.6 Q22 26 23 44 H4 Z" fill="url(#s)" />
        <path class="open-x-r" d="M44 7 H24.4 Q26 26 25 44 H44 Z" fill="url(#s)" />
        ${[8, 12, 16, 20].map((x) => svg`<path class="open-x" d="M${x} 8 Q${x + 1.4} 26 ${x} 43" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.7" opacity="0.6" />`)}
        ${[28, 32, 36, 40].map((x) => svg`<path class="open-x-r" d="M${x} 8 Q${x - 1.4} 26 ${x} 43" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.7" opacity="0.6" />`)}
        <rect x="2" y="4.5" width="44" height="2.4" rx="1.2" fill="url(#m)" />
      `;
    },
  },

  // ---------- tlačítka karty Rolety (návrh 29, bod 10): při jízdě šipka jemně popojíždí ----------
  {
    id: "cover-open",
    group: "covers",
    mdi: "mdi:arrow-up",
    draw: () => svg`
      <path class="rise" d="M24 6 L41 24.5 H31 V40 Q31 42.5 28.5 42.5 H19.5 Q17 42.5 17 40 V24.5 H7 Z" fill="url(#s)" style="stroke: var(--_metal-dark)" stroke-width="1.6" stroke-linejoin="round" />
      <path class="rise" d="M24 10.5 L34 21.5" style="stroke: var(--_metal-light)" stroke-width="1.4" stroke-linecap="round" opacity="0.7" />
    `,
  },
  {
    id: "cover-stop",
    group: "covers",
    mdi: "mdi:stop",
    draw: () => svg`
      <rect x="11" y="11" width="26" height="26" rx="6" fill="url(#s)" style="stroke: var(--_metal-dark)" stroke-width="1.6" />
      <path d="M16 15.5 H31" style="stroke: var(--_metal-light)" stroke-width="1.4" stroke-linecap="round" opacity="0.7" />
    `,
  },
  {
    id: "cover-close",
    group: "covers",
    mdi: "mdi:arrow-down",
    draw: () => svg`
      <path class="sink" d="M24 42 L41 23.5 H31 V8 Q31 5.5 28.5 5.5 H19.5 Q17 5.5 17 8 V23.5 H7 Z" fill="url(#s)" style="stroke: var(--_metal-dark)" stroke-width="1.6" stroke-linejoin="round" />
      <path class="sink" d="M20.5 9.5 H27.5" style="stroke: var(--_metal-light)" stroke-width="1.4" stroke-linecap="round" opacity="0.7" />
    `,
  },
  // ---------- tlačítka karty Zabezpečení (7. 12. 2026): štít se značkou režimu; vybraný štít svítí ----------
  ...(
    [
      // Odjistit: štít bez světla, přeškrtnutý.
      ["alarm-disarm", "mdi:shield-off-outline", svg`<path d="M15.5 13.5 L32.5 36.5" style="stroke: var(--_dark)" stroke-width="2.6" stroke-linecap="round" />`],
      // Doma: domek.
      ["alarm-home", "mdi:shield-home", svg`<path d="M16.5 25.5 L24 18.5 L31.5 25.5 V33 H16.5 Z" style="fill: var(--_dark)" />`],
      // Pryč: zámek (střeží se celý dům).
      ["alarm-away", "mdi:shield-lock", svg`<path d="M20 24.5 V22 A4 4 0 0 1 28 22 V24.5" fill="none" style="stroke: var(--_dark)" stroke-width="2.2" /><rect x="18" y="24" width="12" height="9.5" rx="2" style="fill: var(--_dark)" />`],
      // Noc: měsíc.
      ["alarm-night", "mdi:shield-moon", svg`<path d="M27 16.5 A8.5 8.5 0 1 0 32 30 A7 7 0 1 1 27 16.5 Z" style="fill: var(--_dark)" />`],
      // Dovolená: kufr.
      ["alarm-vacation", "mdi:shield-airplane", svg`<path d="M21 21.5 V18.5 H27 V21.5" fill="none" style="stroke: var(--_dark)" stroke-width="2" /><rect x="16.5" y="21.5" width="15" height="11" rx="2" style="fill: var(--_dark)" />`],
      // Vlastní: půl štítu.
      ["alarm-custom", "mdi:shield-half-full", svg`<path d="M24 7 V40.5 Q11 33.5 11 22 V12 Z" style="fill: var(--_dark)" opacity="0.75" />`],
    ] as const
  ).map(
    ([id, mdi, mark]): IconDef => ({
      id,
      group: "security",
      mdi,
      draw: () => svg`
        <path d="M24 5 L39 10.5 V22 Q39 35 24 43 Q9 35 9 22 V10.5 Z" fill="url(#s)" style="stroke: var(--_metal-dark)" stroke-width="1.6" stroke-linejoin="round" />
        <path class="shade-lit" d="M24 7 L37 11.8 V22 Q37 33.5 24 40.5 Q11 33.5 11 22 V11.8 Z" style="fill: var(--_on)" opacity="0.55" />
        ${mark}
      `,
    }),
  ),
  {
    // Houkačka (poplach): kopule na podstavci; zapnutá svítí a vysílá paprsky.
    id: "alarm-siren",
    group: "security",
    mdi: "mdi:alarm-light",
    aliases: ["mdi:alarm-light", "mdi:alarm-light-outline", "mdi:alarm-bell", "mdi:bullhorn"],
    draw: () => svg`
      ${[
        [24, 4, 24, 9],
        [9, 11, 12.5, 14.5],
        [39, 11, 35.5, 14.5],
        [4, 25, 9, 25],
        [44, 25, 39, 25],
      ].map(([x1, y1, x2, y2]) => svg`<path class="pulse" d="M${x1} ${y1} L${x2} ${y2}" style="stroke: var(--_on)" stroke-width="2.2" stroke-linecap="round" />`)}
      <path d="M14 35 V25 A10 10 0 0 1 34 25 V35 Z" fill="url(#g)" style="stroke: var(--_metal-dark)" stroke-width="1.2" />
      <path class="shade-lit" d="M14 35 V25 A10 10 0 0 1 34 25 V35 Z" style="fill: var(--_on)" opacity="0.8" />
      <path d="M19 24 A5 5 0 0 1 23 19.5" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.6" stroke-linecap="round" opacity="0.7" />
      <rect x="10" y="35" width="28" height="7" rx="2" fill="url(#m)" />
    `,
  },
  // ---------- vrata, brány, dveře, okna ----------
  {
    // Garážová vrata: domek, otvor s autem; otevřená se vytáhnou nahoru.
    id: "garage-door",
    group: "covers",
    mdi: "mdi:garage",
    aliases: ["mdi:garage", "mdi:garage-open", "mdi:garage-variant", "mdi:garage-open-variant", "mdi:garage-alert"],
    draw: () => svg`
      <path d="M3 19 L24 5 L45 19" fill="none" style="stroke: var(--_metal-light)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />
      <path d="M7 19 L24 8 L41 19 V45 H7 Z" style="fill: var(--_mback)" />
      <path d="M7 19 L24 8 L41 19 V45 H7 Z" fill="url(#s)" opacity="0.55" />
      <rect x="11" y="23" width="26" height="22" style="fill: var(--_dark)" />
      <path d="M14 41 V37 Q14 34 17 33.5 L19.5 30 H28.5 L31 33.5 Q34 34 34 37 V41 Z" style="fill: var(--_metal-dark)" />
      <circle cx="17.5" cy="38" r="1.2" class="bulb" style="fill: var(--vi-color-light, #fff)" />
      <circle cx="30.5" cy="38" r="1.2" class="bulb" style="fill: var(--vi-color-light, #fff)" />
      <g class="open-y">
        <rect x="11" y="23" width="26" height="22" fill="url(#s)" />
        ${[27.5, 32, 36.5, 41].map((y) => svg`<rect x="11" y="${y}" width="26" height="0.7" style="fill: var(--_metal-dark)" opacity="0.6" />`)}
      </g>
    `,
  },
  {
    // Posuvná brána: vlevo sloupek s plotem, za který brána zajíždí (ořez, aby nepřesahovala
    // ikonu), vpravo sloupek s pohonem; otevřená odjede doleva.
    id: "gate-sliding",
    group: "covers",
    mdi: "mdi:gate",
    aliases: ["mdi:gate", "mdi:gate-open", "mdi:gate-arrow-right", "mdi:gate-arrow-left", "mdi:gate-alert"],
    draw: () => svg`
      <defs><clipPath id="gc"><rect x="2" y="0" width="44" height="48" /></clipPath></defs>
      <rect x="2" y="43" width="44" height="1.4" rx="0.7" fill="url(#m)" />
      <g clip-path="url(#gc)">
        <g class="slide" style="--d: -28px">
          <rect x="9" y="14" width="31" height="27" rx="1" fill="none" style="stroke: var(--_metal-light)" stroke-width="2" />
          ${[13, 17, 21, 25, 29, 33, 37].map((x) => svg`<rect x="${x - 0.7}" y="14" width="1.4" height="27" style="fill: var(--_metal-light)" />`)}
          <circle cx="13" cy="42" r="1.4" fill="url(#m)" />
          <circle cx="36" cy="42" r="1.4" fill="url(#m)" />
        </g>
      </g>
      <rect x="2" y="10" width="5" height="34" rx="1" fill="url(#s)" />
      <rect x="40.5" y="10" width="5" height="34" rx="1" fill="url(#s)" />
      ${led(43, 13)}
    `,
  },
  {
    // Dvoukřídlá brána: sloupky a dvě křídla; otevřená se křídla otočí ke sloupkům.
    id: "gate-swing",
    group: "covers",
    mdi: "mdi:gate",
    draw: () => svg`
      <rect x="2" y="10" width="5" height="34" rx="1" fill="url(#s)" />
      <rect x="41" y="10" width="5" height="34" rx="1" fill="url(#s)" />
      ${[
        ["open-x", 7],
        ["open-x-r", 24],
      ].map(
        ([cls, x]) => svg`<g class="${cls}">
          <path d="M${x} 16 Q${(x as number) + 8.5} ${cls === "open-x" ? 12 : 16} ${(x as number) + 17} ${cls === "open-x" ? 16 : 12} V41 H${x} Z" fill="none" style="stroke: var(--_metal-light)" stroke-width="1.8" stroke-linejoin="round" />
          ${[3.5, 7, 10.5, 14].map((dx) => svg`<rect x="${(x as number) + dx - 0.6}" y="15" width="1.2" height="26" style="fill: var(--_metal-light)" />`)}
        </g>`,
      )}
    `,
  },
  {
    // Vchodové dveře: zárubeň, křídlo s klikou; otevřené se křídlo otočí a dovnitř prosvítí světlo.
    id: "door",
    group: "covers",
    mdi: "mdi:door",
    aliases: ["mdi:door", "mdi:door-open", "mdi:door-closed", "mdi:door-closed-lock", "mdi:door-sliding", "mdi:door-sliding-open"],
    draw: () => svg`
      <rect x="11" y="3" width="26" height="42" rx="1" style="fill: var(--_metal-dark)" />
      <rect x="13" y="5" width="22" height="40" style="fill: var(--_dark)" />
      <g opacity="0.7"><rect class="shade-lit" x="13" y="5" width="22" height="40" fill="url(#l)" /></g>
      <g class="open-x">
        <rect x="13" y="5" width="22" height="40" fill="url(#s)" />
        <rect x="16" y="8.5" width="16" height="13" rx="1" style="fill: var(--_metal-dark)" opacity="0.35" />
        <rect x="16" y="25" width="16" height="16" rx="1" style="fill: var(--_metal-dark)" opacity="0.35" />
        <rect x="29.5" y="23" width="3.5" height="1.4" rx="0.7" fill="url(#m)" />
      </g>
      <rect x="8" y="45" width="32" height="1.6" rx="0.8" fill="url(#m)" />
    `,
  },
  {
    // Okno: rám se dvěma křídly; otevřené se pravé křídlo otočí ven a prosvítí denní světlo.
    id: "window",
    group: "covers",
    mdi: "mdi:window-closed-variant",
    aliases: ["mdi:window-closed", "mdi:window-open", "mdi:window-closed-variant", "mdi:window-open-variant"],
    draw: () => svg`
      <rect x="6" y="5" width="36" height="38" rx="1.5" fill="url(#m)" />
      ${outside(9, 8, 30, 32)}
      <rect x="9" y="8" width="14.5" height="32" fill="none" style="stroke: var(--_metal-light)" stroke-width="2" />
      <g class="open-x-r">
        <rect x="24.5" y="8" width="14.5" height="32" fill="url(#g)" opacity="0.6" />
        <rect x="24.5" y="8" width="14.5" height="32" fill="none" style="stroke: var(--_metal-light)" stroke-width="2" />
        <rect x="26.2" y="22" width="1.2" height="4.5" rx="0.6" fill="url(#m)" />
      </g>
      <rect x="4.5" y="43" width="39" height="2" rx="1" fill="url(#m)" />
    `,
  },

  // ---------- zabezpečení ----------
  {
    // Visací zámek: zamčený má třmen dole; odemčený se třmen zvedne a pootočí dozadu (komenty 587, 591: užší, vzdálenější nožička tmavší) a klíčová dírka svítí.
    id: "lock",
    group: "security",
    mdi: "mdi:lock",
    aliases: ["mdi:lock", "mdi:lock-open", "mdi:lock-open-variant", "mdi:lock-outline", "mdi:lock-open-outline", "mdi:lock-alert", "mdi:shield-lock"],
    draw: () => svg`
      <!-- Tělo je poloprůsvitné (kov): nožičky třmenu sahají do těla, ale maska je v těle skryje (koment 585). -->
      <mask id="lk-body" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">
        <rect width="48" height="48" fill="white" />
        <rect x="11.5" y="20.5" width="25" height="22" rx="5" fill="black" />
      </mask>
      <linearGradient id="lk-turn" gradientUnits="userSpaceOnUse" x1="16" y1="0" x2="28" y2="0">
        <stop offset="0.35" style="stop-color: var(--_metal-light)" />
        <stop class="shackle-far" offset="1" />
      </linearGradient>
      <!-- Neviditelná značka: kam sahá otevřený třmen, ať ho ořez velkého obrázku nevynechá (koment 590). -->
      <rect x="21" y="4" width="1" height="1" fill="none" />
      <g mask="url(#lk-body)">
        <path class="shackle" d="M16.5 26 V15 A7.5 7.5 0 0 1 31.5 15 V26" fill="none" stroke="url(#lk-turn)" style="--_open: path('M16.5 26 V11.5 A5 7.5 0 0 1 26.5 9.5 V15.5')" stroke-width="3.2" stroke-linecap="round" />
      </g>
      <rect x="11.5" y="20.5" width="25" height="22" rx="5" fill="url(#m)" />
      <circle cx="24" cy="29.5" r="2.6" style="fill: var(--_dark)" />
      <path d="M22.8 30.5 H25.2 L25.8 36 H22.2 Z" style="fill: var(--_dark)" />
      <circle class="bulb" cx="24" cy="29.5" r="1.3" style="fill: var(--_on)" />
    `,
  },
  {
    // Chytrý zámek na vnitřní straně dveří (typ SwitchBot): zaoblené tělo přes knoflík zámku,
    // velký otočný knoflík se světelným kroužkem, kontrolka a vlny signálu. Odemčený: knoflík se
    // otočí o 90°, kroužek se rozsvítí a vysílá.
    id: "smart-lock",
    group: "security",
    mdi: "mdi:lock-smart",
    aliases: ["mdi:lock-smart", "mdi:door-closed-lock"],
    draw: () => svg`
      <path class="pulse" d="M35.5 5.5 Q39 7.5 39 11.5" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse d2" d="M37 2 Q43 5 43 11.5" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="12.5" y="8" width="23" height="33" rx="9" fill="url(#s)" />
      <rect x="12.5" y="8" width="23" height="33" rx="9" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.6" />
      <circle cx="24" cy="25.5" r="9.6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.2" />
      <circle class="shade-lit" cx="24" cy="25.5" r="9.6" fill="none" style="stroke: var(--_on)" stroke-width="1.6" />
      <circle cx="24" cy="25.5" r="8.2" fill="url(#g)" />
      <rect class="turn" x="22.4" y="18.5" width="3.2" height="14" rx="1.6" style="fill: var(--_metal-dark)" />
      ${led(24, 12.5, 0.9)}
    `,
  },
  {
    // Klávesnice alarmu: displej se štítem, tlačítka a kontrolka; zapnutý (aktivní) svítí štít.
    id: "alarm-panel",
    group: "security",
    mdi: "mdi:shield-home",
    aliases: ["mdi:shield-home", "mdi:shield-home-outline", "mdi:alarm-panel", "mdi:alarm-panel-outline", "mdi:shield-check", "mdi:security"],
    draw: () => svg`
      <rect x="10" y="4" width="28" height="40" rx="4" fill="url(#s)" />
      <rect x="14" y="8" width="20" height="10" rx="1.5" style="fill: var(--_dark)" />
      <path d="M24 9.5 L28 11 V13.6 Q28 16 24 17 Q20 16 20 13.6 V11 Z" style="fill: var(--_metal-dark)" />
      <path class="shade-lit" d="M24 9.5 L28 11 V13.6 Q28 16 24 17 Q20 16 20 13.6 V11 Z" style="fill: var(--_on)" />
      ${[22, 27, 32, 37].map((y) => [17, 24, 31].map((x) => svg`<rect x="${x - 2.4}" y="${y - 1.6}" width="4.8" height="3.2" rx="1" style="fill: var(--_metal-dark)" opacity="0.55" />`))}
    `,
  },
  {
    // Bezpečnostní kamera na držáku; zapnutá nahrává (kontrolka pulzuje) a vidí (kužel záběru).
    id: "camera",
    group: "security",
    mdi: "mdi:cctv",
    aliases: ["mdi:cctv", "mdi:cctv-off", "mdi:camera", "mdi:camera-outline", "mdi:webcam", "mdi:video", "mdi:video-outline"],
    // Kamera na zdi (vpravo držák) míří šikmo dolů na prostor před ní; zapnutá nahrává
    // (kontrolka pulzuje) a je vidět kužel záběru k zemi.
    draw: () => svg`
      <g opacity="0.3"><path class="beam" d="M9 27 L1 46 H27 Z" fill="url(#b)" /></g>
      <rect x="40" y="6" width="5" height="16" rx="1.5" fill="url(#m)" />
      <path d="M41 14 H35" fill="none" style="stroke: var(--_metal-light)" stroke-width="2.6" />
      <circle cx="35" cy="14.6" r="2.4" fill="url(#m)" />
      <g transform="rotate(-22 35 15)">
        <rect x="7" y="8.6" width="30" height="2.6" rx="1.3" style="fill: var(--_metal-dark)" />
        <rect x="9" y="10.5" width="27" height="10" rx="5" fill="url(#s)" />
        <rect x="8.5" y="10.5" width="5" height="10" rx="2.5" style="fill: var(--_dark)" />
        <circle cx="11" cy="15.5" r="2.4" style="fill: var(--_metal-dark)" />
        <circle cx="11" cy="15.5" r="0.9" style="fill: var(--_metal-light)" />
        <circle class="pulse" cx="18" cy="13.2" r="1" style="fill: var(--_on)" />
      </g>
    `,
  },
  {
    // UniFi G5 Bullet: bílé válcové tělo s černým čelem a stříškou na kulovém držáku, míří dolů;
    // zapnutá svítí kroužek kolem objektivu.
    id: "unifi-bullet",
    group: "security",
    brand: "Ubiquiti",
    model: "UniFi G5 Bullet",
    mdi: "mdi:cctv",
    draw: () => svg`
      <g opacity="0.3"><path class="beam" d="M10 28 L1 46 H27 Z" fill="url(#b)" /></g>
      <ellipse cx="42" cy="16" rx="3" ry="7" fill="url(#s)" />
      <path d="M40 16 L34.5 19" style="stroke: var(--_metal-light)" stroke-width="3" stroke-linecap="round" />
      <circle cx="34" cy="19" r="2.4" fill="url(#s)" />
      <g transform="rotate(-24 34 17)">
        <path d="M8 9.5 H33 Q35 9.5 35 11.5 V12 H8 Z" fill="url(#s)" />
        <rect x="9" y="11" width="25" height="11" rx="5.5" fill="url(#s)" />
        <rect x="8" y="11" width="6.5" height="11" rx="3" style="fill: var(--_dark)" />
        <circle cx="11.2" cy="16.5" r="3" style="fill: var(--vi-color-on-light, #14161c)" />
        <circle cx="11.2" cy="16.5" r="3.6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" />
        <circle class="shade-lit" cx="11.2" cy="16.5" r="3.6" fill="none" style="stroke: var(--_on)" stroke-width="0.8" />
        <circle cx="11.2" cy="16.5" r="1.1" style="fill: var(--_metal-light)" />
      </g>
    `,
  },
  {
    // UniFi G5 Dome: bílá kulatá základna na stropě a tmavá skleněná kupole s objektivem;
    // zapnutá svítí kroužek kolem základny.
    id: "unifi-dome",
    group: "security",
    brand: "Ubiquiti",
    model: "UniFi G5 Dome",
    mdi: "mdi:cctv",
    draw: () => svg`
      <g opacity="0.3"><path class="beam" d="M16 34 L4 47 H44 L32 34 Z" fill="url(#b)" /></g>
      <rect x="2" y="9" width="44" height="1.4" style="fill: var(--_metal-dark)" opacity="0.5" />
      <path d="M6 10.4 H42 V15 Q42 21 34 22 H14 Q6 21 6 15 Z" fill="url(#s)" />
      <ellipse cx="24" cy="21.6" rx="11.5" ry="1.6" style="fill: var(--_metal-dark)" />
      <ellipse class="shade-lit" cx="24" cy="21.6" rx="11.5" ry="1.6" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />
      <path d="M13.5 21.6 Q13.5 33.5 24 33.5 Q34.5 33.5 34.5 21.6 Z" style="fill: var(--vi-color-on-light, #14161c)" opacity="0.85" />
      <circle cx="24" cy="27.5" r="3" style="fill: var(--_dark)" />
      <circle cx="24" cy="27.5" r="1.1" style="fill: var(--_metal-light)" />
      <path d="M17 24.5 Q18.5 30 23 31.5" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="0.8" opacity="0.35" />
    `,
  },
  {
    // UniFi G5 Turret Ultra (podle fotky uživatele): bílá stropní základna, bílá koule natočená
    // šikmo dolů s černým čelem a objektivem v bílém lemu, malé logo U; zapnutá svítí kontrolka.
    id: "unifi-turret",
    group: "security",
    brand: "Ubiquiti",
    model: "UniFi G5 Turret Ultra",
    mdi: "mdi:cctv",
    draw: () => svg`
      <g opacity="0.3"><path class="beam" d="M14 36 L2 47 H30 L28 38 Z" fill="url(#b)" /></g>
      <circle cx="24" cy="26" r="13.5" fill="url(#s)" />
      <circle cx="24" cy="26" r="13.5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.5" />
      <path d="M7 5.5 Q7 4 8.5 4 H39.5 Q41 4 41 5.5 V11.5 Q41 14.5 37.5 15.5 H10.5 Q7 14.5 7 11.5 Z" fill="url(#s)" />
      <path d="M7 9 H41" style="stroke: var(--_metal-dark)" stroke-width="0.5" opacity="0.6" />
      <path d="M31.5 20 V22.6 Q31.5 24.4 33.3 24.4 Q35.1 24.4 35.1 22.6 V20" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.9" stroke-linecap="round" />
      <g transform="rotate(-30 20.5 29.5)">
        <ellipse cx="20.5" cy="29.5" rx="7.8" ry="7" fill="none" style="stroke: var(--_shade)" stroke-width="1.4" />
        <ellipse cx="20.5" cy="29.5" rx="7" ry="6.3" style="fill: var(--vi-color-on-light, #14161c)" />
        ${[
          [15.5, 29.5],
          [25.5, 29.5],
          [20.5, 24.6],
          [20.5, 34.4],
        ].map(([x, y]) => svg`<circle cx="${x}" cy="${y}" r="0.45" style="fill: var(--_metal-dark)" />`)}
      </g>
      <circle cx="20.3" cy="29.7" r="3.6" style="fill: var(--_dark)" />
      <circle cx="20.3" cy="29.7" r="2" style="fill: var(--vi-color-on-light, #14161c)" />
      <circle cx="19.5" cy="28.9" r="0.7" style="fill: var(--_metal-light)" opacity="0.8" />
      ${led(37.5, 7)}
    `,
  },
  {
    // UniFi AI Pro (podle fotky uživatele): černá válcová kamera na rameni k nástěnnému držáku,
    // čelo s objektivem obklopené modrým světelným kroužkem (zapnutá svítí barvou stavu).
    id: "unifi-ai-pro",
    group: "security",
    brand: "Ubiquiti",
    model: "UniFi AI Pro",
    mdi: "mdi:cctv",
    draw: () => svg`
      <g opacity="0.3"><path class="beam" d="M8 28 L1 46 H26 Z" fill="url(#b)" /></g>
      <rect x="39" y="10" width="7" height="20" rx="2.5" style="fill: var(--_dark)" />
      ${[13, 16, 19, 22, 25].map((y) => svg`<rect x="39" y="${y}" width="7" height="0.6" style="fill: var(--_metal-dark)" opacity="0.7" />`)}
      <rect x="31" y="16.5" width="9" height="7" rx="2" style="fill: var(--_dark)" />
      <rect x="6" y="9" width="29" height="21" rx="9" style="fill: var(--_dark)" />
      <path d="M8 9.6 Q20 7.5 33 9.2" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.8" opacity="0.8" />
      <path d="M24.5 17 V19.6 Q24.5 21.4 26.3 21.4 Q28.1 21.4 28.1 19.6 V17" fill="none" style="stroke: var(--_metal-light)" stroke-width="0.8" stroke-linecap="round" opacity="0.8" />
      <ellipse cx="10.5" cy="19.5" rx="6.6" ry="10.4" style="fill: var(--vi-color-on-light, #14161c)" />
      <ellipse cx="10.5" cy="19.5" rx="6.6" ry="10.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.2" />
      <ellipse class="shade-lit" cx="10.5" cy="19.5" rx="6.6" ry="10.4" fill="none" style="stroke: var(--_cold)" stroke-width="1.4" />
      <ellipse cx="11" cy="19.5" rx="3.6" ry="5" style="fill: var(--_metal-dark)" />
      <ellipse cx="11" cy="19.5" rx="2" ry="2.8" style="fill: var(--vi-color-on-light, #14161c)" />
      <ellipse cx="10.4" cy="18.4" rx="0.7" ry="1" style="fill: var(--_metal-light)" opacity="0.8" />
    `,
  },
  {
    // UniFi G5 Flex: malé bílé zaoblené tělo s černým čelem na stojánku.
    id: "unifi-flex",
    group: "security",
    brand: "Ubiquiti",
    model: "UniFi G5 Flex",
    mdi: "mdi:webcam",
    draw: () => svg`
      <ellipse cx="24" cy="43" rx="9" ry="2.2" fill="url(#s)" />
      <rect x="22.5" y="31" width="3" height="11" fill="url(#s)" />
      <circle cx="24" cy="30" r="2.6" fill="url(#s)" />
      <rect x="11" y="7" width="26" height="22" rx="8" fill="url(#s)" />
      <rect x="11" y="7" width="26" height="22" rx="8" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" opacity="0.6" />
      <circle cx="24" cy="18" r="7.4" style="fill: var(--_dark)" />
      <circle cx="24" cy="18" r="3.6" style="fill: var(--vi-color-on-light, #14161c)" />
      <circle cx="24" cy="18" r="1.3" style="fill: var(--_metal-light)" />
      <circle cx="24" cy="18" r="7.4" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.6" />
      <circle class="shade-lit" cx="24" cy="18" r="7.4" fill="none" style="stroke: var(--_on)" stroke-width="0.9" />
    `,
  },
  {
    // Videozvonek: úzké tělo s kamerou nahoře a svítícím tlačítkem; zapnutý (zvoní) vysílá vlny.
    id: "doorbell",
    group: "security",
    mdi: "mdi:doorbell-video",
    aliases: ["mdi:doorbell-video", "mdi:doorbell", "mdi:bell-ring", "mdi:bell-ring-outline"],
    draw: () => svg`
      <path class="pulse" d="M12 26 Q9 31 12 36 M36 26 Q39 31 36 36" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse d2" d="M8 23 Q4 31 8 39 M40 23 Q44 31 40 39" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="16" y="3" width="16" height="42" rx="8" fill="url(#s)" />
      <rect x="18" y="6" width="12" height="13" rx="6" style="fill: var(--_dark)" />
      <circle cx="24" cy="12.5" r="2.8" style="fill: var(--_metal-dark)" />
      <circle cx="24" cy="12.5" r="1.1" style="fill: var(--_metal-light)" />
      <circle cx="24" cy="33" r="5" fill="url(#m)" />
      <circle cx="24" cy="33" r="5" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1.2" />
      <circle class="shade-lit" cx="24" cy="33" r="5" fill="none" style="stroke: var(--_on)" stroke-width="1.6" />
    `,
  },
  {
    // Klasické tlačítko zvonku na destičce; zapnuté (zvoní) svítí kroužek a jdou vlny zvuku.
    id: "doorbell-button",
    group: "security",
    mdi: "mdi:doorbell",
    draw: () => svg`
      <path class="pulse" d="M9 19 Q6 24 9 29 M39 19 Q42 24 39 29" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <path class="pulse d2" d="M5 16 Q1 24 5 32 M43 16 Q47 24 43 32" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="13" y="11" width="22" height="26" rx="5" fill="url(#s)" />
      <rect x="17" y="15" width="14" height="4" rx="1" style="fill: var(--_metal-dark)" opacity="0.45" />
      <circle cx="24" cy="28" r="5.6" fill="url(#m)" />
      <circle cx="24" cy="28" r="5.6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="1" />
      <circle class="shade-lit" cx="24" cy="28" r="5.6" fill="none" style="stroke: var(--_on)" stroke-width="1.5" />
      <circle cx="24" cy="28" r="3.4" fill="url(#g)" />
    `,
  },
  {
    // UniFi G4 Doorbell Pro: bílé tělo, černé čelo s kamerou a displejem, tlačítko se světelným
    // kroužkem a dole druhá kamera na balíky.
    id: "unifi-doorbell",
    group: "security",
    brand: "Ubiquiti",
    model: "UniFi G4 Doorbell Pro",
    mdi: "mdi:doorbell-video",
    draw: () => svg`
      <path class="pulse" d="M12 22 Q9 27 12 32 M36 22 Q39 27 36 32" fill="none" style="stroke: var(--_on)" stroke-width="1.5" stroke-linecap="round" />
      <rect x="15.5" y="2.5" width="17" height="43" rx="5" fill="url(#s)" />
      <rect x="17" y="4.5" width="14" height="31" rx="3.5" style="fill: var(--vi-color-on-light, #14161c)" />
      <circle cx="24" cy="10" r="3" style="fill: var(--_dark)" />
      <circle cx="24" cy="10" r="1.1" style="fill: var(--_metal-light)" />
      <rect x="19.5" y="15.5" width="9" height="6" rx="1" style="fill: var(--_metal-dark)" />
      <rect class="bulb" x="19.5" y="15.5" width="9" height="6" rx="1" style="fill: var(--_cold)" opacity="0.8" />
      <circle cx="24" cy="28.5" r="3.6" style="fill: var(--_dark)" />
      <circle cx="24" cy="28.5" r="3.6" fill="none" style="stroke: var(--_metal-dark)" stroke-width="0.9" />
      <circle class="shade-lit" cx="24" cy="28.5" r="3.6" fill="none" style="stroke: var(--_on)" stroke-width="1.2" />
      <circle cx="24" cy="40.5" r="1.8" style="fill: var(--vi-color-on-light, #14161c)" />
    `,
  },
  {
    // Siréna: maják na podstavci; zapnutá bliká a houká.
    id: "siren",
    group: "security",
    mdi: "mdi:alarm-light",
    aliases: ["mdi:alarm-light", "mdi:alarm-light-outline", "mdi:alarm-bell", "mdi:bullhorn"],
    draw: () => svg`
      <path class="pulse" d="M8 16 L4 13 M40 16 L44 13 M24 6 V2 M12 9 L9.5 5.5 M36 9 L38.5 5.5" fill="none" style="stroke: var(--_on)" stroke-width="1.6" stroke-linecap="round" />
      <path d="M13 36 V24 A11 11 0 0 1 35 24 V36 Z" style="fill: var(--_mback)" />
      <path d="M13 36 V24 A11 11 0 0 1 35 24 V36 Z" fill="url(#g)" />
      <g class="pulse"><path d="M13 36 V24 A11 11 0 0 1 35 24 V36 Z" style="fill: var(--_on)" opacity="0.7" /></g>
      <path d="M18.5 24 A5.5 5.5 0 0 1 24 18.5" fill="none" style="stroke: var(--vi-color-light, #fff)" stroke-width="1.6" stroke-linecap="round" opacity="0.7" />
      <rect x="9" y="36" width="30" height="7" rx="2" fill="url(#m)" />
    `,
  },
];
