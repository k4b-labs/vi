// Řada Philips Hue: vlastní kresby podle tvaru výrobků, pojmenované podle modelu.
// Ikony hue:… (Hass Hue Icons) se na ně převádějí samy; cizí kresby se nekopírují.
// Dávka 1: žárovky.
import { svg } from "lit";
import type { IconDef } from "./catalog";
import { BULB_A60, bulb, drawA60, filamentBulb, screwBase } from "./lights";

const BRAND = "Philips Hue";

/** Bodovka GU10: hrnek s kolíky, svítící čelo a kužel světla. */
const GU10_BODY = "M16.5 8 H31.5 Q33 8 33.3 9.5 L35 25 Q24 28 13 25 L14.7 9.5 Q15 8 16.5 8 Z";
const gu10 = () => svg`
  <path class="beam" d="M13.5 26 H34.5 L44 47.5 H4 Z" fill="url(#b)" />
  <rect x="19" y="3" width="2.4" height="5.5" rx="1" fill="url(#m)" />
  <rect x="26.6" y="3" width="2.4" height="5.5" rx="1" fill="url(#m)" />
  <ellipse cx="20.2" cy="3.4" rx="2" ry="1" fill="url(#m)" />
  <ellipse cx="27.8" cy="3.4" rx="2" ry="1" fill="url(#m)" />
  <path d="${GU10_BODY}" fill="url(#g)" />
  <path d="M16.5 8 H31.5 L32 12 H16 Z" style="fill: var(--_metal-dark)" opacity="0.5" />
  <ellipse class="bulb" cx="24" cy="25.6" rx="10.8" ry="2.2" style="fill: var(--vi-color-light, #fff)" />
`;

