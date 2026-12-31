// Katalog kreslených ikon Vi: obecné ikony a řady výrobků (Philips Hue, IKEA…), pojmenované podle
// modelu. Každá ikona má id (vi:<id>), skupinu, případně značku a model, a seznam ikon jiných sad,
// které nahrazuje (mdi:…, hue:… z doplňku hass-hue-icons, phu:… z custom-brand-icons).
// Kresby jsou vlastní (podle tvaru výrobku), z cizích sad se nic nekopíruje.
// Nový díl: žádný stávající neuměl kreslené ikony se stavem zapnuto/vypnuto.
import { svg, type SVGTemplateResult } from "lit";
import { GENERIC } from "./generic";
import { LIGHTS } from "./lights";
import { LIGHTS_MORE } from "./lights-more";
import { HUE } from "./hue";
import { HUE_LAMPS } from "./hue-lamps";
import { APPLIANCES } from "./appliances";
import { CLIMATE } from "./climate";
import { HEATING } from "./heating";
import { POOL } from "./pool";
import { COVERS } from "./covers";
import { NETWORK } from "./network";
import { NET_DEVICES } from "./net-devices";
import { SENSORS } from "./sensors";
import { WEATHER } from "./weather";
import { BRANDS } from "./brands";
import { HUE_STRIPS } from "./hue-strips";
import { HUE_PLAY } from "./hue-play";
import { HUE_CEILING } from "./hue-ceiling";
import { HUE_SPOTS } from "./hue-spots";
import { HUE_FILAMENT } from "./hue-filament";
import { HUE_WALL } from "./hue-wall";
import { HUE_CONTROLS } from "./hue-controls";
import { BRANDS_MORE } from "./brands-more";
import { BRANDS_IKEA } from "./brands-ikea";
import { COMPUTERS } from "./computers";
import { BRANDS_AQARA } from "./brands-aqara";
import { BRANDS_UBIQUITI } from "./brands-ubiquiti";
import { BRANDS_APPLE } from "./brands-apple";
import { BRANDS_XIAOMI } from "./brands-xiaomi";
import { BRANDS_SHELLY } from "./brands-shelly";
import { BRANDS_GOOGLE } from "./brands-google";
import { BRANDS_NANOLEAF } from "./brands-nanoleaf";
import { BRANDS_SWITCHBOT } from "./brands-switchbot";
import { BRANDS_SONOFF } from "./brands-sonoff";
import { BRANDS_SHELLY_MORE } from "./brands-shelly-more";
import { BRANDS_APPLE_MORE } from "./brands-apple-more";
import { BRANDS_UBIQUITI_MORE } from "./brands-ubiquiti-more";

/** Skupiny ve výběru ikon (pořadí = pořadí ve výběru). */
export const ICON_GROUPS = ["lights", "hue", "brands", "appliances", "climate", "media", "covers", "security", "sensors", "energy", "weather", "other"] as const;
export type IconGroup = (typeof ICON_GROUPS)[number];

export interface IconDef {
  id: string;
  group: IconGroup;
  /** Značka a model (zobrazí se jako název, nepřekládá se). Bez modelu je název v překladech icon.<id>. */
  brand?: string;
  model?: string;
  /** Ikony jiných sad, které tato kreslená ikona nahradí. */
  aliases?: string[];
  /** Klasická ikona pro volbu „Klasické ikony“. */
  mdi: string;
  /**
   * Kresba ve čtverci 48 × 48. Části pro animace: beam (kužel dolů; nahoru = zrcadlená skupina), halo (záře
   * kolem), shade-lit (prosvícené stínidlo nebo sklo), bulb (svítící plocha), blades, hub-glow.
   */
  draw: () => SVGTemplateResult;
}

const ALL: IconDef[] = [...GENERIC, ...LIGHTS, ...LIGHTS_MORE, ...HUE, ...HUE_LAMPS, ...APPLIANCES, ...CLIMATE, ...HEATING, ...POOL, ...COVERS, ...SENSORS, ...NETWORK, ...NET_DEVICES, ...WEATHER, ...BRANDS, ...HUE_STRIPS, ...HUE_PLAY, ...HUE_CEILING, ...HUE_SPOTS, ...HUE_FILAMENT, ...HUE_WALL, ...HUE_CONTROLS, ...BRANDS_MORE, ...BRANDS_IKEA, ...COMPUTERS, ...BRANDS_AQARA, ...BRANDS_UBIQUITI, ...BRANDS_APPLE, ...BRANDS_XIAOMI, ...BRANDS_SHELLY, ...BRANDS_GOOGLE, ...BRANDS_NANOLEAF, ...BRANDS_SWITCHBOT, ...BRANDS_SONOFF, ...BRANDS_SHELLY_MORE, ...BRANDS_APPLE_MORE, ...BRANDS_UBIQUITI_MORE];
const BY_ID = new Map(ALL.map((d) => [d.id, d]));
const BY_ALIAS = new Map(ALL.flatMap((d) => (d.aliases ?? []).map((a) => [a, d] as const)));

export function iconDefs(): readonly IconDef[] {
  return ALL;
}

/** Kreslená ikona pro zadanou ikonu („vi:fan“, nebo ikona jiné sady s převodem), jinak undefined. */
export function viIconFor(icon: string | undefined): IconDef | undefined {
  if (!icon) return undefined;
  if (icon.startsWith("vi:")) return BY_ID.get(icon.slice(3));
  // Varianty z jiných sad (hue:go-off, hue:bulb-candle-hung…) mají stejnou kresbu jako základní ikona.
  return BY_ALIAS.get(icon) ?? BY_ALIAS.get(icon.replace(/-(off|on|hung|alt|outline)$/, ""));
}

// Společné přechody každé kresby: m = kov, b = kužel světla, b2 = kužel druhé části svítidla, s = stínidlo, l = rozsvícené stínidlo,
// g = sklo žárovky, h = záře kolem žárovky, k = rozsvícené sklo. stop-color přes style, aby šly použít proměnné; pevné hodnoty jen jako výchozí ve var().
// Id stačí pevná: každá ikona má vlastní shadow DOM.
const DEFS = svg`<defs>
  <linearGradient id="m" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" style="stop-color: var(--_metal-dark)" />
    <stop offset="0.45" style="stop-color: var(--_metal-light)" />
    <stop offset="1" style="stop-color: var(--_metal-dark)" />
  </linearGradient>
  <linearGradient id="b" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" style="stop-color: var(--_light); stop-opacity: 0.9" />
    <stop offset="1" style="stop-color: var(--_light); stop-opacity: 0" />
  </linearGradient>
  <linearGradient id="b2" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" style="stop-color: var(--vi-icon-light-2, var(--_light)); stop-opacity: 0.9" />
    <stop offset="1" style="stop-color: var(--vi-icon-light-2, var(--_light)); stop-opacity: 0" />
  </linearGradient>
  <linearGradient id="s" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" style="stop-color: var(--_shade-edge)" />
    <stop offset="0.4" style="stop-color: var(--_shade)" />
    <stop offset="1" style="stop-color: var(--_shade-edge)" />
  </linearGradient>
  <radialGradient id="l" cx="0.5" cy="1" r="0.9">
    <stop offset="0" style="stop-color: color-mix(in srgb, var(--_light) 35%, var(--vi-color-light, #fff))" />
    <stop offset="0.55" style="stop-color: var(--_light)" />
    <stop offset="1" style="stop-color: var(--_light); stop-opacity: 0.55" />
  </radialGradient>
  <radialGradient id="g" cx="0.4" cy="0.35" r="0.7">
    <stop offset="0" style="stop-color: var(--_shade)" />
    <stop offset="1" style="stop-color: var(--_shade-edge)" />
  </radialGradient>
  <radialGradient id="h">
    <stop offset="0" style="stop-color: var(--_light); stop-opacity: 0.6" />
    <stop offset="0.5" style="stop-color: var(--_light); stop-opacity: 0.18" />
    <stop offset="1" style="stop-color: var(--_light); stop-opacity: 0" />
  </radialGradient>
  <radialGradient id="k" cx="0.5" cy="0.45" r="0.6">
    <stop offset="0" style="stop-color: color-mix(in srgb, var(--_light) 30%, var(--vi-color-light, #fff))" />
    <stop offset="0.6" style="stop-color: var(--_light)" />
    <stop offset="1" style="stop-color: var(--_light); stop-opacity: 0.8" />
  </radialGradient>
</defs>`;

export function renderViIcon(def: IconDef): SVGTemplateResult {
  return svg`<svg class="vi-svg i-${def.id}" viewBox="0 0 48 48" aria-hidden="true">${DEFS}${def.draw()}</svg>`;
}