export const HUE: IconDef[] = [
  {
    id: "hue-bulb-a60",
    group: "hue",
    brand: BRAND,
    model: "A60 (E27)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-classic", "hue:bulb-classic-hung", "phu:hue-bulb"],
    draw: drawA60,
  },
  {
    // Svíčka E14: protáhlé sklo do špičky, užší závit.
    id: "hue-bulb-candle",
    group: "hue",
    brand: BRAND,
    model: "Candle (E14)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-candle", "hue:bulb-candle-hung", "phu:hue-candle"],
    draw: () =>
      bulb(
        "M24 4 C27 9 31 14 31 21 C31 26 28 29 27.5 31 H20.5 C20 29 17 26 17 21 C17 14 21 9 24 4 Z",
        { cx: 24, cy: 20, r: 19 },
        screwBase(31, 8),
      ),
  },
  {
    // Filament ST64: protáhlé čiré sklo, uvnitř viditelné vlákno, které se rozžhaví.
    id: "hue-bulb-filament",
    group: "hue",
    brand: BRAND,
    model: "Filament ST64 (E27)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-filament", "hue:bulb-filament-hung", "phu:hue-filament-bulb"],
    draw: () =>
      filamentBulb(
        "M24 3 C30 3 33 10 33 17 C33 24 29.5 28 29.5 31 H18.5 C18.5 28 15 24 15 17 C15 10 18 3 24 3 Z",
        "M21 31 V21 M27 31 V21 M21 21 C21 11 27 11 27 21 M23 21 C23 15 25 15 25 21",
        { cx: 24, cy: 17, r: 21 },
        screwBase(31, 11),
      ),
  },
  {
    // Bodovka GU10: hrnek se dvěma kolíky nahoře, svítící čelo dole a kužel světla.
    id: "hue-bulb-gu10",
    group: "hue",
    brand: BRAND,
    model: "GU10",
    mdi: "mdi:spotlight",
    aliases: ["hue:bulb-spot", "hue:bulb-spot-hung", "hue:bulb-gu10", "phu:hue-gu10"],
    draw: gu10,
  },
  {
    // Reflektor BR30: závit nahoře, tělo se rozšiřuje do velkého svítícího čela.
    id: "hue-bulb-br30",
    group: "hue",
    brand: BRAND,
    model: "BR30 (E27)",
    mdi: "mdi:light-flood-down",
    aliases: ["hue:bulb-flood", "hue:bulb-br30", "hue:bulb-br30-hung", "hue:bulb-br30-slim", "phu:hue-br30"],
    draw: () => svg`
      <path class="beam" d="M8 30 H40 L47.5 47.5 H0.5 Z" fill="url(#b)" />
      <rect x="19.5" y="3" width="9" height="8" style="fill: var(--_metal-dark)" />
      <rect x="18.5" y="2.5" width="11" height="2.3" rx="1" fill="url(#m)" />
      <rect x="19" y="5.1" width="10" height="2.3" rx="1" fill="url(#m)" />
      <rect x="19.5" y="7.7" width="9" height="2.3" rx="1" fill="url(#m)" />
      <path d="M19 10 H29 Q31 16 36 20 Q40.5 24 40 30 Q24 34 8 30 Q7.5 24 12 20 Q17 16 19 10 Z" fill="url(#g)" />
      <g opacity="0.7"><path class="shade-lit" d="M19 10 H29 Q31 16 36 20 Q40.5 24 40 30 Q24 34 8 30 Q7.5 24 12 20 Q17 16 19 10 Z" fill="url(#l)" /></g>
      <ellipse class="bulb" cx="24" cy="30.4" rx="15.8" ry="2.6" style="fill: var(--vi-color-light, #fff)" />
    `,
  },
  {
    // Sultan A21: větší hruška s mohutnějším sklem.
    id: "hue-bulb-a21",
    group: "hue",
    brand: BRAND,
    model: "Sultan A21 (E27)",
    mdi: "mdi:lightbulb",
    aliases: ["hue:bulb-sultan", "hue:bulb-sultan-hung", "phu:hue-a21"],
    draw: () =>
      bulb("M24 3 A14 14 0 0 1 35 26 Q30.5 29 30 32 H18 Q17.5 29 13 26 A14 14 0 0 1 24 3 Z", { cx: 24, cy: 17, r: 23 }, screwBase(32, 12)),
  },
  {
    // Skupina žárovek: tři menší hrušky vedle sebe (skupina světel v HA).
    id: "hue-bulb-group",
    group: "hue",
    brand: BRAND,
    mdi: "mdi:lightbulb-group",
    aliases: ["hue:bulb-group", "mdi:lightbulb-group", "mdi:lightbulb-group-outline", "mdi:lightbulb-multiple", "mdi:lightbulb-multiple-outline"],
    // Zadní dvě žárovky první, přední přes ně; žárovky se překrývají (koment O21). Pod přední je tmavý
    // podklad, aby přes poloprůhledné sklo neprosvítaly zadní.
    draw: () => svg`
      <g transform="translate(-4.4 -1.4) scale(0.74)">${bulb(BULB_A60, { cx: 24, cy: 18, r: 22 }, screwBase(31, 11))}</g>
      <g transform="translate(16.9 -1.4) scale(0.74)">${bulb(BULB_A60, { cx: 24, cy: 18, r: 22 }, screwBase(31, 11))}</g>
      <g transform="translate(6.2 11.4) scale(0.74)">
        <path d="${BULB_A60}" style="fill: var(--_dark); stroke: var(--_dark)" stroke-width="3" stroke-linejoin="round" />
        ${bulb(BULB_A60, { cx: 24, cy: 18, r: 22 }, screwBase(31, 11))}
      </g>
    `,
  },
  {
    // Skupina bodovek GU10: tři bodovky přes sebe (koment O22).
    id: "hue-bulb-gu10-group",
    group: "hue",
    brand: BRAND,
    mdi: "mdi:spotlight",
    aliases: ["hue:bulb-group-spot", "hue:bulb-group-spot-hung"],
    draw: () => svg`
      <g transform="translate(-4 0) scale(0.76)">${gu10()}</g>
      <g transform="translate(15.5 0) scale(0.76)">${gu10()}</g>
      <g transform="translate(5.8 9.5) scale(0.76)">
        <path d="${GU10_BODY}" style="fill: var(--_dark); stroke: var(--_dark)" stroke-width="3" stroke-linejoin="round" />
        ${gu10()}
      </g>
    `,
  },
];
