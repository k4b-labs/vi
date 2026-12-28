// Karta Topení (vi-heating-card, 25. 11. 2026, průzkum docs/vyzkum/topeni.md, schválený návrh
// https://claude.ai/artifact/6kFbNHzRbeg7UFkmFgk9oS). Schéma topné soustavy z libovolných částí
// (zdroje, elektrokotel se stupni, ventily, TUV, akumulace, dům, cirkulace TUV): dlaždice s ikonou Vi,
// hodnotou, řádky, přepínačem a − / +; potrubí se trasuje samo mezi uzly (parts/heat-schema.ts) a voda
// teče jen tam, kudy opravdu proudí. Nad schématem venkovní teplota a období, pod ním řada tlačítek
// (noční režim, nouzový provoz…) a štítky stavu. Ťuknutí a podržení na části dělá nastavenou akci
// (podržení třeba otevře okno Ekvitermní křivka). Animace podle stavu na kartu, schéma i části.
import { changedAt } from "../core/last-change";
import { canvasRatio, fitPhoto, moveArea, photoArea, type PhotoArea } from "../parts/photo-canvas";
import { fmtDecimals } from "../core/format-number";
import { MAX_BATTERY_MINUTES, minutesText, storageMinutes, storagePhase } from "../core/battery-time";
import { viFresh } from "../core/assets";
import { futureMs, graphStyles, renderSpark, sparkValue, renderTimeAxis } from "../parts/mini-graph";
import { cursorTime, GraphCursor, type CursorRow } from "../parts/graph-cursor";
import { css, html, nothing, svg, type PropertyValues, type TemplateResult } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { ViModeCard, type ModeCardConfig, type ModeGroup } from "./vi-mode-card";
import type { HassEntity, HomeAssistant } from "../core/types";
import { autoColumns, inEditorPreview, measureText, textPx, withWidth, type CardWidth, type EntityStatus } from "../core/card-base";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { textDeclarations, type TextSpec, type TextStyle } from "../core/text-styles";
import type { HaAction } from "../core/actions";
import { confirmText, renderConfirm, type ConfirmConfig } from "../parts/confirm";
import { HistoryLoader, type Point } from "../core/history";
import { ForecastLoader, futurePoints } from "../core/forecast";
import { relTime } from "../core/value-items";
import { gradientAt, type ValueGradient, graphRange, graphTicks, graphYPercent, renderGraph, type GraphKind } from "../parts/graph";
import { cleanThresholds, thresholdFor, type Threshold } from "../core/thresholds";
import { markShown, snapValue, type MarkVisible } from "../parts/image-marks";
import { mediaUrl } from "../parts/media-url";
import { openWindows, windowChip, windowIds } from "../parts/window-sensor";
import { STATUS_PRESETS, chipActive as sChipActive, chipText as sChipText, renderStatusChips, statusList as sStatusList, wrapStatusSide, type StatusChip, type StatusPos } from "../parts/status-chips";
import { openPopup } from "../parts/popup";
import { stepEntity } from "../parts/step-entity";
import { renderStepper } from "../parts/stepper";
import type { WindowConfig } from "./vi-settings-card";
import { press } from "../parts/press";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "../parts/floating";
import { renderPresets } from "../parts/presets";
import { switchClasses, switchFace, switchWide } from "../parts/switch";
import { switchLook } from "../tokens/control-looks";
import { cssVar, stateText, stateTextStr, TOKEN_DEFAULTS, tv } from "../tokens/tokens";
import { plainRange, renderSlider } from "../parts/slider";
import {

  GRID,
  pushApart,
  PART_WIDTH,
  createRouter,
  defaultPosition,
  freshRuns,
  pieceList,
  pieceRuns,
  unjog,
  joinPoints,
  dragVertex,
  freeSpot,
  linkId,
  nearestOrthoSeg,
  alignBox,
  alignNode,
  nodePoint,
  ortho,
  partNodes,
  pathD,
  schemaLinks,
  type Link,
  editPoints,
  joinEnd,
  separate,
  simplify,
  sideLen,
  snapH,
  type FlowWhen,
  type NodeConfig,
  type PartGeometry,
  type PartType,
  type PipeKind,
  ENERGY_PARTS,
  AIR_KINDS,
  VENT_PARTS,
} from "../parts/heat-schema";
import { curveStyles, renderCurve, type CurveConfig } from "./vi-heating-curve-card";
import { fitTextOn } from "../tokens/readable";

export const HEATING_CARD_TYPE = "vi-heating-card";
export const HEATING_CARD_EDITOR = "vi-heating-card-editor";

/** Hodnota z entity (stav nebo atribut) s jednotkou a počtem desetinných míst. */
export interface HeatField {
  entity?: string;
  attribute?: string;
  unit?: string;
  decimals?: number;
  /** Vlastní text: {state} = hodnota. */
  text?: string;
  /** Přejmenování stavů („on“ → „komfort“), barvy a ikony podle stavu. */
  map?: Record<string, string>;
  colors?: Record<string, string>;
  icons?: Record<string, string>;
  /** Řádek: jen text, jen ikona, nebo obojí (výchozí; připomínka 69). */
  show?: "text" | "icon" | "both";
  /** Velikost textu na dlaždici v px (koment O199; řádek výchozí 10,5, hodnota 22). */
  size?: number;
  /** Vlastní barva textu řádku (koment O223); barva podle stavu má přednost. */
  color?: string;
}

/** Kdy část „běží“ (svítí, animuje, voda teče): stav entity (výchozí on / číslo > 0) nebo nad hodnotou. */
export interface HeatRun {
  entity?: string;
  state?: string | string[];
  above?: number;
}

export interface HeatStep {
  entity?: string;
  tecomat?: boolean;
  /** Podoba Řádky: − / + (výchozí, např. Tecomat po krocích) nebo posuvník (27. 11. 2026). */
  control?: "buttons" | "slider";
  step?: number;
  /** Vlastní akce šipek (např. mqtt.publish); jinak změna čísla o krok. */
  up_action?: HaAction;
  down_action?: HaAction;
  /** Komfort / úspora: když platí `when`, nastavuje se `entity`, jinak `else`. */
  when?: HeatRun;
  else?: Omit<HeatStep, "when" | "else">;
}

export type TileBg = "default" | "glass" | "state" | "none" | "color";

/** COP tepelného čerpadla: entita, nebo výpočet výkon ÷ příkon; barvy podle mezí lo / hi. */
export interface HeatCop {
  entity?: string;
  heat?: string;
  power?: string;
  decimals?: number;
  colors?: boolean;
  lo?: number;
  hi?: number;
  tile?: boolean;
  summary?: boolean;
}

/** Rychlý ohřev vody: vypínač, tlačítko nebo skript; volitelně entita s koncem ohřevu. */
export interface HeatBoost {
  entity?: string;
  name?: string;
  icon?: string;
  until?: string;
  confirm?: boolean | ConfirmConfig;
  confirm_text?: string;
}

export { STATUS_PRESETS, type StatusChip, type StatusKind } from "../parts/status-chips";
import { consumablesChip, lowConsumables, renderProgressBar, type ConsumablesConfig } from "../parts/device-info";
import { serviceChips, serviceList, type ServiceConfig } from "../parts/service";
import { careOn, type CareConfig } from "../parts/care";
import { haptic } from "../core/haptic";

export type { ModeGroup as HeatModeGroup, ModeGroupItem as HeatModeItem } from "./vi-mode-card";

/** Řádek zařízení v Toku tepla (26. 11. 2026): entita, nebo vlastní text, s ikonou nebo bez. */
export interface FlowRow {
  entity?: string;
  text?: string;
  unit?: string;
  decimals?: number;
  icon?: string;
  /** Ikona a stav (výchozí s ikonou), jen stav, jen ikona, jen text. */
  show?: "icon_value" | "value" | "icon" | "text";
}

/** Zařízení v Toku tepla: vlastní, nebo převzaté z části schématu (`part`). V řadě jen to, co právě běží. */
export interface FlowDevice {
  part?: string;
  name?: string;
  icon?: string;
  run?: HeatRun;
  rows?: FlowRow[];
  tap_action?: HaAction;
  hold_action?: HaAction;
}

/** Hodnota Minimalistické podoby: jakákoli entita (26. 11. 2026). */
export interface MiniItem {
  entity?: string;
  name?: string;
  icon?: string;
  unit?: string;
  decimals?: number;
  /** Kruh: rozsah (výchozí 0 a maximum entity, jinak 100). */
  min?: number;
  max?: number;
  /** Termostat a ohřívač: aktuální (výchozí), nebo cílová teplota. */
  attr?: "current" | "target";
  text_on?: string;
  text_off?: string;
  tap_action?: HaAction;
  hold_action?: HaAction;
  confirm?: boolean | ConfirmConfig;
  confirm_text?: string;
  /** Výchozí hodnoty z částí schématu (tečka = část běží). */
  part?: string;
}

const ENTITY_RE = /^[a-z][a-z0-9_]*\.[a-z0-9_]+$/;
const NOT_WATCHED = new Set(["windows", "tap_action", "hold_action", "style", "image", "icon"]);
const entityCache = new WeakMap<object, string[]>();
/** Všechny entity kdekoli v konfiguraci karty (bez oken a akcí), pro překreslení při změně. */
export function configEntities(cfg: object): string[] {
  const had = entityCache.get(cfg);
  if (had) return had;
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (typeof v === "string") {
      if (ENTITY_RE.test(v)) out.add(v);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!NOT_WATCHED.has(k)) walk(x);
  };
  walk(cfg);
  const list = [...out];
  entityCache.set(cfg, list);
  return list;
}

/** Domény, které jde tlačítkem na schématu ovládat; ostatní (čidla…) otevřou podrobnosti. */
const BUTTON_DOMAINS = ["switch", "input_boolean", "light", "fan", "automation", "siren", "humidifier", "cover", "valve", "media_player", "group", "button", "input_button", "scene", "script", "climate", "water_heater", "remote"];

export const TOGGLE_DOMAINS = ["switch", "input_boolean", "light", "fan", "automation", "siren", "humidifier"];
const ONOFF_DOMAINS = [...TOGGLE_DOMAINS, "binary_sensor"];

export interface HeatPartConfig {
  id: string;
  type: PartType;
  name?: string;
  /** Velikost názvu dlaždice v px (koment O94); jinak podle Písma → Dlaždice. */
  name_size?: number;
  /** Ikona Vi (vi:heat-pump…), jiná ikona, nebo obrázek (/local/…png). */
  icon?: string;
  x?: number;
  y?: number;
  /** Kdy dlaždice běží: jedna podmínka, nebo víc (koment O196) – platí kterákoli, nebo všechny (run_mode). */
  run?: HeatRun | HeatRun[];
  run_mode?: "any" | "all";
  value?: HeatField;
  lines?: HeatField[];
  switch?: { entity?: string; confirm?: boolean | ConfirmConfig; confirm_text?: string };
  step?: HeatStep;
  /**
   * Rychlost vrtule podle výkonu (připomínky 63, 65): by_power (výchozí zapnuto), max_power
   * (výchozí atribut max entity hodnoty, jinak 100), slow / fast = doba jedné otáčky v sekundách
   * při nulovém a plném výkonu (výchozí 6,2 a 1,2).
   */
  /** Vrtule: otáčky za minutu při nulovém a plném výkonu (`rpm_min`, `rpm_max`); starší `slow` / `fast` v sekundách. */
  spin?: { by_power?: boolean; max_power?: number; rpm_min?: number; rpm_max?: number; slow?: number; fast?: number };
  // Od připomínky 148 jen rpm_max: otáčky při 100 % výkonu, při 20 % výkonu 20 % z nich (rpm_min se nečte).
  /** Stupně elektrokotle (3, 6, 9 kW…), každý vlastní vypínač. */
  stages?: { entity: string; label?: string; kw?: number; confirm?: boolean | ConfirmConfig; confirm_text?: string }[];
  /** Cirkulace: manuální režim (tlačítko) a čerpadlo (běží + od kdy). */
  manual?: { entity?: string };
  pump?: { entity?: string };
  /** Barva kapky (TUV) a hodnoty podle teploty. */
  /** Barva podle teploty: rozsahy, nebo plynulý přechod (smooth, koment O40). */
  temp_color?: TempColor;
  /** Animace při běhu: ikona (výchozí), záře, pulz, ikona jen svítí. */
  anim?: "icon" | "glow" | "pulse" | "still";
  /** Barva pozadí dlaždice (Vlastní barva) nebo barva rozsvícení (Podle stavu). */
  bg?: string;
  /** Pozadí dlaždice (připomínka 143): výchozí = podle karty (part_background). */
  bg_mode?: TileBg;
  /** Štítek (připomínka 159): co ukázat, vlastní text místo hodnoty, velikost a barva textu, barva ikony. */
  label_show?: "both" | "value" | "icon" | "text";
  /** Podoba Řádky (připomínka 171): velikost ikony, názvu, stavu pod názvem a hodnoty u tohoto řádku. */
  row?: { icon?: number; name?: number; line?: number; value?: number; graph?: boolean; graph_hours?: number };
  /** Ikona, když část neběží (27. 11. 2026). */
  icon_off?: string;
  /** Energie, dlaždice ve Zjednodušeném schématu (#288): velikost v % (50–200) a co ukázat (false = skrýt). */
  tile?: { scale?: number; icon?: boolean; name?: boolean; value?: boolean; lines?: boolean; /** Mezera ikona – hodnota v px (koment O162); jinak podle karty. */ value_gap?: number };
  /** Tepelné čerpadlo: COP z entity, nebo tepelný výkon ÷ příkon (27. 11. 2026). */
  cop?: HeatCop;
  /** TUV: rychlý ohřev vody (27. 11. 2026). */
  boost?: HeatBoost;
  text?: string;
  text_size?: number;
  text_color?: string;
  icon_color?: string;
  nodes?: NodeConfig[];
  tap_action?: HaAction;
  hold_action?: HaAction;
  /** Okno při ťuknutí / podržení: „curve“ = ekvitermní křivka, jinak id okna z `windows`. */
  tap_window?: string;
  hold_window?: string;
  hidden?: boolean;
  /**
   * Energie (pv, grid, battery, home, load): výkon a co znamená kladná hodnota. Kladný výkon teče ve
   * směru spojení – výroba (FVE), odběr ze sítě, nabíjení baterie, spotřeba. `invert` otočí znaménko
   * (střídač hlásí přetok kladně, vybíjení kladně…). Bez `power` se bere entita hodnoty.
   */
  power?: { entity?: string; invert?: boolean };
  /** Baterie: kapacita v kWh (číslo nebo entita) pro odhad času v pilulce. */
  capacity?: number | string;
  /** Návrh 19.1: energie za dnešek (kWh, např. denní měřič). Bez ní se dopočítá z historie výkonu. */
  energy?: { entity?: string };
  /** Kdy naposledy (návrh 33, bod 6): pod částí „běží 25 min“ / „před 2 h“ podle změny stavu. */
  since?: boolean;
}

/** Cesta toku na obrázku: body v procentech obrázku (0–100), výkon z části nebo entity. */
export interface ImgFlow {
  id: string;
  part?: string;
  /** Zdroj = vlastní entita (komentář 253). */
  own?: boolean;
  entity?: string;
  invert?: boolean;
  name?: string;
  color?: string;
  anim?: PipeAnim;
  width?: number;
  direction?: "auto" | "forward" | "reverse" | "none";
  points?: [number, number][];
  /** Rychlost animace: podle výkonu (výchozí) nebo stálá; násobek rychlosti (komentář 205). */
  speed_mode?: "power" | "fixed";
  speed?: number;
  /** Barva toku podle výkonu: slabý tok tlumeně, plný výkon jasně (z porovnání karet, 27. 11. 2026). */
  color_by_power?: boolean;
  /** Trubka (Rekuperace, koment 643): široká plná čára a tok tenčí čarou uprostřed. */
  duct?: boolean;
  /** Tloušťka čáry toku uvnitř trubky (px); bez ní třetina tloušťky trubky. */
  flow_width?: number;
  /** Barva podle teploty (Rekuperace): entita teploty, od chladné modré (temp_cold, výchozí 0 °) po teplou oranžovou (temp_warm, výchozí 30 °). */
  color_temp_entity?: string;
  temp_cold?: number;
  temp_warm?: number;
  /** Plocha místnosti (návrh 42): body tvoří uzavřený tvar, `entity` ji podbarví, ťuknutí a podržení. */
  area?: boolean;
  tap_action?: HaAction;
  hold_action?: HaAction;
  /** Kdy cesta teče (koment 670): podmínka jako u části; jinak teče podle výkonu. */
  run?: HeatRun;
}

/** Graf pod schématem karty Energie (ze Senzoru, 27. 11. 2026). */
export interface EnergyGraph {
  show?: boolean;
  series?: PartType[];
  period?: "today" | "24" | "6" | "custom";
  /** Období Vlastní: počet hodin (komentář 233). */
  hours?: number;
  kind?: GraphKind;
  /** Starší volba: mřížka = osa Y „grid“. */
  grid?: boolean;
  /** Komentář 224: výška, osy, čára, barvy řad a legenda. */
  height?: number;
  y_axis?: "none" | "minmax" | "grid";
  x_axis?: "none" | "time";
  smooth?: boolean;
  from_zero?: boolean;
  line_width?: number;
  colors?: Partial<Record<PartType, string>>;
  /** Předpověď výroby FVE do konce dne (Solcast, Forecast.Solar; návrh 33, bod 5), jen u období Dnes. */
  forecast?: string;
  forecast_attribute?: string;
  legend?: boolean;
}

/** Hodnota na obrázku (pilulka): část nebo entita, poloha v procentech. */
/** Entity, podle kterých se překreslují cesty a prvky na obrázku (komenty 679–681). */
export function schemaEntities(flows: unknown, marks: unknown): (string | undefined)[] {
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v.filter(Boolean) as T[]) : []);
  return [
    ...arr<ImgFlow>(flows).flatMap((f) => [f.entity, f.run?.entity, f.color_temp_entity]),
    ...arr<ImgMark>(marks).flatMap((m) => [m.entity, m.visible?.entity, m.temp_entity, m.weather_entity, ...arr<MarkRow>(m.rows).map((r) => r.entity)]),
  ];
}

/** Co patří jednomu řádku pilulky (koment O167); první řádek je v pilulce samotné, další v `rows`. */
export const MARK_ROW_KEYS = ["part", "free", "own", "entity", "icon", "name", "show", "value_font", "name_font", "hide_icon", "tap_action", "hold_action", "thresholds", "decimals", "unit", "icon_zero", "battery"] as const;
export type MarkRow = Partial<Pick<ImgMark, (typeof MARK_ROW_KEYS)[number]>>;

/** Největší velikost pilulky v % (koment O163). */
export const MARK_SIZE_MAX = 600;

export interface ImgMark {
  id: string;
  /** Další řádky pilulky pod prvním (koment O167). */
  rows?: MarkRow[];
  part?: string;
  /** Volná hodnota ze zařízení (ne pilulka zařízení v sekci Zařízení, komentář 253). */
  free?: boolean;
  /** Zdroj = vlastní entita (komentář 253). */
  own?: boolean;
  entity?: string;
  icon?: string;
  name?: string;
  x?: number;
  y?: number;
  color?: string;
  /** „icon“ = jen kolečko s ikonou (návrh 42). */
  show?: "both" | "value" | "icon";
  /** Vidět jen při stavu nebo hodnotě (návrh 42). */
  visible?: MarkVisible;
  /** Velikost pilulky v % (komentář 197). */
  size?: number;
  /** Barva pozadí pilulky. */
  bg?: string;
  /** Písmo hodnoty a názvu. */
  value_font?: TextStyle;
  name_font?: TextStyle;
  /** Vypnutí ikony, rámečku a záře (komentáře 206, 208). */
  hide_icon?: boolean;
  border?: boolean;
  glow?: boolean;
  /** Z porovnání karet (27. 11. 2026): ťuknutí a podržení, barva podle prahu, desetinná místa a jednotka, ikona při nulovém výkonu. */
  tap_action?: HaAction;
  hold_action?: HaAction;
  thresholds?: Threshold[];
  decimals?: number;
  unit?: "auto" | "W" | "kW";
  icon_zero?: string;
  /** Baterie: místo stavu nabití čas, kdy bude nabitá, nebo za jak dlouho vybitá (koment O246). */
  battery?: "time";
  /** Komenty 505: hodnota (výchozí), tlačítko, nebo jen text (štítek). */
  kind?: "value" | "button" | "label" | "icon" | "image";
  /** Prvek Obrázek (koment 647): cesta k obrázku a šířka v % schématu (výška podle obrázku). */
  image?: string;
  w?: number;
  /** Ikona Vi (Rekuperace, koment 648): otáčení podle hodnoty (procenta ventilátoru) nebo stálé. */
  spin?: "fixed" | "value";
  /** Kdy ikona animuje (stav entity), jako „Teče, když“ u cest (komenty 683, 686). Prázdné = zapnuto nebo číslo nad 0. */
  state?: string | string[];
  /** Hodnota pro plné otáčky (výchozí 100). */
  spin_max?: number;
  /** Opačný směr: ventilátor se točí obráceně, šipky ventilu míří opačně (koment 654). */
  reverse?: boolean;
  /** Barva šipek ventilu (koment 661): podle směru (fouká modře, odsává do červena) nebo podle teploty entity. */
  arrows?: "direction" | "temp";
  temp_entity?: string;
  /** Ikona podle počasí (koment 663): entita počasí, ikona Vi podle jeho stavu. */
  weather_entity?: string;
}

export type PipeAnim = "dash" | "dots" | "stream" | "pulse" | "arrows" | "dash_arrows" | "solid_arrows" | "none" | "cable";
export const PIPE_ANIMS: PipeAnim[] = ["dash", "dots", "stream", "pulse", "arrows", "dash_arrows", "solid_arrows", "cable", "none"];

/** Barvy uzlů dlaždice podle pořadí (připomínka 90); vlastní barva v `color`. */
export const NODE_COLORS = ["#ff8a3a", "#35c6ff", "#7ddc6f", "#ff4fa3", "#b388ff", "#ffd54a"];
export const nodeColor = (n: { color?: string }, j: number): string =>
  n.color || NODE_COLORS[j % NODE_COLORS.length];

/**
 * Poměr stran fotek schématu (koment 509): náhled editoru HA kartu při každé změně vytvoří znovu; nová karta
 * hned zná poměr fotky a nepřeskočí z výchozích 0,5 na skutečný po načtení.
 */
const IMG_RATIO = new Map<string, number>();

const reducedMotion = (): boolean => {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

/** Body lomené čáry z „M x y L x y…“. */
export function polyPoints(d: string): [number, number][] {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]);
  return out;
}

/** Body ve stejných rozestupech podél lomené čáry (poloha a úhel ve stupních). */
export function alongPath(pts: [number, number][], gap: number): { x: number; y: number; a: number; len: number }[] {
  const segs = pts.slice(1).map((q, i) => ({ a: pts[i], b: q, l: Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]) }));
  const len = segs.reduce((x, g) => x + g.l, 0);
  if (len < 1) return [];
  const count = Math.max(1, Math.round(len / gap));
  const out: { x: number; y: number; a: number; len: number }[] = [];
  for (let k = 0; k < count; k++) {
    let d = ((k + 0.5) / count) * len;
    for (const g of segs) {
      if (d <= g.l || g === segs[segs.length - 1]) {
        const t = g.l ? Math.min(1, d / g.l) : 0;
        out.push({ x: g.a[0] + (g.b[0] - g.a[0]) * t, y: g.a[1] + (g.b[1] - g.a[1]) * t, a: (Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]) * 180) / Math.PI, len });
        break;
      }
      d -= g.l;
    }
  }
  return out;
}

/** Šipky toku po potrubí: pohyb přes animateMotion (funguje i v Chrome 119), při omezeném pohybu stojí. */
/** Animace Kabel: čárky se září (vzhled kabelu auta od Vi). Sdílené pro cesty na obrázku i potrubí. */
function cablePaths(d: string, color: string, sw: number, cls: string, pd?: number, opacity = 1): unknown[] {
  return [1.5, 2 / 3].map((m, i) => svg`<path class="pflow a-cable ${cls}" d=${d} stroke=${color} stroke-width=${Math.round(sw * m * 10) / 10} style=${`${pd ? `--_pd:${pd};` : ""}opacity:${(i ? 1 : 0.3) * opacity}`}></path>`);
}

function pipeArrows(d: string, color: string, sw: number, rev: boolean, speed: number, still: boolean): unknown[] {
  let pts = polyPoints(d);
  if (rev) pts = [...pts].reverse();
  const gap = Math.max(30, sw * 6);
  const marks = alongPath(pts, gap);
  if (!marks.length) return [];
  const a = Math.max(2.5, sw * 0.55);
  const shape = `M${-a} ${-a} L${a * 0.7} 0 L${-a} ${a}`;
  const w = Math.max(1.5, sw * 0.4);
  if (still)
    return marks.map((m) => svg`<path class="parrow" d=${shape} stroke=${color} stroke-width=${w} transform=${`translate(${m.x} ${m.y}) rotate(${m.a})`}></path>`);
  const path = "M" + pts.map((q) => q.join(" ")).join(" L");
  const dur = Math.max(0.4, marks[0].len / (34 * speed));
  return marks.map((_, k) => svg`<path class="parrow" d=${shape} stroke=${color} stroke-width=${w}><animateMotion path=${path} dur=${`${Math.round(dur * 100) / 100}s`} begin=${`${-Math.round(((k / marks.length) * dur) * 100) / 100}s`} repeatCount="indefinite" rotate="auto"></animateMotion></path>`);
}

/** Šířka sloupce s historií po straně schématu na celé obrazovce (dotyková plocha a mezera, koment O151). */
const RP_SIDE = 56;

export interface HeatButton {
  entity?: string;
  name?: string;
  icon?: string;
  color?: string;
  /** Co barva obarví u zapnutého tlačítka: pozadí (výchozí), nebo ikonu (připomínka 113). */
  color_target?: "bg" | "icon";
  /** false = zapnuté tlačítko ve schématu bez barevného rámečku (koment O150). */
  ring?: boolean;
  /** Potvrzení zvlášť pro zapnutí a vypnutí (připomínky 70, 71); starší true / false platí pro obojí. */
  confirm?: boolean | ConfirmConfig;
  /** Starší společný text potvrzení, {name} = název (připomínky 39, 40). */
  confirm_text?: string;
  tap_action?: HaAction;
  hold_action?: HaAction;
  hold_window?: string;
  /** Tlačítko ve schématu (připomínka 64): přetahuje se jako část. */
  place?: "below" | "schema";
  x?: number;
  y?: number;
  size?: "s" | "m" | "l";
  show?: "icon" | "text" | "both";
  /** Pod schématem (připomínky 95, 98): vzhled tlačítka a šířka (auto = roztáhne se, fixed = `width` px). */
  style?: "label" | "stack" | "icon";
  width?: "auto" | "fixed";
  width_px?: number;
}

/** Tlačítko ve schématu: index v `buttons`, poloha a velikost na ploše schématu. */
interface BtnGeo {
  k: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HeatRule {
  entity?: string;
  state?: string;
  above?: number;
  below?: number;
  anim: "pulse" | "glow" | "blink";
  color?: string;
  /** card, schema nebo id části. */
  target?: string;
}

export interface HeatingCardConfig extends ModeCardConfig {
  outdoor_entity?: string;
  /** Čidla oken (návrh 35, bod 1): štítek „Okno otevřené“ a souhrn „… · okno otevřené“, když se topí. */
  window_entities?: string[] | string;
  season_entity?: string;
  season_texts?: { on?: string; off?: string };
  /** Co znamená zapnutá entita období: léto (výchozí), nebo zima (obrácení – připomínka 32). */
  season_on?: "summer" | "winter";
  /** Období v záhlaví (připomínka 2): ikona a text (výchozí), jen ikona, jen text, nic. */
  season_show?: "both" | "icon" | "text" | "none";
  /** Venkovní teplota v záhlaví (připomínka 3): ikona a hodnota (výchozí), jen ikona, jen hodnota, nic. */
  outdoor_show?: "both" | "icon" | "value" | "none";
  /** Popisek pod venkovní teplotou: false = bez popisku, text = vlastní (výchozí „venku“). */
  outdoor_label?: string | false;
  /** Štítky stavu pod tlačítky (připomínka 4: výchozí vypnuté). */
  tags?: boolean;
  /** Štítky stavu: pořadí a výběr (id částí a „cooling“), výchozí všechny části a chlazení (připomínky 58, 62). */
  tag_items?: string[];
  /** Skryté štítky (id částí nebo „cooling“). */
  tag_hide?: string[];
  /** Štítky stavu bez ikon. */
  tag_plain?: boolean;
  /** Vlastní text podtitulu; prázdné = souhrn stavu (připomínka 123). */
  subtitle?: string;
  /** Štítky za sebou (výchozí), nebo roztažené na celou šířku. */
  tag_layout?: "inline" | "fill";
  /** Ikony v záhlaví barevné (výchozí), nebo bez barev (připomínky 37, 38). */
  header_icons?: "color" | "plain";
  /** Animace podle stavu po cílech: card, schema nebo id části (sdílený formát AnimRule). */
  anim_rules?: Record<string, AnimRule[]>;
  /** Chlazení: přívod se přebarví do studené barvy. */
  cooling?: HeatRun;
  parts?: HeatPartConfig[];
  pipes?: {
    supply?: string;
    return?: string;
    hot_water?: string;
    circulation?: string;
    animation?: PipeAnim;
    width?: number;
    speed?: number;
    /** Energie: rychlost podle výkonu (výchozí, ve společném úseku součet) nebo stálá (koment O224). */
    speed_mode?: "power" | "fixed";
    /** Průtok (návrh 34, bod 11): entita l/min pro přívod (s), zpátečku (r), TUV (w) a cirkulaci (c); jen vodní potrubí. */
    flow_entities?: Partial<Record<"s" | "r" | "w" | "c", string>>;
    /** Průtok, při kterém tok jede nejrychleji (l/min, výchozí 30). */
    flow_max?: number;
  };
  /** Směr animace jednotlivých potrubí (klíč = id propojení). */
  /** Energie, Zjednodušené schéma: barva toků po skupinách – panely, síť, baterie, odběr (#281). */
  energy_colors?: Partial<Record<EnergyGroup, string>>;
  /** Návrh 19.1: přepínač Teď / Dnes v záhlaví (toggle: false = skrytý), výchozí zobrazení. */
  energy_today?: { toggle?: boolean; default?: "now" | "today" };
  /** Návrh 19.4: graf teplot pod schématem Topení. */
  temp_graph?: TempGraph;
  pipe_settings?: Record<string, { direction?: "forward" | "reverse" | "none"; via?: { x: number; y: number }; color?: string; path?: [number, number][]; run?: HeatRun | HeatRun[]; run_mode?: "any" | "all" }>;
  buttons?: HeatButton[] & ModeCardConfig["buttons"];
  /** Koment 505: pilulky ve schématu s potrubím (poloha v bodech schématu, jako tlačítka). */
  schema_marks?: ImgMark[];
  buttons_style?: "label" | "stack" | "icon" | "none";
  rules?: HeatRule[];
  /** Pozadí všech dlaždic (připomínka 143): výchozí z Nastavení Vi, sklo, podle stavu, bez, vlastní barva. */
  part_background?: TileBg;
  /** Barva pro part_background „state“ (rozsvícení) a „color“ (pevná barva). */
  part_bg_color?: string;
  /** Mezera navíc mezi ikonou a hodnotou všech dlaždic v px, 0–40 (koment O162). */
  value_gap?: number;
  /** Schéma: automatické dlaždice (výchozí) nebo obrázek s nakreslenými cestami (Vlastní, 27. 11. 2026). */
  schema?: "auto" | "image";
  /** Obrázek schématu Vlastní (/local/…), ztmavení 0–0,8, cesty toku a hodnoty na obrázku. */
  image?: string;
  image_dim?: number;
  /** Kde na plátně leží fotka [x, y, šířka, výška] v %; vznikne přetažením hodnoty nebo cesty za okraj (koment O265). */
  image_area?: [number, number, number, number];
  /** Druhá fotka „rozsvíceno“ (návrh 36, bod 3): plynule se prolne přes první, když je entita zapnutá. */
  image_on?: string;
  image_on_entity?: string;
  /** Fotka jako pozadí celé karty (návrh 36, bod 6): fotka do krajů, záhlaví a štítky na skle přes ni. */
  image_background?: boolean;
  /** Velikost všech prvků na obrázku v % (návrh 42). */
  marks_size?: number;
  flows?: ImgFlow[];
  marks?: ImgMark[];
  /** Pozadí za schématem (27. 11. 2026): výchozí, sklo, vlastní barva, žádné. */
  schema_background?: "glass" | "color" | "none";
  /** Barva pro schema_background „color“. */
  schema_bg_color?: string;
  /** Zjednodušená podoba: souhrn a štítky (výchozí), dlaždice, tok tepla (26. 11. 2026). */
  compact_style?: "summary" | "tiles" | "flow";
  /** Energie, zjednodušená: proužek baterie a rezerva (číslo nebo entita). */
  battery_bar?: boolean;
  battery_reserve?: number | string;
  /** Dlaždice: pořadí a skryté části. */
  compact_order?: string[];
  compact_hide?: string[];
  /** Tok tepla: zařízení v pořadí a řada tlačítek (výchozí ano). */
  flow?: FlowDevice[];
  flow_buttons?: boolean;
  /** Tlačítka (noční / nouzový režim…) zapnutá (výchozí) a jejich rozložení za sebou nebo na celou šířku (připomínky 161, 164). */
  buttons_show?: boolean;
  buttons_layout?: "inline" | "fill";
  /** Řádky: pořadí a skryté části (připomínka 162). */
  list_order?: string[];
  list_hide?: string[];
  /** Řádky: velikost ikon, názvů a stavů (připomínka 156). */
  list_icon_size?: number;
  /** Řada hodnot: svislé čáry mezi položkami (připomínka 165). */
  values_dividers?: boolean;
  /** Řada hodnot bez názvů zařízení (Energie, komentář 268). */
  values_names?: boolean;
  /** Energie, Stavová pilulka (návrh 16, #264): pořadí a skryté části, názvy pod hodnotou. */
  pill_order?: string[];
  pill_hide?: string[];
  pill_names?: boolean;
  /** Energie, Kruh výroby FVE (návrh 16, #265): „split“ = kam teče výroba, „value“ = jen výkon. */
  energy_ring?: { mode?: "split" | "value"; kwp?: number; parts?: string[]; colors?: Record<string, string>; color?: string };
  /** Stavové štítky (kompresor, odmrazování, nízký tarif, porucha…), rozložení a záře při poruše. */
  status?: StatusChip[];
  status_layout?: "inline" | "fill" | "icons";
  /** Poloha štítků: nahoře (výchozí), dole, vlevo, vpravo (27. 11. 2026). */
  status_pos?: StatusPos;
  /** Režimy: skupiny tlačítek z libovolných entit (Topení / Chlazení / Vypnuto, Komfort / Úspora). */
  mode_groups?: ModeGroup[];
  /** Režimy i v Zjednodušené podobě (výchozí ne). */
  modes_compact?: boolean;
  /** Minimalistická podoba: stavová pilulka (výchozí), kruh výkonu, řada hodnot; velikost. */
  minimal_style?: "pill" | "ring" | "temps";
  minimal_size?: "s" | "m" | "l";
  /** Pilulka a kruh: hlavní entita (prázdné = souhrn topení / výkon zdroje). */
  mini?: MiniItem;
  /** Řada hodnot. */
  mini_items?: MiniItem[];
  /** Kruh: ikony dole (id částí; výchozí spotřebiče). */
  mini_parts?: string[];
  /** Kruh: nastavení ikon dole podle id části (připomínka 182): ikona, název, barva při běhu, gesta. */
  mini_cfg?: Record<string, { icon?: string; name?: string; color?: string; tap_action?: HaAction; hold_action?: HaAction }>;
  /** Tvar všech dlaždic (připomínka 146): hranaté, mírně zaoblené, zaoblené (výchozí). */
  tile_shape?: "square" | "soft" | "round";
  /** Šipky přes Tecomat u − / + (výchozí ano u entit *.tc_*; false = nastavit hodnotu přímo). */
  tecomat?: boolean;
  /** Ekvitermní křivka pod schématem (show) a jako okno („curve“). */
  curve?: CurveConfig & { show?: boolean };
  /** Podoba: schéma (výchozí), řádky, zjednodušená (jeden řádek), minimalistická (dlaždice). */
  view?: "schema" | "list" | "compact" | "minimal";
  /** Telefon: starší volby; „scroll“ se už nepoužívá (připomínka 158), „landscape“ = auto_fullscreen. */
  mobile?: "fit" | "scroll" | "landscape";
  /** Telefon otočený na šířku: schéma automaticky přes celou obrazovku (25. 11. 2026). */
  auto_fullscreen?: boolean;
  /**
   * Přehrát den (návrh 34, bod 14): posuvník času pod schématem, toky a hodnoty podle historie posledních 24 h.
   * style: „collapse“ (výchozí) = Teď lištu sbalí na tlačítko Historie dne; „dim“ = lišta zůstane ztlumená.
   */
  replay?: { show?: boolean; style?: "collapse" | "dim" };
  /** Zámek rozložení v náhledu editoru (tažení vypnuto). */
  edit_lock?: boolean;
  /** Okna nastavení (karta Okno nastavení): id → nadpis a skupiny řádků. */
  windows?: Record<string, WindowConfig>;
}

/** Části výchozí karty (po přidání z výběru karet Vi): zdroj, TUV, akumulace a dům. */
const STUB_PARTS: { id: string; type: PartType; icon: string; find: RegExp[] }[] = [
  { id: "hp", type: "source", icon: "vi:heat-pump", find: [/vykon|power|compressor|kompresor/i, /heat.?pump|tepeln/i] },
  { id: "tuv", type: "dhw", icon: "vi:water-heater", find: [/tuv|dhw|hot.?water|boiler|bojler/i] },
  { id: "an", type: "buffer", icon: "vi:buffer-tank", find: [/akumul|buffer|nadrz|tank/i] },
  { id: "house", type: "house", icon: "vi:house", find: [/dum|house|indoor|vnitr|living|obyv/i] },
];

/** Najde entitu podle názvu (id nebo friendly_name) a domén. */
export function guessEntity(hass: HomeAssistant | undefined, re: RegExp[], domains: string[]): string | undefined {
  const all = Object.values(hass?.states ?? {}) as HassEntity[];
  for (const r of re) {
    const hit = all.find((s) => domains.includes(s.entity_id.split(".")[0]) && (r.test(s.entity_id) || r.test(String(s.attributes?.friendly_name ?? ""))));
    if (hit) return hit.entity_id;
  }
  return undefined;
}

export interface TempColor {
  on?: boolean;
  text?: boolean;
  ranges?: { to: number; color: string }[];
  smooth?: boolean;
  gradient?: ValueGradient;
  /** Entita požadované teploty pro plynulý přechod; bez ní hodnota z − / + (koment O51). */
  target?: string;
}

/** Plynulý přechod teploty vody: studená modrá → fialová → horká červená. */
export const WATER_GRADIENT = { from: 25, to: 55, cold: "#35c6ff", mid: "#a66be0", hot: "#ff4b3a" };

/** O kolik °C nad požadovanou teplotou je voda už červená. */
export const TARGET_OVER = 3;

/**
 * Plynulá barva podle požadované teploty (koment O51): na ní oranžovočervená, o 3 °C výš červená.
 * Vlastní horní mez (gradient.to) má přednost; bez požadované teploty platí WATER_GRADIENT.
 */
export function waterGradient(g: ValueGradient | undefined, target: number | undefined): ValueGradient {
  if (target === undefined || g?.to !== undefined) return { ...WATER_GRADIENT, ...g };
  return { ...WATER_GRADIENT, from: Math.min(WATER_GRADIENT.from, target - 20), hot: "#ff3030", ...g, to: target + TARGET_OVER, at: target, at_color: "#ff6a2b" };
}

/** Požadovaná teplota vody: zvolená entita, jinak entita z − / + (i podle stavu). */
export function waterTarget(hass: HomeAssistant | undefined, p: Pick<HeatPartConfig, "temp_color" | "step">): number | undefined {
  const s = p.step;
  const id = p.temp_color?.target || (s?.when && s.else && !runs(hass, s.when) ? s.else.entity : s?.entity);
  const st = id ? hass?.states?.[id] : undefined;
  if (!st) return undefined;
  const raw = /^(climate|water_heater)\./.test(id!) ? st.attributes?.temperature : st.state;
  const n = raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

/** Platí podmínka běhu? Bez stavu a meze: číslo > 0 nebo zapnuto. */
/** Podmínky běhu dlaždice nebo potrubí jako seznam (jedna podmínka i víc). */
export const runList = (r: HeatRun | HeatRun[] | undefined): HeatRun[] => (Array.isArray(r) ? r : r ? [r] : []).filter((x) => !!x?.entity);

/** Hlavní entita podmínky běhu (doba od změny, animace podle stavu, podrobnosti). */
export const runEntity = (r: HeatRun | HeatRun[] | undefined): string | undefined => runList(r)[0]?.entity;

/** Platí podmínky běhu? Bez podmínek undefined. */
export function runsAll(hass: HomeAssistant | undefined, r: HeatRun | HeatRun[] | undefined, mode?: "any" | "all"): boolean | undefined {
  const list = runList(r);
  if (!list.length) return undefined;
  return mode === "all" ? list.every((x) => runs(hass, x)) : list.some((x) => runs(hass, x));
}

export function runs(hass: HomeAssistant | undefined, r: HeatRun | undefined): boolean {
  const s = r?.entity ? hass?.states?.[r.entity]?.state : undefined;
  if (!r || s === undefined || s === "unavailable" || s === "unknown") return false;
  if (r.above !== undefined) return Number(s) > r.above;
  if (r.state !== undefined) return (Array.isArray(r.state) ? r.state : [r.state]).includes(s);
  const n = Number(s);
  return Number.isFinite(n) ? n > 0 : ["on", "heat", "heating", "open", "true", "home"].includes(s);
}

export const DEFAULT_RANGES = [
  { to: 35, color: "#35c6ff" },
  { to: 45, color: "#ffb43a" },
  { to: 100, color: "#ff4f4f" },
];

/** Návrh 19.3: barva baterie podle nabití (%): do 20 červená, do 50 oranžová, výš zelená. */
export const BATTERY_RANGES = [
  { to: 20, color: "#ff5d5d" },
  { to: 50, color: "#ffb43a" },
  { to: 100, color: "#3fcf7a" },
];

/** Název uzlu bez vlastního jména: uzly přidané uživatelem (n3…) mají jen číslo. */
export function nodeName(t: (k: string, v?: Record<string, string>) => string, id: string): string {
  const own = /^n(\d+)$/.exec(id);
  return own ? t("heat.node_own", { n: own[1] }) : t(`heat.node_${id}`);
}

/** Účinná barva podle hodnoty: baterie má barvu ikony i hodnoty výchozí zapnutou (návrh 19.3). */
export function tcOf(p: { type?: string; temp_color?: TempColor }): { on?: boolean; text?: boolean; ranges: { to: number; color: string }[]; gradient?: ValueGradient } {
  const c = p.temp_color ?? {};
  const bat = p.type === "battery";
  const ranges = c.ranges?.length ? c.ranges : bat ? BATTERY_RANGES : DEFAULT_RANGES;
  return { on: bat ? c.on !== false : c.on, text: bat ? c.text !== false : c.text, ranges, gradient: !bat && c.smooth ? { ...WATER_GRADIENT, ...c.gradient } : undefined };
}

/** Návrh 19.4: graf teplot pod schématem Topení (stejné volby jako graf Energie). */
export interface TempGraph {
  show?: boolean;
  /** Řady: „outdoor“ = venkovní teplota, jinak id části (její hodnota). */
  series?: string[];
  period?: "today" | "24" | "6" | "custom";
  hours?: number;
  kind?: GraphKind;
  height?: number;
  y_axis?: "none" | "minmax" | "grid";
  x_axis?: "none" | "time";
  smooth?: boolean;
  line_width?: number;
  legend?: boolean;
  colors?: Record<string, string>;
  /** Předpověď venkovní teploty čárkovaně za „teď“ (návrh 33, bod 5): entita, atribut, délka v hodinách. */
  forecast?: string;
  forecast_attribute?: string;
  future?: number;
}

/** Barvy řad grafu Topení podle pořadí (tokeny se záložní hodnotou). */
export const TG_COLORS = ["var(--vi-color-accent-1, #35c6ff)", "var(--vi-color-heat, #ffa726)", "var(--vi-status-ok, #3fcf7a)", "var(--vi-color-accent-2, #b388ff)", "var(--vi-status-warn, #ffb43a)"];

/** Návrh 19.1: energie ve Wh z bodů výkonu (W) od `from` do `now`; dir 1 = kladná část, −1 = záporná. */
export function integrateWh(points: { t: number; v: number }[], from: number, now: number, dir: 1 | -1 = 1): number {
  let wh = 0;
  for (let i = 0; i < points.length; i++) {
    const a = Math.max(from, points[i].t);
    const b = Math.min(now, i + 1 < points.length ? points[i + 1].t : now);
    if (b <= a || !Number.isFinite(points[i].v)) continue;
    const w = dir > 0 ? Math.max(0, points[i].v) : Math.max(0, -points[i].v);
    wh += (w * (b - a)) / 3.6e6;
  }
  return wh;
}

const ICON_OF: Record<PartType, string> = {
  source: "vi:heat-pump",
  booster: "vi:electric-boiler",
  valve: "vi:valve-3way",
  dhw: "vi:water-heater",
  buffer: "vi:buffer-tank",
  house: "vi:house",
  circulation: "vi:grundfos-alpha2",
  label: "mdi:tag-outline",
  pv: "vi:solar-panel",
  inverter: "vi:inverter",
  grid: "vi:power-pylon",
  battery: "vi:battery",
  home: "vi:house",
  load: "vi:ev-charger",
  pool: "vi:pool",
  pump: "vi:pool-pump",
  filter: "vi:sand-filter",
  hrv: "vi:hrv",
  room_in: "vi:air-vent",
  room_out: "vi:air-vent",
  outside: "vi:weather-partlycloudy",
};

/** Barvy toků energie podle druhu části (tokeny s výchozí hodnotou). */
export type EnergyGroup = "pv" | "grid" | "battery" | "use";
/** Skupina toku Energie podle části: panely, síť, baterie, jinak odběr (dům i spotřebiče, #281). */
export function energyGroup(t: PartType | undefined): EnergyGroup {
  return t === "pv" || t === "grid" || t === "battery" ? t : "use";
}

export const ENERGY_COLOR: Partial<Record<PartType, string>> = {
  pv: "var(--vi-color-energy-pv, #ffb43a)",
  grid: "var(--vi-color-energy-grid, #9b8cff)",
  battery: "var(--vi-color-energy-battery, #3fcf7a)",
  home: "var(--vi-color-energy-home, #ff4fa3)",
  load: "var(--vi-color-energy-load, #35c6ff)",
};

/** Stav kreslení schématu Vlastní v náhledu editoru (jeden editor najednou). */
/** `fs`: úpravy přes celou obrazovku zůstávají otevřené i bez výběru (ukončí je jen Hotovo nebo Esc). */
const imgEdit: { sel?: string; draw: boolean; msel?: string; pending?: ImgFlow; panel?: boolean; fs?: boolean; nosnap?: boolean } = { draw: false };
export const IMG_EDIT_EVENT = "vi-img-edit";
/** Krok zpět / Krok vpřed pro úpravy na obrázku (komentář 241): stavy cest a hodnot jako JSON. */
const imgHist: { undo: string[]; redo: string[] } = { undo: [], redo: [] };
/** Šířka obrázku v náhledu editoru: pilulky v celé obrazovce se zvětší ve stejném poměru jako obrázek (29. 11.). */
const imgPreview = { w: 0 };
/** Šířka obrázku na skutečné kartě v panelu (podle jejích prvků), ať jsou v kreslení stejně velké (koment 631). */
const imgCardWidth = new Map<string, number>();
/** Krok zpět / vpřed u Zjednodušeného schématu Energie: historii drží editor, karta v náhledu jen ukáže tlačítka (dávka A, bod 3). */
export const schemaHist = { undo: 0, redo: 0 };

/** Celou obrazovku zapnula karta Vi (náhled v editoru se znovu vytváří, proto mimo instanci). */
const fsState = { went: false };
/** Okno celé obrazovky editoru je otevřené (karta pak celou obrazovku prohlížeče neukončí). */
let imgFsOpen = false;

/** Celá obrazovka prohlížeče pro úpravy schématu Vlastní z editoru (komentář 220). */
export function imgFullscreen(on: boolean): void {
  imgFsOpen = on;
  try {
    if (on && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      fsState.went = true;
      void document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => (fsState.went = false));
    } else if (!on && fsState.went && document.fullscreenElement) {
      fsState.went = false;
      (screen as { orientation?: { unlock?: () => void } }).orientation?.unlock?.();
      void document.exitFullscreen?.().catch(() => undefined);
    }
  } catch {
    /* prohlížeč celou obrazovku nedovolí */
  }
}

/** Vybraná cesta a kreslení – sdílí náhled karty i editor (komentáře 196, 200). */
export function imgEditState(): { sel?: string; draw: boolean; msel?: string; panel?: boolean; fs?: boolean } {
  return { sel: imgEdit.sel, draw: imgEdit.draw, msel: imgEdit.msel, panel: imgEdit.panel, fs: imgEdit.fs };
}

/** Přichytávání zapnuté (sdílené pro obrázek i klasické schéma; koment O77). */
export function snapOn(): boolean {
  return !imgEdit.nosnap;
}

export function toggleSnap(): void {
  imgEdit.nosnap = !imgEdit.nosnap;
}

/** Otevře úpravy přes celou obrazovku bez výběru (komentář 256). */
/** Jiný obrázek (Obrázková karta): kroky zpět patřily k předchozímu. */
export function imgForget(): void {
  imgDeselect();
  imgHist.undo = [];
  imgHist.redo = [];
}

export function imgOpenFs(): void {
  imgDeselect();
  imgEdit.fs = true;
  window.dispatchEvent(new CustomEvent(IMG_EDIT_EVENT));
}

/** Zruší výběr cesty i hodnoty, celá obrazovka zůstane otevřená (29. 11.: klepnutí na obrázek). */
export function imgDeselect(): void {
  blurActive();
  imgEdit.sel = imgEdit.msel = imgEdit.pending = undefined;
  imgEdit.draw = false;
  imgEdit.panel = false;
  window.dispatchEvent(new CustomEvent(IMG_EDIT_EVENT));
}

/** Dotykové zařízení: nastavení vybraného se ukáže hned v panelu, bez ⚙ (koment 530). */
function coarsePtr(): boolean {
  try {
    return window.matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

/** Klepnutí vedle zruší výběr i psaní v poli nastavení (kurzor dál neblikal, koment 526). */
export function blurActive(): void {
  let el: Element | null = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) (el as HTMLElement).blur();
}

export function setImgEdit(sel: string | undefined, draw: boolean, pending?: ImgFlow): void {
  imgEdit.pending = sel && pending?.id === sel ? pending : sel && imgEdit.pending?.id === sel ? imgEdit.pending : undefined;
  imgEdit.sel = sel;
  imgEdit.draw = !!sel && draw;
  imgEdit.msel = undefined;
  imgEdit.fs = !!sel;
  // Vybraná cesta nebo konec úprav zruší i výběr plochy (koment 495).
  imgEdit.panel = !!sel && !draw && coarsePtr();
  window.dispatchEvent(new CustomEvent(IMG_EDIT_EVENT));
}

/** Panel ⚙ s nastavením vybrané cesty nebo hodnoty v celé obrazovce (návrh 15). */
export function setImgPanel(on: boolean): void {
  imgEdit.panel = on;
  window.dispatchEvent(new CustomEvent(IMG_EDIT_EVENT));
}

/** Vybraná hodnota (pilulka) na obrázku – posouvá se přes celou obrazovku (komentář 217). */
export function setImgMark(id: string | undefined): void {
  imgEdit.sel = undefined;
  imgEdit.draw = false;
  imgEdit.pending = undefined;
  imgEdit.msel = id;
  if (id) imgEdit.fs = true;
  imgEdit.panel = !!id && coarsePtr();
  window.dispatchEvent(new CustomEvent(IMG_EDIT_EVENT));
}

/** Nová cesta: vybere se a kreslí, do konfigurace se zapíše až s prvním bodem (komentář 214). */
/** Ikony Vi k přidání do schématu Rekuperace (＋ Přidat → Ikona Vi). */
/** Ikony ＋ Přidat → Zařízení podle karty (návrh 47). */
export const ICON_CHOICES_HEAT = ["vi:heat-pump", "vi:pump", "vi:water-heater", "vi:radiator", "vi:floor-heating", "vi:water-valve", "vi:fan", "vi:weather-sunny"];
export const ICON_CHOICES_POOL = ["vi:pump", "vi:pool", "vi:heat-pump", "vi:water-valve", "vi:sprinkler", "vi:thermometer", "vi:fan", "vi:weather-sunny"];
export const ICON_CHOICES_ENERGY = ["vi:solar-panel", "vi:battery", "vi:energy-meter", "vi:power-pylon", "vi:home-power", "vi:outlet", "vi:heat-pump", "vi:water-heater", "vi:fan"];
export const ICON_CHOICES_PICTURE = ["vi:fan", "vi:pump", "vi:heat-pump", "vi:solar-panel", "vi:battery", "vi:water-valve", "vi:outlet", "vi:weather-sunny"];
export const ICON_CHOICES_CAR = ["vi:outlet", "vi:solar-panel", "vi:battery", "vi:energy-meter", "vi:garage-door", "vi:gate-sliding", "vi:fan", "vi:weather-sunny"];
/** Ikony Rekuperace (vzduchotechnika). */
export const ICON_CHOICES = ["vi:duct-fan", "vi:damper", "vi:air-valve", "vi:air-valve-top", "vi:duct-filter", "vi:hrv", "vi:fan", "vi:weather-sunny"];

export function newImgFlow(existing: { id: string }[], defaults: Partial<ImgFlow> = {}): void {
  let n = existing.length + 1;
  while (existing.some((f) => f.id === `f${n}`)) n++;
  // Kreslit se nikdy nezapne samo, zapíná se tlačítkem ✎ Kreslit (komentář 240).
  // Hostitel (Rekuperace, koment 657) dá nové cestě rovnou vzhled trubky.
  setImgEdit(`f${n}`, false, { ...defaults, id: `f${n}`, points: [] });
}

/** Je otevřený dialog úprav karty v HA (editor karty)? */
function haEditDialogOpen(): boolean {
  try {
    // Zavřený dialog v DOM zůstává, jen je prázdný: otevřený má uvnitř ha-dialog (ověřeno v HA 2026.11).
    const ds = document.querySelector("home-assistant")?.shadowRoot?.querySelectorAll("hui-dialog-edit-card, hui-dialog-create-card") ?? [];
    return [...ds].some((d) => !!d.shadowRoot?.querySelector("ha-dialog, ha-md-dialog, ha-adaptive-dialog, ha-wa-dialog"));
  } catch {
    return false;
  }
}

/** Úsek cesty nejblíž bodu q (body v % obrázku, ratio = výška / šířka); -1 = žádný. */
/** Nejmenší vzdálenost bodu od lomené čáry (v % šířky obrázku). */
export function polyDist(pts: [number, number][], q: [number, number], ratio: number): number {
  let bd = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = [pts[i][0], pts[i][1] * ratio];
    const [bx, by] = [pts[i + 1][0], pts[i + 1][1] * ratio];
    const qy = q[1] * ratio;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const k = l2 ? Math.min(1, Math.max(0, ((q[0] - ax) * dx + (qy - ay) * dy) / l2)) : 0;
    bd = Math.min(bd, Math.hypot(q[0] - (ax + k * dx), qy - (ay + k * dy)));
  }
  return bd;
}

export function nearestSegment(pts: [number, number][], q: [number, number], ratio: number): number {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay0] = pts[i];
    const [bx, by0] = pts[i + 1];
    const ay = ay0 * ratio;
    const by = by0 * ratio;
    const qy = q[1] * ratio;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const k = l2 ? Math.min(1, Math.max(0, ((q[0] - ax) * dx + (qy - ay) * dy) / l2)) : 0;
    const d = Math.hypot(q[0] - (ax + k * dx), qy - (ay + k * dy));
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** Tokenová barva s výchozí hodnotou (pevná hodnota jen uvnitř var()). */
const V = (name: string, def: string) => `var(--vi-${name}, ${def})`;

export interface Layout {
  geo: PartGeometry[];
  W: number;
  H: number;
  /** Plocha pro hledání tras (větší, než se nakonec ukáže); zobrazená W × H se ořízne podle obsahu. */
  RW?: number;
  RH?: number;
  btns?: BtnGeo[];
}

/**
 * Prázdný okraj nahoře a dole uvnitř kreslené ikony (podíl velikosti), změřený jednou pro každou ikonu.
 * Dlaždice pak nemá nad a pod obrázkem zbytečné místo (26. 11. 2026).
 */
const ICON_TRIM = new Map<string, [number, number, number, number]>();
/** Karty Topení na stránce: po změření nové ikony se překreslí všechny, které ji používají. */
const TRIM_CARDS = new Set<{ trimChanged(): void }>();

/** Změří prázdný okraj ikony; false = ikona ještě není vidět (změří se příště). */
function measureTrim(el: Element & { icon?: string }): boolean {
  const name = el.icon;
  if (!name || ICON_TRIM.has(name)) return false;
  const svg = el.shadowRoot?.querySelector("svg") as SVGSVGElement | null;
  if (!svg) {
    if (el.shadowRoot?.querySelector("ha-icon, .fallback")) ICON_TRIM.set(name, [0, 0, 0, 0]);
    return false;
  }
  try {
    // Jen viditelné tvary (záře, proudění a světlo ve vypnutém stavu mají průhlednost 0 a nepočítají se).
    const box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    const hidden = (e: Element): boolean => {
      for (let x: Element | null = e; x && x !== svg; x = x.parentElement) {
        const cs = getComputedStyle(x);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return true;
      }
      return false;
    };
    for (const e of svg.querySelectorAll("path, rect, circle, ellipse, polygon, polyline, line, image, text")) {
      if (e.closest("defs, clipPath, mask, pattern, linearGradient, radialGradient") || hidden(e)) continue;
      const q = e.getBoundingClientRect();
      if (!q.width && !q.height) continue;
      l = Math.min(l, q.left);
      t = Math.min(t, q.top);
      r = Math.max(r, q.right);
      b = Math.max(b, q.bottom);
    }
    if (!Number.isFinite(l)) return false;
    const cut = (v: number) => Math.min(0.35, Math.max(0, v - 0.02));
    ICON_TRIM.set(name, [cut((t - box.top) / box.height), cut((box.bottom - b) / box.height), cut((l - box.left) / box.width), cut((box.right - r) / box.width)]);
    return true;
  } catch {
    ICON_TRIM.set(name, [0, 0, 0, 0]);
    return false;
  }
}

/** Texty karty pro Vzhled → Písmo: nadpis a řádek souhrnu (připomínky 25. 11. 2026). */
/** Nejmenší šířka podle podoby (připomínka 166): schéma od poloviny, ostatní užší. */
const WIDTH_MIN_COLS: Record<CardWidth, number> = { quarter: 3, third: 4, half: 6, two_thirds: 8, full: 12 };
/** Volný okraj kolem schématu při kreslení nového potrubí (koment 514: kreslit jde i za okraj). */
const ADD_PAD = 60;
export function heatMinWidth(c: {
  view?: string;
  minimal_style?: string;
  compact_style?: string;
  mini_items?: unknown[];
  outdoor_entity?: string;
  parts?: { type?: string; value?: { entity?: string } }[];
}): CardWidth {
  if (c.view === "minimal" && c.minimal_style === "temps") {
    // Řada hodnot: čím víc hodnot, tím víc místa (5 a víc jen přes celou šířku).
    const own = Array.isArray(c.mini_items) ? c.mini_items.length : 0;
    const n = own || Math.min(6, (c.outdoor_entity ? 1 : 0) + (Array.isArray(c.parts) ? c.parts.filter((p) => p && p.type !== "valve" && p.type !== "label" && p.value?.entity).length : 0));
    return n >= 5 ? "full" : n === 4 ? "two_thirds" : "half";
  }
  if (c.view === "minimal") return "third";
  // Tok tepla: ikony s popisky a potrubím se do poloviny sekce nevejdou.
  if (c.view === "compact" && c.compact_style === "flow") return "two_thirds";
  return "half";
}

export const HEATING_TEXT_SPECS: TextSpec[] = [
  { id: "name", label: "editor.text_name", selector: ".title", sizeToken: "font-size-title", weightToken: "font-weight-title" },
  { id: "subtitle", label: "editor.text_subtitle", selector: ".hrow-t .pline", sizeToken: "font-size-status", weightToken: "font-weight-label" },
  // Názvy dlaždic (připomínka 131).
  { id: "part_name", label: "heat.ed_font_tiles", selector: ".pname" },
  // Řádky pod hodnotou dlaždice (koment O223).
  { id: "part_line", label: "heat.ed_font_tile_lines", selector: ".pline.tline" },
  // Podoba Řádky (připomínka 156): názvy, stavy pod názvem a hodnoty zvlášť.
  { id: "row_name", label: "heat.ed_font_row_names", selector: ".hrow-t > b" },
  { id: "row_line", label: "heat.ed_font_row_lines", selector: ".hrow-t .pline" },
  { id: "row_value", label: "heat.ed_font_row_values", selector: ".hrow-v", sizeToken: "font-size-value" },
];

/** Energie (návrh 14, bod 5): navíc hodnota dlaždice, štítky a popisky grafu. Topení beze změny. */
export const ENERGY_TEXT_SPECS: TextSpec[] = [
  ...HEATING_TEXT_SPECS,
  { id: "part_value", label: "heat.ed_font_tile_values", selector: ".pval", sizeToken: "font-size-value" },
  { id: "tags", label: "heat.ed_font_tags", selector: ".htag", sizeToken: "font-size-small", weightToken: "font-weight-label" },
  { id: "graph", label: "heat.ed_font_graph", selector: ".eg-leg, .eg-x, .eg-y", sizeToken: "graph-axis-size" },
];

/**
 * Pořadí štítků stavu: nejdřív uložené pořadí, pak ostatní (i nově přidané části) – spotřebiče, zdroje,
 * cirkulace a chlazení.
 */
export function tagOrder(parts: { id: string; type: string }[], saved?: string[]): string[] {
  const rank = (t: string) => ["house", "dhw", "buffer", "source", "booster", "circulation"].indexOf(t);
  const all = [...parts.filter((p) => p.type !== "valve" && p.type !== "label").sort((a, b) => rank(a.type) - rank(b.type)).map((p) => p.id), "cooling"];
  const first = Array.isArray(saved) ? saved.filter((id) => all.includes(id)) : [];
  return [...first, ...all.filter((id) => !first.includes(id))];
}

/** Nejbližší místo na obvodu dlaždice (strana a poloha 5–95 % po 5 %) pro uzel. */
export function projectNode(g: { x: number; y: number; w: number; h: number; grow?: number }, q: { x: number; y: number }): { side: "l" | "r" | "t" | "b"; pos: number; x: number; y: number } {
  const dist = { l: Math.abs(q.x - g.x), r: Math.abs(q.x - g.x - g.w), t: Math.abs(q.y - g.y), b: Math.abs(q.y - g.y - g.h) };
  const side = (Object.keys(dist) as ("l" | "r" | "t" | "b")[]).sort((a, b) => dist[a] - dist[b])[0];
  const f = side === "l" || side === "r" ? (q.y - g.y) / sideLen(g) : (q.x - g.x) / g.w;
  const pos = Math.min(0.95, Math.max(0.05, Math.round(f * 20) / 20));
  const x = side === "l" ? g.x : side === "r" ? g.x + g.w : g.x + pos * g.w;
  const y = side === "t" ? g.y : side === "b" ? g.y + g.h : g.y + pos * sideLen(g);
  return { side, pos, x, y };
}

/**
 * Potvrzení přepínače: nové { turn_on, turn_off } (zvlášť zapnutí a vypnutí, připomínky 70, 71), starší
 * confirm: true / false s jedním textem confirm_text platí pro obojí. Výchozí = potvrzovat obojí.
 */
export function confirmOf(x: { confirm?: boolean | ConfirmConfig; confirm_text?: string }): ConfirmConfig {
  if (x.confirm && typeof x.confirm === "object") return x.confirm;
  if (x.confirm === false) return {};
  const v = x.confirm_text || true;
  return { turn_on: v, turn_off: v };
}

/**
 * Délka cyklu animace toku zaokrouhlená na stupně (×1,35). Každá změna délky animaci restartuje
 * („cukne“, komentář 334), proto se mění jen při výrazné změně výkonu, ne při každém novém měření.
 */
export function stepPd(x: number): number {
  if (!Number.isFinite(x) || x <= 0) return 1;
  const n = Math.round(Math.log(x) / Math.log(1.35));
  return Math.round(1.35 ** n * 100) / 100;
}

export class ViHeatingCard extends ViModeCard {
  private ro?: ResizeObserver;
  private stageWidth = 0;
  private widthBefore = 0;
  private widthAt = 0;
  private widthLock?: { lo: number; hi: number };

  static getConfigElement(): HTMLElement {
    return document.createElement(HEATING_CARD_EDITOR);
  }

  /** Výchozí karta: obvyklé schéma s entitami, které se podaří najít (co chybí, ukáže pomlčku). */
  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const parts = STUB_PARTS.map((p) => {
      const value = guessEntity(hass, p.find, p.type === "source" ? ["sensor"] : ["sensor"]);
      const base: HeatPartConfig = { id: p.id, type: p.type, icon: p.icon };
      if (value) base.value = { entity: value };
      if (p.type === "dhw") base.temp_color = { on: true, ranges: DEFAULT_RANGES };
      return base;
    });
    return {
      outdoor_entity: guessEntity(hass, [/venk|outdoor|outside|exterior/i], ["sensor"]),
      parts,
    };
  }

  private get hc(): HeatingCardConfig {
    return (this.config ?? {}) as HeatingCardConfig;
  }

  /** Pozadí za schématem (Vzhled → Pozadí schématu). */
  private schemaBgCls(): string {
    const b = this.hc.schema_background;
    return b === "glass" || b === "color" || b === "none" ? `sbg-${b}` : "";
  }

  private schemaBgStyle(): string {
    const c = this.hc.schema_bg_color;
    return this.hc.schema_background === "color" && typeof c === "string" && /^[#a-z0-9(),.\s%-]+$/i.test(c) ? `--_sbg:${c};` : "";
  }

  // ---------- schéma Vlastní: obrázek, cesty toku, hodnoty (27. 11. 2026) ----------

  /** Schéma Vlastní má jen karta Energie; Topení je hotové bez něj (27. 11. 2026). */
  protected imageAllowed(): boolean {
    return false;
  }

  protected imageMode(): boolean {
    const i = this.hc.image;
    return this.imageAllowed() && this.hc.schema === "image" && typeof i === "string" && (i.startsWith("media-source://") || /^[^"'()<>\\]+$/.test(i));
  }

  /** Adresa obrázku: cesta, nebo soubor z Médií HA (po zjištění adresy se karta překreslí). */
  protected imgUrl(v: string | undefined): string | undefined {
    if (!v) return undefined;
    return mediaUrl(this.hass, viFresh(v), () => {
      if (this.config) this.config = { ...this.config };
    });
  }

  /** Přepínač obrázků nad obrázkem (Obrázková karta, návrh 42). */
  protected imageTabs(): unknown {
    return nothing;
  }

  /** Tlačítko v rohu obrázku (celá obrazovka, Obrázková karta). */
  protected imageCorner(): unknown {
    return nothing;
  }

  /** Plochy místností na obrázku (jen Obrázková karta). */
  protected areasAllowed(): boolean {
    return false;
  }

  protected imgRatio = 0.5;


  /** Fotka jako pozadí karty (návrh 36, bod 6): jen schéma Obrázek na nástěnce (ne celá obrazovka). */
  private ibgOn(): boolean {
    return this.imageMode() && this.hc.image_background === true && !this.land && !this.schemaOnly;
  }

  /** Fotka „rozsvíceno“ (návrh 36, bod 3): platná cesta a entita. */
  private imgOn(): boolean {
    const i = this.hc.image_on;
    return typeof i === "string" && (i.startsWith("media-source://") || /^[^"'()<>\\]+$/.test(i)) && !!this.hc.image_on_entity;
  }

  /** Světlo svítí: zapnuto (světlo, vypínač) nebo nenulová hodnota. */
  private imgLit(): boolean {
    const s = this.hass?.states?.[this.hc.image_on_entity ?? ""]?.state;
    return s === "on" || s === "open" || (s !== undefined && Number(s) > 0);
  }

  /** Další vrstvy obrázku nad fotkou (Obrázková karta: rozsvícená světla, den a noc). */
  protected imageLayers(): unknown {
    return nothing;
  }

  /** Ikona, kterou přidá ＋ Přidat → Ikona Vi. */
  private addIcon?: string;

  /** Výchozí vzhled nové cesty (Rekuperace: trubka). */
  protected newFlowDefaults(): Partial<ImgFlow> {
    const d = (this.hc as { flow_defaults?: Partial<ImgFlow> }).flow_defaults;
    return d && typeof d === "object" ? d : {};
  }

  /** Šipky posunu vybraného prvku (koment 651: u Rekuperace nejsou). */
  protected nudgeAllowed(): boolean {
    return (this.hc as { nudge?: boolean }).nudge !== false;
  }

  /** Ikony Vi a Obrázek v nabídce ＋ Přidat (návrh 47: všude kromě hostitele s icons: false, Robot). */
  protected iconsAllowed(): boolean {
    return (this.hc as { icons?: boolean }).icons !== false;
  }

  /** Ikony v nabídce ＋ Přidat → Zařízení; hostitel je může dát volbou icon_choices (návrh 47). */
  protected iconChoices(): string[] {
    const own = (this.hc as { icon_choices?: unknown }).icon_choices;
    return Array.isArray(own) && own.length ? own.filter((x): x is string => typeof x === "string") : this.defaultIconChoices();
  }

  /** Výchozí ikony karty (Topení). */
  protected defaultIconChoices(): string[] {
    return ICON_CHOICES_HEAT;
  }

  /** Přichytávání do přímky a prostřední úchyt úseku (návrh 47: všude kromě hostitele s polar: false, Robot). */
  protected polarAllowed(): boolean {
    return (this.hc as { polar?: boolean }).polar !== false;
  }

  /** Podržení na trubce ji rozpojí (koment 656, jen Rekuperace). */
  protected pipeSplitAllowed(): boolean {
    return (this.hc as { pipe_split?: boolean }).pipe_split === true;
  }

  /** Plocha pro ťuknutí na obrázek mimo hodnoty (Obrázková karta). */
  protected imageHit(): unknown {
    return nothing;
  }

  /** Cesty toku na obrázku (Obrázková karta je nenabízí). */
  protected flowsAllowed(): boolean {
    return true;
  }

  private coarse(): boolean {
    try {
      return window.matchMedia("(pointer: coarse)").matches;
    } catch {
      return false;
    }
  }

  /** Dotykové zařízení na výšku: místo celé obrazovky výzva otočit. */
  private portraitTouch(): boolean {
    try {
      return this.coarse() && window.matchMedia("(orientation: portrait)").matches;
    } catch {
      return false;
    }
  }

  /**
   * Jen schéma Vlastní přes celou obrazovku: tuto kartu vytváří editor uvnitř svého okna celé obrazovky
   * (komentáře 219, 220); karta v náhledu HA celou obrazovku nedělá.
   */
  schemaOnly = false;
  /** Podíl výšky obrazovky pro schéma v celé obrazovce editoru (telefon na výšku s nastavením pod ním, #278). */
  fsFrac = 1;

  /** Je něco vybrané k úpravě (cesta nebo hodnota)? */
  private imgPicked(): boolean {
    return (!!this.imgSel && this.imgFlows().some((f) => f.id === this.imgSel)) || (!!imgEdit.msel && this.imgMarks().some((m) => m.id === imgEdit.msel));
  }
  // Výběr cesty a kreslení přežije nové vytvoření karty v náhledu editoru HA (komentáře 193, 194).
  private get imgSel(): string | undefined {
    return imgEdit.sel;
  }
  private set imgSel(v: string | undefined) {
    setImgEdit(v, imgEdit.draw);
  }
  private get imgDraw(): boolean {
    return imgEdit.draw;
  }
  private set imgDraw(v: boolean) {
    setImgEdit(imgEdit.sel, v);
  }
  private onImgEdit = (): void => {
    if (!this.imageAllowed() || this.hc?.schema !== "image") return;
    // Hotovo: rozpracovaný stav zahodit, náhled ukáže uloženou konfiguraci (29. 11.: po sjednocení zůstala stará cesta).
    if (!imgEdit.sel && !imgEdit.msel) {
      for (const h of [this.mkHold, this.ptHold, this.imgSeg]) window.clearTimeout(h?.timer);
      this.mkHold = this.ptHold = this.imgSeg = undefined;
      this.imgDrag = undefined;
      this.imgDraft = undefined;
      this.segAsk = undefined;
    }
    this.requestUpdate();
    // Telefon na výšku: posunout na náhled s výzvou k otočení (komentář 220).
    if (!this.schemaOnly && (imgEdit.sel || imgEdit.msel) && this.editing() && this.portraitTouch())
      void this.updateComplete.then(() => requestAnimationFrame(() => this.scrollIntoView({ block: "center", behavior: "smooth" })));
  };
  private imgDraft?: { flows: ImgFlow[]; marks: ImgMark[] };
  private imgDrag?: { kind: "point"; f: number; i: number; moved?: boolean; sx?: number; sy?: number; links?: [number, number][] } | { kind: "seg"; f: number; i: number; start: [number, number]; sx: number; sy: number; moved?: boolean; pts: { fi: number; pi: number; p: [number, number] }[] } | { kind: "mark"; m: number; off: [number, number] } | { kind: "area"; f: number; start: [number, number]; pts: [number, number][] };
  /** Vodicí čáry při tažení prvku (návrh 42). */
  private imgGuide?: { x?: number; y?: number };
  /** Polární přichytávání (koment 660): pomocná čára od předchozího bodu po 45°; snap = drží se směru. */
  private imgPolar?: { a: [number, number]; b: [number, number]; snap: boolean };

  /** Prvky Obrázek (dům, jednotka…): posuvné, pod cestami a hodnotami (koment 647). */
  private imgElements(marks: ImgMark[], edit: boolean): unknown {
    return marks.map((m, mi) => {
      if (m.kind !== "image" || !m.image) return nothing;
      const w = Math.min(200, Math.max(1, Number(m.w) || 30));
      const sel = edit && imgEdit.msel === m.id;
      return html`<img class="iimg ${edit ? "drag" : ""} ${sel ? "msel" : ""}" data-mi=${mi} src=${this.imgUrl(m.image) ?? m.image} alt="" draggable="false"
        style=${`left:${Number(m.x ?? 50)}%;top:${Number(m.y ?? 50)}%;width:${w}%`} />`;
    });
  }

  /** Prostřední úchyty úseků vybrané cesty; jen na dost dlouhém úseku, ať nepřekryjí body. */
  private midHandles(pts: [number, number][], fi: number): unknown {
    const bw = this.shadowRoot?.querySelector(".ischema")?.getBoundingClientRect().width || 1000;
    const bh = bw * (this.imgRatio || 0.5);
    return pts.slice(1).map((b, i) => {
      const a = pts[i];
      const dx = ((b[0] - a[0]) * bw) / 100;
      const dy = ((b[1] - a[1]) * bh) / 100;
      if (Math.hypot(dx, dy) < 44) return nothing;
      const deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
      return html`<div class="imid" data-fi=${fi} data-seg=${i} style=${`left:${(a[0] + b[0]) / 2}%;top:${(a[1] + b[1]) / 2}%;rotate:${deg}deg`}></div>`;
    });
  }

  /** Zvětšitelné plátno jen u hostitele s volbou grow a prázdným pozadím (Rekuperace). */
  private growOn(): boolean {
    const c = this.hc as { grow?: boolean; image?: string };
    return c.grow === true && (!c.image || /prazdno\.svg|^data:image\/svg\+xml/.test(c.image));
  }

  /** Zvětšitelné plátno kolem fotky (koment O265); ne u fotky na pozadí celé karty. */
  protected photoGrow(): boolean {
    return !!this.hc?.image && this.hc.image_background !== true && !this.growOn();
  }

  private photoArea(): PhotoArea | undefined {
    return this.photoGrow() ? photoArea(this.hc.image_area) : undefined;
  }

  /** Prvky jdou táhnout i za okraj plátna. */
  private canGrow(): boolean {
    return this.growOn() || this.photoGrow();
  }

  /** Plátno kolem fotky podle prvků: přepočítá souřadnice a vrátí novou polohu fotky (null = přes celé plátno). */
  private growPhoto(flows: ImgFlow[], marks: ImgMark[]): PhotoArea | null | undefined {
    if (!this.photoGrow()) return undefined;
    const box = this.shadowRoot?.querySelector(".ischema")?.getBoundingClientRect();
    if (!box?.width || !box.height) return undefined;
    const area = this.photoArea();
    const items = [
      ...flows.flatMap((f) => (f.points ?? []).map((p) => ({ x: p[0], y: p[1] }))),
      ...marks.map((m, mi) => {
        const r = this.shadowRoot?.querySelector(`.ischema [data-mi="${mi}"]`)?.getBoundingClientRect();
        return { x: Number(m.x ?? 50), y: Number(m.y ?? 50), hw: r ? (r.width / box.width) * 50 : 0, hh: r ? (r.height / box.height) * 50 : 0, fixed: m.kind === "image" };
      }),
    ];
    const b = fitPhoto(area, items);
    if (!b) return undefined;
    this.rescale(flows, marks, b.x0, b.x1, b.y0, b.y1);
    this.imgRatio = ((this.imgRatio || 0.5) * (b.y1 - b.y0)) / (b.x1 - b.x0);
    return moveArea(area, b) ?? null;
  }

  /** Souřadnice, tloušťky cest a šířky obrázků přepočítané na nové plátno. */
  private rescale(flows: ImgFlow[], marks: ImgMark[], x0: number, x1: number, y0: number, y1: number): void {
    const c = (v: number) => Math.round(v * 100) / 100;
    const X = (x: number) => c(((x - x0) / (x1 - x0)) * 100);
    const Y = (y: number) => c(((y - y0) / (y1 - y0)) * 100);
    const k = 100 / (x1 - x0);
    // Tloušťka cest je v jednotkách plátna: mění se stejně jako obrázky.
    const wk = (v: number) => c(Math.max(1, v * k));
    for (const f of flows) {
      if (f.points) f.points = f.points.map((p) => [X(p[0]), Y(p[1])] as [number, number]);
      if (Number(f.width)) f.width = wk(Number(f.width));
      if (Number(f.flow_width)) f.flow_width = wk(Number(f.flow_width));
    }
    for (const m of marks) {
      m.x = X(Number(m.x ?? 50));
      m.y = Y(Number(m.y ?? 50));
      if (m.kind === "image") m.w = c(Math.max(1, Number(m.w) || 30) * k);
    }
  }

  /**
   * Prvek nebo bod za okrajem: plátno se zvětší tak, aby vše bylo uvnitř (s okrajem 3 %), souřadnice se přepočítají
   * a pozadí je prázdné SVG nové velikosti. S crop (Hotovo, komenty 671 a 676) se plátno i zmenší na obsah,
   * takže se schéma vycentruje. Vrátí novou cestu pozadí, nebo undefined (rozměr se nemění).
   */
  private growCanvas(flows: ImgFlow[], marks: ImgMark[], crop = false): string | undefined {
    if (!this.growOn()) return undefined;
    const xs: number[] = [];
    const ys: number[] = [];
    for (const f of flows) for (const p of f.points ?? []) {
      xs.push(p[0]);
      ys.push(p[1]);
    }
    // Prvky Obrázek celé (ne jen střed): rozměr z vykresleného obrázku v % plátna.
    const box = this.shadowRoot?.querySelector(".ischema")?.getBoundingClientRect();
    marks.forEach((m, mi) => {
      const x = Number(m.x ?? 50);
      const y = Number(m.y ?? 50);
      // Při oříznutí i hodnoty celé, ať je plátno neusekne.
      const el = m.kind === "image" || crop ? (this.shadowRoot?.querySelector(`.ischema [data-mi="${mi}"]`) as HTMLElement | null) : null;
      const r = el?.getBoundingClientRect();
      const hw = r && box?.width ? (r.width / box.width) * 50 : 0;
      const hh = r && box?.height ? (r.height / box.height) * 50 : 0;
      xs.push(x - hw, x + hw);
      ys.push(y - hh, y + hh);
    });
    if (!xs.length) return undefined;
    const pad = 3;
    let x0 = Math.min(...xs) - pad;
    let x1 = Math.max(...xs) + pad;
    let y0 = Math.min(...ys) - pad;
    let y1 = Math.max(...ys) + pad;
    if (!crop) [x0, x1, y0, y1] = [Math.min(0, x0), Math.max(100, x1), Math.min(0, y0), Math.max(100, y1)];
    if (crop ? [x0, x1 - 100, y0, y1 - 100].every((d) => Math.abs(d) < 1) : x0 >= 0 && y0 >= 0 && x1 <= 100 && y1 <= 100) return undefined;
    const W0 = 1000;
    const H0 = W0 * (this.imgRatio || 0.5);
    const W = Math.round((W0 * (x1 - x0)) / 100);
    const H = Math.round((H0 * (y1 - y0)) / 100);
    this.rescale(flows, marks, x0, x1, y0, y1);
    this.imgRatio = H / W;
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"/>`)}`;
  }

  /** Plátno přesně na obsah (Hotovo v celé obrazovce a Esc). */
  fitCanvas(): void {
    this.fsZoom = 1;
    if (!this.growOn()) return;
    const flows = this.imgFlows()
      .filter((f) => f.id !== imgEdit.pending?.id)
      .map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    const before = this.imgSnap();
    const image = this.growCanvas(flows, marks, true);
    if (!image) return;
    this.histPush(before);
    this.imgDraft = { flows, marks };
    this.emitEdit({ kind: "img", flows, marks, image });
  }

  /** Podržení na potrubí (koment 656). */
  private pipeHold?: { x: number; y: number; timer: number };

  /** Rozpojí cestu v bodě q na dvě cesty se společným bodem (uzlem); druhá cesta má stejný vzhled. */
  private splitFlowAt(fid: string, q: [number, number]): void {
    const flows = this.imgFlows().map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    const fi = flows.findIndex((f) => f.id === fid);
    const pts = fi >= 0 ? (flows[fi].points as [number, number][]) : [];
    const seg = pts.length > 1 ? nearestSegment(pts, q, this.imgRatio) : -1;
    if (seg < 0) return;
    const r = this.imgRatio || 0.5;
    const [a, b] = [pts[seg], pts[seg + 1]];
    const dx = b[0] - a[0];
    const dy = (b[1] - a[1]) * r;
    const l2 = dx * dx + dy * dy;
    const k = l2 ? Math.min(1, Math.max(0, ((q[0] - a[0]) * dx + (q[1] - a[1]) * r * dy) / l2)) : 0;
    const c = (v: number) => Math.round(v * 10) / 10;
    const p: [number, number] = [c(a[0] + k * dx), c(a[1] + (k * dy) / r)];
    let n = flows.length + 1;
    while (flows.some((f) => f.id === `f${n}`)) n++;
    const first = [...pts.slice(0, seg + 1), p];
    const second = [p, ...pts.slice(seg + 1)];
    if (first.length < 2 || second.length < 2) return;
    flows[fi] = { ...flows[fi], points: first };
    flows.splice(fi + 1, 0, { ...flows[fi], id: `f${n}`, name: flows[fi].name ? `${flows[fi].name} 2` : undefined, points: second });
    this.imgDraft = { flows, marks };
    this.emitImg(flows, marks);
    setImgEdit(`f${n}`, false);
    this.requestUpdate();
  }

  /** Polární přichytávání, když ho hostitel nevypne a je zapnuté Přichytávat. */
  private polarOn(): boolean {
    return this.polarAllowed() && !imgEdit.nosnap;
  }

  /** Pomocné čáry polárního přichytávání: celý směr přes obrázek a úsek k bodu. */
  private polarLines(W: number, H: number): unknown {
    const p = this.imgPolar!;
    const X = (v: number) => (v * W) / 100;
    const Y = (v: number) => (v * H) / 100;
    const [ax, ay, bx, by] = [X(p.a[0]), Y(p.a[1]), X(p.b[0]), Y(p.b[1])];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const k = (W + H) / len;
    return svg`${p.snap ? svg`<line class="ipolar" x1=${ax - (bx - ax) * k} y1=${ay - (by - ay) * k} x2=${ax + (bx - ax) * k} y2=${ay + (by - ay) * k}></line>` : nothing}
      <line class="ipolar seg ${p.snap ? "on" : ""}" x1=${ax} y1=${ay} x2=${bx} y2=${by}></line>`;
  }

  /** Bod q přitažený na směr po 45° od bodu a (do 7°); souřadnice v % obrázku. */
  private polarSnap(a: [number, number], q: [number, number]): { p: [number, number]; snap: boolean } {
    const r = this.imgRatio || 0.5;
    const dx = q[0] - a[0];
    const dy = (q[1] - a[1]) * r;
    const len = Math.hypot(dx, dy);
    if (len < 0.5) return { p: q, snap: false };
    const ang = Math.atan2(dy, dx);
    const step = Math.PI / 4;
    const sa = Math.round(ang / step) * step;
    if (Math.abs(ang - sa) > (7 * Math.PI) / 180) return { p: q, snap: false };
    // Koment 684: jen těsně u čáry (4 px na obrazovce), ať jde i malý posun.
    const bw = this.shadowRoot?.querySelector(".ischema")?.getBoundingClientRect().width || 1000;
    if ((len * Math.abs(Math.sin(ang - sa)) * bw) / 100 > 4) return { p: q, snap: false };
    const l = len * Math.cos(ang - sa);
    const c = (v: number) => Math.round(v * 10) / 10;
    return { p: [c(a[0] + l * Math.cos(sa)), c(a[1] + (l * Math.sin(sa)) / r)], snap: true };
  }
  /** Hodnota v celé obrazovce se posouvá až po podržení (29. 11.: ťuknutí ji posunulo). */
  private mkHold?: { x: number; y: number; timer: number };

  private imgFlows(): ImgFlow[] {
    const base = this.imgDraft?.flows ?? (Array.isArray(this.hc.flows) ? this.hc.flows.filter((f) => f && typeof f.id === "string") : []);
    const pend = imgEdit.pending;
    return pend && !base.some((f) => f.id === pend.id) ? [...base, pend] : base;
  }

  private imgMarks(): ImgMark[] {
    return this.imgDraft?.marks ?? (Array.isArray(this.hc.marks) ? this.hc.marks.filter((m) => m && typeof m.id === "string") : []);
  }

  /** Součet výkonu všech částí druhu („type:pv“ = všechny FVE stringy). */
  private typePower(ref: string | undefined): number | undefined {
    if (!ref?.startsWith("type:")) return undefined;
    const t = ref.slice(5);
    return this.parts().filter((p) => p.type === t).reduce((a, p) => a + (this.partPower(p) ?? 0), 0);
  }

  /** Výkon cesty ve W se znaménkem: z části (její znaménko), součtu druhu, nebo z entity. */
  protected flowPower(f: ImgFlow): number {
    if (f.run?.entity && !this.isRun(f.run)) return 0;
    const part = f.part ? this.parts().find((p) => p.id === f.part) : undefined;
    let w: number | undefined = this.typePower(f.part);
    if (part) w = this.partPower(part);
    else if (f.entity) w = this.partPower({ id: f.id, type: "load", power: { entity: f.entity } });
    return (f.invert ? -1 : 1) * (w ?? 0);
  }

  /** Barva cesty podle teploty entity: plynule od studené (color-cool) po teplou (color-heat). */
  private tempFlowColor(f: ImgFlow): string | undefined {
    if (!f.color_temp_entity) return undefined;
    const v = Number(this.hass?.states?.[f.color_temp_entity]?.state);
    if (!Number.isFinite(v)) return undefined;
    const lo = Number.isFinite(Number(f.temp_cold)) ? Number(f.temp_cold) : 0;
    const hi = Number.isFinite(Number(f.temp_warm)) ? Number(f.temp_warm) : 30;
    const k = Math.min(1, Math.max(0, (v - lo) / (hi - lo || 1)));
    return `color-mix(in srgb, ${V("color-heat", "#ff8a3a")} ${Math.round(k * 100)}%, ${V("color-cool", "#35c6ff")})`;
  }

  /** Barva cesty bez vlastní barvy a bez části schématu. */
  protected defaultFlowColor(): string {
    return V("color-accent-1", "#35c6ff");
  }

  /** Cesta, která se mimo úpravy ukazuje, jen když teče (kabel nabíjení u karty Auto). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected idleHidden(_f: ImgFlow): boolean {
    return false;
  }

  /** Stav fotky pro Krok zpět / vpřed: cesty a hodnoty. */
  private imgSnap(): string {
    const c = this.hc;
    return JSON.stringify({ flows: Array.isArray(c.flows) ? c.flows : [], marks: Array.isArray(c.marks) ? c.marks : [], image: c.image, image_area: c.image_area });
  }

  private histPush(before: string): void {
    imgHist.undo.push(before);
    if (imgHist.undo.length > 50) imgHist.undo.shift();
    imgHist.redo = [];
  }

  private emitImg(flows: ImgFlow[], marks: ImgMark[], history = true): void {
    const grown = this.growCanvas(flows, marks);
    if (grown) {
      if (history) this.histPush(this.imgSnap());
      this.emitEdit({ kind: "img", flows, marks, image: grown });
      return;
    }
    // Krok zpět vrací uložený stav i s polohou fotky, proto se plátno přepočítá jen u nové změny.
    const area = history ? this.growPhoto(flows, marks) : undefined;
    if (area !== undefined) {
      this.histPush(this.imgSnap());
      this.emitEdit({ kind: "img", flows, marks, image_area: area });
      return;
    }
    if (history) {
      const before = this.imgSnap();
      const pend = imgEdit.pending?.id;
      const after = JSON.stringify({ flows: flows.filter((f) => f.id !== pend), marks, image: this.hc.image, image_area: this.hc.image_area });
      if (before !== after) this.histPush(before);
    }
    this.emitEdit({ kind: "img", flows, marks });
  }

  /** Krok zpět / vpřed: vrátí uložený stav, výběr cesty zůstane, když cesta pořád existuje. */
  private imgStep(back: boolean): void {
    const from = back ? imgHist.undo : imgHist.redo;
    const to = back ? imgHist.redo : imgHist.undo;
    const st = from.pop();
    if (!st) return;
    to.push(this.imgSnap());
    const o = JSON.parse(st) as { flows: ImgFlow[]; marks: ImgMark[]; image?: string; image_area?: PhotoArea };
    this.segAsk = undefined;
    this.imgDraft = { flows: o.flows, marks: o.marks };
    // Plátno se mezitím zvětšilo nebo oříznulo: vrátit i obrázek, souřadnice platí pro něj.
    if (o.image && o.image !== this.hc.image) this.emitEdit({ kind: "img", flows: o.flows, marks: o.marks, image: o.image });
    else if (JSON.stringify(o.image_area) !== JSON.stringify(this.hc.image_area)) this.emitEdit({ kind: "img", flows: o.flows, marks: o.marks, image_area: o.image_area ?? null });
    else this.emitImg(o.flows, o.marks, false);
    if (this.imgSel && !o.flows.some((f) => f.id === this.imgSel) && imgEdit.pending?.id !== this.imgSel && o.flows.length) setImgEdit(o.flows[o.flows.length - 1].id, this.imgDraw);
    this.requestUpdate();
  }

  /** Bod ukazatele v procentech obrázku. */
  private imgPoint(e: PointerEvent): [number, number] | undefined {
    const box = this.shadowRoot?.querySelector(".ischema") as HTMLElement | null;
    if (!box) return undefined;
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height) return undefined;
    // Zvětšitelné plátno (Rekuperace, koment 647): za okraj jde až o polovinu, po puštění se plátno zvětší.
    const lo = this.canGrow() ? -50 : 0;
    const hi = this.canGrow() ? 150 : 100;
    const c = (v: number) => Math.round(Math.min(hi, Math.max(lo, v)) * 10) / 10;
    return [c(((e.clientX - r.left) / r.width) * 100), c(((e.clientY - r.top) / r.height) * 100)];
  }

  /**
   * Bod jiné cesty přímo pod ukazatelem (komentář 259): jen v ploše úchytu (PC 6 px, dotyk 9 px na obrazovce).
   * Ze všech takových ten nejbližší.
   */
  private snapTarget(q: [number, number], except: number, flows: ImgFlow[]): { fi: number; pi: number; p: [number, number] } | undefined {
    const bw = (this.shadowRoot?.querySelector(".ischema") as HTMLElement | null)?.getBoundingClientRect().width || 1000;
    const lim = ((this.coarse() ? 9 : 6) / bw) * 100;
    let best: { fi: number; pi: number; p: [number, number]; dist: number } | undefined;
    flows.forEach((g, gi) => {
      if (gi === except) return;
      (g.points ?? []).forEach((p, pi) => {
        const dist = Math.hypot(p[0] - q[0], (p[1] - q[1]) * this.imgRatio);
        if (dist <= lim && (!best || dist < best.dist)) best = { fi: gi, pi, p: [p[0], p[1]], dist };
      });
    });
    return best;
  }
  /** Bod jiné cesty, na kterém je tažený bod (zvýrazní se, po puštění Sjednotit). */
  private imgHot?: { fi: number; pi: number };

  private nearestFlowId(e: PointerEvent, flows: ImgFlow[]): string | undefined {
    const q = this.imgPoint(e);
    if (!q) return undefined;
    let best: { id: string; d: number } | undefined;
    for (const f of flows) {
      const pts = (f.points ?? []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (f.area || pts.length < 2) continue;
      const d = polyDist(pts, q, this.imgRatio);
      if (!best || d < best.d) best = { id: f.id, d };
    }
    return best?.id;
  }

  /** Rezerva baterie v % (číslo nebo entita). */
  private batteryReserve(): number | undefined {
    const n = this.numOrEntity(this.hc.battery_reserve);
    return Number.isFinite(n) ? n : undefined;
  }

  private numOrEntity(v: number | string | undefined): number {
    if (v === undefined || v === "") return NaN;
    const st = typeof v === "string" && v.includes(".") ? this.stateOf(v) : undefined;
    const n = Number(st ? st.state : v);
    return String(st?.attributes?.unit_of_measurement ?? "") === "Wh" ? n / 1000 : n;
  }

  /** Čas baterie (koment O246): nabíjí = kdy bude nabitá, vybíjí = za jak dlouho dojde (na rezervu). */
  private batteryTime(p: HeatPartConfig): { val: string; name: string } {
    const own = this.partName(p);
    const watts = this.partPower(p);
    const phase = p.power?.entity ? storagePhase(watts) : undefined;
    const capacityKwh = this.numOrEntity(p.capacity);
    if (!phase || !(capacityKwh > 0)) return { val: "—", name: own };
    const reserve = this.batteryReserve();
    const m = storageMinutes({ soc: this.fieldNum(p.value) ?? NaN, watts: watts!, capacityKwh, reserve, phase });
    if (m === undefined || m > MAX_BATTERY_MINUTES) return { val: this.t(`storage.ph_${phase}`), name: own };
    const time = minutesText(m, (k, v) => this.t(k, v));
    if (phase === "discharging") return { val: time, name: reserve ? this.t("energy.bat_to_reserve", { n: String(Math.round(reserve)) }) : this.t("energy.bat_to_empty") };
    // Při přehrávání historie se počítá od přehrávaného času.
    const at = new Date((this.replayT ?? Date.now()) + m * 60_000);
    return { val: at.toLocaleTimeString(this.uiLang(), { hour: "numeric", minute: "2-digit" }), name: this.t("storage.eta_full", { time }) };
  }

  /** Hodnota, ikona, název, barva a gesta jednoho řádku pilulky (koment O167). */
  private markData(m: MarkRow & { color?: string }, th: number) {
    const sumType = m.part?.startsWith("type:")
      ? (m.part.slice(5) as PartType)
      : undefined;
    const part = m.part
      ? (this.parts().find((p) => p.id === m.part) ??
        (sumType ? this.parts().find((p) => p.type === sumType) : undefined))
      : undefined;
    const exact = m.part && !sumType ? part : undefined;
    // Výkon (W): součet druhu nebo část bez vlastní hodnoty; jinak hodnota entity.
    const powerW = sumType
      ? (this.typePower(m.part) ?? 0)
      : exact && !exact.value?.entity
        ? (this.partPower(exact) ?? 0)
        : undefined;
    const ownField = exact?.value?.entity
      ? exact.value
      : m.entity
        ? { entity: m.entity }
        : undefined;
    const field = ownField
      ? { ...ownField, decimals: m.decimals ?? ownField.decimals }
      : undefined;
    const btime = m.battery === "time" && exact?.type === "battery" ? this.batteryTime(exact) : undefined;
    const val =
      btime
        ? btime.val
        : powerW !== undefined
        ? this.fmtPowerAs(powerW, m.unit, m.decimals)
        : field
          ? this.fieldText(field)
          : "—";
    const num =
      powerW !== undefined
        ? powerW / 1000
        : field
          ? Number(this.raw(field))
          : NaN;
    const zero =
      powerW !== undefined
        ? Math.abs(powerW) <= th
        : exact
          ? !this.running(exact)
          : false;
    const baseIcon =
      m.icon ??
      (sumType ? ICON_OF[sumType] : undefined) ??
      part?.icon ??
      (part ? ICON_OF[part.type] : undefined);
    // Ikona při nulovém výkonu: vlastní u pilulky, jinak ta u zařízení (návrh 12), pokud pilulka nemá svou ikonu.
    const zeroIcon =
      m.icon_zero ?? (exact && !m.icon ? exact.icon_off : undefined);
    const icon = zero && zeroIcon ? zeroIcon : baseIcon;
    const name =
      m.name ??
      btime?.name ??
      (sumType
        ? this.t(`heat.type_${sumType}`)
        : part
          ? this.partName(part)
          : m.entity
            ? String(this.stateOf(m.entity)?.attributes?.friendly_name ?? "")
            : "");
    const tcol = Number.isFinite(num)
      ? thresholdFor(cleanThresholds(m.thresholds), num)?.color
      : undefined;
    const col =
      tcol ||
      m.color ||
      (part ? ENERGY_COLOR[part.type] : undefined) ||
      V("color-accent-1", "#35c6ff");
    // Ťuknutí a podržení: vlastní akce hodnoty, jinak jako část, jinak podrobnosti entity.
    const ent = m.entity ?? exact?.power?.entity ?? exact?.value?.entity;
    const own = m.tap_action || m.hold_action;
    const g = own
      ? press(
          m.tap_action
            ? m.tap_action.action === "none"
              ? undefined
              : () => this.runAction(m.tap_action!, ent, name)
            : ent
              ? () => this.moreInfoOf(ent)
              : undefined,
          m.hold_action && m.hold_action.action !== "none"
            ? () => this.runAction(m.hold_action!, ent, name)
            : undefined,
        )
      : exact
        ? this.partGestures(exact)
        : ent
          ? press(() => this.moreInfoOf(ent), undefined)
          : undefined;
    return { part, val, num, zero, icon, name, tcol, col, g };
  }

  /** Pilulka (hodnota, tlačítko, štítek) na fotce i ve schématu s potrubím (koment 505, jeden díl). */
  private markEl(
    m: ImgMark,
    mi: number,
    o: {
      edit: boolean;
      th: number;
      sel: boolean;
      dim: boolean;
      lift: boolean;
      pos: string;
      attr: "mi" | "smi";
    },
  ): TemplateResult | typeof nothing {
    // Obrázek se kreslí pod cestami zvlášť (imgElements).
    if (m.kind === "image") return nothing;
    const { part, val, num, zero, icon, name, tcol, col, g } = this.markData(m, o.th);
    // Návrh 42: vidět jen při stavu nebo hodnotě; v editoru zeslabený, ať jde upravit.
    let hidden = false;
    if (m.visible) {
      const ve = m.visible.entity || m.entity;
      const st = ve ? (this.stateOf(ve)?.state ?? "unavailable") : undefined;
      const vnum = !m.visible.entity && Number.isFinite(num) ? num : Number(st);
      if (!markShown(m.visible, st, vnum, !zero)) {
        if (!o.edit && !inEditorPreview(this)) return nothing;
        hidden = true;
      }
    }
    const rule = this.ruleLook(`mk${m.id}`);
    // Velikost: 100 % = výchozí (dřívějších 50 %), 20–600 % po 5 (komentář 259); starší hodnoty pod 20 = výchozí.
    const rawSz = Number(m.size);
    const all = Number(this.hc.marks_size);
    const sz = ((rawSz >= 20 ? Math.min(MARK_SIZE_MAX, rawSz) : 100) / 200) * (all >= 20 ? Math.min(MARK_SIZE_MAX, all) / 100 : 1);
    const only = m.show === "icon" && m.kind !== "label";
    const bg = typeof m.bg === "string" && m.bg ? `--_bg:${m.bg};` : "";
    const cls = `${o.edit ? "drag" : ""} ${o.lift ? "lift" : ""} ${o.sel ? "msel" : ""} ${o.dim ? "mdim" : ""} ${m.border === false ? "nob" : ""} ${m.glow === false ? "noglow" : ""} ${only ? "iconly" : ""} ${hidden ? "mhid" : ""} ${rule.cls}`;
    const ev = (fn?: (e: PointerEvent) => void) =>
      o.edit || !fn ? nothing : fn;
    // Koment 505: tlačítko (zapnuto / vypnuto) a štítek (jen text) na fotce i ve schématu.
    if (m.kind === "label")
      return html`<div
        class="imark ilabel ${cls}"
        data-mi=${o.attr === "mi" ? mi : nothing}
        data-smi=${o.attr === "smi" ? m.id : nothing}
        style=${`${o.pos};--_c:${col};--_s:${sz};${bg}${rule.style}`}
      >
        <b style=${textDeclarations(m.value_font)}
          >${m.name || this.t("heat.add_label")}</b
        >
      </div>`;
    // Ikona Vi bez rámečku (koment 648): zapnutá entita = animace (ventilátor se točí, klapka se otevře, ventil fouká).
    if (m.kind === "icon") {
      const on = m.entity ? this.isRun({ entity: m.entity, state: m.state }) : true;
      let spin = "";
      if (m.spin === "value" && m.entity) {
        const st = this.stateOf(m.entity);
        const v = Number(st?.attributes?.percentage ?? st?.state);
        const max = Number(m.spin_max) > 0 ? Number(m.spin_max) : 100;
        if (Number.isFinite(v) && v > 0) spin = `--vi-icon-spin-duration:${(0.35 + 2.2 * (1 - Math.min(1, v / max))).toFixed(2)}s;`;
      }
      if (m.reverse) spin += "--vi-icon-spin-dir:reverse;--vi-icon-arrows:-1;";
      // Šipky ventilu: podle teploty (studená modrá → teplá oranžová), jinak podle směru (fouká modře, odsává do červena).
      const tv0 = Number(m.arrows === "temp" && m.temp_entity ? this.stateOf(m.temp_entity)?.state : NaN);
      spin += Number.isFinite(tv0)
        ? `--vi-icon-arrow-color:color-mix(in srgb, var(--vi-color-heat, #ff8a3a) ${Math.round(Math.min(1, Math.max(0, (tv0 + 5) / 30)) * 100)}%, var(--vi-color-cool, #35c6ff));`
        : `--vi-icon-arrow-color:${m.reverse ? "var(--vi-color-heat, #ff8a3a)" : "var(--vi-color-cool, #35c6ff)"};`;
      const wst = m.weather_entity ? this.stateOf(m.weather_entity)?.state : undefined;
      const wicon = wst && wst !== "unavailable" && wst !== "unknown" ? `vi:weather-${wst}` : undefined;
      const iname = m.name ?? (m.entity ? String(this.stateOf(m.entity)?.attributes?.friendly_name ?? "") : "");
      return html`<div
        class="imark iicon ${on ? "on" : ""} ${cls}"
        data-mi=${o.attr === "mi" ? mi : nothing}
        data-smi=${o.attr === "smi" ? m.id : nothing}
        style=${`${o.pos};--_s:${sz};background:transparent;border-color:transparent;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;padding:0;${m.color ? `--_c:${m.color};` : ""}${rule.style}`}
        role=${o.edit || !g ? nothing : "button"}
        tabindex=${o.edit || !g ? nothing : 0}
        @keydown=${o.edit || !g ? nothing : g.keydown}
        @click=${o.edit || !g ? nothing : g.click}
        @pointerdown=${ev(g?.down)}
        @pointerup=${ev(g?.up)}
        @pointercancel=${ev(g?.up)}
      >
        <vi-icon .icon=${wicon ?? m.icon ?? "vi:duct-fan"} ?on=${on} style=${spin} role="img" aria-label=${iname || nothing}></vi-icon>
      </div>`;
    }
    if (m.kind === "button") {
      const on = this.isOn(m.entity);
      const bname =
        m.name ??
        (m.entity
          ? String(
              this.stateOf(m.entity)?.attributes?.friendly_name ?? m.entity,
            )
          : this.t("heat.add_button"));
      const bp = press(
        m.tap_action
          ? m.tap_action.action === "none"
            ? undefined
            : () => this.runAction(m.tap_action!, m.entity, bname)
          : m.entity
            ? BUTTON_DOMAINS.includes(m.entity.split(".")[0])
              ? () => void this.toggleEntity(m.entity!, bname, {})
              : () => this.moreInfoOf(m.entity)
            : undefined,
        m.hold_action
          ? m.hold_action.action === "none"
            ? undefined
            : () => this.runAction(m.hold_action!, m.entity, bname)
          : m.entity
            ? () => this.moreInfoOf(m.entity)
            : undefined,
      );
      return html`<div
        class="imark ibtn ${on ? "on" : ""} ${cls}"
        role=${o.edit ? nothing : "button"}
        tabindex=${o.edit ? nothing : 0}
        @keydown=${o.edit ? nothing : bp.keydown}
        aria-pressed=${on ? "true" : "false"}
        data-mi=${o.attr === "mi" ? mi : nothing}
        data-smi=${o.attr === "smi" ? m.id : nothing}
        style=${`${o.pos};--_c:${m.color || col};--_s:${sz};${m.color ? `--_on:${m.color};` : ""}${bg}${rule.style}`}
        @click=${o.edit ? nothing : bp.click}
        @pointerdown=${ev(bp.down)}
        @pointerup=${ev(bp.up)}
        @pointercancel=${ev(bp.up)}
        aria-label=${only ? bname : nothing}
        title=${only ? bname : nothing}
      >
        ${m.hide_icon && !only ? nothing : html`<vi-icon .icon=${m.icon ?? "mdi:gesture-tap-button"} ?on=${on}></vi-icon>`}
        ${m.show === "value" || only ? nothing : html`<b style=${textDeclarations(m.name_font)}>${bname}</b>`}
      </div>`;
    }
    const rowView = (r: MarkRow, d: ReturnType<ViHeatingCard["markData"]>) => html`${d.icon && !r.hide_icon ? html`<vi-icon .icon=${d.icon} ?on=${d.part ? this.running(d.part) : true}></vi-icon>` : nothing}
      <span
        ><b
          style=${`${d.tcol ? `color:${stateTextStr(d.tcol)};` : ""}${textDeclarations(r.value_font)}`}
          >${d.val}</b
        >${r.show === "value" || !d.name ? nothing : html`<small style=${textDeclarations(r.name_font)}>${d.name}</small>`}</span
      >`;
    const more = only || !Array.isArray(m.rows) ? [] : m.rows.filter((r) => r && typeof r === "object");
    // Koment O167: víc řádků pod sebou, každý má svoji entitu a své ťuknutí a podržení.
    if (more.length)
      return html`<div
        class="imark mrows ${cls}"
        data-mi=${o.attr === "mi" ? mi : nothing}
        data-smi=${o.attr === "smi" ? m.id : nothing}
        style=${`${o.pos};--_c:${col};--_s:${sz};${bg}${rule.style}`}
      >
        ${[m as MarkRow, ...more].map((r, i) => {
          const d = i ? this.markData(r, o.th) : { part, val, num, zero, icon, name, tcol, col, g };
          const live = !o.edit && d.g;
          return html`<div
            class="mrow"
            role=${live ? "button" : nothing}
            tabindex=${live ? 0 : nothing}
            @keydown=${live ? live.keydown : nothing}
            @click=${live ? live.click : nothing}
            @pointerdown=${live ? live.down : nothing}
            @pointerup=${live ? live.up : nothing}
            @pointercancel=${live ? live.up : nothing}
          >
            ${rowView(r, d)}
          </div>`;
        })}
      </div>`;
    return html`<div
      class="imark ${cls}"
      data-mi=${o.attr === "mi" ? mi : nothing}
      data-smi=${o.attr === "smi" ? m.id : nothing}
      style=${`${o.pos};--_c:${col};--_s:${sz};${bg}${rule.style}`}
      role=${o.edit || !g ? nothing : "button"}
        tabindex=${o.edit || !g ? nothing : 0}
        @keydown=${o.edit || !g ? nothing : g.keydown}
        @click=${o.edit || !g ? nothing : g.click}
      @pointerdown=${ev(g?.down)}
      @pointerup=${ev(g?.up)}
      @pointercancel=${ev(g?.up)}
    >
      ${only ? html`<vi-icon .icon=${icon ?? "mdi:information-outline"} ?on=${part ? this.running(part) : true} role="img" aria-label=${`${name}: ${val}`}></vi-icon>` : rowView(m, { part, val, num, zero, icon, name, tcol, col, g })}
    </div>`;
  }

  private onImgDown = (e: PointerEvent): void => {
    if (!this.editing()) return;
    // Koment 560: druhý prst (přiblížení) nic nevybere ani nepřidá bod.
    if (!e.isPrimary) {
      this.imgPinchCancel();
      return;
    }
    this.imgTap = undefined;
    // Komentář 260: na telefonu a tabletu se cesty a hodnoty vybírají a posouvají jen v celé obrazovce.
    if (!this.schemaOnly && this.coarse()) return;
    const el = e.target as Element;
    const flows = this.imgFlows().map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    // Koment 656: podržení na potrubí (mimo kreslení) ho v tom místě rozpojí na dvě cesty se společným uzlem.
    window.clearTimeout(this.pipeHold?.timer);
    this.pipeHold = undefined;
    const hold0 = this.pipeSplitAllowed() && !this.imgDraw ? (el.closest("[data-fid]") as Element | null) : null;
    if (hold0 && !el.closest("[data-pi]") && !el.closest("[data-mi]")) {
      const fid = hold0.getAttribute("data-fid") ?? "";
      const q = this.imgPoint(e);
      if (q) {
        const timer = window.setTimeout(() => {
          if (!this.pipeHold) return;
          this.pipeHold = undefined;
          this.imgTap = undefined;
          this.splitFlowAt(fid, q);
        }, 500);
        this.pipeHold = { x: e.clientX, y: e.clientY, timer };
      }
    }
    const h = el.closest("[data-pi]") as HTMLElement | null;
    const mk = el.closest("[data-mi]") as HTMLElement | null;
    const hit0 = el.closest("[data-fid]") as Element | null;
    // Dvě cesty vedle sebe: vybere se ta nejbližší k místu klepnutí (komentář 258).
    const hitId = hit0 ? (hit0.classList.contains("iarea") ? undefined : this.nearestFlowId(e, flows)) ?? hit0.getAttribute("data-fid") ?? undefined : undefined;
    // Nová cesta v režimu Kreslit: ťuknutí přidá bod i na jiné cestě (začátek u střídače, komentář 259).
    const selPts = flows.find((f) => f.id === this.imgSel)?.points ?? [];
    const fresh = this.imgDraw && !!this.imgSel && selPts.length < 2;
    const hit = hit0 && !fresh ? { getAttribute: (n: string) => (n === "data-fid" ? hitId ?? null : null) } : null;
    if (el.closest(".itools")) return;
    if (this.segAsk && !el.closest(".isegdel")) {
      this.segAsk = undefined;
      this.requestUpdate();
    }
    const mid = el.closest("[data-seg]") as HTMLElement | null;
    if (mid) {
      // Prostřední úchyt: posune celý úsek i s napojenými cestami (koment 684, jako u Topení).
      const fi = Number(mid.dataset.fi);
      const i = Number(mid.dataset.seg);
      const q = this.imgPoint(e);
      const ends = [flows[fi]?.points?.[i], flows[fi]?.points?.[i + 1]];
      if (!q || !ends[0] || !ends[1]) return;
      // Vodorovný (svislý) úsek bere s sebou i navazující body v téže přímce, i z jiných cest: zůstane rovný.
      const [e0, e1] = ends as [number, number][];
      const axis = Math.abs(e0[1] - e1[1]) < 0.3 ? 1 : Math.abs(e0[0] - e1[0]) < 0.3 ? 0 : -1;
      const near = (u: [number, number], v: [number, number]) => Math.abs(u[0] - v[0]) < 0.05 && Math.abs(u[1] - v[1]) < 0.05;
      const pts: { fi: number; pi: number; p: [number, number] }[] = [];
      const add = (gi: number, pi: number): void => {
        const p = flows[gi]?.points?.[pi];
        if (!p || pts.some((x) => x.fi === gi && x.pi === pi)) return;
        pts.push({ fi: gi, pi, p: [p[0], p[1]] });
        flows.forEach((g, gj) => (g.points ?? []).forEach((o, pj) => near(o, p) && add(gj, pj)));
        if (axis >= 0)
          for (const pj of [pi - 1, pi + 1]) {
            const o = flows[gi].points?.[pj];
            const k = axis as 0 | 1;
            if (o && Math.abs(o[k] - e0[k]) < 0.3) add(gi, pj);
          }
      };
      add(fi, i);
      add(fi, i + 1);
      this.imgDrag = { kind: "seg", f: fi, i, start: q, sx: e.clientX, sy: e.clientY, pts };
    } else if (h) {
      // Bod jde táhnout vždy; v režimu Kreslit podržení nabídne Smazat bod (komentář 242).
      const fi = Number(h.dataset.fi);
      const pi = Number(h.dataset.pi);
      // Spojené body (stejné místo na jiných cestách) se posouvají spolu (komentář 260).
      const p0 = flows[fi]?.points?.[pi];
      const links: [number, number][] = [];
      if (p0) flows.forEach((g, gi) => gi !== fi && (g.points ?? []).forEach((p, j) => Math.abs(p[0] - p0[0]) < 0.05 && Math.abs(p[1] - p0[1]) < 0.05 && links.push([gi, j])));
      this.imgDrag = { kind: "point", f: fi, i: pi, sx: e.clientX, sy: e.clientY, links };
      // Upravit: klepnutí na koncový bod určí, odkud se cesta kreslí dál (koment 505 f).
      const n = flows[fi]?.points?.length ?? 0;
      if (
        this.imgDraw &&
        flows[fi]?.id === this.imgSel &&
        n > 1 &&
        (pi === 0 || pi === n - 1)
      )
        this.imgFrom = { id: flows[fi].id, start: pi === 0 };
      window.clearTimeout(this.ptHold?.timer);
      this.ptHold = undefined;
      if (this.imgDraw && flows[fi]?.id === this.imgSel) {
        const q = flows[fi].points[pi];
        const timer = window.setTimeout(() => {
          if (!this.ptHold) return;
          this.ptHold = undefined;
          this.imgDrag = undefined;
          this.imgDraft = undefined;
          this.segAsk = { kind: "point", fi, seg: pi, q: [q[0], q[1]] };
          this.requestUpdate();
        }, 500);
        this.ptHold = { x: e.clientX, y: e.clientY, timer };
      }
    } else if (hit && this.imgDraw && this.imgSel && hit.getAttribute("data-fid") !== this.imgSel) {
      // Koment 667: při kreslení klepnutí na jiné potrubí vytvoří v tom místě uzel a cesty spojí.
      const oi = flows.findIndex((f) => f.id === hit.getAttribute("data-fid"));
      const fi = flows.findIndex((f) => f.id === this.imgSel);
      const q = this.imgPoint(e);
      const op = oi >= 0 ? flows[oi].points ?? [] : [];
      const seg = q && op.length > 1 ? nearestSegment(op, q, this.imgRatio) : -1;
      if (!q || fi < 0 || seg < 0) return;
      const r = this.imgRatio || 0.5;
      const [a, b] = [op[seg], op[seg + 1]];
      const dx = b[0] - a[0];
      const dy = (b[1] - a[1]) * r;
      const l2 = dx * dx + dy * dy;
      const k = l2 ? Math.min(1, Math.max(0, ((q[0] - a[0]) * dx + (q[1] - a[1]) * r * dy) / l2)) : 0;
      const c = (v: number) => Math.round(v * 10) / 10;
      const p: [number, number] = [c(a[0] + k * dx), c(a[1] + (k * dy) / r)];
      const sel = this.imgSel;
      this.deferTap(e, () => {
        if (k > 0 && k < 1) flows[oi].points = [...op.slice(0, seg + 1), p, ...op.slice(seg + 1)];
        const fromStart = this.imgFrom?.id === sel && this.imgFrom.start;
        flows[fi].points = fromStart ? [p, ...(flows[fi].points ?? [])] : [...(flows[fi].points ?? []), p];
        if (imgEdit.pending?.id === sel) imgEdit.pending = undefined;
        this.imgDraft = { flows, marks };
        this.emitImg(flows, marks);
        this.requestUpdate();
      });
      return;
    } else if (hit && hit.getAttribute("data-fid") !== this.imgSel) {
      // Ťuknutí na jinou cestu ji vybere, i v režimu Kreslit (komentář 242); až po zvednutí prstu (koment 560).
      const id = hit.getAttribute("data-fid") ?? undefined;
      this.deferTap(e, () => setImgEdit(id, this.imgDraw));
      return;
    } else if (hit && this.imgDraw) {
      // Komentář 239: v režimu Kreslit klik na vybranou cestu ji v tom místě rozdělí (nový bod jde hned táhnout),
      // podržení nabídne smazání úseku mezi dvěma body.
      const fi = flows.findIndex((f) => f.id === this.imgSel);
      const q = this.imgPoint(e);
      const seg = fi >= 0 && q ? nearestSegment(flows[fi].points ?? [], q, this.imgRatio) : -1;
      if (seg < 0 || !q) return;
      this.segAsk = undefined;
      const timer = window.setTimeout(() => {
        const st = this.imgSeg;
        if (!st) return;
        this.imgSeg = undefined;
        this.segAsk = { kind: "seg", fi: st.fi, seg: st.seg, q: st.q };
        this.requestUpdate();
      }, 500);
      this.imgSeg = { fi, seg, q, x: e.clientX, y: e.clientY, timer };
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      e.preventDefault();
      e.stopPropagation();
      return;
    } else if (mk) {
      const mi = Number(mk.dataset.mi);
      const m = marks[mi];
      if (m && imgEdit.msel !== m.id) setImgMark(m.id);
      // Posun o kus, o který pohneš: hodnota nepřeskočí středem pod prst.
      const q = this.imgPoint(e) ?? [Number(m?.x ?? 50), Number(m?.y ?? 50)];
      const off: [number, number] = [Number(m?.x ?? 50) - q[0], Number(m?.y ?? 50) - q[1]];
      window.clearTimeout(this.mkHold?.timer);
      this.mkHold = undefined;
      // Posun až po podržení, v celé obrazovce i v náhledu (29. 11.).
      const timer = window.setTimeout(() => {
        if (!this.mkHold) return;
        this.mkHold = undefined;
        this.imgDrag = { kind: "mark", m: mi, off };
        this.requestUpdate();
      }, 300);
      this.mkHold = { x: e.clientX, y: e.clientY, timer };
    } else if (hit && flows.find((f) => f.id === this.imgSel)?.area) {
      // Vybraná plocha jde posunout celá (návrh 42).
      const fi = flows.findIndex((f) => f.id === this.imgSel);
      const q = this.imgPoint(e);
      if (!q) return;
      this.imgDrag = { kind: "area", f: fi, start: q, pts: flows[fi].points.map((p) => [p[0], p[1]] as [number, number]) };
    } else if (hit) {
      // Mimo režim Kreslit klik na vybranou cestu nic nemění (komentář 242).
      return;
    } else if (this.imgDraw && this.imgSel) {
      const q0 = this.imgPoint(e);
      const fi = flows.findIndex((f) => f.id === this.imgSel);
      // Ťuknutí přímo na bod jiné cesty: nový bod přesně do něj (cesty jsou spojené).
      let q = q0 ? this.snapTarget(q0, fi, flows)?.p ?? q0 : undefined;
      const sel = this.imgSel;
      // Polární přichytávání od posledního bodu (koment 660).
      const pts0 = fi >= 0 ? flows[fi].points ?? [] : [];
      const anchor = this.imgFrom?.id === sel && this.imgFrom.start ? pts0[0] : pts0[pts0.length - 1];
      if (q && q0 && anchor && this.polarOn() && !this.snapTarget(q0, fi, flows)) q = this.polarSnap(anchor, q).p;
      if (q && fi >= 0) this.deferTap(e, () => {
        const fromStart =
          this.imgFrom?.id === sel && this.imgFrom.start;
        flows[fi].points = fromStart
          ? [q, ...(flows[fi].points ?? [])]
          : [...(flows[fi].points ?? []), q];
        // Rozpracovaná cesta má první bod: teď už patří do konfigurace (komentář 214).
        if (imgEdit.pending?.id === sel) imgEdit.pending = undefined;
        this.imgDraft = { flows, marks };
        this.emitImg(flows, marks);
        this.requestUpdate();
      });
      return;
    } else {
      // Ťuknutí vedle zruší jakýkoli výběr (komentáře 195, 494); v celé obrazovce se v ní zůstane,
      // tu ukončí jen Hotovo nebo Esc (komentář 237, 29. 11.).
      if (this.imgSel || imgEdit.msel || this.imgDraw)
        this.deferTap(e, () => {
          if (this.schemaOnly) imgDeselect();
          else this.imgTool("done");
        });
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    this.imgDraft = { flows, marks };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    this.requestUpdate();
  };

  private onImgMove = (e: PointerEvent): void => {
    const tp = this.imgTap;
    if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > 8) this.imgTap = undefined;
    const mh = this.mkHold;
    if (mh && Math.hypot(e.clientX - mh.x, e.clientY - mh.y) > 6) {
      window.clearTimeout(mh.timer);
      this.mkHold = undefined;
    }
    const pp = this.pipeHold;
    if (pp && Math.hypot(e.clientX - pp.x, e.clientY - pp.y) > 6) {
      window.clearTimeout(pp.timer);
      this.pipeHold = undefined;
    }
    const ph = this.ptHold;
    if (ph && Math.hypot(e.clientX - ph.x, e.clientY - ph.y) > 6) {
      window.clearTimeout(ph.timer);
      this.ptHold = undefined;
    }
    const sg = this.imgSeg;
    if (sg && Math.hypot(e.clientX - sg.x, e.clientY - sg.y) > 6) this.splitImgAt(sg);
    const d = this.imgDrag;
    if (!d && this.imgDraw && this.imgSel && this.polarOn()) {
      const qq = this.imgPoint(e);
      const f0 = this.imgFlows().find((f) => f.id === this.imgSel);
      const pts0 = f0?.points ?? [];
      const anchor = this.imgFrom?.id === this.imgSel && this.imgFrom.start ? pts0[0] : pts0[pts0.length - 1];
      if (qq && anchor) {
        const s = this.polarSnap(anchor, qq);
        this.imgPolar = { a: anchor, b: s.p, snap: s.snap };
        this.requestUpdate();
      }
      return;
    }
    if (!d || !this.imgDraft) return;
    const q = this.imgPoint(e);
    if (!q) return;
    if (d.kind === "point") {
      // Ťuknutí s drobným pohybem ruky bod neposune (komentář 258).
      if (!d.moved && d.sx !== undefined && Math.hypot(e.clientX - d.sx, e.clientY - (d.sy ?? 0)) < 5) return;
      const f = this.imgDraft.flows[d.f];
      const linked = new Set((d.links ?? []).map(([gi]) => gi));
      const hot = f && f.id === this.imgSel ? this.snapTarget(q, d.f, this.imgDraft.flows.map((g, gi) => (linked.has(gi) ? { ...g, points: [] } : g))) : undefined;
      this.imgHot = hot ? { fi: hot.fi, pi: hot.pi } : undefined;
      let np: [number, number] = hot ? hot.p : q;
      // Polární přichytávání k sousednímu bodu (koment 660): pomocná čára a tažení rovně.
      const nb = f?.points?.[d.i - 1] ?? f?.points?.[d.i + 1];
      this.imgPolar = undefined;
      if (!hot && nb && this.polarOn()) {
        const s = this.polarSnap(nb, q);
        np = s.p;
        this.imgPolar = { a: nb, b: np, snap: s.snap };
      }
      if (f?.points?.[d.i]) f.points[d.i] = np;
      for (const [gi, j] of d.links ?? []) {
        const g = this.imgDraft.flows[gi];
        if (g?.points?.[j]) g.points[j] = [np[0], np[1]];
      }
      d.moved = true;
    } else if (d.kind === "seg") {
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 3) return;
      const a = d.pts.find((x) => x.fi === d.f && x.pi === d.i)!.p;
      const b = d.pts.find((x) => x.fi === d.f && x.pi === d.i + 1)!.p;
      // Vodorovný úsek jen nahoru a dolů, svislý jen do stran; šikmý kamkoli.
      const ax = Math.abs(b[0] - a[0]);
      const ay = Math.abs(b[1] - a[1]) * (this.imgRatio || 0.5);
      const dx = ay < ax * 0.1 ? 0 : q[0] - d.start[0];
      const dy = ax < ay * 0.1 ? 0 : q[1] - d.start[1];
      const c = (v: number) => Math.round(v * 10) / 10;
      for (const x of d.pts) {
        const g = this.imgDraft.flows[x.fi];
        if (g?.points?.[x.pi]) g.points[x.pi] = [c(x.p[0] + dx), c(x.p[1] + dy)];
      }
      d.moved = true;
    } else if (d.kind === "area") {
      const f = this.imgDraft.flows[d.f];
      // Posun nejvýš po okraj obrázku, tvar se nedeformuje.
      const limit = (delta: number, vals: number[]) => Math.min(100 - Math.max(...vals), Math.max(-Math.min(...vals), delta));
      const dx = limit(q[0] - d.start[0], d.pts.map((p) => p[0]));
      const dy = limit(q[1] - d.start[1], d.pts.map((p) => p[1]));
      const c = (v: number) => Math.round(v * 10) / 10;
      if (f) f.points = d.pts.map((p) => [c(p[0] + dx), c(p[1] + dy)] as [number, number]);
    } else {
      const m = this.imgDraft.marks[d.m];
      const g0 = this.canGrow();
      const c = (v: number) => Math.round(Math.min(g0 ? 150 : 100, Math.max(g0 ? -50 : 0, v)) * 10) / 10;
      if (m) {
        let x = c(q[0] + d.off[0]);
        let y = c(q[1] + d.off[1]);
        this.imgGuide = undefined;
        // Přichytávání na střed a na ostatní prvky (návrh 42), v dosahu 8 px na obrazovce.
        const box = this.shadowRoot?.querySelector(".ischema")?.getBoundingClientRect();
        if (!imgEdit.nosnap && box?.width && box.height) {
          const others = this.imgDraft.marks.filter((_, j) => j !== d.m);
          const sx = snapValue(x, [50, ...others.map((o) => Number(o.x ?? 50))], (8 / box.width) * 100);
          const sy = snapValue(y, [50, ...others.map((o) => Number(o.y ?? 50))], (8 / box.height) * 100);
          x = sx ?? x;
          y = sy ?? y;
          this.imgGuide = { x: sx, y: sy };
        }
        [m.x, m.y] = [x, y];
      }
    }
    this.requestUpdate();
  };

  private onImgUp = (e?: Event): void => {
    // Koment 560: výběr, zrušení výběru a nový bod až po zvednutí prstu – sevření dvěma prsty je zruší.
    // Přerušené gesto (přiblížení, systémové gesto): nic nevkládat ani neukládat.
    if (e?.type === "pointercancel") {
      window.clearTimeout(this.pipeHold?.timer);
      this.pipeHold = undefined;
      this.imgGuide = undefined;
      this.imgPinchCancel();
      this.requestUpdate();
      return;
    }
    const tap = this.imgTap;
    this.imgTap = undefined;
    if (tap && e?.type === "pointerup") tap.run();
    // Krátké ťuknutí na vybranou cestu: nový bod v tom místě (komentář 239).
    if (this.imgSeg) this.splitImgAt(this.imgSeg);
    if (this.ptHold) {
      window.clearTimeout(this.ptHold.timer);
      this.ptHold = undefined;
    }
    if (this.pipeHold) {
      window.clearTimeout(this.pipeHold.timer);
      this.pipeHold = undefined;
    }
    const tapMark = !!this.mkHold;
    if (this.imgPolar && !this.imgDraw) this.imgPolar = undefined;
    if (this.imgGuide) {
      this.imgGuide = undefined;
      this.requestUpdate();
    }
    if (this.mkHold) {
      window.clearTimeout(this.mkHold.timer);
      this.mkHold = undefined;
    }
    const d = this.imgDrag;
    if (!d || !this.imgDraft) {
      this.imgHot = undefined;
      // Koment 503: ťuknutí na pilulku bez posunu nenechá rozpracovanou kopii cest (pak nešlo vybrat novou cestu).
      if (!d && tapMark) this.imgDraft = undefined;
      return;
    }
    this.imgDrag = undefined;
    // Ťuknutí na bod jiné cesty ji vybere (výběr toků v celé obrazovce, komentář 213).
    const f = d.kind === "point" ? this.imgDraft.flows[d.f] : undefined;
    if (f && d.kind === "point" && !d.moved && f.id !== this.imgSel) {
      setImgEdit(f.id, this.imgDraw);
      return;
    }
    // Komentář 250: ťuknutí na sjednocený bod nabídne Rozpojit – u každé napojené cesty zvlášť.
    if (f && d.kind === "point" && !d.moved && f.points?.[d.i]) {
      const q = f.points[d.i];
      const last = (f.points.length ?? 0) - 1;
      const same = (a: [number, number]) => Math.abs(a[0] - q[0]) < 0.05 && Math.abs(a[1] - q[1]) < 0.05;
      const split: number[] = [];
      this.imgDraft.flows.forEach((g, gi) => {
        if (gi === d.f) return;
        const gp = g.points ?? [];
        // Jiná cesta končí v tomto bodě, nebo tato cesta končí v bodě jiné cesty.
        const gEnd = gp.length > 1 && (same(gp[0]) || same(gp[gp.length - 1]));
        const fEnd = (d.i === 0 || d.i === last) && gp.some(same);
        if (gEnd || fEnd) split.push(gi);
      });
      if (split.length) this.segAsk = { kind: "split", fi: d.f, seg: d.i, q: [q[0], q[1]], split };
      this.imgDraft = undefined;
      this.requestUpdate();
      return;
    }
    // Komentář 245: bod vybrané cesty puštěný na bod jiné cesty se k němu přichytí a nabídne Sjednotit.
    // I mimo režim Kreslit (komentář 250).
    if (f && d.kind === "point" && f.points?.[d.i] && d.moved && f.id === this.imgSel) {
      // Sjednotit jen při puštění přímo na bod jiné cesty (komentář 259).
      const best = this.imgHot;
      if (best) {
        const tp = this.imgDraft.flows[best.fi].points?.[best.pi];
        this.imgHot = undefined;
        if (tp && f.points) f.points[d.i] = [tp[0], tp[1]];
        if (tp) this.segAsk = { kind: "join", fi: d.f, seg: d.i, q: [tp[0], tp[1]], to: best.fi };
      }
    }
    this.emitImg(this.imgDraft.flows, this.imgDraft.marks);
  };

  /** Stisk na vybrané cestě: puštění nebo tažení vloží bod v místě stisku, podržení nabídne Smazat úsek (komentář 239). */
  private imgSeg?: { fi: number; seg: number; q: [number, number]; x: number; y: number; timer: number };
  /** Nabídka po podržení: Smazat úsek (seg = index úseku) nebo Smazat bod (seg = index bodu, komentář 242). */
  private segAsk?: { kind: "seg" | "point" | "join" | "split"; fi: number; seg: number; q: [number, number]; to?: number; split?: number[] };
  private ptHold?: { x: number; y: number; timer: number };

  private splitImgAt(sg: { fi: number; seg: number; q: [number, number]; timer: number }): void {
    window.clearTimeout(sg.timer);
    this.imgSeg = undefined;
    const flows = this.imgFlows().map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    if (!flows[sg.fi]) return;
    flows[sg.fi].points.splice(sg.seg + 1, 0, sg.q);
    this.imgDraft = { flows, marks };
    this.imgDrag = { kind: "point", f: sg.fi, i: sg.seg + 1, moved: true };
    this.requestUpdate();
  }

  /** Rozpojit: koncový bod v místě napojení se posune kousek po své cestě (komentář 250). */
  private unjoin(gi: number): void {
    const a = this.segAsk;
    this.segAsk = undefined;
    if (!a) return;
    const flows = this.imgFlows().map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    const same = (p: [number, number]) => Math.abs(p[0] - a.q[0]) < 0.05 && Math.abs(p[1] - a.q[1]) < 0.05;
    // Posune se konec té cesty, která v bodě končí (napojená); když končí obě, ta druhá.
    const pickEnd = (f?: ImgFlow) => {
      const p = f?.points ?? [];
      return p.length > 1 ? (same(p[0]) ? 0 : same(p[p.length - 1]) ? p.length - 1 : -1) : -1;
    };
    let fl = flows[gi];
    let i = pickEnd(fl);
    if (i < 0) {
      fl = flows[a.fi];
      i = pickEnd(fl);
    }
    if (!fl || i < 0) return;
    const p = fl.points!;
    const nb = p[i === 0 ? 1 : p.length - 2];
    const dist = Math.hypot(nb[0] - p[i][0], nb[1] - p[i][1]) || 1;
    const step = Math.min(dist / 2, 3);
    const r = (v: number) => Math.round(v * 10) / 10;
    p[i] = [r(p[i][0] + ((nb[0] - p[i][0]) / dist) * step), r(p[i][1] + ((nb[1] - p[i][1]) / dist) * step)];
    this.imgDraft = { flows, marks };
    this.emitImg(flows, marks);
    this.requestUpdate();
  }

  /** Smazat úsek: krajní úsek cestu zkrátí, prostřední ji rozdělí na dvě (komentář 239). */
  private deleteSegment(): void {
    const a = this.segAsk;
    this.segAsk = undefined;
    if (!a) return;
    const flows = this.imgFlows().map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    const f = flows[a.fi];
    if (!f) return;
    if (a.kind === "join") {
      // Sjednotit: cesta končí v bodě jiné cesty (dál už jede po ní). Body za ním odpadnou;
      // stejný druh zdroje (dva stringy FVE) = společná cesta bere součet (komentář 245).
      const g = a.to !== undefined ? flows[a.to] : undefined;
      // Odpadne ta strana cesty, která jede podél druhé cesty (nezáleží, odkud se cesta kreslila).
      const gp = g?.points ?? [];
      const r = this.imgRatio;
      const near = (q: [number, number]) => {
        let m = Infinity;
        for (let k = 0; k + 1 < gp.length; k++) {
          const [ax, ay] = [gp[k][0], gp[k][1] * r];
          const [bx, by] = [gp[k + 1][0], gp[k + 1][1] * r];
          const [qx, qy] = [q[0], q[1] * r];
          const dx = bx - ax;
          const dy = by - ay;
          const l2 = dx * dx + dy * dy;
          const u = l2 ? Math.min(1, Math.max(0, ((qx - ax) * dx + (qy - ay) * dy) / l2)) : 0;
          m = Math.min(m, Math.hypot(qx - (ax + u * dx), qy - (ay + u * dy)));
        }
        return m;
      };
      const avg = (ps: [number, number][]) => (ps.length ? ps.reduce((x, q) => x + near(q), 0) / ps.length : Infinity);
      // Koncový bod napojený na jinou cestu: celá cesta zůstane (30. 11.: odpadla celá cesta String 2).
      const before = f.points.slice(0, a.seg);
      const after = f.points.slice(a.seg + 1);
      if (before.length && after.length) {
        if (avg(after) <= avg(before)) f.points = f.points.slice(0, a.seg + 1);
        else f.points = f.points.slice(a.seg);
      }
      // Součet se počítá při kreslení po úsecích za bodem napojení (imgPieces), cesty si nechávají svou část.
      this.imgDraft = { flows, marks };
      this.emitImg(flows, marks);
      this.requestUpdate();
      return;
    }
    if (a.kind === "point") {
      f.points.splice(a.seg, 1);
      if (!f.points.length) {
        flows.splice(a.fi, 1);
        this.selectAfterDelete(flows, a.fi);
      }
      this.imgDraft = { flows, marks };
      this.emitImg(flows, marks);
      this.requestUpdate();
      return;
    }
    const head = f.points.slice(0, a.seg + 1);
    const tail = f.points.slice(a.seg + 1);
    if (head.length < 2 && tail.length < 2) {
      flows.splice(a.fi, 1);
      this.selectAfterDelete(flows, a.fi);
    } else if (head.length < 2) f.points = tail;
    else if (tail.length < 2) f.points = head;
    else {
      f.points = head;
      let n = flows.length + 1;
      while (flows.some((x) => x.id === `f${n}`)) n++;
      flows.splice(a.fi + 1, 0, { ...f, id: `f${n}`, points: tail });
    }
    this.imgDraft = { flows, marks };
    this.emitImg(flows, marks);
    this.requestUpdate();
  }

  /** Po smazání cesty se vybere sousední, ať celá obrazovka zůstane otevřená a jde dát Krok zpět (komentář 241). */
  private selectAfterDelete(flows: ImgFlow[], fi: number): void {
    const next = flows[Math.min(fi, flows.length - 1)];
    setImgEdit(next?.id, !!next && this.imgDraw);
  }

  /** Nástroje v náhledu editoru: nová cesta, kreslení, hodnota, smazání bodu a cesty. */
  /** ＋ Přidat na fotce (koment 505): nová cesta rovnou kreslí; tlačítko, pilulka, štítek. */
  private imgAdd(v: string): void {
    if (v === "area") this.addArea();
    else if (v === "flow") {
      this.imgTool("new");
      // Nová cesta se rovnou kreslí (koment 505 e): Kreslit až po založení cesty (bez výběru se nezapne).
      this.imgDraw = true;
    } else if (v === "image") {
      this.imgTool("mark", "image");
    } else if (v.startsWith("icon:")) {
      this.addIcon = v.slice(5);
      this.imgTool("mark", "icon");
    } else if (v === "mark" || v === "button" || v === "label")
      this.imgTool("mark", v === "mark" ? undefined : v);
  }

  /** Posun vybraného prvku šipkami po 0,5 % (návrh 42). */
  private nudge(dx: number, dy: number): void {
    const flows = this.imgFlows().map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    const m = marks.find((x) => x.id === imgEdit.msel);
    if (!m) return;
    const c = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    [m.x, m.y] = [c(Number(m.x ?? 50) + dx), c(Number(m.y ?? 50) + dy)];
    this.imgDraft = { flows, marks };
    this.emitImg(flows, marks);
    this.requestUpdate();
  }

  /** Nová plocha místnosti: čtverec uprostřed, rohy se přetáhnou na místo. */
  private addArea(): void {
    const flows = this.imgFlows().map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    let n = 1;
    while (flows.some((f) => f.id === `a${n}`)) n++;
    const o = ((n - 1) % 4) * 6;
    flows.push({ id: `a${n}`, area: true, points: [[30 + o, 30 + o], [60 + o, 30 + o], [60 + o, 60 + o], [30 + o, 60 + o]] });
    this.imgDraft = { flows, marks };
    this.emitImg(flows, marks);
    setImgEdit(`a${n}`, false);
  }

  private areaPress(f: ImgFlow, name: string) {
    const e = f.entity;
    const toggle = !!e && /^(light|switch|input_boolean|fan|cover|media_player|group|automation|siren|humidifier)\./.test(e);
    const tap = f.tap_action
      ? f.tap_action.action === "none"
        ? undefined
        : () => this.runAction(f.tap_action!, e, name)
      : e
        ? toggle
          ? () => void this.toggleEntity(e, name, {})
          : () => this.moreInfoOf(e)
        : undefined;
    const hold = f.hold_action ? (f.hold_action.action === "none" ? undefined : () => this.runAction(f.hold_action!, e, name)) : e ? () => this.moreInfoOf(e) : undefined;
    return press(tap, hold);
  }

  /** Upravit cestu: od kterého konce se kreslí dál (koment 505 f). */
  private imgFrom?: { id: string; start: boolean };

  private imgTool(
    kind:
      | "new"
      | "edit"
      | "draw"
      | "mark"
      | "delmark"
      | "undo"
      | "redo"
      | "del"
      | "done",
    mk?: ImgMark["kind"],
  ): void {
    // Komentář 256: Upravit cesty a hodnoty otevře celou obrazovku bez výběru (dřív první cesta, 243).
    if (kind === "edit") {
      imgOpenFs();
      return;
    }
    if (kind === "undo" || kind === "redo") {
      this.imgStep(kind === "undo");
      return;
    }
    // Hotovo: konec kreslení a výběru, nic se nemění; nenakreslená nová cesta se zahodí (komentáře 195, 196, 214).
    if (kind === "done") {
      if (this.schemaOnly) this.fitCanvas();
      setImgEdit(undefined, false);
      return;
    }
    if (kind === "new") {
      const draw = this.imgDraw;
      newImgFlow(this.imgFlows(), this.newFlowDefaults());
      // V režimu Kreslit se nová cesta hned kreslí (komentář 242); jinak se Kreslit samo nezapne (240).
      if (draw) this.imgDraw = true;
      return;
    }
    const flows = this.imgFlows().map((f) => ({ ...f, points: [...(f.points ?? [])] }));
    const marks = this.imgMarks().map((m) => ({ ...m }));
    const sel = flows.findIndex((f) => f.id === this.imgSel);
    if (kind === "draw") {
      // Bez vybrané cesty (lišta v celé obrazovce vždy celá, komentář 249): první cesta, bez cest nová.
      if (sel < 0) {
        if (flows.length) setImgEdit(flows[0].id, true);
        else {
          newImgFlow(flows);
          this.imgDraw = true;
        }
        return;
      }
      this.imgDraw = !this.imgDraw;
      this.imgFrom = undefined;
      return;
    }
    else if (kind === "mark") {
      let n = marks.length + 1;
      while (marks.some((m) => m.id === `m${n}`)) n++;
      // Nová položka vlevo nahoře (koment 513); je-li tam už jiná, vedle.
      const [x, y] = freeSpot(
        marks.map(
          (m) => [Number(m.x ?? 50), Number(m.y ?? 50)] as [number, number],
        ),
        8,
        8,
        14,
        7,
      );
      marks.push(
        mk === "button"
          ? {
              id: `m${n}`,
              x,
              y,
              kind: "button",
              icon: "mdi:gesture-tap-button",
            }
          : mk === "label"
            ? {
                id: `m${n}`,
                x,
                y,
                kind: "label",
                name: this.t("heat.add_label"),
              }
            : mk === "image"
              ? { id: `m${n}`, x: 50, y: 50, kind: "image", image: "", w: 30 }
              : mk === "icon"
              ? { id: `m${n}`, x, y, kind: "icon", icon: this.addIcon ?? "vi:duct-fan" }
              : { id: `m${n}`, x, y },
      );
      this.imgDraft = { flows, marks };
      this.emitImg(flows, marks);
      setImgMark(`m${n}`);
      return;
    } else if (kind === "delmark") {
      const mi = marks.findIndex((m) => m.id === imgEdit.msel);
      if (mi >= 0) marks.splice(mi, 1);
      this.imgDraft = { flows, marks };
      this.emitImg(flows, marks);
      setImgMark(undefined);
      return;
    } else if (kind === "del" && sel >= 0) {
      const pend = imgEdit.pending?.id === this.imgSel;
      flows.splice(sel, 1);
      if (pend) {
        imgDeselect();
        return;
      }
      // Odstranit (koment 505): nic dalšího se nevybere, úpravy zůstanou otevřené.
      this.imgDraft = { flows, marks };
      this.emitImg(flows, marks);
      imgDeselect();
      return;
    }
    this.imgDraft = { flows, marks };
    this.emitImg(flows, marks);
    this.requestUpdate();
  }

  /**
   * Úseky cesty mezi body, kde se do ní napojí jiná cesta (30. 11., platí pro všechny toky Energie).
   * Cesta, která v bodě končí, přidá svůj výkon dál po proudu; cesta, která z něj vychází, ho ubere.
   */
  private imgPieces(f: ImgFlow, pts: [number, number][], flows: ImgFlow[], own: number, rev: boolean, depth = 0): { pts: [number, number][]; w: number }[] {
    const same = (a: [number, number], b: [number, number]) => Math.abs(a[0] - b[0]) < 0.05 && Math.abs(a[1] - b[1]) < 0.05;
    const n = pts.length;
    const delta = new Map<number, number>();
    for (const o of flows) {
      if (o.id === f.id) continue;
      const op = (o.points ?? []).filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));
      if (op.length < 2) continue;
      const opw = this.flowPower(o);
      const oRev = o.direction && o.direction !== "auto" ? o.direction === "reverse" : opw < 0;
      const end = oRev ? op[0] : op[op.length - 1];
      const start = oRev ? op[op.length - 1] : op[0];
      // Napojené cesty za sebou (komentář 250): bere se výkon té druhé cesty v místě napojení.
      const at = (atEnd: boolean) => {
        if (depth > 6) return Math.abs(opw);
        const pc = this.imgPieces(o, op, flows, Math.abs(opw), oRev, depth + 1);
        const first = oRev ? pc[pc.length - 1] : pc[0];
        const last = oRev ? pc[0] : pc[pc.length - 1];
        return (atEnd ? last : first).w;
      };
      for (let j = 1; j < n - 1; j++) {
        // Cesta, která v bodě končí, do této cesty přitéká; cesta, která z bodu vychází, odtéká (odbočka).
        if (same(end, pts[j])) delta.set(j, (delta.get(j) ?? 0) + at(true));
        else if (same(start, pts[j])) delta.set(j, (delta.get(j) ?? 0) - at(false));
      }
    }
    if (!delta.size) return [{ pts, w: own }];
    const cuts = [0, ...[...delta.keys()].sort((a, b) => a - b), n - 1];
    const pieces = cuts.slice(0, -1).map((c0, i) => ({ pts: pts.slice(c0, cuts[i + 1] + 1), w: 0, a: c0, b: cuts[i + 1] }));
    // Úseky po směru toku; mezi sousedními úseky je bod napojení.
    const order = rev ? [...pieces].reverse() : pieces;
    const joint = (k: number) => (rev ? order[k].b : order[k].a);
    // Kde se měří vlastní výkon cesty (komentář 260): u zdroje (FVE) na začátku toku, u spotřebiče na konci.
    // Bazén + odbočky TČ a Dům: před odbočkami jede součet, za nimi jen bazén.
    const ty = f.part?.startsWith("type:") ? f.part.slice(5) : this.parts().find((p) => p.id === f.part)?.type;
    // Vzduchovod (koment 669): průtok platí u volného konce (ventil), ne u jednotky – odtah od ventilu
    // měří na začátku toku a za napojením se sčítá, přívod do ventilu na konci.
    const first = rev ? pts[n - 1] : pts[0];
    const freeStart = !!f.duct && !flows.some((o) => o.id !== f.id && (o.points ?? []).some((q) => Array.isArray(q) && same(q as [number, number], first)));
    if (ty === "pv" || freeStart) {
      order[0].w = own;
      for (let k = 1; k < order.length; k++) order[k].w = order[k - 1].w + (delta.get(joint(k)) ?? 0);
    } else {
      order[order.length - 1].w = own;
      for (let k = order.length - 1; k > 0; k--) order[k - 1].w = order[k].w - (delta.get(joint(k)) ?? 0);
    }
    return pieces.map((x) => ({ pts: x.pts, w: Math.max(0, x.w) }));
  }

  private renderImageSchema(cls: string, style: string): TemplateResult {
    const c = this.hc;
    const known = c.image ? IMG_RATIO.get(c.image) : undefined;
    if (known) this.imgRatio = canvasRatio(known, this.photoArea());
    const W = 1000;
    const H = Math.round(W * this.imgRatio);
    const edit = this.editing();
    const flows = this.imgFlows();
    const marks = this.imgMarks();
    const still = reducedMotion();
    const th = this.powerThreshold();
    const pt = (q: [number, number]) => `${Math.round(q[0] * 10)} ${Math.round((q[1] * H) / 100)}`;
    const dim = Math.min(0.8, Math.max(0, Number(c.image_dim) || 0));
    const okPts = (f: ImgFlow) => (f.points ?? []).filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])) as [number, number][];
    const flowRev = (f: ImgFlow, pw: number) => (f.direction && f.direction !== "auto" ? f.direction === "reverse" : pw < 0);
    const lines = flows.filter((f) => !f.area);
    const allPieces = flows.map((f) => {
      const pw = this.flowPower(f);
      const pts = okPts(f);
      return f.area || pts.length < 2 ? [] : this.imgPieces(f, pts, lines, Math.abs(pw), flowRev(f, pw));
    });
    // Strop rychlosti: nastavený, jinak největší tok na obrázku (komentář 250: 6,3 kW nad pevnými 5 kW = stejná rychlost).
    const t0 = (k: string) => this.t(k);
    const maxP = Number((c as { energy?: { max_power?: number } }).energy?.max_power) || Math.max(1000, ...allPieces.flat().map((x) => x.w));
    // Trubky (koment 666): všechna potrubí v jedné vrstvě s průhledností celé vrstvy, ve spojích se nepřekrývají.
    const ductBase: unknown[] = [];
    const ductTint: unknown[] = [];
    const paths = flows.map((f, fi) => {
      const pts = okPts(f);
      const part = f.part ? this.parts().find((p) => p.id === f.part) : undefined;
      const col = this.tempFlowColor(f) || f.color || (part ? ENERGY_COLOR[part.type] : undefined) || this.defaultFlowColor();
      const pw = this.flowPower(f);
      const on = Math.abs(pw) > th;
      const dir = f.direction && f.direction !== "auto" ? f.direction : pw < 0 ? "reverse" : "forward";
      // Výchozí animace cest na obrázku: šipky (komentář 260).
      const anim = f.anim ?? c.pipes?.animation ?? "arrows";
      const line = anim === "arrows" || anim === "dash_arrows" || anim === "solid_arrows" ? (anim === "dash_arrows" ? "dash" : anim === "solid_arrows" ? "none" : "arrows") : anim;
      const sw = Math.min(30, Math.max(2, Number(f.width) || 6));
      const fw = f.duct ? Math.min(sw, Math.max(1, Number(f.flow_width) || Math.round(sw * 0.36 * 10) / 10)) : sw;
      const mult = Math.min(4, Math.max(0.25, Number(f.speed) || 1));
      const base = f.speed_mode === "fixed" ? 1 : 1 / (0.4 + 1.6 * Math.min(1, Math.abs(pw) / maxP));
      const pd = Math.round((base / mult) * 100) / 100;
      const k = f.color_by_power ? 0.35 + 0.65 * Math.min(1, Math.abs(pw) / maxP) : 1;
      const sel = edit && this.imgSel === f.id;
      if (f.area || pts.length < 2 || (!edit && !on && this.idleHidden(f))) return nothing;
      const d = "M" + pts.map(pt).join(" L");
      // Sloučené cesty: za bodem, kde se do cesty napojí jiná, jede součet (rychlost a jas po úsecích).
      const pieces = allPieces[fi];
      const look = (w: number) => {
        const b = f.speed_mode === "fixed" ? 1 : 1 / (0.4 + 1.6 * Math.min(1, w / maxP));
        return { pd: stepPd(b / mult), k: f.color_by_power ? 0.35 + 0.65 * Math.min(1, w / maxP) : 1, on: w > th };
      };
      const drawn = pieces.length > 1
        ? pieces.map((pc) => ({ d: "M" + pc.pts.map(pt).join(" L"), ...look(pc.w) }))
        : [{ d, pd, k, on }];
      return svg`<g class="iflow ${sel ? "sel" : ""} ${edit && !sel && this.imgSel ? "dim" : ""}">
        ${f.duct ? (drawn.forEach((x) => { ductBase.push(svg`<path class="pbase" d=${x.d} stroke-width=${sw}></path>`); if (x.on) ductTint.push(svg`<path class="pbase" d=${x.d} stroke=${col} stroke-width=${sw}></path>`); }), nothing) : nothing}
        ${f.duct ? nothing : drawn.map((x) => anim === "cable" && x.on && dir !== "none" ? nothing : svg`<path class="pbase" d=${x.d} stroke=${col} stroke-width=${sw} opacity=${(x.on ? 0.4 : 0.18) * x.k}></path>`)}
        ${anim === "cable" ? drawn.map((x) => x.on && dir !== "none" ? cablePaths(x.d, col, sw, dir === "reverse" ? "rev" : "", f.speed_mode === "fixed" ? 0.5 / mult : x.pd, x.k) : nothing) : nothing}
        ${drawn.map((x) => anim !== "cable" && x.on && dir !== "none" && line !== "none" && line !== "arrows" ? svg`<path class="pflow a-${line} ${dir === "reverse" ? "rev" : ""}" d=${x.d} stroke=${col} stroke-width=${line === "dots" ? fw + (f.duct ? 1 : 3) : fw} style=${`--_pd:${x.pd};opacity:${x.k}`}></path>` : nothing)}
        ${drawn.map((x) => x.on && dir !== "none" && (anim === "arrows" || anim === "dash_arrows" || anim === "solid_arrows") ? keyed(`${x.d}|${x.pd}|${dir}|${anim}|${sw}`, svg`<g>${pipeArrows(x.d, anim === "arrows" ? (f.duct ? "var(--vi-color-text, #fff)" : col) : "var(--vi-color-text, #fff)", fw, dir === "reverse", 1 / x.pd, still)}</g>`) : nothing)}
        ${edit ? svg`<path class="ihit" data-fid=${f.id} d=${d} stroke="transparent" stroke-width="14" vector-effect="non-scaling-stroke" fill="none"></path>` : nothing}
      </g>`;
    });
    const areas = flows.map((f) => {
      const pts = okPts(f);
      if (!f.area || pts.length < 3) return nothing;
      const name = f.name || String(this.stateOf(f.entity)?.attributes?.friendly_name ?? "") || t0("heat.add_area");
      const p = edit ? undefined : this.areaPress(f, name);
      const act = !!p && (!!f.entity || !!f.tap_action || !!f.hold_action);
      return svg`<path class="iarea ${this.isOn(f.entity) ? "on" : ""} ${edit ? "ed" : ""} ${edit && this.imgSel === f.id ? "sel" : ""}" d=${"M" + pts.map(pt).join(" L") + " Z"}
        data-fid=${edit ? f.id : nothing} style=${f.color ? `--_c:${f.color}` : ""}
        role=${act ? "button" : nothing} tabindex=${act ? 0 : nothing} aria-label=${act ? name : nothing}
        @click=${act ? p!.click : nothing} @pointerdown=${act ? p!.down : nothing} @pointermove=${act ? p!.move : nothing}
        @pointerup=${act ? p!.up : nothing} @pointercancel=${act ? p!.up : nothing} @contextmenu=${act ? p!.contextmenu : nothing} @keydown=${act ? p!.keydown : nothing}></path>`;
    });
    const mk = marks.map((m, mi) =>
      this.markEl(m, mi, {
        edit,
        th,
        attr: "mi",
        pos: `left:${Number(m.x ?? 50)}%;top:${Number(m.y ?? 50)}%`,
        lift: this.imgDrag?.kind === "mark" && this.imgDrag.m === mi,
        sel: edit && imgEdit.msel === m.id,
        dim: edit && !!imgEdit.msel && imgEdit.msel !== m.id,
      }),
    );
    const t = (k: string) => this.t(k);
    const selF = flows.find((f) => f.id === this.imgSel);
    const selFi = selF ? flows.indexOf(selF) : -1;
    const sp = (selF?.points ?? []).filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));
    // Úchyty mají stálou velikost na obrazovce (komentář 213: na PC v celé obrazovce byly zbytečně velké).
    // Při tažení bodu jsou vidět i body ostatních cest (jinou barvou), kam jde bod sjednotit (komentář 250).
    // Body ostatních cest: při tažení bodu a v režimu Kreslit; bod pod taženým bodem zvýrazněný (komentář 259).
    const all = this.imgDraft?.flows ?? flows;
    const others = edit && selF && (this.imgDrag?.kind === "point" || this.imgDraw)
      ? all.flatMap((g, gi) => (g.id === selF.id ? [] : (g.points ?? []).map((q, pi) => html`<div class="ihd other ${this.imgHot?.fi === gi && this.imgHot.pi === pi ? "hot" : ""}" style=${`left:${q[0]}%;top:${q[1]}%`}></div>`)))
      : [];
    const handles = edit && selF
        ? html`${others}${selF.area || !this.polarAllowed() ? nothing : this.midHandles(sp, selFi)}${sp.map((q, i) => html`<div class="ihd ${(this.imgFrom?.id === selF.id && this.imgFrom.start ? i === 0 : i === sp.length - 1) ? "last" : ""} ${this.imgDraw && sp.length > 1 && (i === 0 || i === sp.length - 1) ? "end" : ""}" data-fi=${selFi} data-pi=${i} style=${`left:${q[0]}%;top:${q[1]}%`}></div>`)}`
      : nothing;
    const fname = (f: ImgFlow) => {
      const pp = f.part ? this.parts().find((p) => p.id === f.part) : undefined;
      return f.name || (pp ? this.partName(pp) : f.part?.startsWith("type:") ? t(`heat.type_${f.part.slice(5)}`) : "") || `${t("heat.img_flow")} ${f.id.replace(/^f/, "")}`;
    };
    const selM = marks.find((m) => m.id === imgEdit.msel);
    // Koment 505: bez rozbalovacího výběru (vybírá se klepnutím); jedno menu ＋ Přidat, × Odstranit u výběru,
    // ✎ Upravit / ✓ Uložit cestu jen u vybrané cesty (Kreslit z lišty odpadlo).
    // Koment 530: ⚙ odpadlo, nastavení vybraného se na dotyku ukáže hned.
    const gear = nothing;
    const steps = html`<button type="button" ?disabled=${!imgHist.undo.length} @click=${() => this.imgTool("undo")}>↶ ${t("heat.img_step_back")}</button>
      <button type="button" ?disabled=${!imgHist.redo.length} @click=${() => this.imgTool("redo")}>↷ ${t("heat.img_step_fwd")}</button>`;
    const done = imgEdit.panel && this.schemaOnly ? nothing : html`<button type="button" class="done" @click=${() => this.imgTool("done")}>✓ ${t("heat.img_done")}</button>`;
    const addMenu = html`<label class="ipick iadd"
      ><span>＋ ${t("heat.add")}</span
      ><select
        aria-label=${t("heat.add")}
        @change=${(e: Event) => {
          const el = e.target as HTMLSelectElement;
          const v = el.value;
          el.value = "";
          this.imgAdd(v);
        }}
      >
        <option value="" selected>＋ ${t("heat.add")}</option>
        ${this.flowsAllowed() ? html`<option value="flow">${t("heat.img_new_flow")}</option>` : nothing}
        ${this.areasAllowed() ? html`<option value="area">${t("heat.add_area")}</option>` : nothing}
        <option value="button">${t("heat.add_button")}</option>
        <option value="mark">${t("heat.add_mark")}</option>
        <option value="label">${t("heat.add_label")}</option>
        ${this.iconsAllowed() ? html`<option value="image">${t(String((this.hc as { icon_choices?: unknown }).icon_choices) === ICON_CHOICES.join() ? "heat.add_image" : "heat.add_image_plain")}</option>` : nothing}
        ${this.iconsAllowed() ? html`<optgroup label=${t("heat.add_devices")}>${this.iconChoices().map((ic) => html`<option value=${`icon:${ic}`}>${t(`heat.icon_${ic.replace(/^vi:/, "").replace(/-/g, "_")}`)}</option>`)}</optgroup>` : nothing}
      </select></label
    >`;
    const del = (fn: () => void) =>
      html`<button type="button" class="del" @click=${fn}>
        × ${t("heat.add_delete")}
      </button>`;
    const editFlow = selF
      ? html`<button
          type="button"
          class=${this.imgDraw ? "on" : ""}
          aria-pressed=${this.imgDraw ? "true" : "false"}
          @click=${() => this.imgTool("draw")}
        >
          ${this.imgDraw ? `✓ ${t(selF.area ? "heat.img_save_area" : "heat.img_save_flow")}` : `✎ ${t(selF.area ? "heat.img_edit_area" : "heat.img_edit_flow")}`}
        </button>`
      : nothing;
    const snapBtn =
      this.schemaOnly || selM
        ? html`<button type="button" class=${imgEdit.nosnap ? "" : "on"} aria-pressed=${imgEdit.nosnap ? "false" : "true"} @click=${() => {
            imgEdit.nosnap = !imgEdit.nosnap;
            this.requestUpdate();
          }}>⌗ ${t("heat.img_snap")}</button>`
        : nothing;
    const arrows = selM && this.nudgeAllowed()
      ? html`<span class="inudge" role="group" aria-label=${t("heat.img_nudge")}>${(
          [["←", -0.5, 0, "left"], ["↑", 0, -0.5, "up"], ["↓", 0, 0.5, "down"], ["→", 0.5, 0, "right"]] as const
        ).map(([ch, dx, dy, k]) => html`<button type="button" aria-label=${t(`heat.img_nudge_${k}`)} @click=${() => this.nudge(dx, dy)}>${ch}</button>`)}</span>`
      : nothing;
    const hint =
      selF?.area
        ? t("heat.img_area_hint")
        : selF && this.imgDraw
        ? t(
            selF.points?.length
              ? "heat.img_draw_end_hint"
              : "heat.img_draw_first_hint",
          )
        : selM && !this.schemaOnly
          ? t("heat.img_mark_hint")
          : "";
    const tool =
      edit && (this.schemaOnly || (!this.coarse() && (selF || selM)))
        ? html`<div
            class="itools"
            @pointerdown=${(e: Event) => e.stopPropagation()}
          >
            ${gear}${this.schemaOnly ? addMenu : nothing}
            ${selF ? html`${editFlow}${!selF.points?.length ? html`<button type="button" @click=${() => this.imgTool("del")}>${t("heat.img_cancel")}</button>` : del(() => this.imgTool("del"))}` : nothing}
            ${selM ? del(() => this.imgTool("delmark")) : nothing}
            ${arrows}${snapBtn}
            ${steps}
            ${hint ? html`<span class="ihint">${hint}</span>` : nothing}
            ${this.schemaOnly && !imgEdit.panel ? html`<button type="button" title=${t("heat.fs_cancel_hint")} @click=${() => this.emitEdit({ kind: "cancel_fs" })}>✕ ${t("heat.fs_cancel")}</button>` : nothing}
            ${done}
          </div>`
        : nothing;
    // Kreslení přes celou obrazovku (komentář 212): PC na šířku okna, telefon a tablet na šířku celá obrazovka
    // (první ťuknutí skryje lišty prohlížeče); telefon na výšku ukáže výzvu „otoč telefon“.
    const full = this.schemaOnly;
    // Komentář 259: i Upravit cesty a hodnoty bez výběru ukáže na telefonu na výšku výzvu k otočení.
    const rot = !full && edit && (this.imgPicked() || !!imgEdit.fs) && this.portraitTouch();
    // Celá obrazovka i Auto fullscreen na telefonu: obrázek se vejde na výšku a rámeček má přesně poměr obrázku,
    // jinak se obrázek ořízne a cesty jsou posunuté (29. 11.: cesta u bazénu výš).
    const ar = `aspect-ratio:${(1 / Math.max(0.1, this.imgRatio)).toFixed(4)};`;
    const room = this.coarse() ? "(100vh - 70px)" : "(100vh - 130px)";
    const fitW = `min(100%, calc(${room} / ${Math.max(0.1, this.imgRatio)}))`;
    const fit = full
      ? `width:${fitW};margin:0 auto;${ar}`
      : this.land
      ? `width:min(${this.rpSide ? `100% - ${2 * RP_SIDE}px` : "100%"}, calc((100vh - ${this.replayOn() && !this.rpSide ? 72 : 16}px) / ${Math.max(0.1, this.imgRatio)}));margin:0 auto;flex:none;${ar}`
      : ar;
    // v1: přiblížení v celé obrazovce – rámeček drží velikost, obrázek uvnitř je fsZoom× širší a posouvá se.
    const zoomed = full && this.fsZoom > 1;
    // Koment 673: přiblížený obrázek využije celou kreslicí plochu, bez posuvníků.
    const grow = full && this.canGrow();
    const pg = !full && edit && this.photoGrow();
    // Fotka na zvětšeném plátně (koment O265).
    const area = this.photoArea();
    const at = area ? `position:absolute;left:${area[0]}%;top:${area[1]}%;width:${area[2]}%;height:${area[3]}%;` : "";
    const body = (inner: TemplateResult) =>
      full
        ? html`<div class="izoom ${zoomed ? "zoomed" : ""} ${grow ? "grow" : ""}" style=${zoomed ? `width:100%;height:calc${room};` : fit} @pointerdown=${this.onPanDown} @wheel=${this.onZoomWheel} @touchstart=${this.onZoomTouch} @touchmove=${this.onZoomTouch} @touchend=${this.onZoomTouch}>${inner}</div>`
        : inner;
    const fitIn = full ? (zoomed ? `width:calc(${fitW} * ${Math.round(this.fsZoom * 100) / 100});margin:0 auto;${ar}` : `width:100%;${ar}`) : fit;
    const src = this.imgUrl(c.image);
    return html`<div class="ifull">${full ? nothing : this.imageTabs()}${tool}${rot ? html`<div class="irot" role="status" @click=${() => setImgEdit(undefined, false)}><span class="irot-ph" aria-hidden="true"></span>${t("heat.img_rotate")}</div>` : nothing}${body(html`<div class="ischema ${edit ? "editing" : ""} ${this.imgDraw ? "drawing" : ""} ${this.imgDraw || imgEdit.pending ? "noimg" : ""} ${grow ? "grow" : ""} ${pg ? "pgrow" : ""} ${cls}" style=${fitIn + style + (area ? `--_photo:${(area[2] / 100).toFixed(4)};` : "") + (full ? `--_zoom:${this.imgZoom};` : "")}
        @pointerdown=${this.onImgDown} @pointermove=${this.onImgMove} @pointerup=${this.onImgUp} @pointercancel=${this.onImgUp} @lostpointercapture=${this.onImgUp}>
      <img src=${src ?? nothing} style=${at || nothing} alt="" draggable="false" @load=${(e: Event) => {
        const im = e.target as HTMLImageElement;
        const nat = im.naturalWidth ? im.naturalHeight / im.naturalWidth : 0.5;
        const r = canvasRatio(nat, this.photoArea());
              if (im.naturalWidth && c.image) IMG_RATIO.set(c.image, nat);
              if (Math.abs(r - this.imgRatio) > 0.001) {
          this.imgRatio = r;
          // Samotné requestUpdate karta bez změny stavů přeskočí a obrázek by zůstal v jiném poměru.
          if (this.config) this.config = { ...this.config };
        }
      }} />
      ${this.imgOn() ? html`<img class="ion ${this.imgLit() ? "lit" : ""}" src=${this.imgUrl(c.image_on) ?? nothing} style=${at || nothing} alt="" draggable="false" />` : nothing}
      ${this.imageLayers()}
      ${dim ? html`<div class="idim" style=${`${at}opacity:${dim}`}></div>` : nothing}
      ${this.imgElements(marks, edit)}
      <svg class="pipes iflows ${marks.some((m) => m.kind === "image") ? "overimg" : ""}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${ductBase.length ? svg`<g class="iducts">${ductBase}</g>` : nothing}${ductTint.length ? svg`<g class="itints">${ductTint}</g>` : nothing}${paths}${edit && this.imgPolar && (this.imgDraw || this.imgDrag) ? this.polarLines(W, H) : nothing}</svg>
      ${edit ? nothing : this.imageHit()}
      ${flows.some((f) => f.area) ? html`<svg class="iareas" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${areas}</svg>` : nothing}
      ${edit && this.imgGuide?.x !== undefined ? html`<i class="iguide v" style=${`left:${this.imgGuide.x}%`}></i>` : nothing}
      ${edit && this.imgGuide?.y !== undefined ? html`<i class="iguide h" style=${`top:${this.imgGuide.y}%`}></i>` : nothing}
      ${edit ? nothing : this.imageCorner()}
      ${mk}
      ${handles}
      ${edit && this.segAsk?.kind === "split" ? (this.segAsk.split ?? []).map((gi, n, all) => {
        const g = flows[gi];
        const who = all.length > 1 && g ? `: ${fname(g)}` : "";
        return html`<button type="button" class="isegdel join" style=${`left:${this.segAsk!.q[0]}%;top:${this.segAsk!.q[1]}%;--_i:${n}`} @pointerdown=${(e: Event) => e.stopPropagation()} @click=${() => this.unjoin(gi)}>⇠ ${t("heat.img_unjoin")}${who}</button>`;
      }) : nothing}
      ${edit && this.segAsk && this.segAsk.kind !== "split" ? html`<button type="button" class="isegdel ${this.segAsk.kind === "join" ? "join" : ""}" style=${`left:${this.segAsk.q[0]}%;top:${this.segAsk.q[1]}%`} @pointerdown=${(e: Event) => e.stopPropagation()} @click=${() => this.deleteSegment()}>${this.segAsk.kind === "join" ? `⇢ ${t("heat.img_join")}` : `× ${t(this.segAsk.kind === "point" ? "heat.img_del_point" : "heat.img_del_seg")}`}</button>` : nothing}
    </div>`)}</div>`;
  }

  getCardSize(): number {
    return 8;
  }

  protected textSpecs(): TextSpec[] {
    return HEATING_TEXT_SPECS;
  }

  getGridOptions() {
    // Šířka podle podoby (připomínka 166): Auto = podle obsahu, jinak zvolená šířka
    // (nejméně tolik, aby byla podoba čitelná). Schéma potřebuje celou šířku.
    const c = this.hc;
    const min = heatMinWidth(c);
    const cols = (px: number) => ({ columns: autoColumns(px, min), min_columns: WIDTH_MIN_COLS[min], rows: "auto" as const });
    if (c.view === "minimal") {
      const k = c.minimal_size === "s" ? 0.82 : c.minimal_size === "l" ? 1.25 : 1;
      const style = c.minimal_style ?? "pill";
      const px = style === "ring" ? 170 : style === "temps" ? this.miniItems().length * 78 + 40 : 90 + textPx(this.summaryPhrase(), 14);
      return withWidth(c.width, cols(px * k), min);
    }
    if (c.view === "compact") {
      const style = this.energy() && c.compact_style === "flow" ? "tiles" : (c.compact_style ?? "summary");
      const px = style === "flow" ? Math.max(300, this.flowDevices().length * 110) : style === "tiles" ? Math.max(300, this.zOrder().filter((id) => !this.zHidden().includes(id)).length * 72 + 40) : 360;
      return withWidth(c.width, cols(px), min);
    }
    if (c.view === "list") return withWidth(c.width, cols(380), min);
    return withWidth(c.width, { columns: 12, min_columns: 6, rows: "auto" }, "half");
  }

  /** Klávesa Delete odstraní vybranou cestu, pilulku nebo plochu na fotce (koment 505 d); potrubí řeší editor. */
  private onKeyDel = (e: KeyboardEvent): void => {
    // Šipky posouvají vybraný prvek (návrh 42); v celé obrazovce editoru jen jedna z obou karet.
    const arrow = ({ ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] } as Record<string, [number, number]>)[e.key];
    if (arrow && imgEdit.msel && this.editing() && this.imageMode() && (this.schemaOnly || !imgEdit.fs)) {
      const el = e.composedPath()[0] as HTMLElement | undefined;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? "") || el.isContentEditable)) return;
      e.preventDefault();
      this.nudge(arrow[0], arrow[1]);
      return;
    }
    if (
      e.key !== "Delete" ||
      !this.schemaOnly ||
      !this.editing() ||
      !this.imageMode()
    )
      return;
    const el = e.composedPath()[0] as HTMLElement | undefined;
    if (
      el &&
      (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? "") ||
        el.isContentEditable)
    )
      return;
    if (this.imgSel && this.imgFlows().some((f) => f.id === this.imgSel))
      this.imgTool("del");
    else if (imgEdit.msel) this.imgTool("delmark");
    else return;
    e.preventDefault();
  };

  /** Přidávání uzlu nebo potrubí běží (Esc ho zruší, ne celé úpravy). */
  get adding(): boolean {
    return !!this.addMode;
  }

  private sinceTick = 0;

  connectedCallback(): void {
    super.connectedCallback();
    TRIM_CARDS.add(this);
    this.ro = new ResizeObserver(() => this.measureStage());
    this.ro.observe(this);
    // „před 5 minutami“ musí jít dál, i když se žádný stav nemění (koment O34).
    this.sinceTick = window.setInterval(() => (this.hc?.parts ?? []).some((p) => p?.since === true) && this.requestUpdate(), 30_000);
    window.addEventListener("resize", this.onResize);
    window.addEventListener(IMG_EDIT_EVENT, this.onImgEdit);
    window.addEventListener("keydown", this.onKeyDel, true);
    // Po návratu do stránky znovu sledovat velikost obrázku (fitMarks).
    if (this.hasUpdated) this.requestUpdate();
  }

  disconnectedCallback(): void {
    this.edgeStop();
    window.clearInterval(this.sinceTick);
    window.removeEventListener("pointermove", this.onWinPipeMove);
    super.disconnectedCallback();
    this.replayStop();
    TRIM_CARDS.delete(this);
    this.ro?.disconnect();
    this.marksRo?.disconnect();
    this.marksRo = undefined;
    this.marksBox = undefined;
    cancelAnimationFrame(this.dragFrame);
    this.dragFrame = 0;
    for (const h of [this.mkHold, this.ptHold, this.pipeHold, this.imgSeg]) window.clearTimeout(h?.timer);
    this.mkHold = this.ptHold = this.pipeHold = this.imgSeg = undefined;
    this.zoomRo?.disconnect();
    this.zoomEl?.removeEventListener("scroll", this.onZoomScroll);
    this.zoomEl = undefined;
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener(IMG_EDIT_EVENT, this.onImgEdit);
    window.removeEventListener("keydown", this.onKeyDel, true);
  }

  protected watchedEntities() {
    const c = this.hc;
    const ids: (string | undefined)[] = [c.outdoor_entity, c.season_entity, c.cooling?.entity, c.image_on_entity, ...windowIds(c)];
    // Karta nikdy nevyhodí výjimku: místo seznamu může v konfiguraci být cokoli (ruční YAML).
    const arr = <T,>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);
    for (const p of arr(c.parts)) {
      if (!p) continue;
      ids.push(...runList(p.run).map((x) => x.entity), p.value?.entity, p.switch?.entity, p.step?.entity, p.step?.else?.entity, p.step?.when?.entity, p.manual?.entity, p.pump?.entity);
      for (const l of arr(p.lines)) ids.push(l?.entity);
      for (const s of arr(p.stages)) ids.push(s?.entity);
    }
    for (const b of arr(c.buttons as HeatButton[] | undefined)) ids.push(b?.entity);
    for (const r of arr(c.rules)) ids.push(r?.entity);
    ids.push(...schemaEntities(c.flows, c.marks));
    if (c.curve?.show) ids.push(c.curve.outdoor_entity, c.curve.computed_entity, c.curve.water_high, c.curve.water_low, c.curve.outdoor_low, c.curve.outdoor_high, c.curve.correction);
    // Výkon, energie, COP, rychlý ohřev, souhrn, štítky, průtok, animace…: vše ostatní, co je v konfiguraci entita.
    return [...new Set([...super.watchedEntities(), ...ids, ...configEntities(c), ...serviceList(this.hc as ServiceConfig).map((x) => x.entity)])];
  }

  /** Karta má vlastní stav: žádná hlavní entita není potřeba. */
  protected mainStatus(): EntityStatus {
    return this.hc.parts?.length ? ("on" as const) : ("none" as const);
  }

  // ---------- hodnoty z entit ----------

  private uiLang(): string | undefined {
    return this.hass?.locale?.language ?? this.hass?.language;
  }

  private raw(f: HeatField | undefined): string | undefined {
    if (!f?.entity) return undefined;
    const st = this.stateOf(f.entity);
    if (!st) return undefined;
    const v = f.attribute ? st.attributes?.[f.attribute] : st.state;
    return v === undefined || v === null ? undefined : String(v);
  }

  /** Text hodnoty: číslo s desetinnými místy a jednotkou, přejmenovaný stav, jinak stav. „—“ když chybí. */
  fieldText(f: HeatField | undefined): string {
    const raw = this.raw(f);
    if (raw === undefined || raw === "unavailable" || raw === "unknown") return "—";
    if (f?.map?.[raw] !== undefined) return f.text ? f.text.replace(/\{state\}/g, f.map[raw]) : f.map[raw];
    const n = Number(raw);
    let out = raw;
    if (raw !== "" && Number.isFinite(n)) {
      const st = this.stateOf(f!.entity);
      let unit = f!.unit ?? (f!.attribute ? "" : String(st?.attributes?.unit_of_measurement ?? ""));
      let dec = f!.decimals ?? (unit === "%" || unit === "W" ? 0 : 1);
      // Koment O99: watty jen do 1000, pak kilowatty (1 867 W → 1,9 kW); vlastní jednotka má přednost.
      let v = n;
      if (!f!.unit && (unit === "W" || unit === "Wh") && Math.abs(n) >= 1000) {
        v = n / 1000;
        unit = `k${unit}`;
        dec = Math.max(1, f!.decimals ?? 1);
      }
      out = fmtDecimals(v, this.uiLang(), dec, true) + (unit ? (unit === "°C" || unit === "°" ? "°" : ` ${unit}`) : "");
    } else {
      const st = this.stateOf(f!.entity);
      // Text stavu od HA (přeložený); když HA selže nebo ho nemá, zůstane syrový stav.
      const h = this.hass as unknown as { formatEntityState?: (s: HassEntity) => string } | undefined;
      if (st && !f!.attribute && typeof h?.formatEntityState === "function") {
        try {
          const t = h.formatEntityState(st);
          if (typeof t === "string" && t) out = t;
        } catch {
          /* syrový stav */
        }
      }
    }
    return f!.text ? f!.text.replace(/\{state\}/g, out) : out;
  }

  private fieldNum(f: HeatField | undefined): number | undefined {
    const n = Number(this.raw(f));
    return Number.isFinite(n) ? n : undefined;
  }

  private isOn(entity: string | undefined): boolean {
    return !!entity && this.stateOf(entity)?.state === "on";
  }

  /** Entity nastavení pro kartu, která schéma vkládá (Rekuperace). */
  configuredEntities(): (string | undefined)[] {
    return this.watchedEntities();
  }

  private marksRo?: ResizeObserver;
  private marksBox?: HTMLElement;

  /** Koment 678: pilulka, štítek nebo tlačítko přes okraj obrázku se posune dovnitř (mimo úpravy). */
  private fitMarks(): void {
    const box = this.shadowRoot?.querySelector<HTMLElement>(".ischema") ?? undefined;
    if (box !== this.marksBox) {
      this.marksRo?.disconnect();
      this.marksBox = box;
      if (box) {
        this.marksRo = new ResizeObserver(() => this.fitMarks());
        this.marksRo.observe(box);
      }
    }
    if (!box) return;
    const r = box.getBoundingClientRect();
    const edit = this.editing();
    // Nejdřív všechno změřit, pak zapsat (ať se rozložení nepřepočítává u každé pilulky).
    const moves = [...box.querySelectorAll<HTMLElement>(".imark:not(.iicon)")].flatMap((el) => {
      const [ox, oy] = (el.dataset.in ?? "0 0").split(" ").map(Number);
      let dx = 0;
      let dy = 0;
      const b = el.getBoundingClientRect();
      if (!edit && r.width && b.width) {
        const inside = (lo: number, hi: number, min: number, max: number) => (lo < min ? min - lo : hi > max ? max - hi : 0);
        dx = Math.round(inside(b.left - ox, b.right - ox, r.left, r.right));
        dy = Math.round(inside(b.top - oy, b.bottom - oy, r.top, r.bottom));
      }
      return dx === ox && dy === oy ? [] : [{ el, dx, dy }];
    });
    for (const { el, dx, dy } of moves) {
      el.dataset.in = `${dx} ${dy}`;
      el.style.translate = dx || dy ? `${dx}px ${dy}px` : "";
    }
  }

  /** Splňuje entita podmínku běhu? Výchozí: on / číslo > 0 / heat, heating, open… */
  isRun(r: HeatRun | undefined): boolean {
    return runs(this.hass, r);
  }

  private parts(): HeatPartConfig[] {
    return (this.hc.parts ?? []).filter((p) => p && typeof p.id === "string" && PART_WIDTH[p.type] && !p.hidden);
  }

  /** Běží část? Elektrokotel: kterýkoli stupeň nebo vlastní podmínka. */
  running(p: HeatPartConfig): boolean {
    if (p.type === "label") return runsAll(this.hass, p.run, p.run_mode) ?? (!!p.value?.entity && this.isRun({ entity: p.value.entity }));
    if (p.type === "booster" && p.stages?.some((s) => this.isOn(s.entity))) return true;
    if (p.type === "circulation" && !runList(p.run).length && p.pump?.entity) return this.isOn(p.pump.entity);
    if (ENERGY_PARTS.includes(p.type) && !runList(p.run).length) {
      if (p.type === "inverter") return this.parts().some((q) => q.type === "pv" && this.running(q));
      return Math.abs(this.partPower(p) ?? 0) > this.powerThreshold();
    }
    return runsAll(this.hass, p.run, p.run_mode) ?? false;
  }

  /** Výkon energetické části ve W se znaménkem (kladný = teče ve směru spojení); undefined = neznámý. */
  partPower(p: HeatPartConfig): number | undefined {
    const id = p.power?.entity ?? p.value?.entity;
    const st = id ? this.stateOf(id) : undefined;
    const n = st ? Number(st.state) : NaN;
    if (!Number.isFinite(n)) return undefined;
    const unit = String(st?.attributes?.unit_of_measurement ?? "W").toLowerCase();
    const w = unit === "kw" ? n * 1000 : unit === "mw" ? n * 1e6 : n;
    return p.power?.invert ? -w : w;
  }

  /** Pod tímto výkonem (W) čára stojí (Pokročilé, výchozí 20 W). */
  powerThreshold(): number {
    const t = Number((this.hc as { energy?: { threshold?: number } }).energy?.threshold);
    return Number.isFinite(t) && t >= 0 ? t : 20;
  }

  private flowState() {
    const ps = this.parts();
    const srcRun = (id: string) => { const p = ps.find((q) => q.id === id); return !!p && this.running(p); };
    const sources = ps.filter((p) => p.type === "source");
    const boosters = ps.filter((p) => p.type === "booster");
    const anySource = sources.some((p) => this.running(p));
    const anyBooster = boosters.some((p) => this.running(p));
    const consumers = ps.filter((p) => p.type === "dhw" || p.type === "buffer" || p.type === "house");
    const demand = consumers.some((p) => this.running(p));
    const flows = (anySource || anyBooster) && demand;
    const when = (w: FlowWhen): boolean => {
      switch (w.type) {
        case "never":
          return false;
        case "any_flow":
          return flows;
        case "source":
          return flows && srcRun(w.source);
        case "part": {
          const p = ps.find((q) => q.id === w.part);
          if (!p) return false;
          // Rekuperace: vzduch proudí, když jednotka větrá (bez zdroje tepla a odběru).
          if (VENT_PARTS.includes(p.type)) return this.running(p);
          return p.type === "circulation" || p.type === "valve" ? this.running(p) || (p.type === "valve" && flows) : flows && this.running(p);
        }
        case "consumer_source":
          return flows && srcRun(w.part) && srcRun(w.source);
        case "consumer_booster":
          return flows && srcRun(w.part) && srcRun(w.booster) && !anySource;
        case "power": {
          const p = ps.find((q) => q.id === w.part);
          return !!p && Math.abs(this.partPower(p) ?? 0) > this.powerThreshold();
        }
      }
    };
    return { flows, when, anySource, anyBooster };
  }

  // ---------- rozložení ----------

  /** Výška dlaždice podle obsahu (zaokrouhlená na mřížku, aby potrubí vedlo rovně). */
  /** `fit`: Energie – jen to, co je na dlaždici zapnuté (#289). Bez něj plná výška (rámeček pro polohu). */
  /** Mezera navíc mezi ikonou a hodnotou dlaždice (koment O162): vlastní, jinak podle karty. */
  private valueGap(p: HeatPartConfig): number {
    if (p.type === "label" || (p.type === "circulation" && this.circText(p)) || !this.tileShows(p, "icon") || !this.tileShows(p, "value") || !(this.tileVal(p)?.entity || this.needsValue(p))) return 0;
    const own = p.tile?.value_gap;
    const n = Number(own ?? this.hc.value_gap);
    return Number.isFinite(n) ? Math.min(40, Math.max(0, n)) : 0;
  }

  /** `gap`: s mezerou nad hodnotou; bez ní rozměr, ke kterému se vztahuje uložená poloha. */
  private partHeight(p: HeatPartConfig, fit = false, gap = 0, exact = false): number {
    if (p.type === "label" && fit) return Math.ceil((this.labelSize(p) * 1.3 + (p.name ? 14 : 0) + 12) / 2) * 2;
    if (p.type === "label") return snapH(Math.max(44, this.labelSize(p) * 1.3 + (p.name ? 15 : 0) + 18));
    // Cirkulace s texty jen tak vysoká, jak potřebuje obsah (koment O78: bez ručního režimu zbylo prázdné místo).
    if (p.type === "circulation" && this.circText(p)) {
      const rows = (p.lines?.[0] ? this.lineH(p.lines[0]) : 0) + (this.sinceText(p) || p.pump?.entity ? 15 : 0) + (p.manual?.entity ? 30 : 0);
      // Koment O95: hlavička jen tak vysoká jako u ostatních dlaždic (bez přepínače 20 px, dřív pevně 30).
      return snapH(16 + this.headH(p) + Math.max(56, rows) + 4);
    }
    const show = (k: "icon" | "name" | "value" | "lines") => !fit || this.tileShows(p, k);
    let h = 8 + (show("name") || p.switch?.entity ? this.headH(p) : 2) + (show("icon") ? this.iconBox(p).vis + 4 : 0);
    if ((this.tileVal(p)?.entity || this.needsValue(p)) && show("value")) h += this.valueH(p);
    if (this.missing(p)) h += 30;
    h += (show("lines") ? this.tileLines(p).reduce((a, l) => a + this.lineH(l), 0) : 0) + 8;
    if (this.sinceText(p)) h += 15;
    if (p.stages?.length) h += 42;
    if (p.step?.entity) h += 44;
    if (this.copShown(p)) h += 22;
    if (p.type === "dhw" && p.boost?.entity) h += 30;
    h += gap;
    // Přesná výška podle obsahu s malým okrajem dole (koment O201).
    if (exact) return h - 4;
    return fit ? Math.max(36, Math.ceil(h / 2) * 2) : snapH(Math.max(90, h));
  }

  // ---------- Návrh 19.1: Výkon teď / Energie dnes ----------
  private todayMode?: boolean;
  private dayHistory = new HistoryLoader(() => this.requestUpdate());

  /** Ukazuje karta dnešní energii (kWh) místo okamžitého výkonu? */
  protected isToday(): boolean {
    if (!this.energy()) return false;
    return this.todayMode ?? this.hc.energy_today?.default === "today";
  }

  /** Půlnoc dnešního dne a počet hodin od ní (pro historii). */
  private dayStart(): { mid: number; hq: number } {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    const mid = d.getTime();
    return { mid, hq: Math.max(1, Math.ceil((Date.now() - mid) / 3.6e6)) };
  }

  /** Načte historii výkonu částí bez entity energie (jen v režimu Dnes). */
  private loadDay(): void {
    // S přepínačem Teď / Dnes se historie načte dopředu, aby přepnutí bylo hned bez „—“ a problikání (komentář 336).
    if (!this.isToday() && (!this.energy() || this.hc.energy_today?.toggle === false)) return;
    const ids = this.parts().filter((p) => ENERGY_PARTS.includes(p.type) && !p.energy?.entity).map((p) => this.powerEntity(p) ?? "").filter(Boolean);
    this.dayHistory.update(this.hass, [...new Set(ids)].map((id) => ({ id })), this.dayStart().hq);
  }

  /** Energie části za dnešek ve Wh: z entity energie, jinak z historie výkonu. dir −1 = opačný směr (přetok, vybíjení). */
  partEnergy(p: HeatPartConfig, dir: 1 | -1 = 1): number | undefined {
    if (dir > 0 && p.energy?.entity) {
      const st = this.stateOf(p.energy.entity);
      const n = st ? Number(st.state) : NaN;
      if (!Number.isFinite(n)) return undefined;
      const unit = String(st?.attributes?.unit_of_measurement ?? "kWh").toLowerCase();
      return unit === "wh" ? n : unit === "mwh" ? n * 1e6 : n * 1000;
    }
    if (dir < 0 && p.energy?.entity) return undefined;
    const id = this.powerEntity(p);
    if (!id) return undefined;
    const { mid, hq } = this.dayStart();
    const unit = String(this.stateOf(id)?.attributes?.unit_of_measurement ?? "W").toLowerCase();
    const f = (unit === "kw" ? 1000 : unit === "mw" ? 1e6 : 1) * (p.power?.invert ? -1 : 1);
    const pts = this.dayHistory.points(this.hass, id, hq).map((q) => ({ t: q.t, v: q.v * f }));
    // Jen aktuální bod (historie se ještě nenačetla) = neznámá energie, ne 0 Wh.
    return pts.length > 1 ? integrateWh(pts, mid, Date.now(), dir) : undefined;
  }

  /** Energie jako text: 850 Wh / 18,2 kWh. */
  protected fmtEnergy(wh: number): string {
    const lang = this.uiLang();
    const a = Math.abs(wh);
    return a >= 1000 ? `${fmtDecimals(a / 1000, lang, 1, true)} kWh` : `${Math.round(a)} Wh`;
  }

  /** Text velké hodnoty dlaždice: v režimu Dnes energie (baterie dál ukazuje nabití). */
  private valText(p: HeatPartConfig): string {
    if (this.isToday() && ENERGY_PARTS.includes(p.type) && p.type !== "battery" && p.type !== "inverter") {
      const wh = this.partEnergy(p);
      return wh === undefined ? "—" : this.fmtEnergy(wh);
    }
    return this.fieldText(this.tileVal(p));
  }

  /** Přepínač Teď / Dnes v záhlaví (Energie, výchozí zobrazený). */
  private renderTodayToggle(): TemplateResult | typeof nothing {
    if (!this.energy() || this.hc.energy_today?.toggle === false) return nothing;
    const today = this.isToday();
    const pick = (v: boolean) => () => {
      this.todayMode = v;
      this.requestUpdate();
    };
    // Stejný přepínač jako Bílá / Barva u Světla (sdílený segment).
    return html`<div class="tdtog" @pointerdown=${(e: Event) => e.stopPropagation()} @click=${(e: Event) => e.stopPropagation()}>
      ${this.segment(
        [
          { label: this.t("heat.today_now"), active: !today, pick: pick(false) },
          { label: this.t("heat.today_day"), active: today, pick: pick(true) },
        ],
        this.t("heat.today_toggle"),
      )}
    </div>`;
  }

  // ---------- Návrh 19.2: soběstačnost ----------
  /** Soběstačnost a vlastní spotřeba v % (teď z výkonu, v režimu Dnes z energie). */
  autarky(): { self?: number; own?: number } {
    const ps = this.parts();
    const today = this.isToday();
    const pos = (p: HeatPartConfig) => (today ? this.partEnergy(p, 1) : Math.max(0, this.partPower(p) ?? 0)) ?? 0;
    const neg = (p: HeatPartConfig) => (today ? this.partEnergy(p, -1) : Math.max(0, -(this.partPower(p) ?? 0))) ?? 0;
    const of = (t: PartType, f: (p: HeatPartConfig) => number) => ps.filter((p) => p.type === t).reduce((a, p) => a + f(p), 0);
    const pv = of("pv", pos);
    const imp = of("grid", pos);
    const exp = of("grid", neg);
    const used = ps.some((p) => p.type === "home" || p.type === "load") ? of("home", pos) + of("load", pos) : Math.max(0, pv + imp - exp + of("battery", neg) - of("battery", pos));
    const self = used > 0 ? Math.round(Math.max(0, Math.min(100, (1 - Math.min(imp, used) / used) * 100))) : undefined;
    const own = pv > 0 ? Math.round(Math.max(0, Math.min(100, (1 - Math.min(exp, pv) / pv) * 100))) : undefined;
    return { self, own };
  }

  /** Text štítku Soběstačnost: „Soběstačnost 87 % · vlastní spotřeba 64 %“. */
  private autarkyText(x: StatusChip): string {
    const a = this.autarky();
    const name = x.name || this.t("heat.st_autarky");
    if (a.self === undefined) return `${name} —`;
    return a.own === undefined ? `${name} ${a.self} %` : `${name} ${a.self} % · ${this.t("heat.st_own_use")} ${a.own} %`;
  }

  /** Barva štítku podle soběstačnosti: od 80 % zelená, od 50 % oranžová, jinak červená. */
  private autarkyColor(): string {
    const v = this.autarky().self ?? 0;
    return v >= 80 ? "var(--vi-status-ok, #3fcf7a)" : v >= 50 ? "var(--vi-status-warn, #ffb43a)" : "var(--vi-status-crit, #ff5d5d)";
  }

  /** #289: hodnota dlaždice; u Energie bez entity hodnoty ukáže entitu výkonu. */
  private tileVal(p: HeatPartConfig): HeatField | undefined {
    if (p.value?.entity || !this.imageAllowed() || !p.power?.entity) return p.value;
    return { ...p.value, entity: p.power.entity };
  }

  /** #288: velikost dlaždice (jen Energie). */
  private tileScale(p: HeatPartConfig): number {
    const v = Number(p.tile?.scale);
    return Number.isFinite(v) && v > 0 ? Math.min(2, Math.max(0.5, v / 100)) : 1;
  }

  /** Řádky pod hodnotou dlaždice (nejvýš dva). */
  private tileLines(p: HeatPartConfig): HeatField[] {
    return (p.lines ?? []).slice(0, 2).filter(Boolean);
  }

  /** Velikost textu řádku nebo hodnoty (koment O199); undefined = výchozí. */
  private fieldSize(f: HeatField | undefined): number | undefined {
    const n = Number(f?.size);
    return Number.isFinite(n) && n > 0 ? Math.min(60, Math.max(6, n)) : undefined;
  }

  private lineH(f: HeatField): number {
    const n = this.fieldSize(f);
    return n ? Math.round(n * 1.4) : 15;
  }

  private valueH(p: HeatPartConfig): number {
    const n = this.fieldSize(p.value);
    return n ? Math.round(n * 1.1) : 24;
  }

  /** Šířka řádku podle textu, který je právě vidět (koment O200) – možné delší stavy dlaždici neroztahují. */
  private lineW(f: HeatField): number {
    const raw = this.raw(f);
    const icon = raw !== undefined ? (f.icons?.[raw] ?? f.icons?.["*"]) : undefined;
    const show = f.show ?? "both";
    const text = show !== "icon" || !icon ? Math.ceil(measureText(this.fieldText(f), this.fieldSize(f) ?? 10.5, this)) + 2 : 0;
    return text + (icon && show !== "text" ? 16 : 0);
  }

  /** #288: má se ukázat ikona / název / hodnota / řádky dlaždice? (jen Energie, výchozí vše) */
  private tileShows(p: HeatPartConfig, k: "icon" | "name" | "value" | "lines"): boolean {
    return p.tile?.[k] !== false;
  }

  private headH(p: HeatPartConfig): number {
    const nh = this.nameSize(p) ? Math.max(20, Math.round(this.nameSize(p)! * 1.3 + 6)) : 20;
    if (!p.switch?.entity) return nh;
    const sw = this.swSize();
    return this.swBelow(p) ? nh + 2 + sw.h + 4 : Math.max(nh, sw.h + 2);
  }

  /** Vlastní velikost názvu dlaždice (koment O94). */
  private nameSize(p: HeatPartConfig): number | undefined {
    const n = Number(p.name_size);
    return Number.isFinite(n) && n > 0 ? Math.min(40, Math.max(6, n)) : undefined;
  }

  private nameStyle(p: HeatPartConfig): string {
    const n = this.nameSize(p);
    return n ? `font-size:${n}px` : "";
  }

  /** Přepínač pod názvem jen tehdy, když se vedle dlouhého názvu nevejde (připomínka 127). */
  private swBelow(p: HeatPartConfig): boolean {
    if (p.type === "circulation" && this.circText(p)) return false;
    return 10 + this.partName(p).length * 7.4 * ((this.nameSize(p) ?? 9.5) / 9.5) + 10 > this.partWidth(p) - this.swSize().w - 12;
  }

  /** Rozměr přepínače na dlaždici podle velikosti a druhu z galerie (připomínky 125, 126). */
  private swSize(): { w: number; h: number } {
    const k = Number(this.tokenValue("switch-scale")) || 1;
    const wide = switchWide(switchLook((n) => this.tokenValue(n)));
    return wide ? { w: Math.round(44 * k), h: Math.round(26 * k) } : { w: Math.round(28 * k), h: Math.round(28 * k) };
  }

  /** Šířka dlaždice: cirkulace bez textů je úzká (26. 11. 2026: co nejméně prázdného místa). */
  /** `fit`: jen to, co je na dlaždici zapnuté (#289); bez něj plná šířka (rámeček pro polohu). */
  private partWidth(p: HeatPartConfig, fit = false): number {
    const show = (k: "icon" | "name" | "value" | "lines") => !fit || this.tileShows(p, k);
    if (p.type === "label") {
      const show = p.value?.show ?? (p.label_show === "icon" ? "icon" : p.label_show === "value" || p.label_show === "text" ? "text" : "both");
      const icon = show === "text" ? 0 : this.labelSize(p) * 1.5 + 8;
      // Koment O198: štítek jen o okraj větší než jeho text; okraj roste s velikostí textu (O222), nejméně 15 px (O274, O356).
      if (fit) {
        const side = Math.max(15, this.labelSize(p) * 0.75 + 4);
        const text = show === "icon" ? 0 : Math.max(measureText(this.labelText(p), this.labelSize(p), this, 600) + 2, p.name ? p.name.length * 7.4 : 0);
        return Math.max(24, Math.ceil((text + (text ? icon : Math.max(0, icon - 8)) + 2 * side + 2) / 2) * 2);
      }
      const txt = show === "icon" ? 0 : this.labelText(p).length * this.labelSize(p) * 0.62;
      return Math.max(50, Math.ceil((Math.max(txt, p.name ? p.name.length * 6.2 : 0) + icon + 24) / GRID) * GRID);
    }
    // Cirkulace bez textů se staví jako ostatní dlaždice: název nahoře, ořezaná ikona (26. 11. 2026).
    // Cirkulace s texty jen tak široká, jak potřebuje obsah (připomínka 129).
    if (p.type === "circulation" && this.circText(p)) {
      // Šířka podle textu, který se opravdu ukazuje (doba od změny má přednost před stavem čerpadla).
      const second = this.sinceText(p) ? Math.max(12, this.sinceText(p).length) : p.pump?.entity ? this.pumpText(p).length : 0;
      const texts = [p.lines?.[0] ? this.lineLen(p.lines[0]) : 0, second].map((n) => n * 5.2);
      const body = 56 + 8 + Math.max(...texts, p.manual?.entity ? 84 : 0);
      const head = this.partName(p).length * 7.4 + (p.switch?.entity ? this.swSize().w + 8 : 0);
      // Zaokrouhlí se dolů na mřížku (připomínka 167: vpravo nebylo víc místa než u ostatních dlaždic).
      return Math.min(PART_WIDTH.circulation + 60, Math.max(GRID * 12, Math.round((Math.max(body, head) + 20) / GRID) * GRID));
    }
    // Velká dlaždice jen tak široká, jak potřebuje obsah (26. 11. 2026): kresba ikony bez
    // prázdných okrajů, název (s přepínačem vedle), hodnota, řádky, stupně a − / +.
    const box = this.iconBox(p);
    let need = show("icon") ? box.visW : 0;
    need = Math.max(need, (show("name") ? this.partName(p).length * 7.4 : 0) + (p.switch?.entity ? this.swSize().w + 12 : 0));
    if ((this.tileVal(p)?.entity || this.needsValue(p)) && show("value")) need = Math.max(need, Math.max(4, this.fieldText(this.tileVal(p)).length) * 12 * ((this.fieldSize(p.value) ?? 22) / 22));
    if (p.type === "dhw" && p.boost?.entity) need = Math.max(need, 96);
    if (this.copShown(p)) need = Math.max(need, 74);
    // Odznaky stavových štítků vedle názvu (místo pro všechny nastavené, ať dlaždice neposkakuje).
    const nb = this.statusList().filter((x) => x.badge === p.id).length;
    if (nb && show("name")) need = Math.max(need, this.partName(p).length * 7.4 + nb * 20 + 6 + (p.switch?.entity ? this.swSize().w + 12 : 0));
    // „⚠ doplň entitu“ se zalomí na dva řádky a dlaždici neroztáhne (26. 11. 2026).
    if (this.missing(p)) need = Math.max(need, 64);
    if (show("lines")) for (const l of this.tileLines(p)) need = Math.max(need, this.lineW(l));
    if (p.stages?.length) need = Math.max(need, p.stages.length * 34 - 4);
    if (p.step?.entity) need = Math.max(need, 112);
    return fit ? Math.max(40, Math.ceil(need + 20)) : Math.ceil((need + 20) / GRID) * GRID;
  }

  /** Nejdelší text řádku (ze všech možných stavů), aby dlaždice při změně stavu neměnila šířku. */
  private lineLen(f: HeatField): number {
    const cur = this.fieldText(f).length;
    const st = f.entity ? this.stateOf(f.entity) : undefined;
    const opts = f.map ? Object.values(f.map) : Array.isArray(st?.attributes?.options) ? (st!.attributes.options as unknown[]) : [];
    const one = (o: unknown) => (f.text ? f.text.replace(/\{state\}/g, String(o)) : String(o)).length;
    return Math.max(cur, ...opts.map(one));
  }

  /** Cirkulace má vedle ikony texty (stav, čerpadlo, tlačítko Manuál). */
  private circText(p: HeatPartConfig): boolean {
    return !!(p.lines?.[0] || p.pump?.entity || p.manual?.entity || this.sinceText(p));
  }

  /** Velikost ikony velké dlaždice a její viditelná výška (bez prázdného okraje kresby). */
  private iconBox(p: HeatPartConfig): { size: number; vis: number; top: number; visW: number; left: number } {
    // Ventil: malá ikona, název nahoře jako u ostatních dlaždic (připomínka 61).
    const size = p.type === "valve" ? 60 : p.type === "circulation" ? 64 : p.type === "dhw" || p.type === "buffer" ? PART_WIDTH[p.type] - 10 : PART_WIDTH[p.type] - 24;
    const icon = p.icon || ICON_OF[p.type];
    const [t, b, l, r] = /^(\/|https?:)/.test(icon) ? [0, 0, 0, 0] : ICON_TRIM.get(icon) ?? [0, 0, 0, 0];
    return { size, vis: Math.round(size * (1 - t - b)), top: Math.round(size * t), visW: Math.round(size * (1 - l - r)), left: Math.round(size * l) };
  }

  /** Části, které mají mít velkou hodnotu (bez entity ukážou pomlčku). */
  private needsValue(p: HeatPartConfig): boolean {
    return p.type === "source" || p.type === "dhw" || p.type === "buffer" || p.type === "house";
  }

  /** V náhledu editoru: chybí entita hodnoty → „⚠ doplň entitu“. */
  private missing(p: HeatPartConfig): boolean {
    return this.needsValue(p) && !p.value?.entity && inEditorPreview(this);
  }

  partName(p: HeatPartConfig): string {
    return p.name ?? this.t(`heat.type_${p.type}`);
  }

  /** Bazén (koment 483): při tažení uhnou sousedé, tažená dlaždice zůstane. */
  protected pushTiles(): boolean {
    return false;
  }

  private schemaLayout(): Layout {
    // Během tažení části: polohy ze začátku tažení a posun, bez ořezu (živé potrubí).
    const d = this.drag;
    if (d?.kind === "part") {
      const geo = d.base.map((g) =>
        g.id === d.id ? { ...g, x: g.x + d.dx, y: g.y + d.dy } : { ...g },
      );
      // Koment 487: za levý a horní okraj se schéma zvětší hned při tažení (ostatní části se posunou).
      const ox = Math.max(0, 20 - Math.min(...geo.map((g) => g.x)));
      const oy = Math.max(0, 20 - Math.min(...geo.map((g) => g.y)));
      for (const g of geo) {
        g.x += ox;
        g.y += oy;
      }
      this.dragShift = [ox, oy];
      // Odsunutí od sousedních částí už během tažení, ať náhled odpovídá tomu, co se uloží
      // (Bazén: sousedé uhnou doprava, tažená část zůstane).
      if (this.pushTiles())
        pushApart(
          geo,
          geo.find((g) => g.id === d.id)!,
        );
      else separate(geo);
      return { geo, W: Math.max(d.W, ...geo.map((g) => g.x + g.w + 20)), H: Math.max(d.H, ...geo.map((g) => g.y + g.h + 50)) };
    }
    this.trimKey = this.currentTrimKey();
    const counts: Partial<Record<PartType, number>> = {};
    const geo: PartGeometry[] = this.parts().map((p) => {
      const i = counts[p.type] ?? 0;
      counts[p.type] = i + 1;
      // Ventil bez elektrokotle zabere jeho místo (mezi zdrojem a TUV).
      const noBooster = !this.parts().some((q) => q.type === "booster");
      const def = p.type === "valve" && noBooster && i === 0 ? defaultPosition("booster", 0) : defaultPosition(p.type, i);
      const ts = this.tileScale(p);
      const full = Math.round(this.partHeight(p) * ts);
      // Koment O162: mezera nad hodnotou dlaždici prodlouží jen dolů; horní okraj i uzly na bocích zůstanou.
      const gap = this.valueGap(p);
      const more = gap ? Math.max(0, Math.ceil((this.partHeight(p, false, gap) * ts - full) / GRID) * GRID) : 0;
      const label = p.type === "label";
      // Koment O201: dlaždice s řádky končí hned pod posledním z nich. Zkrátí se jen dole (záporné grow),
      // takže uzly na bocích a potrubí zůstanou na místě.
      const lined = !label && !(p.type === "circulation" && this.circText(p)) && this.tileShows(p, "lines") && this.tileLines(p).length > 0;
      const cut = lined ? Math.max(0, full + more - Math.ceil(this.partHeight(p, false, gap, true) * ts)) : 0;
      const grow = more - cut;
      const hides = label || (["icon", "name", "value", "lines"] as const).some((k) => p.tile?.[k] === false);
      const fit = hides ? Math.round(this.partHeight(p, true) * ts) : full;
      // Posun po 10 px a výška = plná − 2 × posun: uzel uprostřed boku zůstane přesně na místě (cesty se nepřestaví).
      const dy = fit < full ? (label ? Math.floor((full - fit) / 2) : Math.floor((full - fit) / 2 / GRID) * GRID) : 0;
      const wFull = Math.round(this.partWidth(p) * ts);
      const wFit = hides ? Math.round(this.partWidth(p, true) * ts) : wFull;
      const dx = wFit < wFull ? (label ? Math.floor((wFull - wFit) / 2) : Math.floor((wFull - wFit) / 2 / GRID) * GRID) : 0;
      const y0 = Number.isFinite(p.y) ? p.y! : def.y;
      const x0 = Number.isFinite(p.x) ? p.x! : def.x;
      // Plný rámeček pro odsunutí, ořez a plochu; zmenšení podle obsahu se použije až na konci.
      return { id: p.id, type: p.type, x: x0, y: y0, w: wFull, h: full + grow, nodes: partNodes(p.type, p.nodes), ...(grow ? { grow } : {}), ...(dy ? { dy } : {}), ...(dx ? { dx } : {}) };
    });
    separate(geo, true);
    // Prázdný pruh nahoře a vlevo se ořízne (např. bez cirkulace), vzájemné polohy zůstanou. Když má
    // každá část svou polohu (uživatel rozložení upravil), neořezává se – jinak by po posunu krajní části
    // celé schéma poskočilo (připomínka 9); jen se nic nesmí dostat do záporu.
    // Plocha schématu se přizpůsobí obsahu na všech stranách (připomínka 28): po přetažení části
    // k okraji se zvětší, po odtažení zmenší. Editor ukládá polohy tak, jak je karta kreslí, nic neposkočí.
    // Koment 534: ručně vedená potrubí, tlačítka a pilulky se kreslí v uložených souřadnicích – ořez je
    // nesmí odtrhnout od dlaždic (po tažení potrubí za horní okraj ujely dlaždice nahoru bez potrubí).
    // Komenty 534, 543: když mají všechny části uloženou polohu, kreslí se přesně tam (jako ruční trasy,
    // tlačítka a pilulky) – ořez by je od sebe odtrhl (po tažení potrubí za okraj a zpět se rozhodila
    // ostatní potrubí). Ořez jen u výchozích poloh; do záporu se nic nedostane.
    const placed = this.parts().every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    const trim = (v: number[]) => (placed ? Math.min(0, Math.min(...v) - 20) : Math.min(...v) - 20);
    const dx = trim(geo.map((g) => g.x));
    const dy = trim(geo.map((g) => g.y));
    for (const g of geo) {
      g.x -= dx;
      g.y -= dy;
    }
    const W = Math.max(240, ...geo.map((g) => g.x + g.w + 20));
    const H = Math.max(120, ...geo.map((g) => g.y + g.h + 50));
    // #289: dlaždice zmenšená podle obsahu, vystředěná v plném rámečku.
    for (const g of geo) {
      const sx = g.dx ?? 0;
      const sy = g.dy ?? 0;
      g.x += sx;
      g.w -= 2 * sx;
      g.y += sy;
      g.h -= 2 * sy;
    }
    return { geo, W, H };
  }

  /**
   * Zobrazená plocha schématu podle obsahu (26. 11. 2026): vpravo a dole stejný odstup 20 px od
   * dlaždic i potrubí jako vlevo a nahoře. Potrubí tažené přes okraj plochu zvětší (připomínka 52).
   */
  private fitLayout(L: Layout): Layout {
    const routes = this.routes(L);
    let maxX = 0;
    let maxY = 0;
    for (const g of L.geo) {
      maxX = Math.max(maxX, g.x + g.w + (g.dx ?? 0));
      maxY = Math.max(maxY, g.y + g.h + (g.dy ?? 0));
      for (const n of g.nodes)
        if (n.to === "none") {
          const q = nodePoint(g, n.id);
          if (q) {
            maxX = Math.max(maxX, q.x + q.d[0] * 20);
            maxY = Math.max(maxY, q.y + q.d[1] * 20);
          }
        }
    }
    // Tlačítka ve schématu (připomínka 64): bez polohy se postaví do řady pod dlaždice.
    const btns = this.btnGeos(maxY);
    for (const g of btns) {
      maxX = Math.max(maxX, g.x + g.w);
      maxY = Math.max(maxY, g.y + g.h);
    }
    // Koment 547: pilulky ve schématu (i za původním okrajem) plochu zvětší.
    for (const m of this.schemaMarks()) {
      const [w, h] = this.smSize.get(m.id) ?? [40, 16];
      maxX = Math.max(maxX, Number(m.x ?? 40) + w / 2);
      maxY = Math.max(maxY, Number(m.y ?? 40) + h / 2);
    }
    const half = (this.hc.pipes?.width ?? 6) / 2;
    for (const P of routes.values())
      for (const [x, y] of P) {
        maxX = Math.max(maxX, x + half);
        maxY = Math.max(maxY, y + half);
      }
    // Během tažení se plocha nezmenší (měřítko by se změnilo a dlaždice by ujížděla od prstu).
    const d = this.drag;
    const minW = d?.W ?? 0;
    const minH = d?.H ?? 0;
    // Koment 514: tažené tlačítko nebo pilulka za pravý a dolní okraj, kreslení nového potrubí s volným okrajem.
    const lb = this.liveBox;
    if (lb) {
      maxX = Math.max(maxX, lb.x1);
      maxY = Math.max(maxY, lb.y1);
    }
    if (this.addMode === "pipe") {
      const pd = this.pipeDraw;
      for (const [x, y] of [...(pd?.pts ?? []), ...(pd?.at ? [pd.at] : [])]) {
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
      maxX += ADD_PAD;
      maxY += ADD_PAD;
    }
    return { geo: L.geo, btns, W: Math.max(240, minW, Math.ceil(maxX + 20)), H: Math.max(120, minH, Math.ceil(maxY + 20)), RW: L.RW ?? L.W, RH: L.RH ?? L.H };
  }

  // ---------- akce ----------

  private async toggleEntity(entity: string, name: string, confirm: ConfirmConfig): Promise<void> {
    const dom = entity.split(".")[0];
    const state = this.stateOf(entity)?.state;
    // Roleta, ventil a přehrávač nemají stav „on“.
    const on = dom === "cover" || dom === "valve" ? state === "open" || state === "opening" : dom === "media_player" ? !!state && !["off", "standby", "unavailable", "unknown"].includes(state) : this.isOn(entity);
    const text = confirmText(confirm, on ? "turn_off" : "turn_on", { turn_on: this.t("heat.confirm_on", { name: "{name}" }), turn_off: this.t("heat.confirm_off", { name: "{name}" }) }, { name });
    if (text && !(await this.confirm.ask(text))) return;
    if (dom === "cover" || dom === "valve") return void (await this.callService(dom, `${on ? "close" : "open"}_${dom}`, { entity_id: entity }));
    if (dom === "button" || dom === "input_button") return void (await this.callService(dom, "press", { entity_id: entity }));
    await this.callService("homeassistant", on ? "turn_off" : "turn_on", { entity_id: entity });
  }

  /** − / +: vlastní akce, jinak změna o krok (sdílený díl parts/step-entity.ts). */
  private stepBy(st: Omit<HeatStep, "when" | "else">, dir: 1 | -1): Promise<void> {
    return stepEntity(this.hass, { ...st, tecomat: st.tecomat ?? this.hc.tecomat }, dir, (a, e) => this.runAction(a, e, ""), (d, sv, data) => this.callService(d, sv, data));
  }

  private activeStep(p: HeatPartConfig): Omit<HeatStep, "when" | "else"> | undefined {
    const s = p.step;
    if (!s?.entity) return undefined;
    if (s.when && s.else && !this.isRun(s.when)) return s.else;
    return s;
  }

  private partGestures(p: HeatPartConfig) {
    const name = this.partName(p);
    const ent = p.value?.entity ?? runEntity(p.run) ?? p.switch?.entity ?? p.pump?.entity;
    const tap = p.tap_window ? () => this.openWindow(p.tap_window!) : p.tap_action ? (p.tap_action.action === "none" ? undefined : () => this.runAction(p.tap_action!, ent, name)) : ent ? () => this.moreInfoOf(ent) : undefined;
    const hold = p.hold_window ? () => this.openWindow(p.hold_window!) : p.hold_action && p.hold_action.action !== "none" ? () => this.runAction(p.hold_action!, ent, name) : undefined;
    return press(tap, hold);
  }

  /** Otevře okno: ekvitermní křivku nebo okno nastavení (karta Okno nastavení v popupu Vi). */
  openWindow(id: string): void {
    const c = this.hc;
    if (id === "curve") {
      if (!c.curve) return;
      const curve: Record<string, unknown> = { ...c.curve };
      delete curve.show;
      openPopup({ id: `vi-heat-${id}`, title: c.curve.title ?? this.t("curve.title"), cards: [{ type: "custom:vi-heating-curve-card", ...curve, title: "" }], hass: this.hass, history: true });
      return;
    }
    const w = c.windows?.[id];
    if (!w) return;
    openPopup({ id: `vi-heat-${id}`, title: w.title || id, cards: [{ ...w, type: "custom:vi-settings-card", title: "" }], hass: this.hass, history: true });
  }

  // ---------- úpravy v náhledu editoru ----------

  /** Náhled v editoru a rozložení není zamčené: části, uzly a potrubí jdou po podržení táhnout. */
  private editing(): boolean {
    // Karta v celé obrazovce editoru se upravuje vždy (komentář 255: někdy chyběla lišta i výběr).
    if (this.schemaOnly) return true;
    // Energie: náhled v editoru se neupravuje, jen tlačítko Upravit schéma (#277). Topení beze změny.
    // Topení od návrhu 17 (t1) stejně.
    if (!this.imageMode()) return false;
    return this.hc.view !== "list" && this.hc.view !== "compact" && this.hc.view !== "minimal" && inEditorPreview(this) && this.hc.edit_lock !== true;
  }

  private stageScale = 1;
  private lastLayout?: Layout;

  /** Pošle změnu editoru karty (ten ji zapíše do konfigurace). Vždy i polohy všech částí, jak je karta kreslí. */
  private emitEdit(detail: Record<string, unknown>): void {
    const all = (this.lastLayout?.geo ?? []).map((g) => ({
      id: g.id,
      x: g.x - (g.dx ?? 0),
      y: g.y - (g.dy ?? 0),
      w: g.w,
      h: g.h,
    }));
    window.dispatchEvent(new CustomEvent("vi-heating-edit", { detail: { parts: this.parts().map((p) => p.id).join(","), all, ...detail } }));
  }

  private lastPosKey = "";

  /** V náhledu editoru: pošle editoru polohy částí (pole X / Y ukazují, kde část opravdu je). */
  private announceLayout(L: Layout): void {
    // Během tažení se editor nepřekresluje (každý pohyb by překreslil celý editor).
    if (this.drag) return;
    const key = JSON.stringify(L.geo.map((g) => [g.id, g.x, g.y]));
    if (key === this.lastPosKey) return;
    this.lastPosKey = key;
    this.emitEdit({ kind: "layout" });
  }

  /**
   * Právě tažené potrubí nebo část: schéma i trasy potrubí se překreslují živě (připomínka 23).
   * U části se během tažení kreslí z polohy na začátku tažení, nic se neodsouvá ani neořezává.
   */
  private drag?:
    | {
        kind: "path";
        link: string;
        pts: [number, number][];
        more?: Record<string, [number, number][]>;
        W?: number;
        H?: number;
      }
    | {
        kind: "part";
        id: string;
        base: PartGeometry[];
        W: number;
        H: number;
        dx: number;
        dy: number;
      };
  private dragFrame = 0;
  /** Posun celého schématu během tažení dlaždice za levý a horní okraj (koment 521: trasy se posunou s ním). */
  private dragShift: [number, number] = [0, 0];

  /** Vodicí čáry přichycení při tažení dlaždice nebo uzlu (komenty O17, O18). */
  private guide?: { h?: number; v?: number };

  /** Vzdálenost přichycení: 8 px obrazovky. */
  private snapTol(): number {
    // Vypnuté Přichytávat: k ostatním dlaždicím a uzlům se nepřichytí, mřížka zůstane (koment O77).
    if (imgEdit.nosnap) return -1;
    return Math.min(16, 8 / (this.stageScale || 1));
  }

  /** Posun tažené dlaždice srovnaný s ostatními dlaždicemi, jinak s mřížkou. */
  private snapPart(d: { id: string; base: PartGeometry[] }, dx: number, dy: number): { x: number; y: number; h?: number; v?: number } {
    const g = d.base.find((x) => x.id === d.id);
    if (!g) return { x: dx, y: dy };
    const at = alignBox({ x: g.x + dx, y: g.y + dy, w: g.w, h: g.h }, d.base.filter((x) => x.id !== d.id), this.snapTol(), { x: g.dx ?? 0, y: g.dy ?? 0 });
    return { ...at, x: at.x - g.x, y: at.y - g.y };
  }

  /** Místo uzlu na obvodu dlaždice, srovnané s ostatními uzly. */
  private snapNode(g: PartGeometry, id: string, q: { x: number; y: number }) {
    const all = (this.lastLayout?.geo ?? []).flatMap((p) => p.nodes.filter((n) => p.id !== g.id || n.id !== id).map((n) => nodePoint(p, n.id)!));
    return alignNode(g, projectNode(g, q), q, all, this.snapTol());
  }

  private renderGuide(L: Layout): unknown {
    const [ox, oy] = this.drag?.kind === "part" ? this.dragShift : [0, 0];
    const { h, v } = this.guide ?? {};
    const w = 1.5 / (this.stageScale || 1);
    return svg`${h === undefined ? nothing : svg`<line class="pguide" x1="0" x2=${L.W} y1=${h + oy} y2=${h + oy} stroke-width=${w}></line>`}
      ${v === undefined ? nothing : svg`<line class="pguide" y1="0" y2=${L.H} x1=${v + ox} x2=${v + ox} stroke-width=${w}></line>`}`;
  }

  private redraw(): void {
    if (this.dragFrame) return;
    this.dragFrame = requestAnimationFrame(() => {
      this.dragFrame = 0;
      this.requestUpdate();
    });
  }

  /**
   * Podržení 0,4 s spustí tažení; pohyb prstem dřív posouvá stránku; krátké ťuknutí vybere.
   * Myší se táhne hned (stránka se myší neposouvá).
   */
  private onStageDown = (e: PointerEvent): void => {
    if (!this.editing() || e.button > 0) return;
    const stage = e.currentTarget as HTMLElement;
    const target = e.target as Element;
    const node = target.closest("[data-node]") as SVGElement | null;
    const part = target.closest("[data-part]") as HTMLElement | null;
    const pipe = target.closest(".phit") as SVGElement | null;
    // Úchyt úseku vybraného potrubí: táhne se hned (25. 11. 2026: úpravy potrubí po úsecích).
    // Rozdělování (26. 11. 2026): bod se táhne po potrubí, ostatní ťuknutí se nevšímá.
    if (this.splitAt) {
      if (target.closest(".psplit")) this.startSplitDrag(e, stage);
      return;
    }
    if (target.closest(".pmenu")) return;
    // Koment 505: Přidat › Uzel / Potrubí – klepnutí patří kreslení.
    if (this.addMode) return this.onAddDown(e, stage, node, part, pipe);
    // Spojit s uzlem: ťuknutí na druhý uzel vytvoří tok, jinam spojování zruší.
    if (this.linkFrom) {
      const from = this.linkFrom;
      this.linkFrom = undefined;
      const to = node ? `${node.dataset.part}.${node.dataset.node}` : "";
      const a = `${from.part}.${from.node}`;
      if (node && to !== a && node.dataset.part !== from.part && !this.extraLinks().some((x) => x.a === a && x.b === to)) this.emitEdit({ kind: "links", links: [...this.extraLinks(), { a, b: to }] });
      this.requestUpdate();
      return;
    }
    if (this.pipeMenu || this.nodeMenu) {
      this.pipeMenu = undefined;
      this.nodeMenu = undefined;
      this.requestUpdate();
    }
    if (this.joinMenu) {
      this.joinMenu = undefined;
      this.requestUpdate();
    }
    const join = target.closest(".pjoin") as SVGElement | null;
    if (join) return this.startJoinDrag(e, stage, join);
    const handle = target.closest(".phandle") as SVGElement | null;
    if (handle) return this.startSegDrag(e, stage, handle);
    const btn = target.closest("[data-btn]") as HTMLElement | null;
    if (btn) return this.startBtnDrag(e, stage, btn);
    const sm = target.closest("[data-smi]") as HTMLElement | null;
    if (sm) return this.startBtnDrag(e, stage, sm);
    // Ťuknutí na potrubí ho vybere (ukážou se úchyty), podržení nabídne Posunout / Rozdělit.
    if (pipe && !node && !part) return this.pressPipe(e, stage, pipe.dataset.l ?? "");
    // #283: tok těsně vedle uzlu nebo dlaždice (odskok u TČ) – ťuknutí mimo střed uzlu vybere nejbližší tok.
    if (this.schemaOnly && (node || !part)) {
      const near = this.nearPipe(e, stage, node);
      if (near) return this.pressPipe(e, stage, near);
    }
    // Klepnutí vedle zruší jakýkoli výběr (komenty 504, 507, 505 b).
    if (!node && !part) {
      this.clearSel();
      return;
    }
    if (target.closest("button")) return;
    const rect = stage.getBoundingClientRect();
    // Měřítko ze začátku tažení: když se během tažení plocha zvětší a schéma zmenší, část nesmí
    // ujíždět do strany (poloha ukazatele se přepočítá stejně jako na začátku).
    const scale0 = this.stageScale;
    const toStage = (ev: PointerEvent) => ({ x: (ev.clientX - rect.left) / scale0, y: (ev.clientY - rect.top) / scale0 });
    const s0 = toStage(e);
    const c0 = { x: e.clientX, y: e.clientY };
    const t0 = Date.now();
    const mouse = e.pointerType === "mouse";
    // Uzel se táhne hned (po obvodu dlaždice), dlaždice až po podržení 0,4 s (připomínka 77).
    let armed = mouse || !!node;
    let moved = false;
    if (node && !mouse) {
      this.touchLock = true;
      node.classList.add("lift");
    }
    const arm = () => {
      armed = true;
      this.touchLock = true;
      (node ?? part ?? pipe)?.classList.add("lift");
    };
    const timer = mouse
      ? 0
      : window.setTimeout(() => {
          arm();
          try {
            haptic("light");
          } catch {
            /* bez vibrace */
          }
        }, 400);
    if (mouse) e.preventDefault();
    // Koment 548: nabídka uzlu se ukáže už během podržení (dřív až po puštění tlačítka myši).
    let held = false;
    const holdTimer = node
      ? window.setTimeout(() => {
          if (moved) return;
          held = true;
          node.classList.remove("lift");
          this.nodeMenu = { part: node.dataset.part ?? "", node: node.dataset.node ?? "", x: Number(node.dataset.x), y: Number(node.dataset.y) };
          this.requestUpdate();
        }, 400)
      : 0;
    const move = (ev: PointerEvent) => {
      if (held) return;
      const q = toStage(ev);
      const dx = q.x - s0.x;
      const dy = q.y - s0.y;
      // Práh v bodech obrazovky (video 26. 11.: ve zmenšeném schématu na telefonu chvění prstu
      // o 3 px zrušilo podržení a dlaždice „nereagovala“).
      // Myš se nechvěje: stačí 3 px, jinak nejde uzel srovnat o pár bodů (koment O18).
      if (Math.hypot(ev.clientX - c0.x, ev.clientY - c0.y) > (mouse ? 3 : 10)) {
        moved = true;
        window.clearTimeout(holdTimer);
      }
      if (!armed) {
        if (moved) window.clearTimeout(timer);
        return;
      }
      if (!moved) return;
      ev.preventDefault();
      try {
        if (!stage.hasPointerCapture(ev.pointerId)) stage.setPointerCapture(ev.pointerId);
      } catch {
        /* bez zachycení */
      }
      if (node) {
        const g = this.lastLayout?.geo.find((x) => x.id === node.dataset.part);
        if (g) {
          const at = this.snapNode(g, node.dataset.node ?? "", q);
          this.guide = at;
          this.redraw();
          node.setAttribute("transform", `translate(${at.x - Number(node.dataset.x)} ${at.y - Number(node.dataset.y)})`);
        }
      } else if (part) {
        const L = this.lastLayout;
        if (!this.drag && L) this.drag = { kind: "part", id: part.dataset.part ?? "", base: L.geo.map((g) => ({ ...g })), W: L.W, H: L.H, dx: 0, dy: 0 };
        if (this.drag?.kind === "part") {
          const at = this.snapPart(this.drag, dx, dy);
          this.drag.dx = at.x;
          this.drag.dy = at.y;
          this.guide = at;
          this.redraw();
        }
      }
    };
    const up = (ev: PointerEvent) => {
      window.clearTimeout(timer);
      window.clearTimeout(holdTimer);
      this.touchLock = false;
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      (node ?? part ?? pipe)?.classList.remove("lift");
      if (this.guide) {
        this.guide = undefined;
        this.requestUpdate();
      }
      if (held) return;
      // Koment 544: posun z tažení se po puštění zruší – nová poloha uzlu přijde z konfigurace
      // (jinak se přičetla podruhé a uzel skočil mimo dlaždici).
      node?.removeAttribute("transform");
      // Přerušený dotyk (prohlížeč začal posouvat stránku): část zůstane, kde byla, nikam neskočí
      // (připomínka 55 – bivalent přeskočil jinam).
      if (ev.type === "pointercancel") {
        if (node) this.requestUpdate();
        if (this.drag?.kind === "part") {
          this.drag = undefined;
          this.requestUpdate();
        }
        return;
      }
      const q = toStage(ev);
      const drag = this.drag;
      // Po uložení se kreslí z nové konfigurace; tažená poloha drží, než editor konfiguraci pošle.
      window.setTimeout(() => {
        if (this.drag === drag) {
          this.drag = undefined;
          this.requestUpdate();
        }
      }, 400);
      // Podržení bez pohybu (připomínka 107): na uzlu nabídka Odebrat, na kraji dlaždice nový uzel.
      if (!moved && Date.now() - t0 >= 400) {
        const L0 = this.lastLayout;
        if (node) {
          this.nodeMenu = { part: node.dataset.part ?? "", node: node.dataset.node ?? "", x: Number(node.dataset.x), y: Number(node.dataset.y) };
          this.requestUpdate();
          return;
        }
        const g = part && L0 ? L0.geo.find((x) => x.id === part.dataset.part) : undefined;
        if (g) {
          const at = projectNode(g, q);
          const edge = Math.hypot(at.x - q.x, at.y - q.y);
          if (edge <= Math.max(12, Math.min(g.w, g.h) * 0.22)) {
            this.emitEdit({ kind: "node_add", part: g.id, side: at.side, pos: at.pos });
            return;
          }
        }
      }
      if (!armed || !moved) {
        if (!moved) {
          if (node) {
            this.selectNode({
              part: node.dataset.part ?? "",
              node: node.dataset.node ?? "",
            });
            this.emitEdit({
              kind: "select",
              part: node.dataset.part,
              node: node.dataset.node,
            });
          } else if (part) {
            if (this.schemaOnly) this.selectTile(part.dataset.part);
            this.emitEdit({ kind: "select", part: part.dataset.part });
          }
        }
        return;
      }
      const L = this.lastLayout;
      if (node && L) {
        const g = L.geo.find((x) => x.id === node.dataset.part);
        if (!g) return;
        const at = this.snapNode(g, node.dataset.node ?? "", q);
        this.emitEdit({ kind: "node", part: g.id, node: node.dataset.node, side: at.side, pos: at.pos });
      } else if (part && drag?.kind === "part") {
        const g = drag.base.find((x) => x.id === drag.id);
        if (g) {
          const at = this.snapPart(drag, q.x - s0.x, q.y - s0.y);
          const rx = g.x - (g.dx ?? 0) + at.x;
          const ry = g.y - (g.dy ?? 0) + at.y;
          this.emitEdit({ kind: "part", part: g.id, x: Math.max(0, rx), y: Math.max(0, ry), rx, ry, frozen: this.frozenPaths() });
        }
      }
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  };

  /**
   * Telefon (připomínka 55: s částmi nešlo hnout a posouvala se celá stránka): během tažení
   * se pohyb prstu nepředá stránce; úchyt potrubí se táhne hned, stránka se pod ním neposune.
   */
  private touchLock = false;
  private touchHooked?: Node;

  private hookTouch(): void {
    const root = this.renderRoot;
    if (!root || this.touchHooked === root) return;
    this.touchHooked = root;
    root.addEventListener("touchmove", (e) => {
      if (this.touchLock && e.cancelable) e.preventDefault();
    }, { passive: false });
    root.addEventListener("touchstart", (e) => {
      const t = e.composedPath()[0] as Element | undefined;
      if (e.cancelable && t?.closest?.(".phandle, .pjoin")) e.preventDefault();
    }, { passive: false });
  }

  /** Vybrané potrubí v náhledu editoru (úchyty na úsecích). */
  private selPipe?: string;

  /** Výběr toku zvenku (▾ v celé obrazovce editoru). */
  selectPipe(id: string | undefined): void {
    if (id) this.dropSel();
    this.selPipe = id;
    this.requestUpdate();
  }

  /** Koment 505: vybrané tlačítko, pilulka a uzel ve schématu (Odstranit, Delete, nastavení). */
  private selBtn?: number;
  private selSm?: string;
  private selNode?: { part: string; node: string };

  private dropSel(): void {
    this.selPipe = undefined;
    this.selTile = undefined;
    this.selBtn = undefined;
    this.selSm = undefined;
    this.selNode = undefined;
  }

  selectBtn(k: number | undefined): void {
    this.dropSel();
    this.selBtn = k;
    this.requestUpdate();
  }

  selectSm(id: string | undefined): void {
    this.dropSel();
    this.selSm = id;
    this.requestUpdate();
  }

  selectNode(n: { part: string; node: string } | undefined): void {
    this.dropSel();
    this.selNode = n;
    this.requestUpdate();
  }

  /** Zrušit výběr (klepnutí vedle): editor se dozví, ať schová nastavení a Odstranit. */
  clearSel(): void {
    const had = !!(
      this.selPipe ||
      this.selTile ||
      this.selBtn !== undefined ||
      this.selSm ||
      this.selNode ||
      this.pipeMenu ||
      this.nodeMenu ||
      this.joinMenu
    );
    this.dropSel();
    this.pipeMenu = undefined;
    this.nodeMenu = undefined;
    this.joinMenu = undefined;
    blurActive();
    if (had) this.emitEdit({ kind: "select_none" });
    this.requestUpdate();
  }

  /** Koment 505: Přidat › Uzel (klepnutí na okraj dlaždice) a Potrubí (z uzlu přes body do uzlu). */
  private addMode?: "node" | "pipe";
  private pipeDraw?: {
    a: string;
    pts: [number, number][];
    at?: [number, number];
    join?: { link: string; seg: number; q: [number, number] };
  };

  setAddMode(m: "node" | "pipe" | undefined): void {
    this.dropSel();
    this.pipeMenu = undefined;
    this.nodeMenu = undefined;
    this.joinMenu = undefined;
    this.addMode = m;
    this.pipeDraw = undefined;
    this.edgeStop();
    window.removeEventListener("pointermove", this.onWinPipeMove);
    if (m === "pipe") window.addEventListener("pointermove", this.onWinPipeMove);
    this.requestUpdate();
  }

  /** Tažené tlačítko nebo pilulka (koment 514: schéma se zvětšuje už během tažení). */
  private liveBox?: { x0: number; y0: number; x1: number; y1: number };
  /** Posun obsahu vpravo a dolů během tažení za levý a horní okraj a při kreslení potrubí (koment 514). */
  private liveOff: [number, number] = [0, 0];

  private liveShift(): [number, number] {
    const xs: number[] = [];
    const ys: number[] = [];
    const d = this.drag;
    if (d?.kind === "path")
      for (const P of [d.pts, ...Object.values(d.more ?? {})])
        for (const q of P) {
          xs.push(q[0]);
          ys.push(q[1]);
        }
    const b = this.liveBox;
    if (b) {
      xs.push(b.x0);
      ys.push(b.y0);
    }
    const pipe = this.addMode === "pipe";
    const pd = pipe ? this.pipeDraw : undefined;
    for (const q of [...(pd?.pts ?? []), ...(pd?.at ? [pd.at] : [])]) {
      xs.push(q[0]);
      ys.push(q[1]);
    }
    const off = (v: number[]) => {
      const m = v.length ? Math.min(...v) : Infinity;
      return pipe ? ADD_PAD - Math.min(0, m) : Math.max(0, 20 - m);
    };
    return [Math.round(off(xs)), Math.round(off(ys))];
  }

  /**
   * Koment 527: ukazatel za okrajem schématu (tažení potrubí a tlačítek, kreslení potrubí) zvětšuje plochu
   * průběžně, dokud tam zůstane; bod se drží na viditelném okraji. Souřadnice se počítají z aktuální
   * polohy a měřítka plochy (měřítko se při zvětšení mění).
   */
  private edge?: { cx: number; cy: number; stage: HTMLElement; apply: (q: [number, number]) => void; last?: [number, number]; raf: number };

  private stageAt(stage: HTMLElement, cx: number, cy: number): [number, number] {
    const r = stage.getBoundingClientRect();
    const sc = this.stageScale || 1;
    return [(cx - r.left) / sc, (cy - r.top) / sc];
  }

  /** Volá se při každém pohybu ukazatele během tažení nebo kreslení. */
  private edgeTrack(stage: HTMLElement, cx: number, cy: number, apply: (q: [number, number]) => void): void {
    const g = this.edge;
    if (g?.raf) cancelAnimationFrame(g.raf);
    this.edge = { cx, cy, stage, apply, last: g?.stage === stage ? g.last : undefined, raf: 0 };
    this.edgeStep();
  }

  private edgeStep = (): void => {
    const g = this.edge;
    if (!g) return;
    g.raf = 0;
    const live = this.stageAt(g.stage, g.cx, g.cy);
    const box = (g.stage.closest(".stage-size") as HTMLElement | null)?.getBoundingClientRect();
    if (!box || !g.stage.isConnected) {
      g.last = live;
      return g.apply(live);
    }
    // Za okrajem se bod posouvá stálou rychlostí (3 px obrazovky za snímek) od místa, kde ukazatel okraj
    // přešel; schéma se tak zvětšuje plynule, dokud tam ukazatel zůstane.
    const step = 3 / (this.stageScale || 1);
    const dir = (v: number, lo: number, hi: number) => (v < lo ? -1 : v > hi ? 1 : 0);
    const dx = dir(g.cx, box.left, box.right);
    const dy = dir(g.cy, box.top, box.bottom);
    const prev = g.last ?? live;
    const q: [number, number] = [dx ? prev[0] + dx * step : live[0], dy ? prev[1] + dy * step : live[1]];
    g.last = q;
    g.apply(q);
    if (dx || dy) g.raf = requestAnimationFrame(this.edgeStep);
  };

  private edgeStop(): void {
    if (this.edge?.raf) cancelAnimationFrame(this.edge.raf);
    this.edge = undefined;
  }

  /** Střed plochy schématu (nové tlačítko a pilulka). */
  stageCenter(): { x: number; y: number } {
    const L = this.lastLayout;
    return L
      ? {
          x: Math.round(L.W / 2 / GRID) * GRID,
          y: Math.round(L.H / 2 / GRID) * GRID,
        }
      : { x: 200, y: 120 };
  }

  private stagePoint(e: PointerEvent, stage: HTMLElement): [number, number] {
    const r = stage.getBoundingClientRect();
    const sc = this.stageScale || 1;
    return [(e.clientX - r.left) / sc, (e.clientY - r.top) / sc];
  }

  private onAddDown(
    e: PointerEvent,
    stage: HTMLElement,
    node: SVGElement | null,
    part: HTMLElement | null,
    pipe: SVGElement | null,
  ): void {
    const L = this.lastLayout;
    if (!L) return;
    e.preventDefault();
    e.stopPropagation();
    const q = this.stagePoint(e, stage);
    if (this.addMode === "node") {
      const g = part
        ? L.geo.find((x) => x.id === part.dataset.part)
        : node
          ? L.geo.find((x) => x.id === node.dataset.part)
          : undefined;
      if (!g || node) return;
      const at = projectNode(g, { x: q[0], y: q[1] });
      this.addMode = undefined;
      this.emitEdit({
        kind: "node_add",
        part: g.id,
        side: at.side,
        pos: at.pos,
      });
      this.requestUpdate();
      return;
    }
    const d = this.pipeDraw;
    if (node) {
      const ref = `${node.dataset.part}.${node.dataset.node}`;
      if (!d) this.pipeDraw = { a: ref, pts: [] };
      else if (ref !== d.a) this.finishPipe(ref, d.pts);
      this.requestUpdate();
      return;
    }
    if (!d) return;
    // Najetí na jiné potrubí: nabídka Spojit (nové potrubí se napojí a dál vede s ním).
    if (pipe && !part) {
      const id = pipe.dataset.l ?? "";
      const arr = this.editArr(L, id);
      const hit = arr ? nearestOrthoSeg(arr, q) : undefined;
      if (hit) {
        this.pipeDraw = { ...d, join: { link: id, seg: hit.seg, q: hit.q } };
        this.requestUpdate();
        return;
      }
    }
    if (part) return;
    this.pipeDraw = {
      ...d,
      pts: [
        ...d.pts,
        [Math.round(q[0] / GRID) * GRID, Math.round(q[1] / GRID) * GRID],
      ],
      join: undefined,
    };
    this.requestUpdate();
  }

  private onStageMove = (e: PointerEvent): void => {
    if (this.addMode !== "pipe" || !this.pipeDraw || e.pointerType === "touch")
      return;
    this.pipeTrack(e.currentTarget as HTMLElement, e);
  };

  private pipeTrack(stage: HTMLElement, e: PointerEvent): void {
    this.edgeTrack(stage, e.clientX, e.clientY, (q) => {
      if (this.addMode !== "pipe" || !this.pipeDraw) return;
      this.pipeDraw = { ...this.pipeDraw, at: q };
      this.requestUpdate();
    });
  }

  /**
   * Koment 527: kreslení potrubí myší sleduje ukazatel i mimo schéma (za okrajem schéma roste);
   * nad lištou, tlačítky a seznamy se nezvětšuje.
   */
  private onWinPipeMove = (e: PointerEvent): void => {
    if (this.addMode !== "pipe" || !this.pipeDraw || e.pointerType === "touch") {
      if (this.addMode !== "pipe") window.removeEventListener("pointermove", this.onWinPipeMove);
      return;
    }
    const path = e.composedPath() as Element[];
    const stage = this.shadowRoot?.querySelector(".stage") as HTMLElement | null;
    if (!stage || path.includes(stage)) return;
    if (path.some((x) => x instanceof Element && x.matches?.("button, select, input, .sfs-bar, .paddbar, .itools, .ifs-lists, .ifs-panel, .pmenu"))) {
      this.edgeStop();
      return;
    }
    this.pipeTrack(stage, e);
  };

  private finishPipe(b: string, pts: [number, number][]): void {
    const d = this.pipeDraw;
    this.pipeDraw = undefined;
    this.addMode = undefined;
    this.edgeStop();
    if (!d || b === d.a) return;
    this.emitEdit({ kind: "pipe_new", a: d.a, b, path: pts });
    this.requestUpdate();
  }

  private joinPipe(): void {
    const d = this.pipeDraw;
    const L = this.lastLayout;
    const j = d?.join;
    if (!d || !j || !L) return;
    const l = this.allLinks(L).find((x) => linkId(x) === j.link);
    const arr = this.editArr(L, j.link);
    if (!l || !arr) return;
    const type = (id: string) => L.geo.find((g) => g.id === id)?.type;
    if (joinEnd(d.a.slice(0, d.a.lastIndexOf(".")), l, this.hc.pipe_settings?.[j.link]?.direction === "reverse", type) === "a")
      this.finishPipe(l.a.join("."), [...d.pts, j.q, ...arr.slice(2, j.seg + 1).reverse()]);
    else this.finishPipe(l.b.join("."), [...d.pts, j.q, ...arr.slice(j.seg + 1, arr.length - 2)]);
  }

  /** #288: vybraná dlaždice v Upravit schéma (nastavení v ⚙). */
  private selTile?: string;
  selectTile(id: string | undefined): void {
    if (id) this.dropSel();
    this.selTile = id;
    this.requestUpdate();
  }

  /** Pilulky ve schématu s potrubím (koment 505). */
  private schemaMarks(): ImgMark[] {
    const l = this.hc.schema_marks;
    return Array.isArray(l)
      ? l.filter((m) => m && typeof m.id === "string")
      : [];
  }
  private lastTap?: { key: string; at: number };

  /**
   * Úchyty vybraného potrubí: jeden na každém rovném úseku (kromě nátrubků u uzlů). Velikost na obrazovce
   * zůstává stejná i ve zmenšeném schématu.
   */
  private renderHandles(L: Layout): unknown[] {
    const id = this.selPipe;
    const arr = id ? this.editArr(L, id) : undefined;
    if (!id || !arr) return [];
    const s = 1 / (this.stageScale || 1);
    const out: unknown[] = [svg`<path class="psel" d=${pathD(simplify(arr))} stroke-width=${4 * s}></path>`];
    // Krátké úseky (26. 11. 2026: úchyty se překrývaly): úchyty od nejdelšího úseku, úchyt,
    // který by ležel blíž než 26 px obrazovky od už umístěného, se vynechá.
    const segs: { k: number; len: number }[] = [];
    for (let k = 1; k <= arr.length - 3; k++) {
      const len = Math.abs(arr[k + 1][0] - arr[k][0]) + Math.abs(arr[k + 1][1] - arr[k][1]);
      if (len > 0) segs.push({ k, len });
    }
    segs.sort((m, n) => n.len - m.len);
    const placed: [number, number][] = [];
    // 30. 11.: i malé odbočky mají úchyt. Úchyt se posune po úseku na volné místo; když volné
    // není, dostane menší dotykovou plochu, aby nepřekryl sousední úchyt.
    const gapOf = (x: number, y: number) => Math.min(Infinity, ...placed.map(([px, py]) => Math.hypot(px - x, py - y)));
    for (const { k } of segs) {
      const [x1, y1] = arr[k];
      const [x2, y2] = arr[k + 1];
      const horiz = y1 === y2;
      let best: { x: number; y: number; d: number } | undefined;
      for (const f of [0.5, 0.3, 0.7, 0.15, 0.85]) {
        const x = x1 + (x2 - x1) * f;
        const y = y1 + (y2 - y1) * f;
        const d = gapOf(x, y);
        if (!best || d > best.d) best = { x, y, d };
        if (d >= 26 * s) break;
      }
      if (!best || best.d < 12 * s) continue;
      const { x: mx, y: my } = best;
      placed.push([mx, my]);
      // Malý úchyt (26. 11.: byly moc velké), dotyková plocha 32 px, u těsných sousedů menší.
      const w = (horiz ? 14 : 7) * s;
      const h = (horiz ? 7 : 14) * s;
      const hit = Math.min(32 * s, Math.max(14 * s, best.d - 2 * s));
      out.push(svg`<rect class="phandle hit ${horiz ? "h" : "v"}" data-l=${id} data-k=${k} x=${mx - hit / 2} y=${my - hit / 2} width=${hit} height=${hit}></rect>`);
      out.push(svg`<rect class="phandle-look" x=${mx - w / 2} y=${my - h / 2} width=${w} height=${h} rx=${3.5 * s}></rect>`);
    }
    // Kloub v místě rozdělení (připomínka 53: rozdělení nebylo vidět).
    for (let k = 1; k < arr.length - 2; k++)
      if (arr[k][0] === arr[k + 1][0] && arr[k][1] === arr[k + 1][1]) out.push(svg`<circle class="pjoint" cx=${arr[k][0]} cy=${arr[k][1]} r=${5 * s} stroke-width=${2 * s}></circle>`);
    return out;
  }

  private renderSplitPoint(L: Layout): unknown[] {
    const sp = this.splitAt;
    const arr = sp ? this.editArr(L, sp.id) : undefined;
    if (!sp || !arr) return [];
    const s = 1 / (this.stageScale || 1);
    return [
      svg`<path class="psel" d=${pathD(simplify(arr))} stroke-width=${4 * s}></path>`,
      svg`<circle class="psplit" cx=${sp.pt[0]} cy=${sp.pt[1]} r=${22 * s}></circle>`,
      svg`<circle class="psplit-look" cx=${sp.pt[0]} cy=${sp.pt[1]} r=${8 * s} stroke-width=${2.5 * s}></circle>`,
    ];
  }

  /** Posune úsek k kolmo (vodorovný nahoru a dolů, svislý do stran); nátrubky u uzlů zůstanou. */
  private movedArr(base: [number, number][], k: number, q: { x: number; y: number }, exact = false): [number, number][] {
    const arr = base.map((p) => [p[0], p[1]] as [number, number]);
    let a = k;
    let b = k + 1;
    const horiz = arr[a][1] === arr[b][1];
    if (a <= 1) {
      arr.splice(a + 1, 0, [arr[a][0], arr[a][1]]);
      a++;
      b++;
    }
    if (b >= arr.length - 2) arr.splice(b, 0, [arr[b][0], arr[b][1]]);
    // Rovně k nátrubku (26. 11. 2026: odskok u uzlu mimo mřížku): úsek do 8 px od osy
    // nátrubku na konci potrubí se srovná přesně s ní, jinak na mřížku.
    const raw = horiz ? q.y : q.x;
    const ax = horiz ? 1 : 0;
    const ends = [base[1]?.[ax], base[base.length - 2]?.[ax]].filter((c): c is number => Number.isFinite(c));
    const near = ends.filter((c) => Math.abs(c - raw) <= 8).sort((m, n) => Math.abs(m - raw) - Math.abs(n - raw))[0];
    const v = exact ? raw : (near ?? Math.round(raw / GRID) * GRID);
    if (horiz) arr[a][1] = arr[b][1] = v;
    else arr[a][0] = arr[b][0] = v;
    return arr;
  }

  /** Rozdělí úsek k v půlce (dva body na stejném místě) – každou půlku pak jde táhnout zvlášť. */
  private splitArr(base: [number, number][], k: number): [number, number][] {
    const arr = base.map((p) => [p[0], p[1]] as [number, number]);
    const [x1, y1] = arr[k];
    const [x2, y2] = arr[k + 1];
    const m: [number, number] = y1 === y2 ? [Math.round((x1 + x2) / 2 / GRID) * GRID, y1] : [x1, Math.round((y1 + y2) / 2 / GRID) * GRID];
    arr.splice(k + 1, 0, [...m], [...m]);
    return arr;
  }

  /** Ohyby k uložení: bez zbytečných bodů (stejné body, body uprostřed rovné čáry); konce zůstávají. */
  private interior(arr: [number, number][], keepDouble = false): [number, number][] {
    let pts = arr.map((p) => [p[0], p[1]] as [number, number]);
    if (!keepDouble) {
      pts = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
      for (let changed = true; changed; ) {
        changed = false;
        for (let i = 2; i < pts.length - 2; i++) {
          const [a, p, c] = [pts[i - 1], pts[i], pts[i + 1]];
          if ((a[0] === p[0] && p[0] === c[0]) || (a[1] === p[1] && p[1] === c[1])) {
            pts.splice(i, 1);
            changed = true;
            break;
          }
        }
      }
    }
    return pts.slice(2, pts.length - 2);
  }

  /**
   * Návrh 18 (j2): trasy před posunem dlaždice jako body (jen ty, které ještě nejsou ručně upravené).
   * Po puštění se tak nepřepočítají – u posunuté dlaždice se pravoúhle napojí jen konec.
   */
  private frozenPaths(): Record<string, [number, number][]> {
    const saved = this.hc.pipe_settings ?? {};
    const out: Record<string, [number, number][]> = {};
    for (const [id, P] of this.routeCache?.paths ?? []) {
      if (Array.isArray(saved[id]?.path) && saved[id]!.path!.length) continue;
      const inner = this.interior(P);
      if (inner.length) out[id] = inner;
    }
    return out;
  }

  /** Spojovací body z posledního překreslení (j1). */
  private joins: { x: number; y: number; links: string[] }[] = [];
  private joinMenu?: { x: number; y: number; links: string[] };

  /** Tažení spojovacího bodu: všechny trasy, které jím jedou, se posunou spolu (j1). */
  private startJoinDrag(e: PointerEvent, stage: HTMLElement, el: SVGElement): void {
    const L = this.lastLayout;
    const routes = L ? this.routes(L) : undefined;
    if (!routes) return;
    const j = this.joins.find((x) => x.x === Number(el.dataset.x) && x.y === Number(el.dataset.y));
    if (!j) return;
    e.preventDefault();
    e.stopPropagation();
    // #291: telefon – bez zachycení prohlížeč stisk převzal (posun stránky) a tažení ani nabídka nešly.
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* bez zachycení */
    }
    this.touchLock = true;
    // Koment 527: poloha z aktuálního měřítka, za okrajem schéma průběžně roste.
    const toStage = (qq: [number, number]): [number, number] => [Math.round(qq[0] / GRID) * GRID, Math.round(qq[1] / GRID) * GRID];
    // Bod jako vrchol každé trasy, která jím jede.
    const bases = j.links
      .map((id) => {
        const P = routes.get(id);
        if (!P) return undefined;
        const arr = P.map((q) => [q[0], q[1]] as [number, number]);
        let k = arr.findIndex((q) => q[0] === j.x && q[1] === j.y);
        if (k < 0)
          for (let i = 1; i < arr.length; i++) {
            const [a, b] = [arr[i - 1], arr[i]];
            const on = (a[0] === b[0] && a[0] === j.x && (j.y - a[1]) * (j.y - b[1]) < 0) || (a[1] === b[1] && a[1] === j.y && (j.x - a[0]) * (j.x - b[0]) < 0);
            if (on) {
              arr.splice(i, 0, [j.x, j.y]);
              k = i;
              break;
            }
          }
        // Bod na konci nátrubku: nátrubek zůstane, za ním se vloží nový bod, který se táhne.
        if (k === 1) {
          arr.splice(2, 0, [j.x, j.y]);
          k = 2;
        } else if (k === arr.length - 2) arr.splice(k, 0, [j.x, j.y]);
        return k > 1 && k < arr.length - 2 ? { id, arr, k } : undefined;
      })
      .filter((x): x is { id: string; arr: [number, number][]; k: number } => !!x);
    let moved = false;
    let menu = false;
    // #291: podržení (0,45 s) bez pohybu nabídne Rozpojit hned, ne až po puštění.
    const hold = window.setTimeout(() => {
      if (moved) return;
      menu = true;
      this.joinMenu = { x: j.x, y: j.y, links: j.links };
      this.requestUpdate();
    }, 450);
    const move = (ev: PointerEvent) => {
      // Bod těsně u uzlu (na nátrubku) se netáhne, jen ťuknutím nabídne Rozpojit.
      if (!bases.length || menu) return;
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 8) return;
      moved = true;
      window.clearTimeout(hold);
      ev.preventDefault();
      this.edgeTrack(stage, ev.clientX, ev.clientY, place);
    };
    const place = (qq: [number, number]) => {
      const q = toStage(qq);
      const more: Record<string, [number, number][]> = {};
      for (const b of bases) more[b.id] = ortho(dragVertex(b.arr, b.k, q));
      const [first, ...rest] = bases;
      this.drag = { kind: "path", link: first.id, pts: more[first.id], more: Object.fromEntries(rest.map((b) => [b.id, more[b.id]])) };
      this.redraw();
    };
    const up = (ev: PointerEvent) => {
      this.edgeStop();
      window.clearTimeout(hold);
      this.touchLock = false;
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      const drag = this.drag;
      this.drag = undefined;
      if (menu) return;
      if (ev.type === "pointercancel") return void this.requestUpdate();
      if (!moved) {
        this.joinMenu = { x: j.x, y: j.y, links: j.links };
        this.requestUpdate();
        return;
      }
      if (drag?.kind === "path") {
        const paths: Record<string, [number, number][]> = { [drag.link]: this.interior(drag.pts) };
        for (const [id, pts] of Object.entries(drag.more ?? {})) paths[id] = this.interior(pts);
        this.emitEdit({ kind: "paths", paths });
      }
      this.requestUpdate();
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  }

  /** Nabídka po podržení potrubí (Posunout / Rozdělit) a rozdělování bodem na potrubí (26. 11. 2026). */
  private pipeMenu?: { id: string; x: number; y: number };
  /** Nabídka u podrženého uzlu (Odebrat, připomínka 107). */
  private nodeMenu?: { part: string; node: string; x: number; y: number };
  private splitAt?: { id: string; pt: [number, number] };

  /** Ťuknutí na potrubí = vybrat (úchyty), podržení 0,45 s = nabídka; pohyb prstem posouvá stránku. */
  /** Nejbližší tok do 14 px obrazovky; u uzlu jen když prst není na jeho středu (do 6 px). */
  private nearPipe(e: PointerEvent, stage: HTMLElement, node: SVGElement | null): string | undefined {
    const L = this.lastLayout;
    if (!L) return undefined;
    const rect = stage.getBoundingClientRect();
    const sc = this.stageScale || 1;
    const q: [number, number] = [(e.clientX - rect.left) / sc, (e.clientY - rect.top) / sc];
    if (node && Math.hypot(Number(node.dataset.x) - q[0], Number(node.dataset.y) - q[1]) * sc < 6) return undefined;
    let best: string | undefined;
    let bd = 14 / sc;
    for (const [id, P] of this.routes(L)) {
      const d = polyDist(P.map((x) => [x[0], x[1]] as [number, number]), q, 1);
      if (d < bd) [bd, best] = [d, id];
    }
    return best;
  }

  private pressPipe(e: PointerEvent, stage: HTMLElement, id: string): void {
    const rect = stage.getBoundingClientRect();
    const scale0 = this.stageScale || 1;
    const at = { x: (e.clientX - rect.left) / scale0, y: (e.clientY - rect.top) / scale0 };
    const c0 = { x: e.clientX, y: e.clientY };
    let done = false;
    const end = () => {
      window.clearTimeout(timer);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", cancel);
    };
    const timer = window.setTimeout(() => {
      done = true;
      end();
      try {
        haptic("light");
      } catch {
        /* bez vibrace */
      }
      this.openPipeMenu(id, at);
    }, 450);
    const move = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - c0.x, ev.clientY - c0.y) > 10) {
        done = true;
        end();
      }
    };
    const up = () => {
      end();
      if (done) return;
      this.dropSel();
      this.selPipe = id;
      this.requestUpdate();
      this.emitEdit({ kind: "select_pipe", link: id });
    };
    const cancel = () => {
      done = true;
      end();
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", cancel);
  }

  private openPipeMenu(id: string, at: { x: number; y: number }): void {
    this.pipeMenu = { id, x: at.x, y: at.y };
    this.requestUpdate();
  }

  /** Body trasy potrubí pro rozdělování. */
  private splitSegs(id: string): [number, number][] | undefined {
    const L = this.lastLayout;
    return L ? this.editArr(L, id) : undefined;
  }

  /** Nejbližší bod na potrubí (na mřížce, ne na samém konci úseku, ne na nátrubku u uzlu). */
  private nearestOnPipe(id: string, q: { x: number; y: number }): [number, number] | undefined {
    const arr = this.splitSegs(id);
    if (!arr) return undefined;
    let best: [number, number] | undefined;
    let bestD = Infinity;
    for (let k = 1; k <= arr.length - 3; k++) {
      const [x1, y1] = arr[k];
      const [x2, y2] = arr[k + 1];
      if (x1 === x2 && y1 === y2) continue;
      const horiz = y1 === y2;
      const lo = horiz ? Math.min(x1, x2) : Math.min(y1, y2);
      const hi = horiz ? Math.max(x1, x2) : Math.max(y1, y2);
      const pad = hi - lo >= 2 * GRID ? GRID : 0;
      const v = Math.min(hi - pad, Math.max(lo + pad, Math.round((horiz ? q.x : q.y) / GRID) * GRID));
      const p: [number, number] = horiz ? [v, y1] : [x1, v];
      const d = Math.hypot(p[0] - q.x, p[1] - q.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private startSplit(id: string, at: { x: number; y: number }): void {
    const pt = this.nearestOnPipe(id, at);
    this.pipeMenu = undefined;
    if (pt) {
      this.selPipe = undefined;
      this.splitAt = { id, pt };
    }
    this.requestUpdate();
  }

  /** Táhnutí bodu rozdělení po potrubí. */
  private startSplitDrag(e: PointerEvent, stage: HTMLElement): void {
    const sp = this.splitAt;
    if (!sp) return;
    e.preventDefault();
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* bez zachycení */
    }
    this.touchLock = true;
    const rect = stage.getBoundingClientRect();
    const scale0 = this.stageScale || 1;
    const move = (ev: PointerEvent) => {
      ev.preventDefault();
      const pt = this.nearestOnPipe(sp.id, { x: (ev.clientX - rect.left) / scale0, y: (ev.clientY - rect.top) / scale0 });
      if (pt && this.splitAt) {
        this.splitAt = { id: sp.id, pt };
        this.redraw();
      }
    };
    const up = () => {
      this.touchLock = false;
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  }

  /** OK: rozdělí potrubí v místě bodu (dva body na stejném místě) a vybere ho – úchyty má každá půlka. */
  private confirmSplit(): void {
    const sp = this.splitAt;
    this.splitAt = undefined;
    const arr = sp && this.splitSegs(sp.id);
    if (sp && arr) {
      const [x, y] = sp.pt;
      for (let k = 1; k <= arr.length - 3; k++) {
        const [x1, y1] = arr[k];
        const [x2, y2] = arr[k + 1];
        const on = y1 === y2 && y === y1 ? x >= Math.min(x1, x2) && x <= Math.max(x1, x2) : x1 === x2 && x === x1 && y >= Math.min(y1, y2) && y <= Math.max(y1, y2);
        if (!on) continue;
        const next = arr.map((p) => [p[0], p[1]] as [number, number]);
        next.splice(k + 1, 0, [x, y], [x, y]);
        this.selPipe = sp.id;
        this.emitEdit({ kind: "path", link: sp.id, path: this.interior(next, true) });
        break;
      }
    }
    this.requestUpdate();
  }

  /** Nabídka u podrženého potrubí a lišta rozdělování (mimo zmenšené schéma, ať jsou tlačítka velká). */
  /** Energie, Zjednodušené schéma v náhledu editoru: jen ✎ Upravit schéma (#274, #275, #277). */
  private schemaTools(): TemplateResult | typeof nothing {
    // Vložené schéma (Rekuperace): tlačítko kreslí hostitelská karta nad sebou (koment 640).
    if (this.schemaOnly || !inEditorPreview(this) || this.hc.edit_lock === true || this.hc.view === "list" || (this.hc as { hide_tools?: boolean }).hide_tools === true) return nothing;
    return html`<div class="stools" @pointerdown=${(e: Event) => e.stopPropagation()}>
      ${
        this.imageMode()
          ? html`<button
              type="button"
              class="done"
              @click=${() => this.imgTool("edit")}
            >
              ✎ ${this.t("heat.img_edit")}
            </button>`
          : html`<button
              type="button"
              class="done"
              @click=${() => this.emitEdit({ kind: "fs" })}
            >
              ✎ ${this.t("heat.ed_fullscreen_edit")}
            </button>`
      }
    </div>`;
  }

  /** Otevře úpravy schématu (pro hostitelskou kartu, která má tlačítko nad sebou). */
  openSchemaEdit(): void {
    if (this.imageMode()) this.imgTool("edit");
    else this.emitEdit({ kind: "fs" });
  }

  /** Ruční spojení uzlů (Energie, „Spojit s uzlem“). */
  private extraLinks(): { a: string; b: string }[] {
    const l = (this.hc as { links?: unknown }).links;
    return Array.isArray(l) ? (l as { a: string; b: string }[]).filter((x) => x && typeof x.a === "string" && typeof x.b === "string") : [];
  }

  private allLinks(L: Layout): Link[] {
    return schemaLinks(L.geo, this.extraLinks());
  }

  /** Spojit s uzlem: první uzel je vybraný, čeká se na ťuknutí na druhý. */
  private linkFrom?: { part: string; node: string };

  private renderPipeTools(scale: number, W: number, H: number): TemplateResult | typeof nothing {
    if (this.addMode) {
      const d = this.pipeDraw;
      const j = d?.join;
      if (j) {
        const left = Math.max(
          8,
          Math.min((j.q[0] + this.liveOff[0]) * scale - 90, W * scale - 200),
        );
        const top = Math.max(8, (j.q[1] + this.liveOff[1]) * scale - 64);
        return html`<div class="pmenu" style="left:${left}px;top:${top}px">
          <button type="button" @click=${() => this.joinPipe()}>
            ⤳ ${this.t("heat.add_join")}
          </button>
          <button
            type="button"
            @click=${() => ((this.pipeDraw = { ...d!, join: undefined }), this.requestUpdate())}
          >
            ${this.t("confirm.cancel")}
          </button>
        </div>`;
      }
      return nothing;
    }
    const lf = this.linkFrom;
    if (lf)
      return html`<div class="pmenu psbar">
        <span>${this.t("heat.node_link_hint")}</span>
        <button type="button" @click=${() => ((this.linkFrom = undefined), this.requestUpdate())}>${this.t("confirm.cancel")}</button>
      </div>`;
    const nm = this.nodeMenu;
    if (nm) {
      const left = Math.max(8, Math.min(nm.x * scale - 90, W * scale - 200));
      const top = Math.max(8, nm.y * scale - 64);
      const ref = `${nm.part}.${nm.node}`;
      const linked = this.extraLinks().some((x) => x.a === ref || x.b === ref);
      return html`<div class="pmenu" style="left:${left}px;top:${top}px">
        <button type="button" @click=${() => ((this.nodeMenu = undefined), (this.linkFrom = { part: nm.part, node: nm.node }), this.requestUpdate())}>⤳ ${this.t("heat.node_link")}</button>
        ${linked ? html`<button type="button" @click=${() => ((this.nodeMenu = undefined), this.emitEdit({ kind: "links", links: this.extraLinks().filter((x) => x.a !== ref && x.b !== ref) }), this.requestUpdate())}>⇠ ${this.t("heat.node_unlink")}</button>` : nothing}
        <button type="button" @click=${() => ((this.nodeMenu = undefined), this.emitEdit({ kind: "node_remove", part: nm.part, node: nm.node }), this.requestUpdate())}>✕ ${this.t("heat.node_remove")}</button>
        <button type="button" @click=${() => ((this.nodeMenu = undefined), this.requestUpdate())}>${this.t("confirm.cancel")}</button>
      </div>`;
    }
    const jm = this.joinMenu;
    if (jm) {
      const left = Math.max(8, Math.min(jm.x * scale - 90, W * scale - 200));
      const top = Math.max(8, jm.y * scale - 64);
      // Rozpojit: ostatní toky tohoto bodu dostanou zase automatickou trasu (svým pruhem).
      return html`<div class="pmenu" style="left:${left}px;top:${top}px">
        <button type="button" @click=${() => ((this.joinMenu = undefined), this.emitEdit({ kind: "paths", paths: Object.fromEntries(jm.links.slice(1).map((id) => [id, []])) }), this.requestUpdate())}>⇠ ${this.t("heat.join_split")}</button>
        <button type="button" @click=${() => ((this.joinMenu = undefined), this.requestUpdate())}>${this.t("confirm.cancel")}</button>
      </div>`;
    }
    const m = this.pipeMenu;
    if (m) {
      const left = Math.max(8, Math.min(m.x * scale - 90, W * scale - 200));
      const top = Math.max(8, m.y * scale - 64);
      return html`<div class="pmenu" style="left:${left}px;top:${top}px">
        <button type="button" @click=${() => this.chooseMove(m.id)}>↕ ${this.t("heat.pipe_move")}</button>
        <button type="button" @click=${() => this.startSplit(m.id, m)}>✂ ${this.t("heat.pipe_split")}</button>
      </div>`;
    }
    if (this.splitAt)
      return html`<div class="pmenu psbar ${this.splitAt.pt[1] > H / 2 ? "up" : ""}">
        <span>${this.t("heat.split_hint")}</span>
        <button type="button" @click=${() => this.cancelSplit()}>${this.t("confirm.cancel")}</button>
        <button type="button" class="ok" @click=${() => this.confirmSplit()}>${this.t("confirm.ok")}</button>
      </div>`;
    return nothing;
  }

  private chooseMove(id: string): void {
    this.selPipe = id;
    this.pipeMenu = undefined;
    this.requestUpdate();
    this.emitEdit({ kind: "select_pipe", link: id });
  }

  private cancelSplit(): void {
    this.splitAt = undefined;
    this.requestUpdate();
  }

  /** Táhnutí úchytu úseku: hned (myš i prst). Podržení nebo dvojklik úsek rozdělí. */
  private startSegDrag(e: PointerEvent, stage: HTMLElement, h: SVGElement): void {
    const id = h.dataset.l ?? "";
    const k = Number(h.dataset.k);
    const L = this.lastLayout;
    const base = L ? this.editArr(L, id) : undefined;
    if (!base || !Number.isFinite(k)) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* bez zachycení */
    }
    const toStage = (ev: { clientX: number; clientY: number }) => {
      const [x, y] = this.stageAt(stage, ev.clientX, ev.clientY);
      return { x, y };
    };
    const s0 = toStage(e);
    let moved = false;
    let split = false;
    this.touchLock = true;
    // Společný úsek (26. 11. 2026: z čerpadla má vést jen jedna trubka): úsek, po kterém vedou i
    // další potrubí stejného druhu, se táhne pro všechna naráz, takže zůstanou spojená.
    const horiz = base[k][1] === base[k + 1][1];
    const kind = L ? this.allLinks(L).find((l) => linkId(l) === id)?.kind : undefined;
    const others = L && kind ? this.allLinks(L).filter((l) => l.kind === kind && linkId(l) !== id).map((l) => ({ id: linkId(l), arr: this.editArr(L, linkId(l)) })) : [];
    const span = (a: [number, number], b: [number, number]) => (horiz ? [Math.min(a[0], b[0]), Math.max(a[0], b[0])] : [Math.min(a[1], b[1]), Math.max(a[1], b[1])]);
    const coord = (a: [number, number]) => (horiz ? a[1] : a[0]);
    const [lo, hi] = span(base[k], base[k + 1]);
    const parallel = (a: [number, number], b: [number, number]) => (horiz ? a[1] === b[1] && a[0] !== b[0] : a[0] === b[0] && a[1] !== b[1]);
    const followers: { id: string; base: [number, number][]; k: number }[] = [];
    const magnets: { c: number; lo: number; hi: number }[] = [];
    for (const o of others) {
      if (!o.arr) continue;
      let best = -1;
      let bestLen = 0;
      for (let j = 0; j < o.arr.length - 1; j++) {
        const a = o.arr[j];
        const b = o.arr[j + 1];
        if (!parallel(a, b)) continue;
        const [l2, h2] = span(a, b);
        const ov = Math.min(hi, h2) - Math.max(lo, l2);
        if (j >= 1 && j <= o.arr.length - 3 && coord(a) === coord(base[k]) && ov > bestLen) {
          best = j;
          bestLen = ov;
        }
        magnets.push({ c: coord(a), lo: l2, hi: h2 });
      }
      if (best >= 0) followers.push({ id: o.id, base: o.arr, k: best });
    }
    // Přicvaknutí: úsek puštěný do 15 px od souběžného potrubí stejného druhu se s ním spojí (připomínka 54).
    const pull = (q: { x: number; y: number }) => {
      const v = horiz ? q.y : q.x;
      let snapTo: number | undefined;
      for (const m of magnets) {
        if (m.c === coord(base[k]) || Math.min(hi, m.hi) - Math.max(lo, m.lo) < -30) continue;
        if (Math.abs(m.c - v) <= 15 && (snapTo === undefined || Math.abs(m.c - v) < Math.abs(snapTo - v))) snapTo = m.c;
      }
      return snapTo === undefined ? q : horiz ? { x: q.x, y: snapTo } : { x: snapTo, y: q.y };
    };
    const doSplit = () => {
      split = true;
      try {
        haptic("light");
      } catch {
        /* bez vibrace */
      }
      this.emitEdit({ kind: "path", link: id, path: this.interior(this.splitArr(base, k), true) });
    };
    // Podržení 0,5 s bez pohybu = nabídka Posunout / Rozdělit (26. 11.); myší dvojklik rozdělí v půlce.
    const timer = window.setTimeout(() => {
      if (moved) return;
      split = true;
      this.touchLock = false;
      this.openPipeMenu(id, s0);
    }, 500);
    const place = (qq: [number, number]) => {
      const q = { x: qq[0], y: qq[1] };
      const p = pull(q);
      const exact = p !== q;
      const own = this.movedArr(base, k, p, exact);
      const v: { x: number; y: number } = { x: own[k + (k <= 1 ? 1 : 0)][0], y: own[k + (k <= 1 ? 1 : 0)][1] };
      const more: Record<string, [number, number][]> = {};
      for (const f of followers) more[f.id] = this.movedArr(f.base, f.k, v, true);
      this.drag = { kind: "path", link: id, pts: own, more, W: L?.W, H: L?.H };
      this.redraw();
    };
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) return;
      if (split) return;
      moved = true;
      window.clearTimeout(timer);
      ev.preventDefault();
      this.edgeTrack(stage, ev.clientX, ev.clientY, place);
    };
    const up = (ev: PointerEvent) => {
      window.clearTimeout(timer);
      this.edgeStop();
      this.touchLock = false;
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      // Přerušené tažení (prohlížeč převzal dotyk): nic se neuloží ani neposkočí (připomínka 55).
      if (ev.type === "pointercancel") {
        this.drag = undefined;
        this.requestUpdate();
        return;
      }
      const drag = this.drag;
      window.setTimeout(() => {
        if (this.drag === drag) {
          this.drag = undefined;
          this.requestUpdate();
        }
      }, 400);
      if (split) return;
      if (moved && drag?.kind === "path") {
        const paths: Record<string, [number, number][]> = { [id]: this.interior(drag.pts) };
        for (const [oid, pts] of Object.entries(drag.more ?? {})) paths[oid] = this.interior(pts);
        this.emitEdit({ kind: "paths", paths });
        return;
      }
      const key = `${id}:${k}`;
      const now = Date.now();
      if (this.lastTap && this.lastTap.key === key && now - this.lastTap.at < 400) {
        this.lastTap = undefined;
        doSplit();
      } else this.lastTap = { key, at: now };
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  }

  /** Spojovací body (j1): bílé kolečko s akcentem, stálá velikost na obrazovce. */
  private renderJoins(L: Layout): unknown {
    if (this.drag) return nothing;
    this.joins = joinPoints(this.routes(L));
    const s = 1 / (this.stageScale || 1);
    return this.joins.map((j) => svg`<g><circle class="pjoin" data-x=${j.x} data-y=${j.y} cx=${j.x} cy=${j.y} r=${14 * s}></circle><circle class="pjoin-look" cx=${j.x} cy=${j.y} r=${6 * s} stroke-width=${2 * s}></circle></g>`);
  }

  /** Nápověda k Přidat › Uzel / Potrubí nad schématem (nezakrývá ho, koment 505). */
  private addBar(): TemplateResult | typeof nothing {
    if (!this.addMode) return nothing;
    const d = this.pipeDraw;
    const hint =
      this.addMode === "node"
        ? "heat.add_node_hint"
        : d
          ? "heat.add_pipe_hint2"
          : "heat.add_pipe_hint1";
    return html`<div
      class="paddbar"
      role="status"
      @pointerdown=${(e: Event) => e.stopPropagation()}
    >
      <span>${this.t(hint)}</span>
      ${d?.pts.length ? html`<button type="button" @click=${() => ((this.pipeDraw = { ...d, pts: d.pts.slice(0, -1) }), this.requestUpdate())}>↶ ${this.t("heat.img_step_back")}</button>` : nothing}
      <button type="button" @click=${() => this.setAddMode(undefined)}>
        ${this.t("confirm.cancel")}
      </button>
    </div>`;
  }

  /** Kreslené potrubí (koment 505): z uzlu přes body k ukazateli. */
  private renderPipeDraft(L: Layout): unknown {
    const d = this.pipeDraw;
    if (!d) return nothing;
    const dot = d.a.lastIndexOf(".");
    const g = L.geo.find((x) => x.id === d.a.slice(0, dot));
    const a = g && nodePoint(g, d.a.slice(dot + 1));
    if (!a) return nothing;
    const s = 1 / (this.stageScale || 1);
    const pts: [number, number][] = [
      [a.x, a.y],
      ...d.pts,
      ...(d.join ? [d.join.q] : d.at ? [d.at] : []),
    ];
    return svg`<polyline class="pdraft" points=${pts.map((q) => q.join(",")).join(" ")} stroke-width=${4 * s} stroke-dasharray=${`${8 * s} ${6 * s}`}></polyline>
      ${pts.slice(1).map((q) => svg`<circle class="pdraft-pt" cx=${q[0]} cy=${q[1]} r=${4 * s}></circle>`)}`;
  }

  private renderNodes(L: Layout): TemplateResult | typeof nothing {
    if (!this.editing()) return nothing;
    return html`<svg class="nodes" viewBox="0 0 ${L.W} ${L.H}" width=${L.W} height=${L.H}>
      ${(() => {
        // Uzel jde chytit prstem hned (připomínka 77). Viditelné kolečko malé (připomínka 79: 8 px obrazovky),
        // dotyková plocha až 36 px, ale nejvýš do půlky vzdálenosti k nejbližšímu uzlu, ať se dva sousední
        // nepřekrývají. Každý uzel dlaždice má svou barvu (připomínka 90), stejnou jako v editoru.
        const s = 1 / (this.stageScale || 1);
        const all = L.geo.flatMap((g) => g.nodes.map((n, j) => ({ g, n, j, q: nodePoint(g, n.id)! })));
        return all.map(({ g, n, j, q }) => {
          const near = Math.min(...all.filter((o) => o.q !== q).map((o) => Math.hypot(o.q.x - q.x, o.q.y - q.y)), Infinity);
          const hit = Math.max(6 * s, Math.min(18 * s, near / 2));
          const on = this.selNode?.part === g.id && this.selNode.node === n.id;
          return svg`<g class="pnode-g ${on ? "sel" : ""}" data-part=${g.id} data-node=${n.id} data-x=${q.x} data-y=${q.y}>
            <circle class="pnode-hit" cx=${q.x} cy=${q.y} r=${hit}></circle>
            <circle class="pnode" cx=${q.x} cy=${q.y} r=${4 * s} stroke=${nodeColor(n, j)} stroke-width=${1.5 * s}><title>${n.name ?? nodeName((k, v) => this.t(k, v), n.id)}</title></circle>
          </g>`;
        });
      })()}
      ${this.renderGuide(L)} ${this.renderPipeDraft(L)} ${this.renderJoins(L)} ${this.renderHandles(L)}
      ${this.renderSplitPoint(L)}
    </svg>`;
  }

  // ---------- podoby bez schématu ----------

  private mainPart(): HeatPartConfig | undefined {
    const ps = this.parts();
    return ps.find((p) => p.type === "house") ?? ps.find((p) => p.type === "source") ?? ps[0];
  }

  private summary(): string {
    const { flows } = this.flowState();
    const ps = this.parts();
    const what = ps.filter((p) => (p.type === "house" || p.type === "dhw" || p.type === "buffer") && this.running(p)).map((p) => this.partName(p));
    return flows ? what.join(" + ") : this.t(ps.some((p) => (p.type === "source" || p.type === "booster") && this.running(p)) ? "heat.no_demand" : "heat.idle");
  }

  /** Řádky v pořadí a bez skrytých (připomínka 162). */
  private listParts(): HeatPartConfig[] {
    const ps = this.parts();
    const saved = Array.isArray(this.hc.list_order) ? this.hc.list_order : [];
    const hide = Array.isArray(this.hc.list_hide) ? this.hc.list_hide : [];
    const first = saved.map((id) => ps.find((p) => p.id === id)).filter((p): p is HeatPartConfig => !!p);
    return [...first, ...ps.filter((p) => !first.includes(p))].filter((p) => !hide.includes(p.id));
  }

  private renderList(): TemplateResult {
    const ic = Math.min(64, Math.max(16, Number(this.hc.list_icon_size) || 30));
    return html`<div class="hlist" style=${ic === 30 ? "" : `--_li:${ic + 14}px`}>
      ${this.listParts().map((p) => {
        const run = this.running(p);
        const rw = p.row ?? {};
        const pic = rw.icon ? Math.min(64, Math.max(16, rw.icon)) : ic;
        const fs = (v: number | undefined) => (v ? `font-size:${Math.min(48, Math.max(8, v))}px` : "");
        const name = this.partName(p);
        const pr = this.partGestures(p);
        const step = this.activeStep(p);
        return html`<div class="hrow ${run ? "run" : ""}" data-part=${p.id}>
          <div class="hrow-main" role="button" tabindex="0" @pointerdown=${pr.down} @pointermove=${pr.move} @pointerup=${pr.up} @pointercancel=${pr.up} @click=${pr.click} @contextmenu=${pr.contextmenu} @keydown=${pr.keydown}>
            <span class="htile" style=${pic === ic ? "" : `--_li:${pic + 14}px`}>${this.renderIcon(p, run, pic)}</span>
            <span class="hrow-t"><b style=${fs(rw.name)}>${name}</b>${rw.graph && p.value?.entity ? this.rowGraph(p) : nothing}${(p.lines ?? []).slice(0, 1).map((l) => html`<span class="hl" style=${fs(rw.line)}>${this.lineView(l)}</span>`)}${this.copShown(p) ? this.copPill(p) : nothing}</span>
            ${p.type === "dhw" && p.boost?.entity ? this.boostBtn(p, true) : nothing}
            ${p.value?.entity || this.needsValue(p) ? html`<span class="hrow-v" style=${fs(rw.value)}>${this.isToday() ? this.valText(p) : this.fieldText(p.value)}</span>` : nothing}
          </div>
          ${step && step.control === "slider"
            ? this.rowSlider(step)
            : step
            ? html`<div class="pstep" @click=${(e: Event) => e.stopPropagation()}>
                ${renderStepper({ small: true, onMinus: () => void this.stepBy(step, -1), onPlus: () => void this.stepBy(step, 1), minusLabel: this.t("thermo.minus"), plusLabel: this.t("thermo.plus"), value: this.fieldText({ entity: step.entity }) })}
              </div>`
            : nothing}
          ${p.switch?.entity ? this.renderSwitch(p.switch.entity, name, confirmOf(p.switch)) : nothing}
        </div>`;
      })}
    </div>`;
  }

  /**
   * Zjednodušená (Z1 souhrn a štítky, Z2 dlaždice, Z3 tok tepla) a Minimalistická podoba (M1 pilulka,
   * M2 kruh, M3 řada hodnot; 26. 11. 2026).
   */
  private renderCompact(minimal: boolean): TemplateResult {
    const c = this.hc;
    const run = this.flowState().flows;
    const rule = this.ruleLook("card");
    // Energie: Tok energie odebraný (30. 11., návrh 16) – starší nastavení ukáže Dlaždice.
    const style = minimal ? (c.minimal_style ?? "pill") : this.energy() && c.compact_style === "flow" ? "tiles" : (c.compact_style ?? "summary");
    const body = minimal
      ? style === "ring" ? this.renderRing() : style === "temps" ? this.renderTemps() : this.renderPill()
      : style === "tiles" ? this.renderZTiles() : style === "flow" ? this.renderZFlow() : this.renderZSummary();
    return html`<div class="card heat ${minimal ? `hmin ms-${c.minimal_size ?? "m"}` : "hcompact"} ${this.energy() ? "energy" : ""} v-${style} ${run ? "on" : "off"} ${rule.cls}" part="card" style=${(rule.style ?? "") + this.selBgStyle()}>
      ${minimal ? this.renderStatus(true, "top") : nothing}
      ${body}
      ${!minimal && c.battery_bar && this.energy() ? this.batteryBars() : nothing}
      ${!minimal && c.modes_compact ? this.renderModeGroups() : nothing}
      ${!minimal && c.status_pos === "bottom" ? this.renderStatus(false, "bottom") : nothing}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  /** Zjednodušená Energie: proužek nabití baterie se značkou rezervy (návrh 45 bod 7). */
  private batteryBars(): unknown {
    const mark = this.batteryReserve();
    return this.parts()
      .filter((x) => x.type === "battery" && x.value?.entity)
      .map((x) => {
        const v = Number(this.hass?.states?.[x.value!.entity!]?.state);
        if (!Number.isFinite(v)) return nothing;
        const text = `${Math.round(v)} %${mark !== undefined ? ` · ${this.t("energy.reserve", { n: String(Math.round(mark)) })}` : ""}`;
        return html`<div class="bat-bar" part="battery-bar">${renderProgressBar({ label: x.name || this.t("energy.battery"), text, pct: v, marker: mark, low: mark !== undefined && v <= mark })}</div>`;
      });
  }

  /** Gesta jako atributy jednoho prvku (role tlačítka). */
  private gest(pr: ReturnType<typeof press>) {
    return { down: pr.down, move: pr.move, up: pr.up, click: pr.click, ctx: pr.contextmenu, key: pr.keydown };
  }

  private outdoorText(): string {
    const c = this.hc;
    return c.outdoor_entity ? this.fieldText({ entity: c.outdoor_entity }) : "";
  }

  /** Z1: hlavní řádek se souhrnem, štítky částí s hodnotou (svítí, kam se topí) a tlačítka. */
  private renderZSummary(): TemplateResult {
    const c = this.hc;
    const main = this.srcPart();
    const run = this.flowState().flows;
    const g = this.gest(main ? this.partGestures(main) : press(() => this.openSchema(), undefined));
    const val = main?.value?.entity ? this.fieldText(main.value) : "";
    const out = this.outdoorText();
    return html`<div class="hc-row" role="button" tabindex="0" @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${g.click} @contextmenu=${g.ctx} @keydown=${g.key}>
        ${this.tokenValue("icon-visible") === "off" ? nothing : html`<span class="htile big">${main ? this.renderIcon(main, run, 36) : nothing}</span>`}
        <span class="hrow-t"><b class="title" part="title">${c.name ?? this.defaultName()}</b><span class="pline ${run ? "live" : ""}">${c.subtitle ?? this.summaryPhrase()}${val ? ` · ${val}` : ""}${this.summaryCop()}</span></span>
        ${out ? html`<span class="hrow-v" title=${this.t("heat.outdoor")}>${out}</span>` : nothing}
      </div>
      ${c.status_pos === "bottom" ? nothing : this.renderStatus(false, "top")}
      ${this.zChips()}
      ${this.renderButtons()}`;
  }

  /** Zdroj tepla s hodnotou (výkon) pro souhrn, pilulku a kruh; jinak hlavní část. */
  private srcPart(): HeatPartConfig | undefined {
    const ps = this.parts();
    return ps.find((p) => p.type === "source" && p.value?.entity) ?? ps.find((p) => p.type === "source") ?? this.mainPart();
  }

  /** Schéma energie (karta Energie): části FVE, střídač, síť, baterie, dům, spotřebiče. */
  protected energy(): boolean {
    return this.parts().some((p) => ENERGY_PARTS.includes(p.type));
  }

  /** Název, když ho uživatel nevyplnil: Topení, nebo Energie. */
  protected defaultName(): string {
    return this.t(this.energy() ? "energy.name" : "heat.name");
  }

  /** Výkon ve W jako text (1,2 kW / 850 W). */
  /** Výkon s volbou jednotky (Auto / W / kW) a desetinných míst (ze Senzoru). */
  protected fmtPowerAs(w: number, unit: "auto" | "W" | "kW" | undefined, decimals: number | undefined): string {
    const a = Math.abs(w);
    const lang = this.uiLang();
    const d = Number.isFinite(decimals) ? Math.min(3, Math.max(0, Number(decimals))) : undefined;
    const kw = unit === "kW" || ((unit ?? "auto") === "auto" && a >= 1000);
    if (!kw) return `${fmtDecimals(d ? a : Math.round(a), lang, d ?? 0, true)} W`;
    return `${fmtDecimals(a / 1000, lang, d ?? 1, true)} kW`;
  }

  protected fmtPower(w: number): string {
    const a = Math.abs(w);
    const lang = this.uiLang();
    return a >= 1000 ? `${fmtDecimals(a / 1000, lang, 1, true)} kW` : `${Math.round(a)} W`;
  }

  /** Souhrn energie: „Výroba 5,4 kW · přetok 1,2 kW“, v noci „Odběr 0,9 kW · baterie vybíjí 1,6 kW“. */
  protected energyPhrase(): string {
    const ps = this.parts();
    if (this.isToday()) {
      const of = (t: PartType, dir: 1 | -1) => ps.filter((p) => p.type === t).reduce((a, p) => a + (this.partEnergy(p, dir) ?? 0), 0);
      const out: string[] = [];
      const pv = of("pv", 1);
      if (pv > 0) out.push(this.t("heat.energy_ph_pv", { v: this.fmtEnergy(pv) }));
      const imp = of("grid", 1);
      const exp = of("grid", -1);
      if (imp > 0) out.push(this.t("heat.energy_ph_import", { v: this.fmtEnergy(imp) }));
      if (exp > 0) out.push(this.t("heat.energy_ph_export", { v: this.fmtEnergy(exp) }));
      return `${this.t("heat.today_day")}: ${out.length ? out.join(" · ") : "—"}`;
    }
    const th = this.powerThreshold();
    const sum = (t: PartType) => ps.filter((p) => p.type === t).reduce((a, p) => a + (this.partPower(p) ?? 0), 0);
    const out: string[] = [];
    const pv = sum("pv");
    const grid = sum("grid");
    const bat = sum("battery");
    if (pv > th) out.push(this.t("heat.energy_ph_pv", { v: this.fmtPower(pv) }));
    if (grid > th) out.push(this.t("heat.energy_ph_import", { v: this.fmtPower(grid) }));
    else if (grid < -th) out.push(this.t("heat.energy_ph_export", { v: this.fmtPower(grid) }));
    if (bat > th) out.push(this.t("heat.energy_ph_charge", { v: this.fmtPower(bat) }));
    else if (bat < -th) out.push(this.t("heat.energy_ph_discharge", { v: this.fmtPower(bat) }));
    return out.length ? out.join(" · ") : this.t("heat.energy_idle");
  }

  /** „Topí do TUV a domu“ / „Bez požadavku“. */
  private summaryPhrase(): string {
    if (this.energy()) return this.energyPhrase();
    const s = this.summary();
    if (!this.flowState().flows) return s;
    // Topí se a okno je otevřené (návrh 35, bod 1).
    const win = openWindows(this.hass, this.hc).length ? ` · ${this.t("window.open_short")}` : "";
    return this.t("heat.heats_to", { what: s }) + win;
  }

  /** Štítky Z1: vybrané části s hodnotou, běžící oranžově (pořadí a výběr jako Štítky stavu). */
  private zChips(): TemplateResult {
    const ps = this.parts();
    const hide = Array.isArray(this.hc.tag_hide) ? this.hc.tag_hide : [];
    const chips: TemplateResult[] = [];
    for (const id of tagOrder(ps, this.hc.tag_items)) {
      if (hide.includes(id)) continue;
      if (id === "cooling") {
        if (this.isRun(this.hc.cooling)) chips.push(html`<span class="htag cold">${this.hc.tag_plain ? nothing : html`<vi-icon .icon=${"mdi:snowflake"}></vi-icon>`}${this.t("heat.cooling")}</span>`);
        continue;
      }
      const p = ps.find((q) => q.id === id);
      if (!p) continue;
      const run = this.running(p);
      const val = p.value?.entity ? ` ${this.fieldText(p.value)}` : "";
      // Energie: štítky bez oranžové „topí“ (barvu nese ikona), Topení beze změny.
      chips.push(html`<span class="htag ${run && !ENERGY_PARTS.includes(p.type) ? (p.type === "circulation" ? "vio" : "hot") : ""}">${this.hc.tag_plain ? nothing : html`<vi-icon .icon=${p.icon || ICON_OF[p.type]} ?on=${run} still></vi-icon>`}${this.partName(p)}${val}</span>`);
    }
    return chips.length ? html`<div class="htags ${this.hc.tag_layout === "fill" ? "fill" : ""}" part="tags">${chips}</div>` : html``;
  }

  /** Záhlaví Z2 a Z3: název, souhrn a venkovní teplota. */
  private zHead(line?: string): TemplateResult {
    const c = this.hc;
    const out = this.outdoorText();
    return html`<div class="zhead">
      <span class="hrow-t"><b class="title" part="title">${c.name ?? this.defaultName()}</b><span class="pline ${this.flowState().flows ? "live" : ""}">${c.subtitle ?? line ?? this.summaryPhrase()}${this.summaryCop()}</span></span>
      ${out ? html`<span class="zout"><vi-icon .icon=${"vi:outdoor-temp"} on></vi-icon>${out}</span>` : nothing}
    </div>${this.hc.status_pos === "bottom" ? nothing : this.renderStatus(false, "top")}`;
  }

  /** Části dlaždic Z2: uložené pořadí, pak ostatní; skryté pryč (výchozí bez ventilů a cirkulace). */
  zOrder(): string[] {
    const ids = this.parts().filter((p) => p.type !== "valve").map((p) => p.id);
    const saved = Array.isArray(this.hc.compact_order) ? this.hc.compact_order.filter((id) => ids.includes(id)) : [];
    return [...saved, ...ids.filter((id) => !saved.includes(id))];
  }

  zHidden(): string[] {
    if (Array.isArray(this.hc.compact_hide)) return this.hc.compact_hide;
    return this.parts().filter((p) => p.type === "circulation").map((p) => p.id);
  }

  /** Z2: stejné dlaždice jako ve schématu, bez potrubí, v jedné řadě. */
  private renderZTiles(): TemplateResult {
    const hide = this.zHidden();
    const ps = this.zOrder().filter((id) => !hide.includes(id)).map((id) => this.parts().find((p) => p.id === id)!).filter(Boolean);
    return html`${this.zHead()}
      <div class="ztiles">
        ${ps.map((p) => {
          const run = this.running(p);
          const g = this.gest(this.partGestures(p));
          const rule = this.ruleLook(p.id);
          return html`<div class="ztile ${run ? "run" : ""} ${rule.cls}" style=${rule.style} data-part=${p.id} role="button" tabindex="0" aria-label=${this.partName(p)}
            @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${g.click} @contextmenu=${g.ctx} @keydown=${g.key}>
            ${this.renderIcon(p, run, 34)}<b>${p.value?.entity ? this.fieldText(p.value) : run ? this.t("heat.on") : "—"}</b><i class="pname">${this.partName(p)}</i>
          </div>`;
        })}
      </div>
      ${this.renderButtons()}`;
  }

  /** Zařízení Toku tepla: vlastní seznam, jinak části schématu (zdroje, pak spotřebiče). */
  flowDevices(): FlowDevice[] {
    const own = Array.isArray(this.hc.flow) ? this.hc.flow.filter((d) => d && typeof d === "object") : [];
    if (own.length) return own;
    const rank = (t: string) => ["source", "booster", "dhw", "buffer", "house"].indexOf(t);
    return this.parts().filter((p) => rank(p.type) >= 0).sort((a, b) => rank(a.type) - rank(b.type)).map((p) => ({ part: p.id }));
  }

  private devPart(d: FlowDevice): HeatPartConfig | undefined {
    return d.part ? this.parts().find((p) => p.id === d.part) : undefined;
  }

  devRun(d: FlowDevice): boolean {
    if (d.run?.entity) return this.isRun(d.run);
    const p = this.devPart(d);
    return p ? this.running(p) : false;
  }

  devName(d: FlowDevice): string {
    const p = this.devPart(d);
    return d.name ?? (p ? this.partName(p) : "");
  }

  /** Řádky zařízení (nejvýš 3); bez vlastních řádků hodnota části. */
  private devRows(d: FlowDevice): FlowRow[] {
    if (Array.isArray(d.rows)) return d.rows.filter(Boolean).slice(0, 3);
    const p = this.devPart(d);
    return p?.value?.entity ? [{ entity: p.value.entity, unit: p.value.unit, decimals: p.value.decimals, show: "value" }] : [];
  }

  private flowRow(r: FlowRow): TemplateResult {
    const show = r.show ?? (r.entity ? "icon_value" : r.text ? "text" : "icon");
    const icon = show === "icon_value" || show === "icon" ? r.icon : undefined;
    const text = show === "text" || !r.entity ? (r.text ?? "") : show === "icon" ? "" : this.fieldText({ entity: r.entity, unit: r.unit, decimals: r.decimals });
    return html`<span class="frow">${icon ? html`<vi-icon class="licon" .icon=${icon}></vi-icon>` : nothing}${text}</span>`;
  }

  /** Vodorovné potrubí mezi zařízeními: animace, rychlost, tloušťka a barva jako ve schématu. */
  private flowPipe(active: boolean, len = 52): TemplateResult {
    const anim = this.hc.pipes?.animation ?? (this.energy() ? "arrows" : "dash");
    const arrows = anim === "arrows" || anim === "dash_arrows" || anim === "solid_arrows";
    const line = anim === "dash_arrows" ? "dash" : anim === "solid_arrows" ? "none" : anim;
    const speed = Math.min(4, Math.max(0.25, Number(this.hc.pipes?.speed) || 1)) * this.flowSpeedK();
    const sw = Math.max(2, Number(this.hc.pipes?.width) || 6);
    const col = this.pipeColor("s");
    const L = Math.max(8, len);
    const d = `M0 12 L${L} 12`;
    const flow = active && anim !== "none";
    return html`<svg class="fpipe" viewBox="0 0 ${L} 24" width=${L} height="24" aria-hidden="true" style="--_pd:${stepPd(1 / speed)};width:${L}px">
      ${svg`<path class="pbase" d=${d} stroke=${col} stroke-width=${sw} opacity=${active ? 0.3 : 0.15}></path>`}
      ${flow && line === "cable" ? cablePaths(d, col, sw, "") : flow && line !== "arrows" ? (line === "none" ? svg`<path class="pbase" d=${d} stroke=${col} stroke-width=${sw} opacity="0.9"></path>` : svg`<path class="pflow a-${line}" d=${d} stroke=${col} stroke-width=${line === "dots" ? sw + 1 : sw}></path>`) : nothing}
      ${flow && arrows ? pipeArrows(d, anim === "arrows" ? col : "var(--vi-color-text, #fff)", sw, false, speed, reducedMotion()) : nothing}
    </svg>`;
  }

  /** Z3: v jedné řadě jen zařízení, která právě běží (v nastaveném pořadí), mezi nimi potrubí. */
  private renderZFlow(): TemplateResult {
    const c = this.hc;
    const all = this.flowDevices();
    const on = all.filter((d) => this.devRun(d));
    // Jen zařízení, která právě běží (připomínka 181); když nic neběží, řada je prázdná.
    const show = on;
    const season = c.season_entity ? (this.isOn(c.season_entity) !== (c.season_on === "winter") ? c.season_texts?.on ?? this.t("heat.summer") : c.season_texts?.off ?? this.t("heat.winter")) : "";
    // Potrubí stejně dlouhé a těsně u viditelné kresby ikon (připomínka 172): ikona bez prázdného
    // okraje, popisky přesahují do stran (krajní dovnitř karty); délka podle šířky řady.
    const m = show.map((d) => this.devMetrics(d));
    const n = show.length;
    const need = Math.max(14, ...m.slice(1).map((x, i) => m[i].over + x.over + 10));
    const pad = n ? [Math.round(m[0].over), Math.round(m[n - 1].over)] : [0, 0];
    const free = this.flowWidth ? this.flowWidth - m.reduce((a, x) => a + x.w, 0) - pad[0] - pad[1] - 16 * (n - 1) : 0;
    const len = n > 1 ? Math.round(Math.max(need, Math.min(160, free ? free / (n - 1) : 52))) : 0;
    return html`${this.zHead(on.length ? this.summaryPhrase() : [this.t("heat.idle"), season].filter(Boolean).join(" · "))}
      <div class="zflow ${on.length ? "" : "idle"}" style=${`padding:0 ${pad[1]}px 0 ${pad[0]}px`}>
        ${show.map((d, i) => html`${i ? this.flowPipe(on.length > 0, len) : nothing}${this.flowDev(d, all.indexOf(d), m[i])}`)}
      </div>
      ${this.renderButtons()}`;
  }

  /** Šířka viditelné kresby ikony zařízení, její posun a jak daleko přesahuje popisek do stran. */
  private devMetrics(d: FlowDevice): { w: number; l: number; r: number; over: number } {
    const p = this.devPart(d);
    const icon = d.icon || p?.icon || (p ? ICON_OF[p.type] : "mdi:radiator");
    const [, , l, r] = /^(\/|https?:)/.test(icon) ? [0, 0, 0, 0] : ICON_TRIM.get(icon) ?? [0, 0, 0.08, 0.08];
    const w = Math.max(20, Math.round(40 * (1 - l - r)));
    const rowLen = (x: FlowRow) => (x.text ?? (x.entity ? this.fieldText({ entity: x.entity, unit: x.unit, decimals: x.decimals }) : "")).length * 6.2 + (x.icon ? 18 : 0);
    const label = Math.max(textPx(this.devName(d), 12) + 4, ...this.devRows(d).map(rowLen));
    return { w, l: Math.round(40 * l), r: Math.round(40 * r), over: Math.max(0, (label - w) / 2) };
  }

  private flowDev(d: FlowDevice, k: number, mt?: { w: number; l: number; r: number }): TemplateResult {
    const run = this.devRun(d);
    const p = this.devPart(d);
    const name = this.devName(d);
    const ent = d.run?.entity ?? p?.value?.entity ?? runEntity(p?.run);
    const own = d.tap_action || d.hold_action;
    const pr = p && !own
      ? this.partGestures(p)
      : press(d.tap_action ? (d.tap_action.action === "none" ? undefined : () => this.runAction(d.tap_action!, ent, name)) : ent ? () => this.moreInfoOf(ent) : undefined, d.hold_action && d.hold_action.action !== "none" ? () => this.runAction(d.hold_action!, ent, name) : undefined);
    const g = this.gest(pr);
    const rule = this.ruleLook(`dev${k}`);
    const icon = p ? this.renderIcon({ ...p, icon: d.icon || p.icon }, run, 40) : html`<vi-icon class="picon" .icon=${d.icon || "mdi:radiator"} ?on=${run} style="--vi-icon-size:40px"></vi-icon>`;
    return html`<div class="fdev ${run ? "run" : ""} ${rule.cls}" style=${`${mt ? `width:${mt.w}px;` : ""}${rule.style ?? ""}`} role="button" tabindex="0" aria-label=${name}
      @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${g.click} @contextmenu=${g.ctx} @keydown=${g.key}>
      <span class="fico"><span class="fic" style=${mt ? `margin-left:${-mt.l}px;margin-right:${-mt.r}px` : ""}>${icon}</span></span>
      <i class="pname">${name}</i>
      ${this.devRows(d).map((r) => this.flowRow(r))}
    </div>`;
  }

  /** Celé schéma v okně (výchozí ťuknutí Minimalistické podoby). */
  openSchema(): void {
    const c = this.hc;
    const cfg: Record<string, unknown> = { ...c, type: `custom:${this.localName}`, name: "" };
    delete cfg.view;
    openPopup({ id: "vi-heat-schema", title: c.name ?? this.defaultName(), cards: [cfg], hass: this.hass, history: true });
  }

  /** Gesta hodnoty: vlastní akce, jinak přepnutí s potvrzením (vypínače), jinak podrobnosti; podržení = schéma. */
  private miniPress(m: MiniItem | undefined, fallback?: HeatPartConfig) {
    if (!m?.entity) return fallback ? press(() => this.openSchema(), () => this.moreInfoOf(fallback.value?.entity ?? runEntity(fallback.run))) : press(() => this.openSchema(), undefined);
    const e = m.entity;
    const name = this.miniName(m);
    const tap = m.tap_action
      ? m.tap_action.action === "none" ? undefined : () => this.runAction(m.tap_action!, e, name)
      : TOGGLE_DOMAINS.includes(e.split(".")[0]) ? () => void this.toggleEntity(e, name, confirmOf(m)) : () => this.moreInfoOf(e);
    const hold = m.hold_action ? (m.hold_action.action === "none" ? undefined : () => this.runAction(m.hold_action!, e, name)) : () => this.openSchema();
    return press(tap, hold);
  }

  miniName(m: MiniItem): string {
    if (m.name) return m.name;
    const p = m.part ? this.parts().find((q) => q.id === m.part) : undefined;
    if (p) return this.partName(p);
    return String((m.entity && this.stateOf(m.entity)?.attributes?.friendly_name) ?? m.entity ?? "");
  }

  /** Číslo hodnoty (termostat: aktuální / cílová teplota; vypínač: 1 / 0). */
  private miniNum(m: MiniItem): number | undefined {
    const st = m.entity ? this.stateOf(m.entity) : undefined;
    if (!st) return undefined;
    const dom = m.entity!.split(".")[0];
    if (dom === "climate" || dom === "water_heater") {
      const v = m.attr === "target" ? st.attributes?.temperature : st.attributes?.current_temperature ?? st.attributes?.temperature;
      const n = Number(v);
      return v === undefined || v === null || !Number.isFinite(n) ? undefined : n;
    }
    if (st.state === "on" || st.state === "off") return st.state === "on" ? 1 : 0;
    const n = Number(st.state);
    return Number.isFinite(n) ? n : undefined;
  }

  miniText(m: MiniItem): string {
    const e = m.entity;
    const st = e ? this.stateOf(e) : undefined;
    if (!e || !st) return "—";
    const dom = e.split(".")[0];
    if (dom === "climate" || dom === "water_heater") {
      const n = this.miniNum(m);
      if (n === undefined) return this.fieldText({ entity: e });
      const dec = m.decimals ?? 1;
      const unit = m.unit ?? "°";
      return fmtDecimals(n, this.uiLang(), dec, true) + (unit === "°" || unit === "°C" ? "°" : unit ? ` ${unit}` : "");
    }
    if (ONOFF_DOMAINS.includes(dom) && (st.state === "on" || st.state === "off")) return st.state === "on" ? m.text_on ?? this.fieldText({ entity: e }) : m.text_off ?? this.fieldText({ entity: e });
    return this.fieldText({ entity: e, unit: m.unit, decimals: m.decimals });
  }

  /** Běží (tečka, svítící ikona): část, zapnuto, číslo > 0, termostat topí. */
  miniOn(m: MiniItem): boolean {
    const p = m.part ? this.parts().find((q) => q.id === m.part) : undefined;
    if (p) return this.running(p);
    const st = m.entity ? this.stateOf(m.entity) : undefined;
    if (!st) return false;
    const action = st.attributes?.hvac_action;
    if (typeof action === "string") return action === "heating" || action === "cooling";
    return this.isRun({ entity: m.entity });
  }

  private miniIcon(m: MiniItem, on: boolean, size: number): TemplateResult {
    const p = m.part ? this.parts().find((q) => q.id === m.part) : undefined;
    if (p && !m.icon) return this.renderIcon(p, on, size);
    const icon = m.icon || this.entityIcon(m.entity);
    return html`<vi-icon class="picon" .icon=${icon} ?on=${on} style="--vi-icon-size:${size}px"></vi-icon>`;
  }

  private entityIcon(e: string | undefined): string {
    const st = e ? this.stateOf(e) : undefined;
    const own = st?.attributes?.icon;
    if (typeof own === "string" && own) return own;
    const dom = e?.split(".")[0] ?? "";
    const unit = String(st?.attributes?.unit_of_measurement ?? "");
    if (unit === "°C" || unit === "°F" || dom === "climate") return "mdi:thermometer";
    if (unit === "%" ) return "mdi:gauge";
    if (dom === "water_heater") return "vi:water-heater";
    return dom === "switch" || dom === "input_boolean" ? "mdi:power" : dom === "binary_sensor" ? "mdi:checkbox-blank-circle-outline" : "mdi:information-outline";
  }

  /** Energie, pilulka (návrh 16, #264): pořadí částí pilulky (uložené, pak ostatní). */
  pillOrder(): string[] {
    const ids = this.parts().filter((p) => p.type !== "label").map((p) => p.id);
    const saved = Array.isArray(this.hc.pill_order) ? this.hc.pill_order.filter((id) => ids.includes(id)) : [];
    return [...saved, ...ids.filter((id) => !saved.includes(id))];
  }

  /** Text hodnoty části: hodnota, jinak výkon. */
  private partValText(p: HeatPartConfig): string {
    if (this.isToday() && p.type !== "battery" && p.type !== "inverter") return this.valText(p);
    if (p.value?.entity) return this.fieldText(p.value);
    const w = this.partPower(p);
    return w === undefined ? "—" : this.fmtPower(w);
  }

  /** Energie: všechny hodnoty v jedné pilulce po řádcích (2 / 3 / 4 v řádku podle šířky karty). */
  private renderEnergyPill(): TemplateResult {
    const hide = Array.isArray(this.hc.pill_hide) ? this.hc.pill_hide : [];
    const ps = this.pillOrder().filter((id) => !hide.includes(id)).map((id) => this.parts().find((p) => p.id === id)!).filter(Boolean);
    const names = this.hc.pill_names === true;
    const rule = this.ruleLook("mini");
    return html`<div class="epill ${names ? "names" : ""} ${rule.cls}" style=${rule.style}>
      ${ps.map((p) => {
        const run = this.running(p);
        const g = this.gest(this.partGestures(p));
        const name = this.partName(p);
        const val = this.partValText(p);
        return html`<div class="epv ${run ? "run" : ""}" role="button" tabindex="0" title=${name} aria-label=${`${name} ${val}`}
          @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${g.click} @contextmenu=${g.ctx} @keydown=${g.key}>
          ${this.renderIcon({ ...p, anim: "still" }, run, 20)}<span class="epv-t"><b>${val}</b>${names ? html`<i>${name}</i>` : nothing}</span>
        </div>`;
      })}
    </div>`;
  }

  /** Energie, kruh výroby FVE (návrh 16, #265): délka = výroba vůči výkonu elektrárny, barvy = kam teče. */
  private renderEnergyRing(): TemplateResult {
    const c = this.hc;
    const er = c.energy_ring ?? {};
    const ps = this.parts();
    const th = this.powerThreshold();
    const pvParts = ps.filter((p) => p.type === "pv");
    const pv = Math.max(0, pvParts.reduce((a, p) => a + (this.partPower(p) ?? 0), 0));
    const kwp = Number(er.kwp);
    const hasMax = Number.isFinite(kwp) && kwp > 0;
    const maxW = hasMax ? kwp * 1000 : Math.max(pv, Number((c as { energy?: { max_power?: number } }).energy?.max_power) || 5000);
    const R = 52;
    const L = 2 * Math.PI * R;
    const g = this.gest(this.miniPress(undefined, pvParts[0]));
    const rule = this.ruleLook("mini");
    const segs: { id: string; name: string; w: number; color: string }[] = [];
    let center: TemplateResult;
    let arcs: unknown[];
    let warn = !hasMax && inEditorPreview(this);
    if (er.mode === "value") {
      const m = c.mini?.entity ? c.mini : undefined;
      if (m) warn = false;
      const n = m ? this.miniNum(m) : pv;
      const lo = m?.min !== undefined && Number.isFinite(Number(m.min)) ? Number(m.min) : 0;
      const hi = m?.max !== undefined && Number.isFinite(Number(m.max)) ? Number(m.max) : m ? Number(this.stateOf(m.entity!)?.attributes?.max) || 100 : maxW;
      const f = n === undefined || hi <= lo ? 0 : Math.min(1, Math.max(0, (n - lo) / (hi - lo)));
      arcs = [svg`<circle class="rval" cx="60" cy="60" r=${R} style=${`stroke:${er.color || ENERGY_COLOR.pv}`} stroke-dasharray=${`${(f * L).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 60 60)"></circle>`];
      center = html`<i>${m ? this.miniName(m) : this.t("energy.ring_pv")}</i><b>${m ? this.miniText(m) : this.fmtPower(pv)}</b>`;
    } else {
      // Podíly: baterie nabíjí, síť = přetok, spotřebiče = jejich výkon, dům = zbytek výroby.
      const ids = Array.isArray(er.parts) ? er.parts.filter((id) => ps.some((p) => p.id === id)) : ps.filter((p) => p.type === "home" || p.type === "battery" || p.type === "grid").map((p) => p.id);
      let rest = pv;
      const share = new Map<string, number>();
      for (const id of ids) {
        const p = ps.find((q) => q.id === id)!;
        if (p.type === "home") continue;
        const w = this.partPower(p) ?? 0;
        const want = p.type === "battery" ? Math.max(0, w) : p.type === "grid" ? Math.max(0, -w) : p.type === "pv" ? 0 : Math.abs(w);
        const v = Math.min(rest, want);
        rest -= v;
        share.set(id, v);
      }
      for (const id of ids)
        if (ps.find((q) => q.id === id)!.type === "home") {
          share.set(id, rest);
          rest = 0;
        }
      for (const id of ids) {
        const p = ps.find((q) => q.id === id)!;
        segs.push({ id, name: this.partName(p), w: share.get(id) ?? 0, color: er.colors?.[id] || ENERGY_COLOR[p.type] || ENERGY_COLOR.load! });
      }
      if (rest > th) segs.push({ id: "_rest", name: this.t("energy.ring_rest"), w: rest, color: "var(--vi-color-text-muted, #8d9aa4)" });
      const f = Math.min(1, pv / maxW);
      const shown = segs.filter((x) => x.w > th);
      const gap = shown.length > 1 ? 2 : 0;
      let at = 0;
      arcs = pv > th
        ? shown.map((x) => {
            const len = Math.max(0, (x.w / pv) * f * L - gap);
            const a = svg`<circle class="rseg" cx="60" cy="60" r=${R} style=${`stroke:${x.color}`} stroke-dasharray=${`${len.toFixed(1)} ${L.toFixed(1)}`} stroke-dashoffset=${(-at).toFixed(1)} transform="rotate(-90 60 60)"></circle>`;
            at += len + gap;
            return a;
          })
        : [];
      const grid = ps.filter((p) => p.type === "grid").reduce((a, p) => a + (this.partPower(p) ?? 0), 0);
      center = pv > th
        ? html`<i>${this.t("energy.ring_pv")}</i><b>${this.fmtPower(pv)}</b>${hasMax ? html`<i>${this.t("energy.ring_of", { p: String(Math.round((pv / maxW) * 100)), k: kwp.toLocaleString(this.uiLang()) })}</i>` : nothing}`
        : html`<i>${this.t("energy.ring_idle")}</i>${grid > th ? html`<b>${this.fmtPower(grid)}</b><i>${this.t("energy.ring_import")}</i>` : nothing}`;
    }
    return html`<div class="mring ering ${pv > th ? "run" : ""} ${rule.cls}" style=${rule.style} role="button" tabindex="0" aria-label=${`${this.t("energy.ring_pv")} ${this.fmtPower(pv)}`}
      @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${g.click} @contextmenu=${g.ctx} @keydown=${g.key}>
      <div class="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">${svg`<circle class="rtrack" cx="60" cy="60" r=${R}></circle>`}${arcs}</svg>
        <span class="rin">${center}</span>
      </div>
      ${segs.length ? html`<div class="rleg">${segs.map((x) => html`<span><b class="rld" style=${`background:${x.color}`}></b>${x.name} ${this.fmtPower(x.w)}</span>`)}</div>` : nothing}
      ${warn ? html`<span class="rwarn">${this.t("energy.ring_need_kwp")}</span>` : nothing}
    </div>`;
  }

  /** M1: pilulka – co topí a kam (nebo zvolená entita), druhý řádek výkon a venku. */
  private renderPill(): TemplateResult {
    if (this.energy()) return this.renderEnergyPill();
    const c = this.hc;
    const m = c.mini?.entity ? c.mini : undefined;
    const main = this.srcPart();
    const run = m ? this.miniOn(m) : this.flowState().flows;
    const g = this.gest(this.miniPress(m, main));
    const rule = this.ruleLook("mini");
    const val = main?.value?.entity ? this.fieldText(main.value) : "";
    const out = this.outdoorText();
    const line1 = m ? this.miniName(m) : (c.subtitle ?? this.summaryPhrase());
    const line2 = m ? this.miniText(m) : [val, out ? `${this.t("heat.outdoor")} ${out}` : ""].filter(Boolean).join(" · ");
    return html`<div class="mpill ${run ? "run" : ""} ${rule.cls}" style=${rule.style} role="button" tabindex="0" aria-label=${line1}
      @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${g.click} @contextmenu=${g.ctx} @keydown=${g.key}>
      ${this.tokenValue("icon-visible") === "off" ? nothing : html`<span class="htile">${m ? this.miniIcon(m, run, 28) : main ? this.renderIcon(main, run, 28) : nothing}</span>`}
      <span class="hrow-t"><b class="title" part="title">${line1}</b>${line2 ? html`<span class="pline">${run ? html`<span class="ldot"></span>` : nothing}${line2}</span>` : nothing}</span>
    </div>`;
  }

  /** Ikony pod kruhem: zvolené části, jinak spotřebiče. */
  miniParts(): HeatPartConfig[] {
    const ids = Array.isArray(this.hc.mini_parts) ? this.hc.mini_parts : undefined;
    const ps = this.parts();
    if (ids) return ids.map((id) => ps.find((p) => p.id === id)).filter((p): p is HeatPartConfig => !!p);
    return ps.filter((p) => p.type === "dhw" || p.type === "buffer" || p.type === "house").slice(0, 4);
  }

  /** M2: kruh výkonu (nebo zvolené entity), uprostřed ikona a hodnota, dole ikony – svítí, kam se topí. */
  private renderRing(): TemplateResult {
    if (this.energy()) return this.renderEnergyRing();
    const c = this.hc;
    const main = this.srcPart();
    const m: MiniItem | undefined = c.mini?.entity ? c.mini : main?.value?.entity ? { entity: main.value.entity, unit: main.value.unit, decimals: main.value.decimals, part: main.id } : undefined;
    const st = m?.entity ? this.stateOf(m.entity) : undefined;
    const n = m ? this.miniNum(m) : undefined;
    const lo = Number.isFinite(Number(m?.min)) ? Number(m!.min) : 0;
    const hiAttr = Number(st?.attributes?.max);
    const hi = Number.isFinite(Number(m?.max)) && m?.max !== undefined ? Number(m.max) : Number.isFinite(hiAttr) ? hiAttr : st && (st.state === "on" || st.state === "off") ? 1 : 100;
    const f = n === undefined || hi <= lo ? 0 : Math.min(1, Math.max(0, (n - lo) / (hi - lo)));
    const run = m ? this.miniOn(m) : this.flowState().flows;
    const g = this.gest(this.miniPress(c.mini?.entity ? c.mini : undefined, main));
    const rule = this.ruleLook("mini");
    const R = 52;
    const L = 2 * Math.PI * R;
    return html`<div class="mring ${run ? "run" : ""} ${rule.cls}" style=${rule.style} role="button" tabindex="0" aria-label=${m ? `${this.miniName(m)} ${this.miniText(m)}` : this.defaultName()}
      @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${g.click} @contextmenu=${g.ctx} @keydown=${g.key}>
      <div class="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          ${svg`<circle class="rtrack" cx="60" cy="60" r=${R}></circle>`}
          ${svg`<circle class="rval" cx="60" cy="60" r=${R} stroke-dasharray=${`${(f * L).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 60 60)"></circle>`}
        </svg>
        <span class="rin">${m ? this.miniIcon(m, run, 34) : main ? this.renderIcon(main, run, 34) : nothing}<b>${m ? this.miniText(m) : "—"}</b></span>
      </div>
      <div class="rdots">${this.miniParts().map((p) => {
        const mc = this.hc.mini_cfg?.[p.id] ?? {};
        const run = this.running(p);
        const name = mc.name || this.partName(p);
        const ent = p.value?.entity ?? runEntity(p.run);
        const own = mc.tap_action || mc.hold_action;
        const pr = own ? press(mc.tap_action && mc.tap_action.action !== "none" ? () => this.runAction(mc.tap_action!, ent, name) : undefined, mc.hold_action && mc.hold_action.action !== "none" ? () => this.runAction(mc.hold_action!, ent, name) : undefined) : undefined;
        const stop = (e: Event) => e.stopPropagation();
        const icon = mc.icon ? html`<vi-icon .icon=${mc.icon} ?on=${run} style="--vi-icon-size:20px"></vi-icon>` : this.renderIcon({ ...p, anim: "still" }, run, 20);
        return html`<span class="rdot ${run ? "run" : ""}" title=${name} style=${run && mc.color ? `color:${mc.color};--_rc:${mc.color}` : ""}
          role=${pr ? "button" : nothing} tabindex=${pr ? "0" : nothing}
          @pointerdown=${pr ? (e: PointerEvent) => (stop(e), pr.down(e)) : nothing} @pointermove=${pr ? pr.move : nothing} @pointerup=${pr ? (e: PointerEvent) => (stop(e), pr.up(e)) : nothing}
          @pointercancel=${pr ? pr.up : nothing} @click=${pr ? (e: MouseEvent) => (stop(e), pr.click(e)) : nothing} @contextmenu=${pr ? pr.contextmenu : nothing} @keydown=${pr ? pr.keydown : nothing}>${icon}</span>`;
      })}</div>
    </div>`;
  }

  /** Hodnoty řady M3: vlastní, jinak venku, TUV a dům. */
  miniItems(): MiniItem[] {
    const own = Array.isArray(this.hc.mini_items) ? this.hc.mini_items.filter((x) => x && typeof x === "object") : [];
    if (own.length) return own.slice(0, 6);
    const out: MiniItem[] = this.hc.outdoor_entity ? [{ entity: this.hc.outdoor_entity, icon: "vi:outdoor-temp", name: this.t("heat.outdoor") }] : [];
    // Všechny dlaždice s hodnotou v pořadí schématu (připomínka 174), nejvýš 6.
    for (const p of this.parts()) if (p.type !== "valve" && p.type !== "label" && p.value?.entity) out.push({ entity: p.value.entity, unit: p.value.unit, decimals: p.value.decimals, part: p.id });
    return out.slice(0, 6);
  }

  /** M3: jen hodnoty v řadě, tečka = právě běží (topí se tam). */
  private renderTemps(): TemplateResult {
    return html`<div class="mtemps ${this.hc.values_dividers ? "divs" : ""}">
      ${this.miniItems().map((m, k) => {
        const on = this.miniOn(m);
        const g = this.gest(this.miniPress(m.entity ? m : undefined, undefined));
        const rule = this.ruleLook(`val${k}`);
        return html`<div class="mval ${on ? "run" : ""} ${rule.cls}" style=${rule.style} role="button" tabindex="0" aria-label=${`${this.miniName(m)} ${this.miniText(m)}`}
          @pointerdown=${g.down} @pointermove=${g.move} @pointerup=${g.up} @pointercancel=${g.up} @click=${g.click} @contextmenu=${g.ctx} @keydown=${g.key}>
          ${this.miniIcon(m, on, 26)}<b>${this.miniText(m)}</b>${this.hc.values_names === false ? nothing : html`<i>${on ? html`<span class="ldot"></span>` : nothing}${this.miniName(m)}</i>`}
        </div>`;
      })}
    </div>`;
  }

  // ---------- vykreslení ----------

  private tempColor(p: HeatPartConfig): string | undefined {
    const tc = tcOf(p);
    if (!tc.on && !tc.text) return undefined;
    const v = this.fieldNum(p.value);
    if (v === undefined) return undefined;
    if (tc.gradient) return gradientAt(waterGradient(p.temp_color?.gradient, waterTarget(this.hass, p)), v);
    const ranges = tc.ranges.slice().sort((a, b) => a.to - b.to);
    return (ranges.find((r) => v <= r.to) ?? ranges[ranges.length - 1]).color;
  }

  private ruleOn(r: HeatRule): boolean {
    if (!r.entity) return false;
    const s = this.stateOf(r.entity)?.state;
    if (s === undefined) return false;
    if (r.above !== undefined || r.below !== undefined) {
      const n = Number(s);
      return Number.isFinite(n) && (r.above === undefined || n > r.above) && (r.below === undefined || n < r.below);
    }
    return s === (r.state ?? "on");
  }

  /** Vzhled animace pro cíl: nová pravidla anim_rules (sdílený formát), jinak starší rules. */
  private ruleLook(target: string): { cls: string; style: string } {
    const all = this.hc.anim_rules;
    if (all && typeof all === "object") {
      const p = this.parts().find((q) => q.id === target);
      const b = /^btn\d+$/.test(target) ? (this.hc.buttons as HeatButton[] | undefined)?.[Number(target.slice(3))] : undefined;
      const dv = /^dev\d+$/.test(target) ? this.flowDevices()[Number(target.slice(3))] : undefined;
      const mv = /^val\d+$/.test(target) ? this.miniItems()[Number(target.slice(3))] : target === "mini" ? this.hc.mini : undefined;
      const dp = dv ? this.devPart(dv) : undefined;
      const mkm = target.startsWith("mk") ? this.imgMarks().find((m) => `mk${m.id}` === target) : undefined;
      if (mkm) {
        const mp = mkm.part ? this.parts().find((q) => q.id === mkm.part) : undefined;
        const r = pickRule(all[target], this.hass, mkm.entity ?? mp?.power?.entity ?? mp?.value?.entity ?? runEntity(mp?.run));
        return r ? ruleStyle(r) : { cls: "", style: "" };
      }
      const fb = p ? (runEntity(p.run) ?? p.value?.entity ?? p.switch?.entity) : b ? b.entity : dv ? (dv.run?.entity ?? runEntity(dp?.run) ?? dp?.value?.entity) : mv?.entity;
      const r = pickRule(all[target], this.hass, fb);
      return r ? ruleStyle(r) : { cls: "", style: "" };
    }
    const r = this.ruleFor(target);
    return r ? { cls: `ra-${r.anim}`, style: r.color ? `--rc:${r.color}` : "" } : { cls: "", style: "" };
  }

  private ruleFor(target: string): HeatRule | undefined {
    return (this.hc.rules ?? []).find((r) => (r.target ?? "card") === target && this.ruleOn(r));
  }

  private renderSwitch(entity: string, name: string, confirm: ConfirmConfig, cls = ""): TemplateResult {
    const on = this.isOn(entity);
    // Druh, tvar i styl z galerie přepínačů jako u ostatních karet (připomínka 126).
    const look = switchLook((n) => this.tokenValue(n));
    const face = switchFace(look, on, { on: "ON", off: "OFF" });
    const k = `rbtn power ${face ? "bev" : ""} ${switchWide(look) ? "wide" : ""} shape-${look.shape} ${switchClasses(look)}`;
    return html`<button type="button" class="hsw ${k} ${on ? "on" : ""} ${cls}" role="switch" aria-checked=${on ? "true" : "false"} aria-label=${name}
      @pointerdown=${(e: Event) => e.stopPropagation()} @click=${(e: Event) => { e.stopPropagation(); void this.toggleEntity(entity, name, confirm); }}>${face ?? html`<vi-icon .icon=${"mdi:power"}></vi-icon>`}</button>`;
  }

  private renderIcon(p: HeatPartConfig, run: boolean, size: number): TemplateResult {
    if (p.type === "battery" && !p.icon && !(!run && p.icon_off)) {
      const bat = this.batteryIcon(p, size);
      if (bat) return bat;
    }
    const icon = (!run && p.icon_off) || p.icon || ICON_OF[p.type];
    if (/^(\/|https?:)/.test(icon)) return html`<img class="pimg" src=${icon} alt="" style="width:${size}px;height:${size}px" />`;
    const drop = p.type === "dhw" ? this.tempColor(p) : undefined;
    const spin = this.spinDuration(p);
    const stop = this.spinRpm(p) === 0;
    return html`<vi-icon class="picon" .icon=${icon} ?on=${run} ?still=${p.anim === "still" || stop} style="--vi-icon-size:${size}px;${drop ? `--_drop:${drop};--_cold:${drop}` : ""}${spin ? `--vi-icon-spin-duration:${spin}s` : ""}"></vi-icon>`;
  }

  /**
   * Návrh 19.3 („5 čárek po 20 % a odstupňováno barevně“): baterie s pěti dílky, dole červený,
   * nahoře zelený; svítí jen dílky do stavu nabití. Při nabíjení bliká další dílek (ne při omezeném pohybu).
   */
  private batteryIcon(p: HeatPartConfig, size: number): TemplateResult | undefined {
    const soc = this.fieldNum(p.value);
    if (soc === undefined) return undefined;
    const lit = Math.max(0, Math.min(5, Math.ceil(Math.max(0, soc) / 20)));
    const charging = (p.power?.entity ? this.partPower(p) ?? 0 : 0) > this.powerThreshold();
    const tc = tcOf(p);
    const cols = [1, 2, 3, 4, 5].map((k) => `var(--vi-battery-level-${k}, ${["#ff5d5d", "#ff8a3d", "#ffc83c", "#a6e05a", "#3fcf7a"][k - 1]})`);
    const label = `${Math.round(soc)} %`;
    return html`<span class="picon pbat ${tc.on ? "" : "mono"}" role="img" aria-label=${label} style="--vi-icon-size:${size}px"><svg viewBox="0 0 24 24" width=${size} height=${size} aria-hidden="true">
      <rect class="bcap" x="9" y="1.2" width="6" height="2.2" rx="0.8"></rect>
      <rect class="bbody" x="5.2" y="3.4" width="13.6" height="19.4" rx="2.6"></rect>
      ${cols.map((c, i) => svg`<rect class="bcell ${i < lit ? "on" : ""} ${charging && i === lit ? "next" : ""}" x="7.4" y=${(19.2 - i * 3.3).toFixed(1)} width="9.2" height="2.6" rx="0.7" style=${i < lit || (charging && i === lit) ? `--_c:${c}` : ""}></rect>`)}
    </svg></span>`;
  }

  /**
   * Doba jedné otáčky vrtule (připomínka 65 – stejně jako v jeho dashboardu:
   * doba = 6,2 − 5,0 × výkon / 100 s): od `slow` při nulovém výkonu po `fast` při plném výkonu,
   * po krocích 5 %, ať se animace při drobné změně nerestartuje. Bez závislosti na výkonu = `fast`.
   */
  private spinDuration(p: HeatPartConfig): number | undefined {
    const rpm = this.spinRpm(p);
    return rpm === undefined || rpm <= 0 ? undefined : Math.round((60 / rpm) * 100) / 100;
  }

  /**
   * Otáčky vrtule za minutu (připomínka 148): Max. otáčky platí při 100 % výkonu, při 20 % výkonu
   * se vrtule točí 20 % z nich (po krocích 5 %). 0 = stojí. Bez nastavení undefined (výchozí rychlost ikony).
   */
  private spinRpm(p: HeatPartConfig): number | undefined {
    const sp = p.spin ?? {};
    const pos = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined);
    const set = pos(sp.rpm_max) ?? (pos(sp.fast) ? 60 / sp.fast! : undefined);
    const max = set ?? 60;
    if (sp.by_power === false || !p.value?.entity) return set;
    const st = this.stateOf(p.value.entity);
    const v = parseFloat(String(st?.state));
    if (!Number.isFinite(v)) return set;
    const top = pos(sp.max_power) ?? pos(Number(st?.attributes?.max)) ?? 100;
    const ratio = Math.min(1, Math.max(0, Math.round((v / top) * 20) / 20));
    return Math.round(max * ratio * 10) / 10;
  }

  private renderPart(p: HeatPartConfig, g: PartGeometry): TemplateResult {
    const run = this.running(p);
    const name = this.partName(p);
    const pr = this.partGestures(p);
    const rule = this.ruleLook(p.id);
    // Výchozí pulz při rychlém ohřevu jen bez vlastních Animací podle stavu dlaždice (připomínky 185, 187).
    const own = this.hc.anim_rules?.[p.id];
    const pulse = !!p.boost?.entity && !(Array.isArray(own) && own.length) && this.isOn(p.boost.entity);
    const bg = this.tileBg(p);
    const tint = this.tileTint(bg);
    // #288: zvětšená dlaždice – obsah v původní velikosti, zvětší ho vlastnost scale (skládá se s animacemi).
    const ts = this.tileScale(p);
    const sz = ts === 1 ? [`width:${g.w}px`, `height:${g.h}px`] : [`width:${g.w / ts}px`, `height:${g.h / ts}px`, `scale:${ts}`, "transform-origin:0 0"];
    const style = [`left:${g.x}px`, `top:${g.y}px`, ...sz, tint, rule.style].join(";");
    const cls = ["part", p.tile && (["icon", "name", "value", "lines"] as const).some((k) => p.tile?.[k] === false) ? "thide" : "", this.schemaOnly && this.selTile === p.id ? "tsel" : "", pulse ? "pboost" : "", this.partFault(p) ? "pfault" : "", `t-${p.type}`, p.type === "circulation" && this.circText(p) ? "ctext" : "", run ? "run" : "", bg.mode === "state" && run ? "lit" : "", bg.mode === "none" ? "bare" : "", bg.mode === "glass" ? "glass" : "", run && (p.anim === "glow" || p.anim === "pulse") ? `p${p.anim}` : "", rule.cls].join(" ");
    const body = p.type === "label" ? this.labelBody(p, run) : p.type === "circulation" && this.circText(p) ? this.circBody(p, run, name) : this.tallBody(p, run, name);
    if (this.editing()) return html`<div class="${cls} editable" data-part=${p.id} style=${style} aria-label=${name}>${body}</div>`;
    return html`<div class=${cls} data-part=${p.id} style=${style} role="button" tabindex="0" aria-label=${name}
      @pointerdown=${pr.down} @pointermove=${pr.move} @pointerup=${pr.up} @pointercancel=${pr.up} @click=${pr.click} @contextmenu=${pr.contextmenu} @keydown=${pr.keydown}>${body}</div>`;
  }

  /**
   * Pozadí dlaždice (připomínka 143): u dlaždice Výchozí = podle karty, u karty Výchozí = Nastavení Vi.
   * Starší `bg` bez `bg_mode` = vlastní barva.
   */
  private tileBg(p: HeatPartConfig): { mode: TileBg; color?: string } {
    const c = this.hc;
    const own = p.bg_mode && p.bg_mode !== "default" ? p.bg_mode : !p.bg_mode && p.bg ? "color" : undefined;
    if (own) return { mode: own, color: p.bg };
    const mode = c.part_background === "glass" || c.part_background === "state" || c.part_background === "none" || c.part_background === "color" ? c.part_background : "default";
    return { mode, color: c.part_bg_color };
  }

  private tileTint(bg: { mode: TileBg; color?: string }): string {
    return bg.mode === "color" && bg.color ? `--tile-bg:color-mix(in srgb, ${bg.color} 30%, transparent);--tile-line:color-mix(in srgb, ${bg.color} 60%, transparent)` : bg.mode === "state" && bg.color ? `--_lit:${bg.color}` : "";
  }

  /** Část se chybou se ukáže jako prázdná dlaždice s vykřičníkem; karta nikdy nespadne celá. */
  private safePart(p: HeatPartConfig, g: PartGeometry): TemplateResult {
    try {
      return this.renderPart(p, g);
    } catch (err) {
      console.error("Vi – Topení, část", p?.id, err);
      return html`<div class="part" data-part=${p?.id ?? ""} style="left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px"><span class="pname">${p?.name ?? p?.id ?? ""}</span><span class="pline warn">⚠</span></div>`;
    }
  }

  /** `valueColor`: barva hodnoty nad řádkem (teplota, nabití baterie), řádek ji převezme (koment O223). */
  private lineView(f: HeatField, valueColor?: string): TemplateResult {
    const raw = this.raw(f);
    const color = fitTextOn((raw !== undefined ? f.colors?.[raw] ?? f.colors?.["*"] : undefined) ?? f.color, this);
    const icon = raw !== undefined ? f.icons?.[raw] ?? f.icons?.["*"] : undefined;
    const show = f.show ?? "both";
    const withIcon = icon && show !== "text";
    const withText = show !== "icon" || !icon;
    const size = this.fieldSize(f);
    const css = [color ? `color:${color}` : valueColor ? `--_vc:${stateTextStr(valueColor)}` : "", size ? `font-size:${size}px;line-height:${this.lineH(f)}px` : ""].filter(Boolean).join(";");
    return html`<span class="pline tline ${withText ? "" : "only-icon"}" style=${css} title=${withText ? nothing : this.fieldText(f)}>${withIcon ? html`<vi-icon class="licon" .icon=${icon}></vi-icon>` : nothing}${withText ? this.fieldText(f) : nothing}</span>`;
  }

  private tallBody(p: HeatPartConfig, run: boolean, name: string): TemplateResult {
    const box = this.iconBox(p);
    const tc = this.tempColor(p);
    const step = this.activeStep(p);
    const komf = p.step?.when && p.step.else ? this.isRun(p.step.when) : undefined;
    const stepColor = komf === undefined ? (p.type === "dhw" ? V("color-cool", "#35c6ff") : V("color-accent-3", "#ffb43a")) : komf ? V("color-heat", "#ffa726") : V("status-ok", "#3fcf7a");
    return html`
      ${this.tileShows(p, "name") || p.switch?.entity ? html`<div class="phead" style="height:${this.headH(p)}px">
        ${this.tileShows(p, "name") ? html`<span class="pname" style=${this.nameStyle(p)}>${name}</span>` : nothing}
        ${this.partBadges(p)}
        ${p.switch?.entity ? this.renderSwitch(p.switch.entity, name, confirmOf(p.switch), this.swBelow(p) ? "below" : "") : nothing}
      </div>` : nothing}
      ${this.tileShows(p, "icon") ? html`<div class="pico trim" style="height:${box.vis + 4}px;width:${box.visW}px;--_trim:${-box.top}px;--_trimx:${-box.left}px">${this.renderIcon(p, run, box.size)}</div>` : nothing}
      ${(this.tileVal(p)?.entity || this.needsValue(p)) && this.tileShows(p, "value") ? html`<div class="pval" style=${[tc && tcOf(p).text ? `color:${stateTextStr(tc)}` : "", this.valueGap(p) ? `margin-top:${this.valueGap(p)}px` : "", this.fieldSize(p.value) ? `font-size:${this.fieldSize(p.value)}px;line-height:${this.valueH(p)}px;height:${this.valueH(p)}px` : ""].filter(Boolean).join(";")}>${this.valText(p)}</div>` : nothing}
      ${this.missing(p) ? html`<span class="pline warn">⚠ ${this.t("heat.fill_entity")}</span>` : nothing}
      ${this.tileShows(p, "lines") ? this.tileLines(p).map((l) => this.lineView(l, tc && tcOf(p).text ? tc : undefined)) : nothing}
      ${this.sinceText(p) ? html`<span class="pline psince">${this.sinceText(p)}</span>` : nothing}
      ${p.stages?.length
        ? html`<div class="pstages">${p.stages.map((s) => {
            const on = this.isOn(s.entity);
            return html`<button type="button" class="pstage ${on ? "on" : ""}" aria-pressed=${on ? "true" : "false"} @pointerdown=${(e: Event) => e.stopPropagation()}
              @click=${(e: Event) => { e.stopPropagation(); void this.toggleEntity(s.entity, `${name} ${s.label ?? s.kw ?? ""}`.trim(), confirmOf(s)); }}>${s.label ?? (s.kw !== undefined ? String(s.kw) : "•")}</button>`;
          })}</div>`
        : nothing}
      ${step
        ? html`<div class="pstep" @pointerdown=${(e: Event) => e.stopPropagation()} @click=${(e: Event) => e.stopPropagation()}>
            ${renderStepper({ small: true, onMinus: () => void this.stepBy(step, -1), onPlus: () => void this.stepBy(step, 1), minusLabel: this.t("thermo.minus"), plusLabel: this.t("thermo.plus"), value: this.fieldText({ entity: step.entity }), valueStyle: `color:${stateTextStr(stepColor)}` })}
          </div>`
        : nothing}
      ${this.copShown(p) ? this.copPill(p) : nothing}
      ${p.type === "dhw" && p.boost?.entity ? this.boostBtn(p) : nothing}`;
  }

  private labelSize(p: HeatPartConfig): number {
    return Math.min(48, Math.max(10, Number(p.text_size) || 16));
  }

  /** Text štítku: hodnota entity (text, přepis stavů), bez entity vlastní text nebo popisek. */
  private labelText(p: HeatPartConfig): string {
    if (p.value?.entity) return this.fieldText(p.value);
    return p.value?.text ?? p.text ?? p.name ?? "—";
  }

  /** Štítek (připomínka 159): ikona a hodnota (nebo vlastní text), nad nimi volitelně název. */
  private labelBody(p: HeatPartConfig, run: boolean): TemplateResult {
    // Zobrazit, ikony a barvy stavů a text jsou v poli Hodnota jako u ostatních řádků (připomínka 173).
    const f = p.value ?? {};
    const show = f.show ?? (p.label_show === "icon" ? "icon" : p.label_show === "value" || p.label_show === "text" ? "text" : "both");
    const raw = f.entity ? this.raw(f) : undefined;
    const stIcon = raw !== undefined ? f.icons?.[raw] ?? f.icons?.["*"] : undefined;
    const stColor = fitTextOn(raw !== undefined ? f.colors?.[raw] ?? f.colors?.["*"] : undefined, this);
    const size = this.labelSize(p);
    const icon = stIcon || p.icon || ICON_OF.label;
    const color = stColor ?? p.text_color;
    return html`<div class="tlabel" style=${`--_ls:${size}px${color ? `;--_lc:${color}` : ""}${p.icon_color ? `;--_lic:${p.icon_color}` : ""}`}>
      ${show === "text" ? nothing : html`<vi-icon class="licon" .icon=${icon} ?on=${run}></vi-icon>`}
      ${show === "icon" ? nothing : html`<span class="ltexts">${p.name ? html`<i class="pname">${p.name}</i>` : nothing}<b>${this.labelText(p)}</b></span>`}
    </div>`;
  }

  // ---------- COP, rychlý ohřev, stavové štítky, režimy (27. 11. 2026) ----------

  private copShown(p: HeatPartConfig): boolean {
    const c = p.cop;
    return p.type === "source" && !!c && c.tile !== false && !!(c.entity || (c.heat && c.power));
  }

  private copValue(p: HeatPartConfig): number | undefined {
    const c = p.cop;
    if (!c || !this.running(p)) return undefined;
    const num = (e?: string) => { const n = Number(e ? this.stateOf(e)?.state : NaN); return Number.isFinite(n) ? n : undefined; };
    if (c.entity) return num(c.entity);
    const h = num(c.heat), w = num(c.power);
    return h !== undefined && w ? h / w : undefined;
  }

  private copText(p: HeatPartConfig): string {
    const v = this.copValue(p);
    const d = p.cop?.decimals ?? 1;
    return `COP ${v === undefined ? "–" : v.toLocaleString(this.uiLang(), { minimumFractionDigits: d, maximumFractionDigits: d })}`;
  }

  private copPill(p: HeatPartConfig): TemplateResult {
    const v = this.copValue(p);
    const c = p.cop ?? {};
    const cls = c.colors === false || v === undefined ? "" : v < (c.lo ?? 2.5) ? "bad" : v < (c.hi ?? 3.5) ? "mid" : "ok";
    return html`<span class="pcop ${cls}">${this.copText(p)}</span>`;
  }

  /** COP v souhrnu Zjednodušené podoby. */
  private summaryCop(): string {
    const p = this.parts().find((q) => q.type === "source" && q.cop && q.cop.summary !== false && (q.cop.entity || (q.cop.heat && q.cop.power)) && this.running(q));
    return p ? ` · ${this.copText(p)}` : "";
  }

  private boostText(p: HeatPartConfig): string {
    const b = p.boost ?? {};
    const base = b.name || this.t("heat.boost");
    if (!b.entity || !this.isOn(b.entity) || !b.until) return base;
    const st = this.stateOf(b.until)?.state ?? "";
    const n = Number(st);
    if (st !== "" && Number.isFinite(n)) return `${base} · ${this.t("heat.boost_min", { n: String(Math.round(n)) })}`;
    const hm = /^(\d{1,2}):(\d{2})/.exec(st);
    const d = hm ? undefined : new Date(st);
    const time = hm ? `${hm[1]}:${hm[2]}` : d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString(this.uiLang(), { hour: "numeric", minute: "2-digit" }) : "";
    return time ? `${base} · ${this.t("heat.boost_until", { time })}` : base;
  }

  private boostBtn(p: HeatPartConfig, small = false): TemplateResult {
    const b = p.boost!;
    const e = b.entity!;
    const on = this.isOn(e);
    const text = this.boostText(p);
    const tap = async () => {
      const dom = e.split(".")[0];
      if (dom === "button" || dom === "input_button" || dom === "script") {
        const conf = confirmOf({ confirm: b.confirm, confirm_text: b.confirm_text });
        const q = confirmText(conf, "turn_on", { turn_on: this.t("heat.confirm_on", { name: "{name}" }), turn_off: "" }, { name: text });
        if (q && !(await this.confirm.ask(q))) return;
        await this.callService(dom, dom === "script" ? "turn_on" : "press", { entity_id: e });
        return;
      }
      await this.toggleEntity(e, b.name || this.t("heat.boost"), confirmOf({ confirm: b.confirm, confirm_text: b.confirm_text }));
    };
    return html`<button type="button" class="pboost-btn ${on ? "on" : ""} ${small ? "small" : ""}" aria-pressed=${on ? "true" : "false"} aria-label=${text} title=${text}
      @pointerdown=${(ev: Event) => ev.stopPropagation()} @click=${(ev: Event) => { ev.stopPropagation(); void tap(); }}>
      <vi-icon .icon=${b.icon || "mdi:flash"} ?on=${on}></vi-icon>${small ? nothing : html`<span>${text}</span>`}
    </button>`;
  }

  private statusList(): StatusChip[] {
    return sStatusList(this.hc);
  }

  chipActive(x: StatusChip): boolean {
    return sChipActive(this.hass, x);
  }

  private chipText(x: StatusChip, active: boolean): string {
    return sChipText(this.hass, (k) => this.t(k), x, active);
  }

  /** Porucha s odznakem na této dlaždici (červený rámeček). */
  private partFault(p: HeatPartConfig): boolean {
    return this.statusList().some((x) => x.kind === "fault" && x.badge === p.id && this.chipActive(x));
  }

  /** Odznaky aktivních štítků na dlaždici (vpravo od názvu). */
  private partBadges(p: HeatPartConfig): TemplateResult | typeof nothing {
    const list = this.statusList().filter((x) => x.badge === p.id && this.chipActive(x));
    if (!list.length) return nothing;
    return html`<span class="pbadges">${list.map((x) => {
      const pre = STATUS_PRESETS[x.kind ?? "custom"];
      return html`<span class="pbadge" title=${this.chipText(x, true)} style="--_c:${x.color || pre.color}"><vi-icon .icon=${x.icon || pre.icon}></vi-icon></span>`;
    })}</span>`;
  }

  /** Stavové štítky (sdílený díl); pos = vynucená poloha (malé podoby), faultOnly = jen porucha. */
  /** Spotřební díly (návrh 40, bod 9): Topení a Bazén se schématem; Energie ne. */
  protected wearOn(): boolean {
    return !this.energy();
  }

  private renderStatus(faultOnly = false, pos?: StatusPos): TemplateResult | typeof nothing {
    const st = Array.isArray(this.hc.status) && this.hc.status.some((x) => x?.kind === "autarky");
    let cfg = st ? { ...this.hc, status: this.hc.status!.map((x) => (x?.kind === "autarky" ? { ...x, entity: x.entity || "vi.autarky", name: this.autarkyText(x), color: x.color || this.autarkyColor() } : x)) } : this.hc;
    // Otevřené okno (návrh 35, bod 1): štítek první, i v malých podobách.
    // Opotřebené díly (návrh 40, bod 9): štítek „Vyměnit“ hned za oknem.
    const wear = this.wearOn() ? consumablesChip(this.hass, lowConsumables(this.hass, this.wearList(), (this.hc as ConsumablesConfig).consumables_low ?? 10), (k, v) => this.t(k, v)) : [];
    const service = serviceChips(this.hass, this.hc as ServiceConfig, (k, v) => this.t(k, v));
    const win = this.energy() ? [] : [...windowChip((k, v) => this.t(k, v), this.hass, this.hc), ...wear, ...service];
    if (win.length) {
      cfg = { ...cfg, status: [...win, ...sStatusList(cfg).filter((x) => !faultOnly || x.kind === "fault")] };
      faultOnly = false;
    }
    return renderStatusChips({
      host: this,
      config: cfg,
      hass: this.hass,
      t: (k) => this.t(k),
      faultOnly,
      pos,
      look: (k) => this.ruleLook(`st${k}`),
      gest: (x, text) => {
        // Soběstačnost nemá entitu: ťuknutí bez akce otevře stránku Energie v HA.
        if (x.kind === "autarky" && !x.tap_action) return this.gest(press(() => this.runAction({ action: "navigate", navigation_path: "/energy" } as HaAction, undefined, text), undefined));
        const tap = x.tap_action ? (x.tap_action.action === "none" ? undefined : () => this.runAction(x.tap_action!, x.entity, text)) : () => this.moreInfoOf(x.entity);
        const hold = x.hold_action && x.hold_action.action !== "none" ? () => this.runAction(x.hold_action!, x.entity, text) : undefined;
        return this.gest(press(tap, hold));
      },
    });
  }

  /** Poloha štítků v Schématu a Řádcích. */
  private statusPos(): StatusPos {
    const p = this.hc.status_pos;
    return p === "bottom" || p === "left" || p === "right" ? p : "top";
  }

  /** Malý graf historie u řádku (27. 11. 2026). */
  private rowGraph(p: HeatPartConfig): TemplateResult {
    const id = p.value!.entity!;
    const hours = Math.min(168, Math.max(1, Number(p.row?.graph_hours) || 6));
    this.history.update(this.hass, [{ id }], hours);
    return renderSpark({ cls: "hrgraph", tag: "span", id: `rg-${p.id}`, points: this.history.points(this.hass, id, hours), hours, kind: "line", raw: true, label: this.partName(p), cursor: { c: this.sparkCursor, fmt: sparkValue(this.hass, id), lang: this.hass?.language, small: true } });
  }

  /** Posuvník místo − / + (podoba Řádky). */
  private rowSlider(st: Omit<HeatStep, "when" | "else">): TemplateResult {
    const e = st.entity!;
    const s = this.stateOf(e);
    const a = s?.attributes ?? {};
    const min = Number(a.min ?? 0), max = Number(a.max ?? 100), step = Number(st.step ?? a.step ?? 1);
    const v = Number(s?.state);
    const dom = e.split(".")[0];
    const set = (val: number) => {
      void this.callService(dom === "input_number" ? "input_number" : "number", "set_value", { entity_id: e, value: val });
    };
    return html`<div class="pslide" @click=${(ev: Event) => ev.stopPropagation()} @pointerdown=${(ev: Event) => ev.stopPropagation()}>
      ${plainRange({ min, max, step, value: Number.isFinite(v) ? v : min, label: this.fieldText({ entity: e }), onCommit: set })}
      <b>${this.fieldText({ entity: e })}</b>
    </div>`;
  }

  /** Při přehrávání historie platí čas z ní, jinak poslední skutečná změna (bez nedostupnosti). */
  private changedOf(id: string | undefined): string | undefined {
    const st = id ? this.stateOf(id) : undefined;
    return this.replayT === undefined ? changedAt(st, this.hass) : st?.last_changed;
  }

  /** Kdy se stav naposledy změnil jako v HA: „před 5 minutami“ (koment O34), ať část běží, nebo stojí. */
  private sinceText(p: HeatPartConfig): string {
    if (p.since !== true) return "";
    const id = runEntity(p.run) ?? p.switch?.entity ?? p.pump?.entity ?? p.value?.entity;
    const lc = this.changedOf(id);
    const t = lc ? Date.parse(lc) : NaN;
    if (!Number.isFinite(t)) return "";
    return relTime(lc, this.hass, Math.max(Date.now(), t), "long");
  }

  /** Text čerpadla cirkulace: běží / stojí · od kdy. */
  private pumpText(p: HeatPartConfig): string {
    const since = this.changedOf(p.pump?.entity);
    const sinceText = since ? new Date(since).toLocaleTimeString(this.uiLang(), { hour: "numeric", minute: "2-digit" }) : "";
    return `${this.t(this.running(p) ? "heat.pump_on" : "heat.pump_off")}${sinceText ? ` · ${this.t("heat.since", { time: sinceText })}` : ""}`;
  }

  private circBody(p: HeatPartConfig, run: boolean, name: string): TemplateResult {
    const status = p.lines?.[0];
    return html`
      <div class="phead" style="height:${this.headH(p)}px"><span class="pname" style=${this.nameStyle(p)}>${name}</span>${p.switch?.entity ? this.renderSwitch(p.switch.entity, name, confirmOf(p.switch)) : nothing}</div>
      <div class="pcirc">
        <div class="pico">${this.renderIcon(p, run, 56)}</div>
        <div class="ptexts">
          ${status ? this.lineView(status) : nothing}
          ${this.sinceText(p) ? html`<span class="pline psince">${this.sinceText(p)}</span>` : p.pump?.entity ? html`<span class="pline ${run ? "ok" : ""}">${this.pumpText(p)}</span>` : nothing}
          ${p.manual?.entity
            ? html`<button type="button" class="pmanual ${this.isOn(p.manual.entity) ? "on" : ""}" aria-pressed=${this.isOn(p.manual.entity) ? "true" : "false"} @pointerdown=${(e: Event) => e.stopPropagation()}
                @click=${(e: Event) => { e.stopPropagation(); void this.toggleEntity(p.manual!.entity!, this.t("heat.manual"), confirmOf({})); }}>✋ ${this.t("heat.manual")}</button>`
            : nothing}
        </div>
      </div>`;
  }

  protected pipeColor(k: PipeKind): string {
    const c = this.hc.pipes ?? {};
    // Vzduchovody rekuperace (Rekuperace, 9. 12. 2026): sání studené, přívod teplý, odtah oranžový, výfuk chladný.
    const tc = this.airTempColor(k);
    if (tc) return tc;
    if (k === "ao") return V("color-cool", "#35c6ff");
    if (k === "as") return V("color-air-supply", "#ffc14a");
    if (k === "ae") return V("color-heat", "#ff8a3a");
    if (k === "ax") return V("color-air-exhaust", "#7fd0ff");
    const cooling = this.isRun(this.hc.cooling);
    if (k === "s") return cooling ? c.return ?? V("color-cool", "#35c6ff") : c.supply ?? V("color-heat", "#ff8a3a");
    if (k === "r") return c.return ?? V("color-cool", "#35c6ff");
    if (k === "w") return c.hot_water ?? V("color-accent-2", "#ff4fa3");
    return c.circulation ?? V("color-circulation", "#b388ff");
  }

  /** Barva vzduchovodu podle teploty (Rekuperace); jinde žádná. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected airTempColor(_k: PipeKind): string | undefined {
    return undefined;
  }

  /** Průtok vzduchu 0–1 (Rekuperace: procenta ventilátoru); bez něj stálá rychlost. */
  protected airFlow(): number | undefined {
    return undefined;
  }

  /** Pozadí za dlaždicemi a potrubím (Rekuperace: obrys domu kolem místností). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected stageBackdrop(_L: Layout): unknown {
    return nothing;
  }

  /** Trasy potrubí: počítají se jen při změně rozložení (poloh, uzlů, propojení), ne při každé změně stavu. */
  private routeCache?: { key: string; paths: Map<string, [number, number][]> };

  /** Konce potrubí: bod v uzlu (pa, pb) a konec krátkého nátrubku (a1, b1). */
  private linkEnds(L: Layout, l: { a: [string, string]; b: [string, string] }) {
    const A = L.geo.find((g) => g.id === l.a[0]);
    const B = L.geo.find((g) => g.id === l.b[0]);
    const pa = A && nodePoint(A, l.a[1]);
    const pb = B && nodePoint(B, l.b[1]);
    if (!pa || !pb) return undefined;
    return {
      pa: [pa.x, pa.y] as [number, number],
      pb: [pb.x, pb.y] as [number, number],
      a1: [pa.x + pa.d[0] * 14, pa.y + pa.d[1] * 14] as [number, number],
      b1: [pb.x + pb.d[0] * 14, pb.y + pb.d[1] * 14] as [number, number],
    };
  }

  /** Ručně upravená trasa (25. 11. 2026): body mezi nátrubky, konce se připojí pravoúhle. */
  private manualArr(e: NonNullable<ReturnType<ViHeatingCard["linkEnds"]>>, path: [number, number][]): [number, number][] {
    return ortho([e.pa, e.a1, ...path.filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])), e.b1, e.pb]);
  }

  /** Vlastní podmínky potrubí (koment O16); undefined = teče podle propojených dlaždic. */
  private pipeRun(id: string): boolean | undefined {
    const s = this.hc.pipe_settings?.[id];
    return runsAll(this.hass, s?.run, s?.run_mode);
  }

  private routes(L: Layout): Map<string, [number, number][]> {
    const links = this.allLinks(L).sort((a, b) => "rcws".indexOf(a.kind) - "rcws".indexOf(b.kind));
    const saved = this.hc.pipe_settings ?? {};
    const d = this.drag;
    const manual = (id: string) => (Array.isArray(saved[id]?.path) && saved[id]!.path!.length ? saved[id]!.path! : undefined);
    // Během tažení (připomínka 50: prohlížeč se zasekl): přesné trasy hledáním po mřížce se
    // nepočítají při každém pohybu. Tažené potrubí a potrubí tažené části se nakreslí pravoúhle,
    // ostatní zůstanou; přesná trasa se spočítá po puštění.
    if (d?.kind === "part") {
      // Koment 521: během tažení dlaždice stejné trasy jako po puštění – dosavadní trasa zůstane (jako body),
      // přestaví se konec u tažené dlaždice; trasy dlaždic, které uhnuly, se po puštění hledají znovu (zde pravoúhle).
      const [sx, sy] = this.dragShift;
      const base = new Map(d.base.map((g) => [g.id, g]));
      const moved = new Set(
        L.geo
          .filter((g) => {
            const b = base.get(g.id);
            return !b || g.x - b.x !== sx || g.y - b.y !== sy;
          })
          .map((g) => g.id),
      );
      const push = this.pushTiles();
      const old = this.routeCache?.paths;
      const out = new Map<string, [number, number][]>();
      for (const l of links) {
        const id = linkId(l);
        const ends = [l.a[0], l.b[0]];
        const P = old?.get(id);
        if (P && !sx && !sy && !ends.some((x) => moved.has(x))) {
          out.set(id, P);
          continue;
        }
        const e = this.linkEnds(L, l);
        if (!e) continue;
        const v = saved[id]?.via;
        if (push && ends.some((x) => x !== d.id && moved.has(x))) {
          out.set(id, simplify(ortho([e.pa, e.a1, e.b1, e.pb])));
          continue;
        }
        const m = manual(id) ?? (P ? this.interior(P) : undefined);
        if (m?.length)
          out.set(
            id,
            unjog(
              simplify(
                this.manualArr(
                  e,
                  m.map((q) => [q[0] + sx, q[1] + sy] as [number, number]),
                ),
              ),
            ),
          );
        else
          out.set(
            id,
            simplify(
              ortho([
                e.pa,
                e.a1,
                ...(v ? [[v.x + sx, v.y + sy] as [number, number]] : []),
                e.b1,
                e.pb,
              ]),
            ),
          );
      }
      return out;
    }
    if (d) {
      const out = new Map(this.routeCache?.paths ?? []);
      for (const l of links) {
        const id = linkId(l);
        if (id === d.link) out.set(id, simplify(d.pts));
        else if (d.more?.[id]) out.set(id, simplify(d.more[id]));
      }
      return out;
    }
    const RW = L.RW ?? L.W;
    const RH = L.RH ?? L.H;
    const key = JSON.stringify([RW, RH, L.geo, links.map(linkId), Object.entries(saved).map(([k, v]) => [k, v?.via, v?.path])]);
    if (this.routeCache?.key === key) return this.routeCache.paths;
    // #289: zmenšená dlaždice je pro hledání cest dál v plné velikosti, ať se trasy nepřehazují;
    // k menší dlaždici se trasa jen rovně prodlouží.
    const fullGeo = L.geo.map((g) => (g.dy || g.dx ? { ...g, x: g.x - (g.dx ?? 0), w: g.w + 2 * (g.dx ?? 0), y: g.y - (g.dy ?? 0), h: g.h + 2 * (g.dy ?? 0) } : g));
    const LF = fullGeo.some((g, k) => g !== L.geo[k]) ? { ...L, geo: fullGeo } : L;
    const route = createRouter(RW, RH, fullGeo);
    const paths = new Map<string, [number, number][]>();
    for (const l of links) {
      const id = linkId(l);
      const e = this.linkEnds(L, l);
      if (!e) continue;
      const m = manual(id);
      if (m) {
        paths.set(id, unjog(simplify(this.manualArr(e, m))));
        continue;
      }
      const ef = LF === L ? e : this.linkEnds(LF, l) ?? e;
      const a1 = { x: ef.a1[0], y: ef.a1[1] };
      const b1 = { x: ef.b1[0], y: ef.b1[1] };
      const v = saved[id]?.via;
      // Energie: každá čára svým pruhem (nesléva se s ostatními, komentář 192).
      const rk = l.kind === "e" ? `e${id}` : l.kind;
      const mid = v ? [...route(a1, v, rk), ...route(v, b1, rk).slice(1)] : route(a1, b1, rk);
      paths.set(id, unjog(simplify(ortho([e.pa, ...(ef === e ? [] : [ef.pa]), ...mid, ...(ef === e ? [] : [ef.pb]), e.pb]))));
    }
    this.routeCache = { key, paths };
    return paths;
  }

  /**
   * Body trasy pro úpravy po úsecích: [uzel, konec nátrubku, …ohyby…, konec nátrubku, uzel].
   * Ručně upravená trasa vč. dvojitých bodů po rozdělení, jinak automatická trasa.
   */
  private editArr(L: Layout, id: string): [number, number][] | undefined {
    if (this.drag?.kind === "path" && this.drag.link === id) return this.drag.pts;
    if (this.drag?.kind === "path" && this.drag.more?.[id]) return this.drag.more[id];
    const l = this.allLinks(L).find((x) => linkId(x) === id);
    const e = l && this.linkEnds(L, l);
    if (!l || !e) return undefined;
    // Vždy z nakreslené trasy: úchyty nikdy neleží mimo potrubí (koment O28).
    const P = this.routes(L).get(id);
    if (!P || P.length < 2) return undefined;
    return editPoints(P, this.hc.pipe_settings?.[id]?.path);
  }

  private renderPipes(L: Layout): TemplateResult {
    const routes = this.routes(L);
    const { when } = this.flowState();
    const anim = this.hc.pipes?.animation ?? (this.energy() ? "arrows" : "dash");
    // Šipky samotné, přes čárky nebo přes plnou čáru (připomínka 93).
    const arrows = anim === "arrows" || anim === "dash_arrows" || anim === "solid_arrows";
    const line = anim === "dash_arrows" ? "dash" : anim === "solid_arrows" ? "none" : anim;
    const speed = Math.min(4, Math.max(0.25, Number(this.hc.pipes?.speed) || 1)) * this.flowSpeedK();
    const still = reducedMotion();
    const drawnBase: Record<string, Set<string>> = {};
    const drawnFlow: Record<string, Set<string>> = {};
    const links = this.allLinks(L)
      .map((l) => ({ l, on: (l.kind === "e" ? undefined : this.pipeRun(linkId(l))) ?? when(l.when) }))
      .sort((a, b) => Number(b.on) - Number(a.on) || "rcws".indexOf(a.l.kind) - "rcws".indexOf(b.l.kind));
    const width = this.hc.pipes?.width ?? 6;
    const edit = this.editing();
    const parts: unknown[] = [];
    // Energie (30. 11.): souběžné toky jedna čára; v každém úseku rychlost podle součtu výkonu toků,
    // které jím jedou (od střídače společně, za odbočkou už jen zbylé).
    const sum = new Map<string, number>();
    let top = Number((this.hc as { energy?: { max_power?: number } }).energy?.max_power) || 0;
    if (this.energy()) {
      for (const { l, on } of links) {
        const P = routes.get(linkId(l));
        if (!P || !on || l.kind !== "e" || l.when.type !== "power") continue;
        const ep = this.parts().find((q) => q.id === (l.when as { part: string }).part);
        const w = Math.abs(ep ? this.partPower(ep) ?? 0 : 0);
        for (const k of new Set(pieceList(P.map((q) => [q[0], q[1]] as [number, number])).map((x) => x.key))) sum.set(k, (sum.get(k) ?? 0) + w);
      }
      if (!top) top = Math.max(5000, ...sum.values());
    }
    // Odmocnina: i malé spotřebiče (dům 0,5 kW vedle 6 kW) jedou znatelně jinak rychle (#279).
    const fixed = this.hc.pipes?.speed_mode === "fixed";
    const pdOf = (w: number) => fixed ? stepPd(1 / speed) : stepPd(1 / speed / (0.4 + 1.6 * Math.sqrt(Math.min(1, w / (top || 5000)))));
    // Průtok vodního potrubí (návrh 34, bod 11): bez entity rychlost jako dřív (undefined).
    const flowPd = (kind: string): number | undefined => {
      if (this.energy() || kind === "e") return undefined;
      if (AIR_KINDS.includes(kind as PipeKind)) {
        const f = this.airFlow();
        return f === undefined ? undefined : stepPd(1 / (speed * (0.4 + 1.6 * Math.min(1, Math.max(0, f)))));
      }
      const id = this.hc.pipes?.flow_entities?.[kind as "s" | "r" | "w" | "c"];
      const v = Number(id ? this.hass?.states?.[id]?.state : NaN);
      if (!Number.isFinite(v)) return undefined;
      const max = Number(this.hc.pipes?.flow_max) > 0 ? Number(this.hc.pipes!.flow_max) : 30;
      // Uživatelská rychlost (speed) platí dál, průtok ji násobí 0,4× až 2×.
      return stepPd(1 / (speed * (0.4 + 1.6 * Math.min(1, Math.max(0, v) / max))));
    };
    for (const { l, on } of links) {
      const P0 = routes.get(linkId(l));
      if (!P0) continue;
      const ep = l.when.type === "power" ? this.parts().find((q) => q.id === (l.when as { part: string }).part) : undefined;
      const pw = ep ? this.partPower(ep) ?? 0 : 0;
      // Energie: barva celé skupiny toků (#281); odběr (dům i spotřebiče) jednou barvou.
      const eg = ep && this.energy() ? energyGroup(ep.type) : undefined;
      const col = (eg ? this.hc.energy_colors?.[eg] : undefined) || this.hc.pipe_settings?.[linkId(l)]?.color || (eg ? ENERGY_COLOR[eg === "use" ? "load" : eg] : ep ? ENERGY_COLOR[ep.type] : undefined) || this.pipeColor(l.kind);
      // Vzduchovod (Rekuperace, koment 639): široká trubka, tok tenčí čarou uprostřed.
      const air = AIR_KINDS.includes(l.kind);
      // Všechna potrubí stejně silná, i teplá voda a cirkulace (koment O31).
      const sw = l.kind === "e" ? width * 0.75 : air ? width * 2.2 : width;
      const fw = air ? Math.max(2, sw * 0.38) : sw;
      // Energie: směr podle znaménka (vlastní směr v nastavení čáry má přednost).
      const dir0 = this.hc.pipe_settings?.[linkId(l)]?.direction ?? (ep && pw < 0 ? "reverse" : "forward");
      // Voda (komenty O16): společný úsek se kreslí a animuje jednou, i když jím jde víc potrubí různého druhu
      // nebo nakreslených z opačného konce. Opačný směr = obrácená trasa, ne druhá vrstva čárek.
      const water = l.kind !== "e" && !air;
      const P = water && dir0 === "reverse" ? ([...P0].reverse() as [number, number][]) : P0;
      const dir = water && dir0 === "reverse" ? "forward" : dir0;
      // Rychlost podle výkonu: 0,4× (malý výkon) až 2× (plný výkon, výchozí 5 kW).
      const fpd = ep ? undefined : flowPd(l.kind);
      const pd = ep ? Math.round((1 / (0.4 + 1.6 * Math.min(1, Math.abs(pw) / (Number((this.hc as { energy?: { max_power?: number } }).energy?.max_power) || 5000)))) * 100) / 100 : fpd;
      // Energie: společné úseky jedna čára (klíč společný všem tokům), v úseku rychlost podle součtu.
      const merge = this.energy() && l.kind === "e";
      const bk = water ? "water" : l.kind === "e" && !merge ? `e${linkId(l)}` : l.kind;
      for (const d of freshRuns(P, (drawnBase[bk] ??= new Set())))
        parts.push(svg`<path class="pbase" d=${d} stroke=${col} stroke-width=${sw} opacity=${air ? (on ? 0.5 : 0.3) : on ? 0.3 : 0.15}></path>`);
      if (on && dir !== "none") {
        const key = water ? "water" : l.kind === "e" && !merge ? `e${linkId(l)}` : `${l.kind}${dir}`;
        for (const r of pieceRuns(P, (drawnFlow[key] ??= new Set()), merge ? (k) => sum.get(k) ?? 0 : undefined)) {
          const d = r.d;
          const rpd = merge ? pdOf(r.v) : pd;
          if (line === "cable") parts.push(...(cablePaths(d, col, sw, dir === "reverse" ? "rev" : "", rpd) as (typeof parts)[number][]));
          else if (line !== "arrows")
            parts.push(line === "none"
              ? svg`<path class="pbase" d=${d} stroke=${col} stroke-width=${sw} opacity="0.9"></path>`
              : svg`<path class="pflow a-${line} ${dir === "reverse" ? "rev" : ""}" d=${d} stroke=${col} stroke-width=${line === "dots" ? fw + 1 : fw} style=${rpd ? `--_pd:${rpd}` : nothing}></path>`);
          // Klíč s rychlostí: SMIL po změně dur jinak jede dál starým tempem (#279, jako na obrázku).
          const asp = fpd ? 1 / fpd : merge && rpd ? 1 / rpd : speed;
          if (arrows) parts.push(keyed(`${d}|${asp}|${dir}|${anim}|${sw}|${col}`, svg`<g>${pipeArrows(d, anim === "arrows" ? col : "var(--vi-color-text, #fff)", fw, dir === "reverse", asp, still)}</g>`));
        }
      }
      parts.push(svg`<path class="pl ${edit ? "phit" : ""}" data-l=${linkId(l)} d=${pathD(P)} stroke="transparent" stroke-width=${edit ? 16 : 1} fill="none"></path>`);
    }
    // Koment 535: nepropojený uzel je jen uzel, bez kousku potrubí (nátrubek odpadl).
    return html`<svg class="pipes ${edit ? "edit" : ""}" viewBox="0 0 ${L.W} ${L.H}" width=${L.W} height=${L.H} style="--_pd:${stepPd(1 / speed)}" aria-hidden="true">${parts}</svg>`;
  }

  private btnName(b: HeatButton): string {
    return (
      b.name ??
      (b.entity
        ? String(this.stateOf(b.entity)?.attributes?.friendly_name ?? b.entity)
        : this.t("heat.add_button"))
    );
  }

  /** Polohy a velikosti tlačítek ve schématu; `below` = spodní okraj dlaždic (výchozí řada pod nimi). */
  private btnGeos(below: number): BtnGeo[] {
    const all = Array.isArray(this.hc.buttons) ? (this.hc.buttons as HeatButton[]) : [];
    const list = all
      .map((b, k) => ({ b, k }))
      .filter(
        ({ b }) =>
          b &&
          b.place === "schema" &&
          (b.entity || b.tap_action || this.editing()),
      );
    let nx = 20;
    return list.map(({ b, k }) => {
      const h = b.size === "s" ? 36 : b.size === "l" ? 60 : 46;
      const show = b.show ?? "both";
      const icon = !!b.icon && show !== "text";
      const text = show === "icon" && b.icon ? 0 : this.btnName(b).length * (h / 6.2);
      const w = Math.ceil(Math.max(h, 16 + (icon ? h * 0.5 : 0) + (icon && text ? 6 : 0) + text) / GRID) * GRID;
      const auto = !Number.isFinite(b.x) || !Number.isFinite(b.y);
      const g = { k, x: auto ? nx : b.x!, y: auto ? Math.ceil((below + 30) / GRID) * GRID : b.y!, w, h };
      if (auto) nx += w + 20;
      return g;
    });
  }

  /** Tlačítko ve schématu: stejné chování jako tlačítka pod schématem, v editoru se přetahuje. */
  private schemaButton(g: BtnGeo): TemplateResult {
    const b = (this.hc.buttons as HeatButton[])[g.k];
    const on = this.isOn(b.entity);
    const name = this.btnName(b);
    const show = b.show ?? "both";
    const rule = this.ruleLook(`btn${g.k}`);
    // Pozadí jako dlaždice (karta: Pozadí dlaždic).
    const bg = this.tileBg({} as HeatPartConfig);
    const bgCls = bg.mode === "none" ? "bare" : bg.mode === "glass" ? "glass" : bg.mode === "state" && on ? "lit" : "";
    const tint = this.tileTint(bg);
    const style = [`left:${g.x}px`, `top:${g.y}px`, `width:${g.w}px`, `height:${g.h}px`, `--_bh:${g.h}px`, `--vi-icon-size:${Math.round(g.h * 0.5)}px`, `font-size:${Math.round(g.h * 0.3)}px`, on && b.color ? (b.color_target === "bg" ? `background:${b.color};color:var(--vi-color-on-light, #111);--_selbg:${b.color};--_selfg:var(--vi-color-on-light, #111)` : `--_ic:${b.color}`) : "", tint, rule.style].join(";");
    const body = html`${b.icon && show !== "text" ? html`<vi-icon .icon=${b.icon} ?on=${on}></vi-icon>` : nothing}${show === "icon" && b.icon ? nothing : html`<span>${name}</span>`}`;
    if (this.editing())
      return html`<button
        type="button"
        class="mode sbtn ${bgCls} ${on ? "active" : ""} ${b.ring === false ? "noring" : ""} ${this.selBtn === g.k ? "bsel" : ""} ${rule.cls}"
        data-btn=${g.k}
        data-x=${g.x}
        data-y=${g.y}
        style=${style}
        aria-label=${name}
      >
        ${body}
      </button>`;
    const tap = b.tap_action ? () => this.runAction(b.tap_action!, b.entity, name) : b.entity ? () => void this.toggleEntity(b.entity!, name, confirmOf(b)) : undefined;
    const hold = b.hold_window ? () => this.openWindow(b.hold_window!) : b.hold_action ? () => this.runAction(b.hold_action!, b.entity, name) : b.entity ? () => this.moreInfoOf(b.entity) : undefined;
    const pr = press(tap, hold);
    return html`<button type="button" class="mode sbtn ${bgCls} ${on ? "active" : ""} ${b.ring === false ? "noring" : ""} ${rule.cls}" style=${style} aria-pressed=${on ? "true" : "false"} aria-label=${name}
      @pointerdown=${pr.down} @pointermove=${pr.move} @pointerup=${pr.up} @pointercancel=${pr.up} @click=${pr.click} @contextmenu=${pr.contextmenu} @keydown=${pr.keydown}>${body}</button>`;
  }

  /** Tažení tlačítka ve schématu: myší hned, prstem po podržení 0,4 s (jako dlaždice). */
  private startBtnDrag(e: PointerEvent, stage: HTMLElement, el: HTMLElement): void {
    const c0 = { x: e.clientX, y: e.clientY };
    const q0 = this.stageAt(stage, e.clientX, e.clientY);
    const mouse = e.pointerType === "mouse";
    let armed = mouse;
    let moved = false;
    let last = { x: 0, y: 0 };
    // Vypnuté Přichytávat: tlačítko a pilulka jdou položit přesně, bez mřížky (komenty O76, O77).
    const snap = (v: number) => (imgEdit.nosnap ? Math.round(v) : Math.round(v / GRID) * GRID);
    const sm = el.dataset.smi
      ? this.schemaMarks().find((x) => x.id === el.dataset.smi)
      : undefined;
    const bx = sm ? Number(sm.x ?? 40) : Number(el.dataset.x);
    const by = sm ? Number(sm.y ?? 40) : Number(el.dataset.y);
    // Pilulka: poloha je střed a velikost zmenšená (--_s); tlačítko: levý horní roh.
    const smBox = sm ? this.smSize.get(sm.id) : undefined;
    const bw = smBox ? smBox[0] : el.offsetWidth;
    const bh = smBox ? smBox[1] : el.offsetHeight;
    const ox = smBox ? bw / 2 : 0;
    const oy = smBox ? bh / 2 : 0;
    const timer = mouse
      ? 0
      : window.setTimeout(() => {
          armed = true;
          this.touchLock = true;
          el.classList.add("lift");
          try {
            haptic("light");
          } catch {
            /* bez vibrace */
          }
        }, 400);
    if (mouse) e.preventDefault();
    const move = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - c0.x, ev.clientY - c0.y) > 10) moved = true;
      if (!armed) {
        if (moved) window.clearTimeout(timer);
        return;
      }
      if (!moved) return;
      ev.preventDefault();
      try {
        if (!stage.hasPointerCapture(ev.pointerId)) stage.setPointerCapture(ev.pointerId);
      } catch {
        /* bez zachycení */
      }
      this.edgeTrack(stage, ev.clientX, ev.clientY, place);
    };
    // Koment 527: posun z aktuálního měřítka; za okrajem schéma roste, dokud tam ukazatel zůstane.
    const place = (q: [number, number]) => {
      last = { x: q[0] - q0[0], y: q[1] - q0[1] };
      if (sm) {
        el.style.setProperty("--_dx", `${last.x}px`);
        el.style.setProperty("--_dy", `${last.y}px`);
      } else el.style.transform = `translate(${last.x}px, ${last.y}px)`;
      // Koment O91: tlačítko se při zapnutém Přichytávat srovná s dlaždicemi a ostatními tlačítky (vodicí čára).
      if (!sm) {
        const at = alignAt();
        this.guide = at && (at.h !== undefined || at.v !== undefined) ? { h: at.h, v: at.v } : undefined;
      }
      if (Number.isFinite(bx) && Number.isFinite(by)) {
        this.liveBox = {
          x0: bx + last.x - ox,
          y0: by + last.y - oy,
          x1: bx + last.x - ox + bw + (smBox ? 0 : 20),
          y1: by + last.y - oy + bh + (smBox ? 0 : 20),
        };
        this.redraw();
      }
    };
    const alignAt = () => {
      if (imgEdit.nosnap || !Number.isFinite(bx) || !Number.isFinite(by)) return undefined;
      const L = this.lastLayout;
      const k = Number(el.dataset.btn);
      const others = [...(L?.geo ?? []), ...(L?.btns ?? []).filter((q) => q.k !== k)].map((q) => ({ x: q.x, y: q.y, w: q.w, h: q.h }));
      return alignBox({ x: bx + last.x, y: by + last.y, w: bw, h: bh }, others, this.snapTol());
    };
    const up = (ev: PointerEvent) => {
      this.edgeStop();
      window.clearTimeout(timer);
      this.touchLock = false;
      if (this.guide) this.guide = undefined;
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      el.classList.remove("lift");
      el.style.transform = "";
      el.style.removeProperty("--_dx");
      el.style.removeProperty("--_dy");
      if (this.liveBox) {
        this.liveBox = undefined;
        this.requestUpdate();
      }
      if (ev.type === "pointercancel") return;
      const smi = el.dataset.smi;
      // Ťuknutí vybere (koment 505: nastavení, Odstranit, Delete).
      if (!moved) {
        if (smi) {
          this.selectSm(smi);
          this.emitEdit({ kind: "select_sm", id: smi });
        } else {
          this.selectBtn(Number(el.dataset.btn));
          this.emitEdit({ kind: "select_btn", index: Number(el.dataset.btn) });
        }
        return;
      }
      if (!armed) return;
      // Vypnuté Přichytávat: tlačítko a pilulka jdou položit přesně, bez mřížky (komenty O76, O77).
      if (smi) {
        const m = this.schemaMarks().find((x) => x.id === smi);
        this.emitEdit({
          kind: "smark",
          id: smi,
          x: snap(Number(m?.x ?? 40) + last.x),
          y: snap(Number(m?.y ?? 40) + last.y),
        });
        return;
      }
      const at = alignAt();
      this.emitEdit({ kind: "button", index: Number(el.dataset.btn), x: at ? at.x : snap(Number(el.dataset.x) + last.x), y: at ? at.y : snap(Number(el.dataset.y) + last.y) });
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  }

  private renderButtons(): TemplateResult | typeof nothing {
    const all = (Array.isArray(this.hc.buttons) ? this.hc.buttons : []) as HeatButton[];
    const list = all.map((b, k) => ({ b, k })).filter(({ b }) => b && (b.entity || b.tap_action) && b.place !== "schema");
    const legacy = this.hc.buttons_style;
    if (!list.length || legacy === "none" || this.hc.buttons_show === false || this.hc.flow_buttons === false) return nothing;
    // Řada jako režimy karty Audio (připomínky 34, 36); vzhled a šířka u každého tlačítka (95, 98),
    // animace podle stavu „btn<číslo>“ (99).
    // Za sebou (výchozí): tlačítko jen tak široké jako obsah, jako na kartě Termostat (připomínky 151, 164).
    return html`<div class="modes hmodes ${this.hc.buttons_layout === "fill" ? "fill" : "inline"}" part="buttons">
      ${list.map(({ b, k }) => {
        const on = this.isOn(b.entity);
        const name = this.btnName(b);
        const look = b.style ?? (legacy === "stack" || legacy === "icon" ? legacy : "label");
        const tap = b.tap_action ? () => this.runAction(b.tap_action!, b.entity, name) : b.entity ? () => void this.toggleEntity(b.entity!, name, confirmOf(b)) : undefined;
        const hold = b.hold_window ? () => this.openWindow(b.hold_window!) : b.hold_action ? () => this.runAction(b.hold_action!, b.entity, name) : b.entity ? () => this.moreInfoOf(b.entity) : undefined;
        const pr = press(tap, hold);
        const rule = this.ruleLook(`btn${k}`);
        const fixed = b.width === "fixed";
        const style = [on && b.color ? (b.color_target === "bg" ? `background:${b.color};color:var(--vi-color-on-light, #111)` : `--_ic:${b.color}`) : "", fixed ? `flex:none;width:${Math.max(44, Number(b.width_px) || 120)}px` : "", rule.style].filter(Boolean).join(";");
        return html`<button type="button" class="mode b-${look} ${on ? "active" : ""} ${rule.cls}" style=${style} aria-pressed=${on ? "true" : "false"} aria-label=${name}
          @pointerdown=${pr.down} @pointermove=${pr.move} @pointerup=${pr.up} @pointercancel=${pr.up} @click=${pr.click} @contextmenu=${pr.contextmenu} @keydown=${pr.keydown}>
          ${b.icon ? html`<vi-icon .icon=${b.icon} ?on=${on}></vi-icon>` : nothing}${look === "icon" && b.icon ? nothing : html`<span>${name}</span>`}
        </button>`;
      })}
    </div>`;
  }

  /**
   * Štítky stavu (připomínka 62): každá běžící část zvlášť, pořadí a výběr v `tag_items`
   * (id částí a „cooling“), rozložení za sebou nebo roztažené na šířku.
   */
  private renderTags(): TemplateResult {
    const ps = this.parts();
    const ids = tagOrder(ps, this.hc.tag_items);
    const chips: TemplateResult[] = [];
    const hide = Array.isArray(this.hc.tag_hide) ? this.hc.tag_hide : [];
    for (const id of ids) {
      if (hide.includes(id)) continue;
      if (id === "cooling") {
        if (this.isRun(this.hc.cooling)) chips.push(html`<span class="htag cold">${this.hc.tag_plain ? nothing : html`<vi-icon .icon=${"mdi:snowflake"}></vi-icon>`}${this.t("heat.cooling")}</span>`);
        continue;
      }
      const p = ps.find((q) => q.id === id);
      if (!p || !this.running(p)) continue;
      const cls = p.type === "circulation" ? "vio" : "hot";
      chips.push(html`<span class="htag ${cls}">${this.hc.tag_plain ? nothing : html`<vi-icon .icon=${p.icon || ICON_OF[p.type]} ?still=${true}></vi-icon>`}${this.partName(p)}</span>`);
    }
    if (!chips.length) chips.push(html`<span class="htag">${this.t("heat.idle")}</span>`);
    return html`<div class="htags ${this.hc.tag_layout === "fill" ? "fill" : ""}" part="tags">${chips}</div>`;
  }

  private renderHeader(): TemplateResult | typeof nothing {
    const c = this.hc;
    const out = c.outdoor_entity && c.outdoor_show !== "none" ? (c.outdoor_show ?? "both") : undefined;
    const season = c.season_entity && c.season_show !== "none" ? (c.season_show ?? "both") : undefined;
    const tog = this.renderTodayToggle();
    if (!out && !season && !c.name) return tog === nothing ? nothing : html`<div class="tdrow">${tog}</div>`;
    // Energie (návrh 14, bod 4): ťuknutí a podržení na název (výchozí nic). Topení beze změny.
    const tg = this.imageAllowed() && c.name ? this.gestures("name", undefined, c.name) : {};
    const tp = press(tg.tap, tg.hold);
    const tc = !!(tg.tap || tg.hold);
    const title = c.name ? html`<div class="title htitle ${tc ? "tap" : ""}" part="title" role=${tc ? "button" : nothing} tabindex=${tc ? 0 : nothing} @pointerdown=${tc ? tp.down : nothing} @pointermove=${tc ? tp.move : nothing} @pointerup=${tc ? tp.up : nothing} @pointercancel=${tc ? tp.up : nothing} @click=${tc ? tp.click : nothing} @contextmenu=${tc ? tp.contextmenu : nothing} @keydown=${tc ? tp.keydown : nothing}>${c.name}</div>` : nothing;
    // Přepínač Teď / Dnes: v řádku s venkovní teplotou vpravo (30. 11.); bez ní vedle názvu.
    if (!out && !season) return tog === nothing ? title : html`<div class="tdrow">${title}${tog}</div>`;
    const summer = this.isOn(c.season_entity) !== (c.season_on === "winter");
    const label = c.outdoor_label === false ? undefined : c.outdoor_label || this.t("heat.outdoor");
    const seasonText = summer ? c.season_texts?.on ?? this.t("heat.summer") : c.season_texts?.off ?? this.t("heat.winter");
    // Ikony Vi (připomínky 2 a 3): vločka v zimě, slunce v létě, teploměr s mrakem venku.
    return html`${title}<div class="hhead ${c.header_icons === "plain" ? "plain" : ""}" part="head">
      <div class="hwx">
        ${out && out !== "value" ? html`<vi-icon .icon=${"vi:outdoor-temp"} on></vi-icon>` : nothing}
        ${out && out !== "icon"
          ? html`<div><b>${this.fieldText({ entity: c.outdoor_entity })}</b>${label ? html`<span class="hlabel">${label}</span>` : nothing}</div>`
          : nothing}
      </div>
      ${season
        ? html`<div class="hper" title=${seasonText}>
            ${season !== "icon" ? html`<div><span>${this.t("heat.season")}</span><b>${seasonText}</b></div>` : nothing}
            ${season !== "text" ? html`<vi-icon .icon=${summer ? "vi:season-summer" : "vi:season-winter"} on aria-label=${seasonText}></vi-icon>` : nothing}
          </div>`
        : nothing}
      ${tog}
    </div>`;
  }

  /** Bez částí schématu karta ukáže hlášku (Obrázková karta části nemá). */
  protected needsParts(): boolean {
    return true;
  }

  protected renderCard(): TemplateResult {
    const c = this.hc;
    this.loadDay();
    if (this.schemaOnly && this.imageMode()) return html`<div class="card heat fsonly">${this.renderImageSchema("", "")}</div>`;
    // V náhledu editoru zůstane prázdné schéma vidět (připomínka 56: odebrat jde i všechny části).
    if (this.needsParts() && !this.parts().length && !inEditorPreview(this)) return this.renderMessage(this.t("heat.no_parts"));
    if (c.view === "compact" || c.view === "minimal") return this.renderCompact(c.view === "minimal");
    const cardRule = this.ruleLook("card");
    const schemaRule = this.ruleLook("schema");
    const list = c.view === "list";
    const L = list ? this.schemaLayout() : this.fitLayout(this.schemaLayout());
    this.lastLayout = L;
    // Telefon na šířku: automaticky přes celou obrazovku (volba Auto fullscreen; starší mobile: landscape).
    // Vlastní schéma v náhledu editoru: celou obrazovku dělá editor, náhled ji nepřebírá (telefon na šířku, 29. 11.).
    // Energie: karta z nástěnky se při otevřeném editoru karty přes celou obrazovku neroztáhne – překryla by editor
    // a ukazovala uloženou (starou) konfiguraci (29. 11.). Topení je hotové, zůstává beze změny.
    const land = (c.auto_fullscreen === true || c.mobile === "landscape") && this.isLandscapePhone() && !(this.imageMode() && inEditorPreview(this)) && !haEditDialogOpen();
    this.land = land;
    // Telefon: zmenšit na šířku (výchozí), posouvat prstem (nejméně 70 %), na šířku přes celou obrazovku (vejde se i na výšku).
    // Celá obrazovka (26. 11. 2026: co největší): bez stropu 1,4 a jen malé okraje (výřez kamery).
    // Koment 488: schéma na celou šířku karty (strop 3), vystředěné.
    const edit = this.editing();
    const [ox, oy] = edit && !list ? this.liveShift() : [0, 0];
    this.liveOff = [ox, oy];
    const VW = L.W + ox;
    const VH = L.H + oy;
    // Koment O151: na celé obrazovce je historie po stranách, když je tam místo; schéma má celou výšku.
    this.rpSide = land && this.replaySide(this.imageMode() ? 1 : VW, this.imageMode() ? this.imgRatio : VH);
    let scale = land
      ? Math.min(3, (window.innerWidth - 40 - (this.rpSide ? 2 * RP_SIDE : 0)) / VW)
      : this.stageWidth
        ? Math.min(3, this.stageWidth / VW)
        : 1;
    // Posuvníky jen s volbou Telefon → Posouvat (připomínka 28: posuvníky nechce).
    // Posouvání prstem zrušeno (připomínka 158): schéma se vždy zmenší na šířku.
    // Na celé obrazovce se vejde i výška (pod schématem zbude místo na tlačítka).
    if (land)
      scale = Math.min(
        scale,
        (window.innerHeight -
          (this.hasButtons() ? 84 : 16) -
          (this.replayOn() && !this.rpSide ? 56 : 0)) /
          VH,
      );
    // Úpravy Zjednodušeného schématu přes celou obrazovku: celé schéma se vejde i na výšku
    // (telefon na šířku ho dřív ořízl dole; 30. 11.). Pod ním zůstane místo na lištu.
    if (this.schemaOnly && !land)
      scale = Math.min(
        scale,
        Math.max(
          120,
          // Koment 524: na PC jsou seznamy vpravo, schéma smí na celou výšku okna (pod lištou).
          this.coarse()
            ? window.innerHeight * this.fsFrac - (this.fsFrac < 1 ? 70 : 150)
            : window.innerHeight - 110,
        ) / VH,
      );
    // #287: přiblížení v Upravit schéma (dva prsty, kolečko myši); okno zůstane, obsah se posouvá.
    const zoomOn = this.schemaOnly && !land && !list;
    const baseH = VH * scale;
    if (zoomOn) scale *= this.fsZoom;
    this.stageScale = scale;
    if (edit) this.announceLayout(L);
    const tileR = c.tile_shape === "square" ? "6px" : c.tile_shape === "soft" ? "14px" : "";
    // #282: Upravit schéma nad kartou vlevo (nevypadá jako součást karty).
    return html`${land || list ? nothing : this.schemaTools()}<div class="card heat ${cardRule.cls} ${land ? "land" : ""} ${this.ibgOn() ? "ibg" : ""} ${list || land ? "" : "wide"} ${this.replayT !== undefined ? "replaying" : ""}" part="card" style=${`${cardRule.style ?? ""}${tileR ? `;--_tile-r:${tileR}` : ""}${this.selBgStyle()}`} popover=${land ? "manual" : nothing} @click=${land ? this.goFullscreen : nothing}>
      ${this.cardBlocks(land, html`      ${land || this.statusPos() !== "top" || this.ibgOn() ? nothing : this.renderStatus()}
      ${wrapStatusSide(land ? nothing : this.renderStatus(), this.statusPos(), list
        ? this.renderList()
        : this.imageMode()
        ? this.renderImageSchema(`${this.schemaBgCls()} ${schemaRule.cls}`, `${this.schemaBgStyle()}${schemaRule.style ?? ""}`)
                : html`${edit ? this.addBar() : nothing}
                    <div
                      class="stage-wrap ${edit ? "editing" : ""} ${zoomOn && this.fsZoom > 1 ? "zoomed" : ""} ${this.schemaBgCls()} ${schemaRule.cls}"
                      style="height:${zoomOn ? baseH : VH * scale}px;${this.schemaBgStyle()}${schemaRule.style}"
                      @pointerdown=${{ capture: true, handleEvent: (e: PointerEvent) => {
                        if (zoomOn && e.button === 1) return this.onPanDown.handleEvent(e);
                        if (edit && !(e.target as Element).closest(".stage, .pmenu") && !this.addMode) this.clearSel();
                      } }}
                      @wheel=${zoomOn ? this.onZoomWheel : nothing}
                      @touchstart=${zoomOn ? this.onZoomTouch : nothing}
                      @touchmove=${zoomOn ? this.onZoomTouch : nothing}
                      @touchend=${zoomOn ? this.onZoomTouch : nothing}
                    >
                      <div
                        class="stage-size"
                        style="width:${VW * scale}px;height:${VH * scale}px;margin:0 auto"
                      >
                        <div
                          class="stage ${edit && this.addMode ? `padd padd-${this.addMode}` : ""}"
                          style="width:${L.W}px;height:${L.H}px;transform:scale(${scale})${ox || oy ? ` translate(${ox}px, ${oy}px)` : ""}"
                          @pointerdown=${this.onStageDown}
                          @pointermove=${edit && this.addMode ? this.onStageMove : nothing}
                        >
                          ${edit && this.addMode === "pipe" ? html`<div class="padhit" style="left:${-ox}px;top:${-oy}px;width:${VW}px;height:${VH}px"></div>` : nothing}
                          ${this.stageBackdrop(L)}
                          ${this.renderPipes(L)}
                          ${L.geo.map((g) =>
                            this.safePart(
                              this.parts().find((p) => p.id === g.id)!,
                              g,
                            ),
                          )}
                          ${(L.btns ?? []).map((g) => this.schemaButton(g))}
                          ${this.schemaMarks().map((m, mi) => this.markEl(m, mi, { edit, th: this.powerThreshold(), attr: "smi", pos: `left:${Number(m.x ?? 40)}px;top:${Number(m.y ?? 40)}px;--_zoom:1`, lift: false, sel: edit && this.selSm === m.id, dim: false }))}
                          ${this.renderNodes(L)}
                        </div>
              </div>
                      ${edit ? this.renderPipeTools(scale, VW, VH) : nothing}
                    </div>`,
          )}`,
        )}
      ${this.renderReplay()}
      ${c.curve?.show ? html`<div class="hcurve">${renderCurve({ key: this, hass: this.hass, t: (k, v) => this.t(k, v), requestUpdate: () => this.requestUpdate() }, c.curve, (a, e) => this.runAction(a, e, ""), (d, s, data) => this.callService(d, s, data))}</div>` : nothing}
      ${this.hc.tags === true ? this.renderTags() : nothing}
      ${land || this.energy() || !careOn(c as CareConfig) ? nothing : html`<vi-care .hass=${this.hass} .config=${c} .owner=${c.entity || c.name || "heating"}></vi-care>`}
      ${!land && this.statusPos() === "bottom" ? this.renderStatus() : nothing}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  private land = false;

  /** #287: přiblížení schématu v Upravit schéma (1–4×) a bod, který má zůstat pod prstem / kurzorem. */
  private fsZoom = 1;
  private zoomAnchor?: { x: number; y: number; cx: number; cy: number };
  private pinch?: { d: number; z: number; x: number; y: number };

  /** Měřítko obsahu: Zjednodušené = měřítko schématu, Vlastní (v1) = násobek šířky obrázku. */
  private zoomScale(): number {
    return this.imageMode() ? this.fsZoom : this.stageScale || 1;
  }

  private setZoom(z: number, wrap: HTMLElement, cx: number, cy: number): void {
    const nz = Math.min(4, Math.max(1, z));
    if (Math.abs(nz - this.fsZoom) < 0.001) return;
    const sc = this.zoomScale();
    this.zoomAnchor = { x: (wrap.scrollLeft + cx) / sc, y: (wrap.scrollTop + cy) / sc, cx, cy };
    this.fsZoom = nz;
    this.requestUpdate();
  }

  private onZoomWheel = (e: WheelEvent): void => {
    const wrap = e.currentTarget as HTMLElement;
    e.preventDefault();
    const r = wrap.getBoundingClientRect();
    this.setZoom(this.fsZoom * Math.exp(-e.deltaY * 0.0015), wrap, e.clientX - r.left, e.clientY - r.top);
  };

  /** Stisknuté kolečko a tah = posun přiblíženého obrázku; body ani prvky se při tom nemění (koment 632). */
  private onPanDown = {
    capture: true,
    handleEvent: (e: PointerEvent): void => {
      if (e.button !== 1 || this.fsZoom <= 1) return;
      const wrap = e.currentTarget as HTMLElement;
      e.preventDefault();
      e.stopPropagation();
      const from = { x: e.clientX + wrap.scrollLeft, y: e.clientY + wrap.scrollTop };
      const move = (m: PointerEvent): void => {
        wrap.scrollLeft = from.x - m.clientX;
        wrap.scrollTop = from.y - m.clientY;
      };
      const end = (): void => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
    },
  };

  /** Dva prsty: přiblížení i posun (bod pod prsty na začátku zůstane pod nimi). */
  private onZoomTouch = (e: TouchEvent): void => {
    const wrap = e.currentTarget as HTMLElement;
    if (e.touches.length !== 2) {
      this.pinch = undefined;
      return;
    }
    e.preventDefault();
    const [a, b] = [e.touches[0], e.touches[1]];
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
    const r = wrap.getBoundingClientRect();
    const cx = (a.clientX + b.clientX) / 2 - r.left;
    const cy = (a.clientY + b.clientY) / 2 - r.top;
    if (!this.pinch || e.type === "touchstart") {
      const sc = this.zoomScale();
      this.pinch = { d, z: this.fsZoom, x: (wrap.scrollLeft + cx) / sc, y: (wrap.scrollTop + cy) / sc };
      this.imgPinchCancel();
      return;
    }
    this.fsZoom = Math.min(4, Math.max(1, this.pinch.z * (d / this.pinch.d)));
    this.zoomAnchor = { x: this.pinch.x, y: this.pinch.y, cx, cy };
    this.requestUpdate();
  };

  /** Druhý prst na obrázku: rozdělaný tah ani podržení se nedokončí (v1). */
  private imgPinchCancel(): void {
    if (!this.imageMode()) return;
    this.imgTap = undefined;
    for (const h of [this.ptHold, this.mkHold, this.imgSeg]) if (h) window.clearTimeout(h.timer);
    this.ptHold = undefined;
    this.mkHold = undefined;
    this.imgSeg = undefined;
    this.imgDrag = undefined;
    this.imgDraft = undefined;
    this.imgHot = undefined;
  }

  /** Koment 560: odložené ťuknutí (výběr, zrušení výběru, nový bod) – provede se až po zvednutí prstu. */
  private imgTap?: { x: number; y: number; run: () => void };

  private deferTap(e: PointerEvent, run: () => void): void {
    this.imgTap = { x: e.clientX, y: e.clientY, run };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
  }

  /** Koment 560: střed přiblížení zůstane na místě, i když se rámeček změní (panel ⚙ po výběru cesty). */
  private zoomEl?: HTMLElement;
  private zoomRo?: ResizeObserver;
  private zoomKeep?: { fx: number; fy: number; w: number; h: number };

  private onZoomScroll = (): void => {
    const w = this.zoomEl;
    if (!w) return;
    const k = this.zoomKeep;
    // Rámeček změnil velikost: polohu obnoví až ResizeObserver (posun od prohlížeče ji nepřepíše).
    if (k && (k.w !== w.clientWidth || k.h !== w.clientHeight)) return;
    this.zoomRecord(w);
  };

  private zoomRecord(w: HTMLElement): void {
    this.zoomKeep = {
      fx: (w.scrollLeft + w.clientWidth / 2) / Math.max(1, w.scrollWidth),
      fy: (w.scrollTop + w.clientHeight / 2) / Math.max(1, w.scrollHeight),
      w: w.clientWidth,
      h: w.clientHeight,
    };
  }

  private zoomRestore(): void {
    const w = this.zoomEl;
    const k = this.zoomKeep;
    if (!w) return;
    if (k && this.fsZoom > 1) {
      w.scrollLeft = k.fx * w.scrollWidth - w.clientWidth / 2;
      w.scrollTop = k.fy * w.scrollHeight - w.clientHeight / 2;
    }
    this.zoomRecord(w);
  }

  private syncZoomKeep(): void {
    const w = this.imageMode() ? ((this.shadowRoot?.querySelector(".izoom") as HTMLElement | null) ?? undefined) : undefined;
    if (w === this.zoomEl) return;
    this.zoomRo?.disconnect();
    this.zoomEl?.removeEventListener("scroll", this.onZoomScroll);
    this.zoomEl = w;
    this.zoomRo = undefined;
    if (!w) {
      this.zoomKeep = undefined;
      return;
    }
    w.addEventListener("scroll", this.onZoomScroll, { passive: true });
    this.zoomRo = new ResizeObserver(() => this.zoomRestore());
    this.zoomRo.observe(w);
    this.zoomRestore();
  }

  private applyZoomAnchor(): void {
    const an = this.zoomAnchor;
    if (!an) return;
    this.zoomAnchor = undefined;
    const wrap = this.shadowRoot?.querySelector(this.imageMode() ? ".izoom" : ".stage-wrap") as HTMLElement | null;
    if (!wrap) return;
    const sc = this.zoomScale();
    wrap.scrollLeft = an.x * sc - an.cx;
    wrap.scrollTop = an.y * sc - an.cy;
    if (wrap === this.zoomEl) this.zoomRecord(wrap);
  }

  private hasButtons(): boolean {
    const b = this.hc.buttons;
    return Array.isArray(b) && b.some((x) => x && (x.entity || x.tap_action) && x.place !== "schema") && this.hc.buttons_style !== "none" && this.hc.buttons_show !== false;
  }

  /**
   * Přes celou obrazovku: karta jde do horní vrstvy prohlížeče (nad lištu HA a menu, Chrome 114+).
   * Lišty prohlížeče skryje až první ťuknutí (prohlížeč celou obrazovku bez ťuknutí nedovolí).
   */
  private syncFullscreen(): void {
    if (!this.land && !this.schemaOnly && !imgFsOpen && fsState.went && document.fullscreenElement) {
      fsState.went = false;
      void document.exitFullscreen?.().catch(() => undefined);
    }
    const el = this.shadowRoot?.querySelector(".card.heat") as (HTMLElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!el?.showPopover) return;
    try {
      const open = el.matches(":popover-open");
      if (this.land && !open) el.showPopover();
      if (!this.land && open) el.hidePopover?.();
    } catch {
      /* bez horní vrstvy zůstane position: fixed */
    }
  }

  /**
   * Až po dokončeném ťuknutí (koment O153): při položení prstu prohlížeč první žádost odmítl a prošla až další –
   * třeba při chycení posuvníku, stránka problikla a tažení se přerušilo. Z posuvníku se nežádá nikdy.
   */
  private goFullscreen = {
    capture: true,
    handleEvent: (e: Event): void => {
      if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
      if (e.composedPath().some((n) => n instanceof Element && n.classList.contains("slider"))) return;
      fsState.went = true;
      void document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => (fsState.went = false));
    },
  };

  /** Telefon na šířku (nízké okno): schéma přes celou obrazovku. */
  private isLandscapePhone(): boolean {
    try {
      return window.matchMedia("(orientation: landscape) and (max-height: 560px)").matches;
    } catch {
      return false;
    }
  }

  private onResize = (): void => this.requestUpdate();

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has("config") && !this.imgDrag) this.imgDraft = undefined;
    // Přehrát den: karta kreslí stejným kódem, jen se stavy entit z vybrané chvíle (živý hass zůstává uložený).
    if (changed.has("hass") && this.hass !== this.replayHass) this.liveHass = this.hass;
    // Přehrávání vypnuté nebo jiná podoba karty: lišta zmizí, proto zpět na živé stavy.
    if (this.replayT !== undefined && !this.replayOn()) {
      this.replayStop();
      this.replayT = undefined;
    }
    if (this.replayT !== undefined && this.liveHass) {
      this.replayHass = this.buildReplayHass(this.liveHass, this.replayT);
      this.hass = this.replayHass;
    } else if (this.liveHass && this.hass !== this.liveHass) {
      this.replayHass = undefined;
      this.hass = this.liveHass;
    }
  }

  // ---------- Přehrát den (návrh 34, bod 14) ----------

  /** Chvíle, kterou karta ukazuje (ms); undefined = živě. */
  private replayT?: number;
  private replayPlaying = false;
  private replayTimer?: number;
  /** Rychlost přehrávání (koment O53): 1× = den za 48 s. */
  private replaySpeed = 1;
  /** Tlačítko rychlosti je právě držené (nabídka se otevře až po puštění). */
  private rpHeld = false;
  /** Lišta otevřená i živě (podoba „collapse“ po ťuknutí na Historie dne). */
  private replayOpen = false;
  private liveHass?: HomeAssistant;
  private replayHass?: HomeAssistant;
  private replayHistory = new HistoryLoader(() => this.requestUpdate());
  private static readonly REPLAY_H = 24;
  private static readonly REPLAY_SPEEDS = [1, 2, 3, 5, 10];

  private replayOn(): boolean {
    return this.hc.replay?.show === true && this.hc.view !== "compact" && this.hc.view !== "minimal" && this.hc.view !== "list";
  }

  /** Koment O151: lišta historie po stranách schématu (telefon na šířku), když tam schéma vyjde větší než s lištou dole. */
  private rpSide = false;
  private replaySide(w: number, h: number): boolean {
    if (!this.replayOn() || !(w > 0) || !(h > 0)) return false;
    const W = window.innerWidth - 40;
    const H = window.innerHeight - (this.hasButtons() ? 84 : 16);
    return Math.min((W - 2 * RP_SIDE) / w, H / h) >= Math.min(W / w, (H - 56) / h);
  }

  /** Entity karty (všechny texty v nastavení, které jsou entitou v HA). */
  private replayIds(hass: HomeAssistant): string[] {
    const out = new Set<string>();
    const walk = (v: unknown, depth: number): void => {
      if (depth > 8 || v === null || v === undefined) return;
      if (typeof v === "string") {
        if (/^[a-z_]+\.[a-z0-9_]+$/.test(v) && hass.states?.[v]) out.add(v);
      } else if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
      else if (typeof v === "object") Object.values(v as Record<string, unknown>).forEach((x) => walk(x, depth + 1));
    };
    walk(this.hc, 0);
    return [...out].slice(0, 80);
  }

  private replayLoad(): void {
    const live = this.liveHass ?? this.hass;
    if (!live || !this.replayOn()) return;
    this.replayHistory.update(live, this.replayIds(live).map((id) => ({ id })), ViHeatingCard.REPLAY_H);
  }

  /** Kopie hass se stavy entit platnými v čase t (poslední záznam před ním; bez záznamu stav beze změny). */
  private buildReplayHass(live: HomeAssistant, t: number): HomeAssistant {
    const states = { ...(live.states ?? {}) };
    for (const id of this.replayIds(live)) {
      const pts = this.replayHistory.points(live, id, ViHeatingCard.REPLAY_H);
      let p: Point | undefined;
      for (const q of pts) {
        if (q.t <= t) p = q;
        else break;
      }
      if (p && states[id]) states[id] = { ...states[id], state: p.s, last_changed: new Date(p.t).toISOString() } as HassEntity;
    }
    return { ...live, states };
  }

  private replaySet(t: number | undefined): void {
    this.replayT = t;
    if (t === undefined) this.replayStop();
    this.requestUpdate();
  }

  private replayStop(): void {
    this.replayPlaying = false;
    if (this.replayTimer) window.clearInterval(this.replayTimer);
    this.replayTimer = undefined;
  }

  /** ▶: 24 h zhruba za 48 s krát rychlost (6 min po 200 ms); na konci se zastaví (zůstane v historii). */
  private replayToggle(): void {
    if (this.replayPlaying) {
      this.replayStop();
      this.requestUpdate();
      return;
    }
    const now = Date.now();
    const from = now - ViHeatingCard.REPLAY_H * 3.6e6;
    if (this.replayT === undefined || this.replayT >= now - 60_000) this.replayT = from;
    this.replayPlaying = true;
    this.replayTimer = window.setInterval(() => {
      const next = (this.replayT ?? from) + 6 * 60_000 * this.replaySpeed;
      if (next >= Date.now()) {
        this.replayT = Date.now();
        this.replayStop();
      } else this.replayT = next;
      this.requestUpdate();
    }, 200);
    this.requestUpdate();
  }

  /** Rychlost: ťuknutí další rychlost, podržení nabídka rychlostí (koment O80). */
  private renderReplaySpeed(): TemplateResult {
    const all = ViHeatingCard.REPLAY_SPEEDS;
    const set = (v: number): void => {
      this.replaySpeed = v;
      this.requestUpdate();
    };
    const pr = press(
      () => set(all[(all.indexOf(this.replaySpeed) + 1) % all.length]),
      () => {
        const b = this.shadowRoot?.querySelector<HTMLElement>(".rpspeed");
        if (!b || !floatSupported) return;
        // Koment O96: nabídku otevřít až po puštění – puštění mimo nabídku ji jinak hned zavřelo („klepnutí mimo“).
        const open = () => window.setTimeout(() => toggleFloat(b, "rp-speed"), 0);
        if (!this.rpHeld) return open();
        const up = () => {
          window.removeEventListener("pointerup", up, true);
          window.removeEventListener("pointercancel", up, true);
          this.rpHeld = false;
          open();
        };
        window.addEventListener("pointerup", up, true);
        window.addEventListener("pointercancel", up, true);
      },
    );
    const down = (e: PointerEvent) => {
      this.rpHeld = true;
      pr.down(e);
    };
    const release = (e: PointerEvent) => {
      // Zachytávání na window (výše) si puštění převezme samo; tady jen konec běžného ťuknutí.
      window.setTimeout(() => (this.rpHeld = false), 0);
      pr.up(e);
    };
    return html`<button type="button" class="rpbtn rpspeed" aria-label=${`${this.t("heat.replay_speed")}: ${this.replaySpeed}×`}
        @pointerdown=${down} @pointermove=${pr.move} @pointerup=${release} @pointercancel=${release} @click=${pr.click} @contextmenu=${pr.contextmenu} @keydown=${pr.keydown}>${this.replaySpeed}×</button>
      ${floatSupported
        ? renderFloat({
            id: "rp-speed",
            label: this.t("heat.replay_speed"),
            content: renderPresets({
              items: all.map((v) => ({ name: `${v}×`, value: v, valueText: "" })),
              activeIndex: all.indexOf(this.replaySpeed),
              label: this.t("heat.replay_speed"),
              onSelect: (_it, i) => {
                closeFloat(this, "rp-speed");
                set(all[i]);
              },
            }),
          })
        : nothing}`;
  }

  /** Násobek rychlosti animace toků: při přehrávání podle rychlosti, 1× = jako živě (koment O80). */
  protected flowSpeedK(): number {
    return this.replayPlaying ? this.replaySpeed : 1;
  }

  /** Lišta: ▶ / ❚❚, posuvník času, čas, Teď; štítek Historie / Živě. Na celé obrazovce stejná lišta pod schématem. */
  private renderReplay(): TemplateResult | typeof nothing {
    if (!this.replayOn()) return nothing;
    this.replayLoad();
    const live = this.replayT === undefined;
    const style = this.hc.replay?.style ?? "collapse";
    const lang = this.uiLang();
    const now = Date.now();
    const from = now - ViHeatingCard.REPLAY_H * 3.6e6;
    const t = this.replayT ?? now;
    const clock = (x: number) => {
      try {
        return new Date(x).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
      } catch {
        return new Date(x).toTimeString().slice(0, 5);
      }
    };
    // Štítek Živě / Historie: obě podoby v jedné buňce, šířka podle delší, stojí vždy vpravo (#429, #435).
    const side = this.rpSide;
    const chips = html`<span class="rpchips" role="status">
      <span class="rpchip now ${live ? "" : "off"}">${side ? nothing : "● "}${this.t("heat.replay_live")}</span>
      <span class="rpchip hist ${live ? "off" : ""}" aria-label=${`${this.t("heat.replay_hist")} ${clock(t)}`}>${side ? nothing : `${this.t("heat.replay_hist")} `}${clock(t)}</span>
    </span>`;
    const openBar = () => {
      this.replayOpen = true;
      this.replaySet(now);
    };
    if (live && style === "collapse" && !this.replayOpen) {
      if (side)
        return html`<div class="rplay side ${this.hasButtons() ? "btns" : ""}" part="replay">
          <div class="rpcol">${chips}<button type="button" class="rpbtn" aria-label=${this.t("heat.replay_open")} @click=${openBar}><vi-icon .icon=${"mdi:history"} still></vi-icon></button></div>
        </div>`;
      return html`<div class="rplay" part="replay">
        <div class="rpbar">
          <button type="button" class="rpopen" @click=${openBar}><vi-icon .icon=${"mdi:history"} still></vi-icon>${this.t("heat.replay_open")}</button>
          <span class="rpgap"></span>
          ${chips}
        </div>
      </div>`;
    }
    const pct = ((t - from) / (now - from)) * 100;
    const controls = html`<button type="button" class="rpnow" ?disabled=${live} @click=${() => {
          this.replayOpen = false;
          this.replaySet(undefined);
        }}>${this.t("heat.replay_now")}</button>
        <button type="button" class="rpbtn" aria-label=${this.t(this.replayPlaying ? "heat.replay_pause" : "heat.replay_play")} @click=${() => this.replayToggle()}>
          <vi-icon .icon=${this.replayPlaying ? "mdi:pause" : "mdi:play"} still></vi-icon>
        </button>
        ${this.renderReplaySpeed()}`;
    // Po straně: svislá osa přes celou výšku, dole před 24 h, nahoře teď.
    const len = Math.max(120, window.innerHeight - (this.hasButtons() ? 84 : 16) - 44);
    const range = html`<div class="rprng">${renderSlider({
          min: 0,
          max: 1000,
          step: 1,
          value: Math.round(pct * 10),
          label: this.t("heat.replay_time"),
          hideLabel: true,
          hideValue: true,
          hideValueName: true,
          valueText: clock(t),
          ticks: [],
          active: !live,
          look: this.sliderLookFor("slider"),
          size: `var(${cssVar("size-member-slider")}, ${TOKEN_DEFAULTS["size-member-slider"]})`,
          ...(side ? { vertical: true, vars: { "slider-length": `${len}px` } } : {}),
          onInput: (x) => {
            this.replayStop();
            this.replaySet(from + (x / 1000) * (Date.now() - from));
          },
          onCommit: (x) => this.replaySet(from + (x / 1000) * (Date.now() - from)),
        })}</div>`;
    const cls = `${live ? "live" : "hist"} ${live && style === "dim" ? "dim" : ""}`;
    if (side)
      return html`<div class="rplay side ${this.hasButtons() ? "btns" : ""} ${cls}" part="replay">
        <div class="rpcol">${controls}</div>
        <div class="rpcol">${chips}${range}</div>
      </div>`;
    return html`<div class="rplay ${cls}" part="replay">
      <div class="rpbar">
        ${controls}
        ${range}
        ${chips}
      </div>
    </div>`;
  }

  protected updated(changed: PropertyValues): void {
    this.fitMarks();
    super.updated(changed);
    this.syncFullscreen();
    this.syncZoomKeep();
    this.applyZoomAnchor();
    this.measureStage();
    this.measureIcons();
    this.hookTouch();
    this.measureImgZoom();
    this.measureSchemaMarks();
  }

  /** Koment 547: rozměr pilulek ve schématu, ať je plocha schématu po puštění nezařízne. */
  private smSize = new Map<string, [number, number]>();
  private measureSchemaMarks(): void {
    let change = false;
    for (const el of this.renderRoot.querySelectorAll<HTMLElement>(".stage [data-smi]")) {
      const id = el.dataset.smi!;
      // Skutečná velikost ve schématu (pilulka je zmenšená přes --_s), poloha je její střed.
      const sc = this.stageScale || 1;
      const rc = el.getBoundingClientRect();
      const w = Math.round(rc.width / sc);
      const h = Math.round(rc.height / sc);
      const o = this.smSize.get(id);
      if (!w || (o && o[0] === w && o[1] === h)) continue;
      this.smSize.set(id, [w, h]);
      change = true;
    }
    if (change) this.requestUpdate();
  }

  /** Zvětšení pilulek v celé obrazovce = šířka obrázku / šířka v náhledu editoru. */
  private imgZoom = 1;
  private imgRefW = 0;
  private measureImgZoom(): void {
    if (this.hc?.schema !== "image") return;
    const w = (this.shadowRoot?.querySelector(".ischema") as HTMLElement | null)?.getBoundingClientRect().width ?? 0;
    if (!w) return;
    const key = Array.isArray(this.hc.marks) && this.hc.marks.length ? JSON.stringify(this.hc.marks) : "";
    if (!this.schemaOnly) {
      if (this.editing()) imgPreview.w = w;
      else if (key) imgCardWidth.set(key, w);
      return;
    }
    // Po úpravě prvků už klíč nesedí, proto si okno pamatuje šířku nalezenou při otevření.
    this.imgRefW = imgCardWidth.get(key) ?? this.imgRefW;
    const ref = this.imgRefW || imgPreview.w;
    const z = ref ? Math.round((w / ref) * 100) / 100 : 1;
    if (Math.abs(z - this.imgZoom) > 0.01) {
      this.imgZoom = z;
      this.requestUpdate();
    }
  }

  private trimTries = 0;
  /** Okraje ikon, se kterými se naposledy počítalo rozložení. */
  private trimKey?: string;

  private currentTrimKey(): string {
    return this.parts().map((p) => ICON_TRIM.get(p.icon || ICON_OF[p.type])?.join(",") ?? "").join("|");
  }

  /** Změří prázdné okraje nových ikon dlaždic; když se nějaká změřila, dlaždice se překreslí nižší. */
  /** Nová ikona změřená (třeba jinou kartou): překreslit, když se okraje ikon této karty změnily. */
  trimChanged(): void {
    if (this.trimKey !== undefined && this.trimKey !== this.currentTrimKey()) this.requestUpdate();
  }

  private measureIcons(): void {
    const els = this.shadowRoot?.querySelectorAll(".pico.trim vi-icon, .fic vi-icon") as NodeListOf<HTMLElement & { icon?: string; updateComplete?: Promise<unknown> }> | undefined;
    els?.forEach((el) => {
      if (!el.icon || ICON_TRIM.has(el.icon)) return;
      void el.updateComplete?.then(() => {
        if (measureTrim(el)) for (const c of TRIM_CARDS) c.trimChanged();
        // Ikona ještě není rozložená (karta se teprve vkládá): zkusit znovu za chvíli, nejvýš 20×.
        else if (el.icon && !ICON_TRIM.has(el.icon) && this.trimTries++ < 20) window.setTimeout(() => this.requestUpdate(), 250);
      });
    });
  }

  /**
   * Změří šířku schématu (po překreslení i po změně velikosti). Ochrana proti zacyklení (* připomínka 50 – prohlížeč zamrzl): vyšší karta přidá v okně editoru posuvník, karta se zúží,
   * schéma zmenší, posuvník zmizí, karta se rozšíří… Když se šířka vrací na hodnotu z před chvíle,
   * karta zůstane na užší z obou a kvůli tomu se už znovu nepřekresluje.
   */
  /** Šířka řady Toku tepla (délka potrubí podle karty). */
  private history = new HistoryLoader(() => this.requestUpdate());
  private egHistory = new HistoryLoader(() => this.requestUpdate());

  /** Entita výkonu části pro graf (baterie: jen výkon, ne nabití v %). */
  private powerEntity(p: HeatPartConfig): string | undefined {
    return p.power?.entity ?? (p.type === "battery" ? undefined : p.value?.entity);
  }

  /** Body výkonu v kW, u víc částí stejného druhu součet (krokově na společné časy). */
  private sumPoints(ps: HeatPartConfig[], hq: number, hours: number, now: number): Point[] {
    const lines = ps.flatMap((p) => {
      const id = this.powerEntity(p);
      if (!id) return [];
      const unit = String(this.stateOf(id)?.attributes?.unit_of_measurement ?? "W").toLowerCase();
      const f = (unit === "kw" ? 1 : unit === "mw" ? 1000 : 0.001) * (p.power?.invert ? -1 : 1);
      const pts = this.egHistory.points(this.hass, id, hq).filter((q) => Number.isFinite(q.v));
      return pts.length ? [pts.map((q) => ({ t: q.t, v: q.v * f, s: "" }))] : [];
    });
    if (lines.length < 2) return lines[0] ?? [];
    const n = 144;
    const from = now - hours * 3.6e6;
    const out: Point[] = [];
    for (let i = 0; i <= n; i++) {
      const t = from + ((now - from) * i) / n;
      let sum = 0;
      let any = false;
      for (const l of lines) {
        let v: number | undefined;
        for (const q of l) {
          if (q.t > t) break;
          v = q.v;
        }
        if (v !== undefined) {
          sum += v;
          any = true;
        }
      }
      if (any) out.push({ t, v: sum, s: "" });
    }
    return out;
  }

  /** Graf výkonu pod schématem: výroba, spotřeba, síť, baterie (Energie, ze Senzoru). */
  /** Části karty v pořadí. Energie (návrh 14, bod 3): pořadí part_order a skrytí elements.header / schema; Topení beze změny. */
  private cardBlocks(land: boolean, schema: TemplateResult): TemplateResult {
    const blocks: Record<string, TemplateResult | typeof nothing> = {
      header: land ? nothing : this.ibgOn() ? html`<div class="ibg-top">${this.renderHeader()}${this.statusPos() === "top" ? this.renderStatus() : nothing}</div>` : this.renderHeader(),
      schema,
      graph: land ? nothing : this.energy() ? this.renderEnergyGraph() : this.renderTempGraph(),
      modes: this.renderModeGroups(),
      buttons: this.renderButtons(),
      wear: land ? nothing : (this.renderWearPart() as TemplateResult | typeof nothing),
    };
    // Úpravy přes celou obrazovku (návrh 14, bod 2): jen schéma.
    if (this.schemaOnly) return schema;
    const base = ["header", "schema", "graph", "modes", "buttons", "wear"];
    if (!this.imageAllowed()) return html`${base.map((k) => blocks[k])}`;
    const c = this.hc as { part_order?: string[]; elements?: Record<string, boolean> };
    const saved = Array.isArray(c.part_order) ? c.part_order.filter((k) => base.includes(k)) : [];
    const order = [...saved, ...base.filter((k) => !saved.includes(k))];
    return html`${order.map((k) => ((k === "header" || k === "schema") && c.elements?.[k] === false ? nothing : blocks[k]))}`;
  }

  private tgHistory = new HistoryLoader(() => this.requestUpdate());
  private fc = new ForecastLoader(() => this.requestUpdate());

  /** Návrh 19.4: graf teplot pod schématem Topení – venkovní teplota a hodnoty vybraných částí. */
  private renderTempGraph(): TemplateResult | typeof nothing {
    const g = this.hc.temp_graph;
    if (!g?.show) return nothing;
    const parts = this.parts();
    const all = [...(this.hc.outdoor_entity ? [{ key: "outdoor", id: this.hc.outdoor_entity, name: this.t("heat.outdoor") }] : []), ...parts.filter((p) => p.value?.entity && p.type !== "label").map((p) => ({ key: p.id, id: p.value!.entity!, name: this.partName(p) }))];
    // Výchozí: všechny dlaždice schématu s hodnotou a venkovní teplota (30. 11.).
    const want = Array.isArray(g.series) && g.series.length ? g.series : all.map((x) => x.key);
    const items = all.filter((x) => want.includes(x.key));
    if (!items.length) return nothing;
    const now = Date.now();
    const mid = new Date(now);
    mid.setHours(0, 0, 0, 0);
    const own = Math.round(Math.min(168, Math.max(1, Number(g.hours) || 12)));
    const hours = g.period === "custom" ? own : g.period === "6" ? 6 : g.period === "today" ? Math.max(1, (now - mid.getTime()) / 3.6e6) : 24;
    const hq = Math.ceil(hours);
    this.tgHistory.update(this.hass, items.map((x) => ({ id: x.id })), hq);
    const series = items.map((x, i) => ({ ...x, color: g.colors?.[x.key] || TG_COLORS[i % TG_COLORS.length], points: this.tgHistory.points(this.hass, x.id, hq).filter((q) => Number.isFinite(q.v)) }));
    const label = g.period === "custom" ? this.t("heat.eg_hours_n", { n: String(own) }) : this.t(g.period === "6" ? "heat.eg_6" : g.period === "today" ? "heat.eg_today" : "heat.eg_24");
    const drawn: { points: Point[]; color: string; dashed?: boolean }[] = series.filter((x) => x.points.length).map((x) => ({ points: x.points, color: x.color }));
    // Předpověď (návrh 33, bod 5): navazuje na venkovní teplotu, čárkovaně za „teď“.
    const fut = futureMs(g);
    if (fut) {
      const out = series.find((x) => x.key === "outdoor");
      const fp = futurePoints(out?.points ?? [], this.fc.points(this.hass, g.forecast, g.forecast_attribute), now, fut);
      if (fp.length) drawn.push({ points: fp, color: out?.color ?? TG_COLORS[0], dashed: true });
    }
    const yAxis = g.y_axis ?? "minmax";
    const [lo, hi] = graphRange(drawn, { fromZero: false });
    const ticks = yAxis === "grid" ? graphTicks(lo, hi, 3) : yAxis === "minmax" ? [lo, hi] : [];
    const lang = this.uiLang();
    const fmtC = (v: number) => `${v.toLocaleString(lang, { maximumFractionDigits: 0 })}°`;
    const span = hours * 3.6e6;
    const h = Number.isFinite(g.height) ? Math.min(300, Math.max(40, Number(g.height))) : undefined;
    const lw = Number.isFinite(g.line_width) ? Math.min(6, Math.max(1, Number(g.line_width))) : undefined;
    const gg = this.gestures("graph", undefined, this.t("heat.cpart_graph"));
    const gp = press(gg.tap, gg.hold);
    const gc = !!(gg.tap || gg.hold);
    return html`<div class="vgraph egraph ${gc ? "tap" : ""}" part="graph" role=${gc ? "button" : nothing} tabindex=${gc ? 0 : nothing} @pointerdown=${gc ? gp.down : nothing} @pointermove=${gc ? gp.move : nothing} @pointerup=${gc ? gp.up : nothing} @pointercancel=${gc ? gp.up : nothing} @click=${gc ? gp.click : nothing} @contextmenu=${gc ? gp.contextmenu : nothing} @keydown=${gc ? gp.keydown : nothing} style=${`${h ? `--vi-energy-graph-height:${h}px;` : ""}${lw ? `--vi-graph-line-width:${lw}px;` : ""}`}>
      <div class="eg-head"><span>${label}</span>${g.legend === false ? nothing : html`<span class="eg-leg">${series.map((x) => html`<span><i style=${`background:${x.color}`}></i>${x.name}</span>`)}</span>`}</div>
      <div class="eg-svg">
        ${ticks.map((v) => html`<span class="eg-y" style=${`top:${graphYPercent(v, lo, hi)}%`}>${fmtC(v)}</span>`)}
        ${this.cursorZone(this.tgCursor, (g as { cursor?: boolean }).cursor, now - span, now + fut, series.map((x) => ({ name: x.name, color: x.color, points: x.points, fmt: (v: number) => `${v.toLocaleString(lang, { maximumFractionDigits: 1 })} °C` })), lang, renderGraph({ id: "tg", series: drawn, kind: g.kind ?? "line", hours: hours + fut / 3.6e6, now: now + fut, nowMark: fut ? now : undefined, smooth: g.smooth !== false, fromZero: false, grid: yAxis === "grid" ? 3 : 0, label }))}
      </div>
      ${g.x_axis === "time" ? renderTimeAxis({ cls: "eg-x", hours: span / 3.6e6, fut, now, lang, nowText: this.t("sensor.now") }) : nothing}
    </div>`;
  }

  private renderEnergyGraph(): TemplateResult | typeof nothing {
    const g = (this.hc as { energy_graph?: EnergyGraph }).energy_graph;
    if (!g?.show) return nothing;
    const parts = this.parts();
    const types = (Array.isArray(g.series) && g.series.length ? g.series : (["pv", "home"] as PartType[])).filter((ty) => parts.some((p) => p.type === ty && this.powerEntity(p)));
    if (!types.length) return nothing;
    const now = Date.now();
    const mid = new Date(now);
    mid.setHours(0, 0, 0, 0);
    const own = Math.round(Math.min(168, Math.max(1, Number(g.hours) || 12)));
    const hours = g.period === "custom" ? own : g.period === "6" ? 6 : g.period === "24" ? 24 : Math.max(1, (now - mid.getTime()) / 3.6e6);
    const hq = Math.ceil(hours);
    this.egHistory.update(this.hass, types.flatMap((ty) => parts.filter((p) => p.type === ty).map((p) => ({ id: this.powerEntity(p) ?? "" }))), hq);
    const series = types.map((ty) => ({ ty, color: g.colors?.[ty] || ENERGY_COLOR[ty] || V("color-accent-1", "#35c6ff"), points: this.sumPoints(parts.filter((p) => p.type === ty), hq, hours, now) }));
    const label = g.period === "custom" ? this.t("heat.eg_hours_n", { n: String(own) }) : this.t(g.period === "6" ? "heat.eg_6" : g.period === "24" ? "heat.eg_24" : "heat.eg_today");
    const drawn: { points: Point[]; color: string; dashed?: boolean }[] = series.filter((x) => x.points.length).map((x) => ({ points: x.points, color: x.color }));
    // Předpověď FVE do konce dne (návrh 33, bod 5): jen u období Dnes, ve kW (W se přepočtou).
    let fut = 0;
    if (g.forecast && (g.period ?? "today") === "today" && g.kind !== "bars") {
      const end = mid.getTime() + 24 * 3.6e6;
      fut = Math.max(0, end - now);
      const raw = this.fc.points(this.hass, g.forecast, g.forecast_attribute);
      const big = raw.some((q) => q.v > 100);
      const pv = series.find((x) => x.ty === "pv");
      const fp = futurePoints(pv?.points ?? [], raw.map((q) => (big ? { ...q, v: q.v / 1000 } : q)), now, fut);
      if (fp.length) drawn.push({ points: fp, color: pv?.color ?? ENERGY_COLOR.pv ?? V("color-accent-1", "#35c6ff"), dashed: true });
      else fut = 0;
    }
    const yAxis = g.y_axis ?? (g.grid ? "grid" : "none");
    const fromZero = g.from_zero !== false;
    const [lo, hi] = graphRange(drawn, { fromZero });
    const ticks = yAxis === "grid" ? graphTicks(lo, hi, 3) : yAxis === "minmax" ? [lo, hi] : [];
    const lang = this.uiLang();
    const fmtKw = (v: number) => `${v.toLocaleString(lang, { maximumFractionDigits: Math.abs(hi - lo) < 10 ? 1 : 0 })} kW`;
    const h = Number.isFinite(g.height) ? Math.min(300, Math.max(40, Number(g.height))) : undefined;
    const lw = Number.isFinite(g.line_width) ? Math.min(6, Math.max(1, Number(g.line_width))) : undefined;
    const span = hours * 3.6e6;
    // Ťuknutí a podržení na graf (návrh 14, bod 4): výchozí ťuknutí otevře stránku Energie v HA.
    const gg = this.gestures("graph", undefined, this.t("heat.cpart_graph"), () => this.runAction({ action: "navigate", navigation_path: "/energy" } as HaAction, undefined, ""));
    const gp = press(gg.tap, gg.hold);
    const gc = !!(gg.tap || gg.hold);
    return html`<div class="vgraph egraph ${gc ? "tap" : ""}" part="graph" role=${gc ? "button" : nothing} tabindex=${gc ? 0 : nothing} @pointerdown=${gc ? gp.down : nothing} @pointermove=${gc ? gp.move : nothing} @pointerup=${gc ? gp.up : nothing} @pointercancel=${gc ? gp.up : nothing} @click=${gc ? gp.click : nothing} @contextmenu=${gc ? gp.contextmenu : nothing} @keydown=${gc ? gp.keydown : nothing} style=${`${h ? `--vi-energy-graph-height:${h}px;` : ""}${lw ? `--vi-graph-line-width:${lw}px;` : ""}`}>
      <div class="eg-head"><span>${label}</span>${g.legend === false ? nothing : html`<span class="eg-leg">${series.map((x) => html`<span><i style=${`background:${x.color}`}></i>${this.t(`heat.type_${x.ty}`)}</span>`)}</span>`}</div>
      <div class="eg-svg">
        ${ticks.map((v) => html`<span class="eg-y" style=${`top:${graphYPercent(v, lo, hi)}%`}>${fmtKw(v)}</span>`)}
        ${this.cursorZone(this.egCursor, (g as { cursor?: boolean }).cursor, now - span, now + fut, series.map((x) => ({ name: this.t(`heat.type_${x.ty}`), color: x.color, points: x.points, fmt: (v: number) => `${v.toLocaleString(lang, { maximumFractionDigits: 2 })} kW` })), lang, renderGraph({ id: "eg", series: drawn, kind: g.kind ?? "area", hours: hours + fut / 3.6e6, now: now + fut, nowMark: fut ? now : undefined, smooth: g.smooth !== false, fromZero, grid: yAxis === "grid" ? 3 : 0, label }))}
      </div>
      ${g.x_axis === "time" ? renderTimeAxis({ cls: "eg-x", hours: span / 3.6e6, fut, now, lang, nowText: this.t("sensor.now") }) : nothing}
    </div>`;
  }

  /** Hodnota při přejetí po grafu (sdílený díl parts/graph-cursor.ts, komentář 462). */
  private tgCursor = new GraphCursor(() => this.requestUpdate());
  private egCursor = new GraphCursor(() => this.requestUpdate());

  /** Plocha grafu s kurzorem: přejetí ukáže čáru a hodnoty (vypnout: cursor: false). */
  private cursorZone(cur: GraphCursor, on: boolean | undefined, from: number, to: number, rows: CursorRow[], lang: string | undefined, graph: unknown): TemplateResult {
    if (on === false) return html`${graph}`;
    const h = cur.handlers(from, to);
    return html`<div class="eg-cur gcurz" @pointerdown=${h.down} @pointermove=${h.move} @pointerup=${h.up} @pointercancel=${h.cancel} @pointerleave=${h.leave} @click=${(e: Event) => cur.consumeClick() && e.stopPropagation()}>
      ${graph}${cur.render(from, to, rows, (t) => cursorTime(t, lang))}
    </div>`;
  }

  private flowWidth = 0;

  private measureStage(): void {
    const fw = (this.shadowRoot?.querySelector(".zflow") as HTMLElement | null)?.clientWidth ?? 0;
    if (fw && Math.abs(fw - this.flowWidth) > 2) {
      this.flowWidth = fw;
      this.requestUpdate();
    }
    const w = (this.shadowRoot?.querySelector(".stage-wrap") as HTMLElement | null)?.clientWidth ?? 0;
    if (!w || Math.abs(w - this.stageWidth) <= 1) return;
    const lock = this.widthLock;
    if (lock) {
      // Šířka kmitá mezi dvěma hodnotami: dokud zůstává mezi nimi, nic se nemění.
      if (w >= lock.lo - 1 && w <= lock.hi + 1) return;
      this.widthLock = undefined;
    }
    const now = Date.now();
    if (this.widthBefore && Math.abs(w - this.widthBefore) <= 1 && now - this.widthAt < 1500) {
      const lo = Math.min(w, this.stageWidth);
      this.widthLock = { lo, hi: Math.max(w, this.stageWidth) };
      if (Math.abs(lo - this.stageWidth) > 1) {
        this.stageWidth = lo;
        this.requestUpdate();
      }
      return;
    }
    this.widthBefore = this.stageWidth;
    this.widthAt = now;
    this.stageWidth = w;
    this.requestUpdate();
  }


  static styles = [
    ...ViModeCard.styles,
    curveStyles,
    graphStyles,
    css`
      .bat-bar {
        margin-top: ${tv("space-section")};
      }
      /* Návrh 19.1: přepínač Teď / Dnes v záhlaví. */
      .tdrow {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: ${tv("space-gap-small")};
        margin-bottom: ${tv("space-gap-small")};
      }
      .tdrow > .htitle {
        margin: 0;
        min-width: 0;
      }
      .tdtog {
        flex: none;
        margin-left: auto;
      }
      .hhead:has(> .tdtog) {
        justify-content: flex-start;
      }
      .hhead:has(> .tdtog) > .hper {
        margin-left: auto;
      }
      .hhead .hper + .tdtog {
        margin-left: ${tv("space-gap-small")};
      }
      /* Malý přepínač v záhlaví: .tdtog .lt-seg v segmentStyles (parts/parts-styles.ts). */
      /* Návrh 19.3: baterie s pěti dílky podle nabití. */
      .pbat {
        display: inline-grid;
        place-items: center;
        width: var(--vi-icon-size, 32px);
        height: var(--vi-icon-size, 32px);
        color: ${tv("color-text")};
      }
      .pbat svg {
        overflow: visible;
      }
      .pbat .bcap,
      .pbat .bbody {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.3;
        opacity: 0.85;
      }
      .pbat .bcap {
        fill: currentColor;
        stroke: none;
      }
      .pbat .bcell {
        fill: currentColor;
        opacity: 0.14;
      }
      .pbat .bcell.on {
        fill: var(--_c);
        opacity: 1;
      }
      .pbat.mono .bcell.on {
        fill: currentColor;
      }
      .pbat .bcell.next {
        fill: var(--_c);
        animation: vi-bat-next 1.4s ease-in-out infinite;
      }
      @keyframes vi-bat-next {
        0%,
        100% {
          opacity: 0.15;
        }
        50% {
          opacity: 0.85;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .pbat .bcell.next {
          animation: none;
          opacity: 0.45;
        }
      }
      .hhead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: ${tv("space-row")};
        flex-wrap: wrap;
        margin-bottom: ${tv("space-section")};
      }
      .htitle {
        margin: 0 0 ${tv("space-gap-small")};
        text-align: left;
      }
      .hwx,
      .hper {
        display: flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        --vi-icon-size: 32px;
      }
      .hwx b {
        display: block;
        font-size: ${tv("font-size-value")};
        font-weight: 300;
        font-variant-numeric: tabular-nums;
        line-height: 1.1;
      }
      .hwx span,
      .hper span {
        display: block;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .hper {
        text-align: right;
      }
      /* Záhlaví nízké, ať zbude víc místa schématu (připomínka 45): popisek vedle hodnoty. */
      .hhead {
        margin-bottom: ${tv("space-gap-small")};
        --vi-icon-size: 28px;
      }
      .hwx > div {
        display: flex;
        align-items: baseline;
        gap: ${tv("space-gap-small")};
      }
      .hwx .hlabel {
        display: inline;
      }
      /* Období ve dvou řádcích: nahoře popisek, pod ním Letní / Zimní (koment O75). */
      .hper > div {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        line-height: 1.15;
      }
      /* Ikony záhlaví bez barev (připomínky 37, 38). */
      .hhead.plain vi-icon {
        filter: grayscale(1) brightness(1.25);
      }
      .hmodes {
        margin-top: ${tv("space-section")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .hmodes .mode {
        --vi-icon-size: 20px;
      }
      .hmodes.inline {
        display: flex;
        flex-wrap: wrap;
        width: fit-content;
        max-width: 100%;
        box-sizing: border-box;
      }
      .hmodes.inline .mode {
        flex: 0 1 auto;
        min-width: calc(${tv("size-touch")} * 2.1);
        padding-inline: ${tv("space-row")};
      }
      /* Barva jen ikony zapnutého tlačítka (připomínka 113). */
      .mode vi-icon {
        color: color-mix(in srgb, var(--_ic, currentColor) 70%, currentColor);
      }
      .hmodes .mode.b-stack {
        flex-direction: column;
        gap: 2px;
        min-height: 62px;
      }
      .hmodes .mode.b-icon {
        --vi-icon-size: 24px;
      }
      /* Tlačítko ve schématu (připomínka 64): vzhled jako řada režimů, poloha a velikost z editoru. */
      .mode.sbtn {
        position: absolute;
        z-index: 1;
        min-height: 0;
        min-width: 0;
        padding: 0 8px;
        gap: 6px;
        box-sizing: border-box;
        border-radius: ${tv("radius-row")};
        /* Stejné pozadí jako dlaždice (koment O41), i zapnuté; zapnuté poznáš podle rámečku a ikony. */
        background: linear-gradient(var(--tile-bg, ${tv("color-surface-2")}), var(--tile-bg, ${tv("color-surface-2")})), ${tv("color-surface-base")};
        border: 1px solid var(--tile-line, ${tv("color-border")});
        color: ${tv("color-text")};
        white-space: nowrap;
      }
      /* Koment O355: samotná ikona vyplní tlačítko, ne jen jeho třetinu. */
      .mode.sbtn > vi-icon:only-child {
        --vi-icon-size: calc(var(--_bh, 46px) * 0.62);
      }
      .mode.sbtn.active {
        border-color: color-mix(in srgb, ${tv("color-accent-1")} 60%, transparent);
      }
      .mode.sbtn.noring {
        border-color: var(--tile-line, ${tv("color-border")});
      }
      .card:not(.nohl) .mode.sbtn.active {
        --_selbg: ${tv("color-surface-base")};
        --_selfg: ${tv("color-text")};
      }
      .mode.sbtn.bare {
        background: ${tv("color-surface-base")};
      }
      .mode.sbtn.lit {
        --tile-bg: color-mix(in srgb, var(--_lit, ${tv("color-heat")}) 14%, transparent);
        --tile-line: color-mix(in srgb, var(--_lit, ${tv("color-heat")}) 55%, transparent);
      }
      .mode.sbtn.glass {
        background: linear-gradient(160deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.03));
        border-color: rgba(255, 255, 255, 0.16);
        -webkit-backdrop-filter: blur(10px);
        backdrop-filter: blur(10px);
      }
      .stage-wrap.editing .mode.sbtn {
        cursor: grab;
        touch-action: pan-y;
      }
      .stools {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: ${tv("space-gap-small")};
        margin-bottom: ${tv("space-gap-small")};
      }
      .stools button {
        min-height: ${tv("size-touch")};
        padding: 0 12px;
        border-radius: ${tv("radius-row")};
        border: 1px solid ${tv("color-border")};
        background: ${tv("color-surface-2")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        cursor: pointer;
      }
      .stools button.done {
        border-color: color-mix(in srgb, ${tv("color-accent-1")} 55%, transparent);
      }
      .stools button:disabled {
        opacity: 0.4;
        cursor: default;
      }
      .stools .ihint {
        margin-left: auto;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .stage-wrap.zoomed {
        overflow: auto;
        overscroll-behavior: contain;
      }
      .stage-wrap.zoomed .part.editable,
      .stage-wrap.zoomed .mode.sbtn {
        touch-action: pan-x pan-y;
      }
      .stage-wrap {
        position: relative;
        overflow: hidden;
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .stage {
        position: absolute;
        top: 0;
        left: 0;
        transform-origin: 0 0;
      }
      .pipes,
      .nodes {
        position: absolute;
        inset: 0;
      }
      .stage-size {
        position: relative;
      }
      .padhit {
        position: absolute;
      }
      .stage-wrap.sbg-glass {
        background: linear-gradient(160deg, ${tv("color-highlight")}, transparent 70%), ${tv("color-surface-2")};
        box-shadow: inset 0 0 0 1px ${tv("color-border")};
      }
      .stage-wrap.sbg-color {
        background: var(--_sbg, ${tv("color-panel")});
      }
      .stage-wrap.sbg-none {
        background: transparent;
      }
      .stage-wrap.scroll {
        overflow-x: auto;
        overflow-y: hidden;
        -webkit-overflow-scrolling: touch;
      }
      .stage-wrap.editing {
        background-image: radial-gradient(${tv("color-border")} 1px, transparent 1.2px);
        background-size: 14px 14px;
      }
      .pipes.edit .phit {
        pointer-events: stroke;
        cursor: move;
      }
      .psel {
        fill: none;
        stroke: ${tv("color-accent-1")};
        opacity: 0.5;
        pointer-events: none;
      }
      .phandle {
        pointer-events: all;
        touch-action: none;
        fill: ${tv("color-accent-1")};
        stroke: ${tv("color-light")};
        stroke-width: 1.5;
      }
      .phandle.h {
        cursor: ns-resize;
      }
      .phandle.hit {
        fill: transparent;
        stroke: none;
      }
      .phandle-look {
        pointer-events: none;
        fill: ${tv("color-accent-1")};
        stroke: ${tv("color-light")};
        stroke-width: 1;
      }
      .psplit {
        pointer-events: all;
        touch-action: none;
        fill: transparent;
        cursor: grab;
      }
      .pjoin {
        pointer-events: all;
        touch-action: none;
        fill: transparent;
        cursor: grab;
      }
      .pjoin-look {
        pointer-events: none;
        fill: ${tv("color-light")};
        stroke: ${tv("color-accent-1")};
      }
      .psplit-look {
        pointer-events: none;
        fill: ${tv("color-light")};
        stroke: ${tv("color-accent-2")};
      }
      /* Nabídky ve schématu vzhledem plovoucí nabídky (návrh 20, s6; parts-styles .float). */
      .pmenu {
        position: absolute;
        z-index: 3;
        display: flex;
        gap: ${tv("space-gap-small")};
        padding: ${tv("space-gap-small")};
        border-radius: ${tv("radius-panel")};
        background:
          linear-gradient(160deg, ${tv("color-surface-1")}, ${tv("color-surface-3")}),
          ${tv("color-low-base")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        box-shadow: ${tv("shadow-card")};
        backdrop-filter: blur(${tv("glass-blur")}) saturate(${tv("glass-saturate")});
      }
      .pmenu.psbar {
        left: ${tv("space-gap-small")};
        right: ${tv("space-gap-small")};
        bottom: ${tv("space-gap-small")};
      }
      /* Bod rozdělení je v dolní půlce: lišta nahoře, ať potrubí nezakrývá. */
      .pmenu.psbar.up {
        top: ${tv("space-gap-small")};
        bottom: auto;
      }
      .paddbar {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
        margin-bottom: ${tv("space-gap-small")};
        padding: ${tv("space-gap-small")};
        border-radius: ${tv("radius-row")};
        background: color-mix(
          in srgb,
          ${tv("color-accent-1")} 14%,
          ${tv("color-panel")}
        );
      }
      .paddbar span {
        flex: 1 1 160px;
        font-size: ${tv("font-size-small")};
      }
      .paddbar button {
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border-radius: ${tv("radius-row")};
        border: 0;
        background: ${tv("color-panel")};
        color: ${tv("color-text")};
        font: inherit;
        cursor: pointer;
      }
      .pmenu.psbar {
        align-items: center;
        flex-wrap: wrap;
      }
      .pmenu.psbar span {
        flex: 1 1 140px;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .pmenu button {
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border-radius: ${tv("radius-row")};
        border: 0;
        background: ${tv("color-panel")};
        color: ${tv("color-text")};
        font: inherit;
        font-weight: ${tv("font-weight-label")};
        cursor: pointer;
      }
      .pmenu button:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      .pmenu button.ok {
        background: ${tv("color-accent-2")};
        border-color: transparent;
      }
      .pjoint {
        pointer-events: none;
        fill: ${tv("color-light")};
        stroke: ${tv("color-accent-1")};
      }
      .phandle.v {
        cursor: ew-resize;
      }
      .nodes {
        pointer-events: none;
        z-index: 2;
      }
      .pnode-hit {
        pointer-events: all;
        cursor: move;
        fill: transparent;
      }
      .pnode {
        pointer-events: none;
        fill: ${tv("color-surface-base")};
      }
      /* Koment 505: vybraný uzel, Přidat › Uzel / Potrubí (najetí zvýrazní uzel a potrubí). */
      .pnode-g.sel .pnode,
      .padd-pipe .pnode-g:hover .pnode {
        fill: ${tv("color-accent-1")};
        transform-box: fill-box;
        transform-origin: center;
        transform: scale(1.8);
      }
      .padd {
        cursor: crosshair;
      }
      .padd .part.editable {
        cursor: crosshair;
      }
      .padd-node .part.editable:hover {
        outline: 2px dashed ${tv("color-accent-1")};
        outline-offset: 2px;
      }
      .padd-pipe .pnode-hit {
        cursor: pointer;
      }
      .padd-pipe .pipes.edit .phit:hover {
        stroke: ${tv("color-accent-1")};
        stroke-opacity: 0.35;
      }
      .pdraft {
        fill: none;
        stroke: ${tv("color-accent-1")};
        pointer-events: none;
      }
      .pdraft-pt {
        fill: ${tv("color-accent-1")};
        pointer-events: none;
      }
      .mode.sbtn.bsel,
      .stage .imark.msel {
        outline: 2px solid ${tv("color-accent-1")};
        outline-offset: 3px;
      }
      .stage .imark {
        z-index: 2;
      }
      /* Koment 557: tlačítko vypadá stejně jako ostatní pilulky (bez barevného pozadí a kulatého tvaru). */
      .imark.ibtn {
        cursor: pointer;
      }
      .imark.iicon {
        background: transparent;
        border-color: transparent;
        box-shadow: none;
        padding: 0;
      }
      /* Koment 668: ikona ve schématu je plná (kov namíchaný do tmavé plochy, ne do průhledné), potrubí za ní neprosvítá. */
      .imark.iicon vi-icon {
        --vi-icon-metal-back: ${tv("color-surface-base")};
        --vi-icon-off-opacity: 1;
        --vi-icon-size: 56px;
        width: 56px;
        height: 56px;
      }
      .imark.ilabel {
        background: transparent;
        border-color: transparent;
        box-shadow: none;
        backdrop-filter: none;
        padding: 2px 4px;
      }
      .imark.ilabel b {
        font-size: ${tv("font-size-body")};
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
      }
      .imark.ilabel.drag {
        outline: 1px dashed
          color-mix(in srgb, ${tv("color-text")} 40%, transparent);
      }
      .part.editable {
        cursor: grab;
        touch-action: pan-y;
      }
      .lift {
        filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.6));
        z-index: 3;
        cursor: grabbing;
      }
      /* Přehrát den (návrh 34, bod 14): v historii oranžový štítek a okraj karty, živě zelený štítek. */
      .card.heat.replaying {
        box-shadow: inset 0 0 0 2px color-mix(in srgb, ${tv("status-warn")} 60%, transparent);
      }
      .rplay {
        display: grid;
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-gap")};
      }
      .rpbar {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        min-width: 0;
      }
      .rplay.dim .rpbar > :not(.rpchips):not(.float) {
        opacity: max(0.7, ${tv("text-dim")});
      }
      .rpbtn,
      .rpnow,
      .rpopen {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-width: ${tv("size-touch")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: 999px;
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        font-weight: ${tv("font-weight-label")};
        cursor: pointer;
      }
      .rpbtn {
        padding: 0;
      }
      .rpspeed {
        font-variant-numeric: tabular-nums;
      }
      .rpopen {
        justify-self: start;
      }
      .rpbtn:focus-visible,
      .rpnow:focus-visible,
      .rpopen:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      .rprng {
        flex: 1;
        min-width: 0;
      }
      .rpgap {
        flex: 1;
      }
      .rprng .slider {
        margin-top: 0;
      }
      .rpnow:disabled {
        opacity: 0.4;
        cursor: default;
      }
      /* Živě i Historie v jedné buňce: šířka podle delšího, ostatní prvky řady se nemění (#432, #433). */
      .rpchips {
        flex: none;
        display: grid;
        justify-items: end;
      }
      .rpchip {
        grid-area: 1 / 1;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
        padding: 2px 10px;
        border-radius: 999px;
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
      }
      .rpchip.off {
        display: inline;
        visibility: hidden;
      }
      .rpchip.hist {
        color: ${stateText("status-warn")};
        background: color-mix(in srgb, ${tv("status-warn")} 18%, transparent);
      }
      .rpchip.now {
        color: ${stateText("status-ok")};
        background: color-mix(in srgb, ${tv("status-ok")} 18%, transparent);
      }
      .card.heat.land .rplay {
        margin: 4px 16px 0;
      }
      /* Historie po stranách schématu (koment O151): vlevo tlačítka, vpravo svislá časová osa. */
      .card.heat.land .rplay.side {
        position: absolute;
        z-index: 2;
        inset: 8px max(8px, env(safe-area-inset-right)) 8px max(8px, env(safe-area-inset-left));
        margin: 0;
        display: flex;
        justify-content: space-between;
        pointer-events: none;
      }
      .card.heat.land .rplay.side.btns {
        bottom: 76px;
      }
      .rpcol {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: ${tv("space-row")};
        min-width: ${tv("size-touch")};
        pointer-events: auto;
      }
      /* Sbalená lišta má jen pravý sloupec: ikona Historie pod Živě (koment O152). */
      .rpcol:last-child {
        margin-left: auto;
        justify-content: flex-start;
      }
      .rplay.side .rpnow {
        padding: 0 6px;
      }
      .rplay.side .rpchips {
        justify-items: center;
      }
      .rplay.side .rpchip {
        padding: 2px 7px;
      }
      .rplay.side .rprng {
        flex: none;
      }
      .rplay.side .srow {
        display: none;
      }
      .rplay.side.dim .rpcol > :not(.rpchips):not(.float) {
        opacity: 0.45;
      }
      .card.heat.land .stage-size {
        margin: 0 auto;
      }
      .card.heat.land .stage-wrap {
        background: transparent;
        border-radius: 0;
      }
      .card.heat.land {
        position: fixed;
        inset: 0;
        z-index: 9;
        width: 100vw;
        height: 100vh;
        max-width: none;
        max-height: none;
        margin: 0;
        border: 0;
        box-sizing: border-box;
        background: ${tv("color-surface-base")};
        border-radius: 0;
        padding: 8px max(8px, env(safe-area-inset-right)) 8px max(8px, env(safe-area-inset-left));
        gap: 8px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        overflow: auto;
      }
      .licon {
        --vi-icon-size: 13px;
        vertical-align: -2px;
        margin-right: 3px;
      }
      .hlist {
        display: grid;
        gap: ${tv("space-gap-small")};
      }
      .hrow {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
        padding: 6px 8px;
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .hrow-main,
      .hc-row {
        flex: 1 1 200px;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        cursor: pointer;
        min-height: 48px;
      }
      .htile {
        width: var(--_li, 44px);
        height: var(--_li, 44px);
        flex: none;
        display: grid;
        place-items: center;
        border-radius: ${tv("radius-tile-small")};
        background: ${tv("color-tile")};
      }
      .htile.big {
        width: 52px;
        height: 52px;
      }
      .hrow-t {
        flex: 1;
        min-width: 0;
        display: grid;
      }
      .hrow-t b {
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .hrow-v {
        flex: none;
        font-size: ${tv("font-size-value")};
        font-weight: 300;
        font-variant-numeric: tabular-nums;
      }
      .hrow .pstep {
        margin-top: 0;
      }
      .hrow .hsw.rbtn.power {
        width: calc(34px * ${tv("switch-scale")});
        height: calc(34px * ${tv("switch-scale")});
      }
      .hrow .hsw.rbtn.power.wide {
        width: calc(52px * ${tv("switch-scale")});
        height: calc(30px * ${tv("switch-scale")});
      }
      /* Zjednodušená a Minimalistická podoba (26. 11. 2026). */
      .ldot {
        display: inline-block;
        width: 7px;
        height: 7px;
        margin-right: 5px;
        border-radius: 50%;
        background: ${tv("color-heat")};
        box-shadow: 0 0 6px ${tv("color-heat")};
        vertical-align: 1px;
      }
      .pline.live {
        color: ${stateText("color-heat")};
      }
      .zhead {
        display: flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        margin-bottom: ${tv("space-gap-small")};
      }
      .zout {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: ${tv("font-size-value")};
        font-weight: 300;
        font-variant-numeric: tabular-nums;
        --vi-icon-size: 24px;
      }
      .ztiles {
        display: flex;
        gap: ${tv("space-gap-small")};
      }
      /* Energie: dlaždice do více řádků, aby zůstaly čitelné (komentář 266). */
      .card.energy .ztiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
      }
      .ztile {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 44px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        padding: 8px 4px;
        border-radius: var(--_tile-r, ${tv("radius-panel")});
        background: ${tv("color-surface-2")};
        border: 1px solid ${tv("color-border")};
        cursor: pointer;
      }
      .ztile.run {
        border-color: color-mix(in srgb, ${tv("color-heat")} 55%, transparent);
      }
      .ztile b,
      .mval b {
        font-size: ${tv("font-size-status")};
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .ztile .pname,
      .fdev .pname {
        font-style: normal;
        max-width: 100%;
        padding-top: 0;
        text-transform: none;
        letter-spacing: 0;
        font-size: ${tv("font-size-small")};
      }
      .zflow {
        display: flex;
        align-items: flex-start;
        justify-content: center;
        min-height: 44px;
      }
      .zflow.idle .fdev {
        opacity: 0.55;
      }
      .fdev {
        flex: 0 0 auto;
        min-width: 20px;
        min-height: 44px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1px;
        padding: 4px 0;
        border-radius: ${tv("radius-panel")};
        cursor: pointer;
      }
      .fico {
        display: grid;
        place-items: center;
        height: 44px;
      }
      .fic {
        display: inline-flex;
      }
      /* Popisky smí přesahovat do stran (ikona je jen tak široká, jak je vidět kresba). */
      .fdev > .pname,
      .fdev > .frow {
        width: max-content;
        max-width: 140px;
        text-align: center;
      }
      .frow {
        font-size: ${tv("font-size-small")};
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
      }
      /* Potrubí ve výšce středu ikon (4 px odsazení + 44 / 2 − 12), těsně u ikon (připomínka 157). */
      .fpipe {
        flex: none;
        height: 24px;
        margin: 14px 8px 0;
        overflow: visible;
      }
      .card.heat.hmin {
        --_ms: 1;
      }
      /* Karta přes zvolenou šířku, Auto = podle obsahu (připomínka 166 místo 155). */
      .card.heat.hmin .mpill,
      .card.heat.hmin .mtemps {
        width: 100%;
      }
      .card.heat.hmin.v-ring {
        display: grid;
        justify-items: center;
      }
      .card.heat.hmin.ms-s {
        --_ms: 0.82;
      }
      .card.heat.hmin.ms-l {
        --_ms: 1.25;
      }
      .mpill {
        display: flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        min-height: 44px;
        cursor: pointer;
        font-size: calc(14px * var(--_ms, 1));
      }
      .mpill .htile {
        width: calc(44px * var(--_ms, 1));
        height: calc(44px * var(--_ms, 1));
      }
      .mpill .title {
        font-size: calc(15px * var(--_ms, 1));
      }
      /* Energie: pilulka se všemi hodnotami (návrh 16, #264). */
      .epill {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 2px 4px;
        width: 100%;
        box-sizing: border-box;
      }
      /* Karta sama je pilulka – žádná karta pod pilulkou (návrh 16, 30. 11.). */
      .card.heat.hmin.energy.v-pill {
        border-radius: 28px;
        padding: 6px 16px;
      }
      /* Úzká karta: posuvník času na vlastním řádku. */
      @container (max-width: 419px) {
        .rpbar {
          flex-wrap: wrap;
          gap: ${tv("space-gap-small")};
        }
        .rprng {
          order: 1;
          flex-basis: 100%;
        }
        .rprng ~ .rpchips {
          margin-left: auto;
        }
      }
      @container (max-width: 299px) {
        .epill {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @container (min-width: 560px) {
        .epill {
          grid-template-columns: repeat(4, minmax(0, 1fr));
        }
      }
      .epv {
        display: flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
        min-height: 44px;
        cursor: pointer;
      }
      .epv-t {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .epv b {
        font-size: calc(14px * var(--_ms, 1));
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .epv i {
        font-style: normal;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .rseg {
        fill: none;
        stroke-width: 8;
        transition: stroke-dasharray 0.6s ease;
      }
      .ering .rin i {
        font-style: normal;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .rleg {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 4px 12px;
        font-size: ${tv("font-size-small")};
      }
      .rleg span {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
      }
      .rld {
        width: 8px;
        height: 8px;
        border-radius: 50%;
      }
      .rwarn {
        color: var(--vi-status-crit, #ff5d5d);
        font-size: ${tv("font-size-small")};
        text-align: center;
      }
      .mring {
        display: grid;
        justify-items: center;
        gap: ${tv("space-gap-small")};
        cursor: pointer;
      }
      .ring {
        position: relative;
        width: calc(124px * var(--_ms, 1));
        height: calc(124px * var(--_ms, 1));
      }
      .ring svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      .rtrack,
      .rval {
        fill: none;
        stroke-width: 8;
      }
      .rtrack {
        stroke: ${tv("color-track")};
      }
      .rval {
        stroke: ${tv("color-heat")};
        stroke-linecap: round;
        transition: stroke-dasharray 0.6s ease;
      }
      .rin {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
      }
      .rin b {
        font-size: calc(18px * var(--_ms, 1));
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .rdots {
        display: flex;
        gap: 6px;
      }
      .rdot {
        opacity: 0.45;
      }
      .rdot.run {
        opacity: 1;
      }
      .mtemps {
        display: flex;
        justify-content: space-around;
        gap: ${tv("space-gap-small")};
      }
      /* Svislé čáry mezi hodnotami (připomínka 165). */
      .mtemps.divs .mval + .mval {
        border-left: 1px solid ${tv("color-border")};
      }
      .mval {
        flex: 1 1 auto;
        min-width: 0;
        padding-inline: 6px;
        min-height: 44px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1px;
        cursor: pointer;
        --vi-icon-size: calc(26px * var(--_ms, 1));
      }
      .mval b {
        white-space: nowrap;
        font-size: calc(17px * var(--_ms, 1));
      }
      .mval i {
        font-style: normal;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
      }
      @media (prefers-reduced-motion: reduce) {
        .rval {
          transition: none;
        }
      }
      /* Trubka (vzduchovod): šedé potrubí pod tokem, oblé ohyby (koment 649). */
      .iducts {
        opacity: 0.42;
      }
      .iducts .pbase {
        stroke: var(--vi-color-duct, rgb(150, 160, 178));
      }
      .itints {
        opacity: 0.32;
      }
      .pbase,
      .pflow {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .pguide {
        stroke: ${tv("color-accent-1")};
        stroke-dasharray: 4 4;
        pointer-events: none;
      }
      .pflow.a-dash {
        stroke-dasharray: 10 8;
        animation: hflow calc(1.1s * var(--_pd, 1)) linear infinite;
      }
      /* Koment 508: vzor musí beze zbytku dělit posun 36 ze snímků hflow, jinak animace na konci smyčky poskočí. */
      .pflow.a-dots {
        stroke-dasharray: 0.1 11.9;
        animation: hflow calc(1.2s * var(--_pd, 1)) linear infinite;
      }
      .pflow.a-stream {
        stroke-dasharray: 26 14;
        opacity: 0.85;
        animation: hflow2 calc(1.6s * var(--_pd, 1)) linear infinite;
      }
      .pflow.a-cable {
        stroke-dasharray: 12 18;
        animation: hcable calc(1.8s * var(--_pd, 1)) linear infinite;
      }
      @keyframes hcable {
        to {
          stroke-dashoffset: -30;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .pflow.a-cable {
          animation: none;
        }
      }
      .pflow.a-pulse {
        animation: hpulse calc(1.6s * var(--_pd, 1)) ease-in-out infinite;
      }
      .parrow {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
        opacity: 0.95;
      }
      .pflow.rev {
        animation-direction: reverse;
      }
      .ifull {
        display: contents;
      }
      .card.heat.fsonly {
        padding: 0;
        background: transparent;
        border: 0;
        box-shadow: none;
      }
      .fsonly .itools {
        justify-content: center;
        align-items: center;
      }
      .irot {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: ${tv("space-row")};
        padding: ${tv("space-row")};
        margin-bottom: ${tv("space-row")};
        border-radius: ${tv("radius-row")};
        background: color-mix(in srgb, ${tv("color-accent-1")} 18%, transparent);
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-title")};
        color: ${tv("color-text")};
      }
      .irot-ph {
        width: 16px;
        height: 26px;
        border: 2px solid currentColor;
        border-radius: 4px;
        animation: irot 1.6s ease-in-out infinite;
      }
      @keyframes irot {
        0%,
        20% {
          transform: rotate(0deg);
        }
        60%,
        100% {
          transform: rotate(-90deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .irot-ph {
          animation: none;
          transform: rotate(-90deg);
        }
      }
      /* Koment O167: pilulka s více řádky; ikony pod sebou, hodnoty zarovnané vlevo. */
      .imark.mrows {
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
        padding-block: 6px;
      }
      .mrow {
        display: flex;
        align-items: center;
        gap: 6px;
        outline-offset: 2px;
      }
      .mrow:focus-visible {
        outline: 2px solid ${tv("color-accent-1")};
        border-radius: 6px;
      }
      .imark.nob {
        border-color: transparent;
      }
      .imark.noglow {
        box-shadow: none;
      }
      .izoom {
        position: relative;
        overflow: hidden;
        max-width: 100%;
      }
      .izoom.zoomed {
        overflow: auto;
        overscroll-behavior: contain;
      }
      .izoom.zoomed::-webkit-scrollbar {
        display: none;
      }
      .izoom > .ischema {
        max-width: none;
      }
      /* Zvětšitelné plátno (koment 671): tažený prvek je vidět i za okrajem. */
      .izoom.grow:not(.zoomed),
      .izoom:not(.zoomed) > .ischema.grow.editing,
      .ischema.grow.editing > svg.iflows {
        overflow: visible;
      }
      /* Záře a kraje hodnot smí kousek za okraj obrázku (koment O264), rohy má zaoblené sama fotka. */
      .ischema {
        position: relative;
        overflow: clip;
        overflow-clip-margin: 24px;
        border-radius: ${tv("radius-panel")};
        touch-action: manipulation;
        user-select: none;
      }
      .ischema.editing {
        touch-action: none;
      }
      .ischema.pgrow {
        overflow: visible;
      }
      .ischema > img:not(.iimg),
      .ischema .idim {
        border-radius: inherit;
      }
      .ischema > img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: fill;
        pointer-events: none;
      }
      .card.heat.land .ifull {
        flex: none;
      }
      /* Fotka jako pozadí karty (návrh 36, bod 6): fotka do krajů, záhlaví na skle nahoře, další bloky s odsazením. */
      /* Silnější selektor než odsazení karty podle šířky (.card.heat.wide a kontejnerové dotazy). */
      :host .card.heat.ibg.ibg {
        padding: 0;
        overflow: hidden;
      }
      .card.heat.ibg > :not(.ifull):not(.ibg-top):not(.aura) {
        margin-inline: ${tv("space-card")};
      }
      .card.heat.ibg > :last-child:not(.ifull) {
        margin-bottom: ${tv("space-card")};
      }
      .card.heat.ibg .ischema {
        overflow: hidden;
        border-radius: 0;
      }
      .card.heat.ibg .ibg-top {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        z-index: 3;
        padding: ${tv("space-card")} ${tv("space-card")} ${tv("space-gap")};
        background: linear-gradient(to bottom, color-mix(in srgb, ${tv("color-surface-base")} 78%, transparent), color-mix(in srgb, ${tv("color-surface-base")} 40%, transparent) 70%, transparent);
        -webkit-backdrop-filter: blur(6px);
        backdrop-filter: blur(6px);
        -webkit-mask-image: linear-gradient(to bottom, #000 75%, transparent);
        mask-image: linear-gradient(to bottom, #000 75%, transparent);
      }
      /* Fotka „rozsvíceno“ přes první: plynulé prolnutí, při omezeném pohybu skokem. */
      .ischema > img.ion {
        position: absolute;
        inset: 0;
        opacity: 0;
        transition: opacity 1.4s ease;
      }
      .ischema > img.ion.lit {
        opacity: 1;
      }
      @media (prefers-reduced-motion: reduce) {
        .ischema > img.ion {
          transition: none;
        }
      }
      .ischema .idim {
        position: absolute;
        inset: 0;
        background: #000;
        pointer-events: none;
      }
      .ischema > svg.iflows {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      /* Nad prvky Obrázek: prázdná plocha cest propustí prst k obrázku (dům a jednotka jdou táhnout), cesty dál reagují. */
      .ischema > svg.iflows.overimg {
        pointer-events: none;
      }
      .ischema > svg.iflows.overimg .ihit {
        pointer-events: stroke;
      }
      .iflow.dim {
        opacity: 0.45;
      }
      .iimg {
        position: absolute;
        transform: translate(-50%, -50%);
        height: auto;
        pointer-events: none;
        user-select: none;
      }
      .iimg.drag {
        pointer-events: auto;
        cursor: grab;
        touch-action: none;
      }
      /* Obecné pravidlo .ischema > img roztahuje na celou výšku: prvek Obrázek má jen svou (koment 675). */
      .ischema > img.iimg {
        height: auto;
      }
      /* Koment 674: při kreslení nejde obrázek vybrat ani táhnout. */
      .ischema.noimg img.iimg {
        pointer-events: none;
      }
      .iimg.msel {
        outline: 2px dashed ${tv("color-accent-1")};
        outline-offset: 4px;
      }
      .ipolar {
        stroke: ${tv("color-accent-1")};
        stroke-width: 1.5;
        stroke-dasharray: 6 6;
        opacity: 0.6;
        vector-effect: non-scaling-stroke;
      }
      .ipolar.seg {
        stroke: ${tv("color-text")};
        opacity: 0.5;
      }
      .ipolar.seg.on {
        stroke: ${tv("color-accent-1")};
        opacity: 0.95;
        stroke-dasharray: none;
      }
      .iflow.sel .pbase {
        stroke-dasharray: 12 8;
        opacity: 0.95;
      }
      .ihit {
        cursor: pointer;
        pointer-events: stroke;
      }
      .ihd,
      .ihm {
        position: absolute;
        width: 12px;
        height: 12px;
        box-sizing: border-box;
        border-radius: 50%;
        transform: translate(-50%, -50%);
        background: ${tv("color-light")};
        border: 2px solid ${tv("color-accent-1")};
        cursor: grab;
        touch-action: none;
      }
      .ihd.last {
        background: ${tv("color-accent-1")};
      }
      .ihd.end {
        width: 16px;
        height: 16px;
        box-shadow: 0 0 0 4px
          color-mix(in srgb, ${tv("color-accent-1")} 35%, transparent);
      }
      .ihd.other {
        background: transparent;
        border-color: var(--vi-color-warning, #ffb020);
        pointer-events: none;
        opacity: 0.9;
      }
      .ihd.other.hot {
        background: var(--vi-color-warning, #ffb020);
        box-shadow: 0 0 0 4px color-mix(in srgb, var(--vi-color-warning, #ffb020) 45%, transparent);
      }
      /* Prostřední úchyt úseku (koment 684): placička po směru cesty. */
      .imid {
        position: absolute;
        width: 18px;
        height: 8px;
        box-sizing: border-box;
        border-radius: 4px;
        translate: -50% -50%;
        background: ${tv("color-light")};
        border: 2px solid ${tv("color-accent-1")};
        cursor: move;
        touch-action: none;
      }
      .imid::before {
        content: "";
        position: absolute;
        inset: -6px -2px;
      }
      @media (pointer: coarse) {
        .imid {
          width: 22px;
          height: 10px;
        }
        .imid::before {
          inset: -12px -2px;
        }
      }
      .ihm {
        width: 9px;
        height: 9px;
        opacity: 0.6;
        border-style: dashed;
        cursor: copy;
      }
      .ihd::before,
      .ihm::before {
        content: "";
        position: absolute;
        inset: -4px;
        border-radius: 50%;
      }
      @media (pointer: coarse) {
        .ihd {
          width: 14px;
          height: 14px;
        }
        .ihm {
          width: 14px;
          height: 14px;
        }
        .ihd::before,
        .ihm::before {
          inset: -15px;
        }
        .ihit {
          stroke-width: 26px;
        }
      }
      .itools .isel {
        cursor: pointer;
        background: transparent;
      }
      /* Výběr cesty: tlačítko s názvem a šipkou, menu je nativní výběr (dobře se ovládá i na telefonu). */
      .ipick {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: ${tv("size-touch")};
        max-width: 16em;
        padding: 0 ${tv("space-row")};
        border-radius: ${tv("radius-row")};
        border: ${tv("border-width")} solid var(--_c, ${tv("color-accent-1")});
        background: color-mix(in srgb, var(--_c, ${tv("color-accent-1")}) 28%, transparent);
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-title")};
        color: ${tv("color-text")};
        cursor: pointer;
      }
      .ipick > span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ipick::after {
        content: "▾";
        flex: none;
      }
      .ipick > select {
        position: absolute;
        inset: 0;
        width: 100%;
        opacity: 0;
        cursor: pointer;
        font-size: 16px;
      }
      .itools .isel.on {
        background: color-mix(in srgb, var(--_c, ${tv("color-accent-1")}) 28%, transparent);
        color: ${tv("color-text")};
        box-shadow: inset 0 0 0 1px var(--_c, ${tv("color-accent-1")});
      }
      @media (pointer: coarse) {
        .fsonly .itools {
          margin-bottom: 4px;
          gap: 4px;
        }
      }
      .imark.lift {
        transform: translate(var(--_dx, 0px), var(--_dy, 0px)) translate(-50%, -50%) scale(calc(var(--_s, 1) * var(--_zoom, 1)));
        box-shadow: 0 0 0 3px ${tv("color-accent-1")}, 0 8px 20px rgba(0, 0, 0, 0.45);
        z-index: 3;
      }
      .imark.msel {
        outline: 2px solid ${tv("color-accent-1")};
        outline-offset: 3px;
        z-index: 2;
      }
      .imark.mdim {
        opacity: 0.6;
      }
      .ischema.drawing {
        cursor: crosshair;
      }
      .imark {
        position: absolute;
        transform: translate(-50%, -50%);
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px 4px 6px;
        border-radius: 12px;
        background: color-mix(in srgb, ${tv("color-surface-base")} 86%, transparent);
        backdrop-filter: blur(8px);
        border: 1px solid color-mix(in srgb, var(--_c) 60%, transparent);
        box-shadow: 0 0 14px color-mix(in srgb, var(--_c) 35%, transparent);
        white-space: nowrap;
        color: ${tv("color-text")};
        cursor: pointer;
        --vi-icon-size: 22px;
      }
      /* Koment 551: posun při tažení přes --_dx / --_dy, velikost (--_s, --_zoom) zůstane stejná. */
      .imark {
        transform: translate(var(--_dx, 0px), var(--_dy, 0px)) translate(-50%, -50%) scale(calc(var(--_s, 1) * var(--_zoom, 1)));
        background: var(--_bg, color-mix(in srgb, ${tv("color-surface-base")} 86%, transparent));
      }
      .imark.drag {
        cursor: grab;
        touch-action: none;
      }
      /* Návrh 42: jen ikona (plocha pro prst 44 px při obvyklé velikosti), skrytý prvek v editoru, vodicí
         čáry, šipky a plochy místností. */
      .imark.iconly {
        justify-content: center;
        width: 88px;
        height: 88px;
        padding: 0;
        border-radius: 50%;
        --vi-icon-size: 48px;
      }
      .imark.mhid {
        opacity: 0.45;
        border-style: dashed;
      }
      .iguide {
        position: absolute;
        pointer-events: none;
        background: ${tv("color-accent-1")};
        z-index: 3;
      }
      .iguide.v {
        top: 0;
        bottom: 0;
        width: 1px;
      }
      .iguide.h {
        left: 0;
        right: 0;
        height: 1px;
      }
      .inudge {
        display: inline-flex;
        gap: 4px;
      }
      .inudge button {
        min-width: 44px;
      }
      .ischema > svg.iareas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      .iarea {
        --_c: #ffc86e;
        fill: var(--_c);
        fill-opacity: 0;
        stroke: var(--_c);
        stroke-opacity: 0;
        stroke-width: 1.5;
        vector-effect: non-scaling-stroke;
        pointer-events: all;
        cursor: pointer;
        outline: none;
        transition: fill-opacity 0.4s ease;
      }
      .iarea.on {
        fill-opacity: 0.28;
        stroke-opacity: 0.7;
      }
      .iarea:focus-visible {
        stroke: ${tv("color-accent-1")};
        stroke-opacity: 1;
        stroke-width: 3;
      }
      .iarea.ed {
        fill-opacity: 0.12;
        stroke-opacity: 0.9;
        stroke-dasharray: 6 4;
      }
      .iarea.ed.sel {
        fill-opacity: 0.28;
        stroke-width: 2.5;
        stroke-dasharray: none;
        cursor: move;
        touch-action: none;
      }
      .imark b {
        display: block;
        font-size: 13px;
        line-height: 1.15;
      }
      .imark small {
        display: block;
        font-size: 10px;
        color: ${tv("color-text-muted")};
      }
      .itools {
        margin-bottom: 8px;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .itools button {
        min-height: 44px;
        padding: 0 12px;
        border: 0;
        border-radius: 12px;
        font: inherit;
        font-size: 12px;
        color: ${tv("color-text")};
        background: color-mix(in srgb, ${tv("color-surface-base")} 80%, transparent);
        cursor: pointer;
      }
      .itools button.on {
        background: ${tv("color-accent-1")};
        color: ${tv("color-on-light")};
      }
      /* Smazat cestu a úsek červeně (komentáře 238, 239). */
      .itools button.del,
      .isegdel {
        background: color-mix(in srgb, var(--vi-color-danger, #ff5d5d) 85%, transparent);
        color: ${tv("color-on-light")};
      }
      .isegdel.join {
        background: ${tv("color-accent-1")};
      }
      .itools .gear {
        min-width: ${tv("size-touch")};
        padding: 0;
        font-size: 18px;
      }
      .isegdel {
        position: absolute;
        z-index: 3;
        transform: translate(-50%, calc(-100% - 12px - var(--_i, 0) * (${tv("size-touch")} + 6px)));
        min-height: ${tv("size-touch")};
        padding: 0 12px;
        border: 0;
        border-radius: 12px;
        font: inherit;
        font-size: 12px;
        font-weight: ${tv("font-weight-title")};
        white-space: nowrap;
        cursor: pointer;
        box-shadow: ${tv("shadow-control")};
      }
      .itools button.done {
        background: ${tv("color-accent-1")};
        color: ${tv("color-on-light")};
        font-weight: ${tv("font-weight-title")};
      }
      .itools .isel {
        display: inline-flex;
        align-items: center;
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-row")};
        border-radius: ${tv("radius-row")};
        border: ${tv("border-width")} solid var(--_c);
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-title")};
        color: ${tv("color-text")};
      }
      .itools .ihint {
        align-self: center;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .itools button:disabled {
        opacity: 0.45;
        cursor: default;
      }
      @keyframes hflow {
        to {
          stroke-dashoffset: -36;
        }
      }
      @keyframes hflow2 {
        to {
          stroke-dashoffset: -80;
        }
      }
      @keyframes hpulse {
        50% {
          opacity: 0.25;
        }
      }
      .part {
        position: absolute;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 8px 10px 0;
        border-radius: var(--_tile-r, 22px);
        border: 1px solid var(--tile-line, ${tv("color-border")});
        background: linear-gradient(var(--tile-bg, ${tv("color-surface-2")}), var(--tile-bg, ${tv("color-surface-2")})), ${tv("color-surface-base")};
        color: ${tv("color-text")};
        cursor: pointer;
        user-select: none;
        -webkit-user-select: none;
        touch-action: manipulation;
      }
      .part.thide {
        justify-content: center;
        align-items: center;
        padding: 4px 6px;
        text-align: center;
      }
      /* Skrytá ikona nebo řádky: název a přepínač zůstanou nahoře jako u ostatních dlaždic (koment O79). */
      .part.thide:has(> .phead) {
        justify-content: flex-start;
        /* Koment O92/O93: název a přepínač stejně daleko od okraje jako u ostatních dlaždic. */
        padding: 8px 10px 0;
      }
      .part.thide .pval {
        margin: 0;
      }
      .part.tsel {
        outline: 2px solid ${tv("color-accent-1")};
        outline-offset: 3px;
      }
      .part.bare {
        background: ${tv("color-surface-base")};
      }
      .part.lit {
        --tile-bg: color-mix(in srgb, var(--_lit, ${tv("color-heat")}) 14%, transparent);
        --tile-line: color-mix(in srgb, var(--_lit, ${tv("color-heat")}) 55%, transparent);
      }
      /* Sklo (připomínka 143): průsvitná plocha s rozostřením, jako sklo karty. */
      .part.glass {
        background: linear-gradient(160deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.03));
        border-color: rgba(255, 255, 255, 0.16);
        -webkit-backdrop-filter: blur(10px);
        backdrop-filter: blur(10px);
      }
      .part.t-valve,
      .part.t-circulation {
        border-radius: calc(var(--_tile-r, 22px) * 0.8);
      }
      .part:focus-visible {
        outline: 2px solid ${tv("color-accent-1")};
        outline-offset: 2px;
      }
      /* pglow / ppulse: „glow“ koliduje se sdílenou třídou .glow (dlaždice zmizela, připomínka 72). */
      .part.pglow {
        box-shadow: 0 0 16px color-mix(in srgb, ${tv("color-heat")} 65%, transparent);
      }
      .part.ppulse,
      .ra-pulse {
        animation: hrapulse 1.5s ease-in-out infinite;
      }
      .ra-glow {
        box-shadow: 0 0 22px var(--rc, ${tv("color-heat")});
      }
      .ra-blink {
        animation: hrablink 1s steps(2) infinite;
      }
      @keyframes hrapulse {
        50% {
          box-shadow: 0 0 26px var(--rc, ${tv("color-heat")});
        }
      }
      @keyframes hrablink {
        50% {
          box-shadow: 0 0 0 2px var(--rc, ${tv("color-heat")});
        }
      }
      .phead {
        width: 100%;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 6px;
        flex: none;
        position: relative;
      }
      .pname {
        font-size: 9.5px;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
        padding-top: 3px;
      }
      /* Přepínač na dlaždici: menší než na ostatních kartách, velikost podle switch-scale. */
      /* Vedle názvu vpravo, ne podle polohy tlačítka na ostatních kartách (připomínka 127). */
      .hsw.rbtn.power {
        position: relative;
        inset: auto;
        margin: 0;
        flex: none;
        width: calc(28px * ${tv("switch-scale")});
        height: calc(28px * ${tv("switch-scale")});
        --vi-icon-size: calc(16px * ${tv("switch-scale")});
      }
      .hsw.rbtn.power.wide {
        width: calc(44px * ${tv("switch-scale")});
        height: calc(26px * ${tv("switch-scale")});
      }
      .hsw.rbtn::after {
        inset: -8px;
      }
      .hsw svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      .hsw.rbtn.power.below {
        position: absolute;
        inset: 22px 0 auto auto;
      }
      .pico {
        flex: none;
        display: grid;
        place-items: center;
      }
      /* Ikona velké dlaždice bez prázdného okraje kresby nahoře a dole (posune se o změřený okraj). */
      .pico.trim {
        display: flex;
        align-items: flex-start;
        justify-content: flex-start;
      }
      .pico.trim > * {
        flex: none;
        margin: var(--_trim, 0px) 0 0 var(--_trimx, 0px);
      }
      .pval {
        font-size: 22px;
        font-weight: 300;
        font-variant-numeric: tabular-nums;
        line-height: 24px;
        height: 24px;
      }
      /* Záře tečky uvnitř ořezu: odsazení místo okraje, text zůstává na místě (#476). */
      .mval i {
        padding: calc(${tv("size-dot-glow")} + 2px);
        margin: calc(-1 * calc(${tv("size-dot-glow")} + 2px));
      }
      .pline {
        font-size: 10.5px;
        line-height: 15px;
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
      }
      .pline.warn {
        color: ${stateText("status-warn")};
        white-space: normal;
        text-align: center;
      }
      .pline.ok {
        color: ${stateText("status-ok")};
      }
      /* Řádek dlaždice má písmo a barvu jako hodnota nad ním (koment O223). */
      .pline.tline {
        font-weight: 300;
        font-variant-numeric: tabular-nums;
        color: var(--_vc, inherit);
      }
      .part.run .pline:not(.tline):first-of-type {
        color: ${stateText("color-heat")};
      }
      .pstages {
        display: flex;
        gap: 4px;
        width: 100%;
        margin-top: 10px;
      }
      .pstage {
        flex: 1 1 0;
        min-width: 0;
        height: 32px;
        border-radius: 10px;
        border: 1px solid ${tv("color-border")};
        background: ${tv("color-surface-2")};
        color: ${tv("color-text-muted")};
        font: inherit;
        font-weight: 600;
        font-size: 12px;
        cursor: pointer;
      }
      .pstage.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
        border-color: transparent;
      }
      /* − / + sdíleným dílem (návrh 20, s1), menší velikost. */
      .pstep {
        margin-top: ${tv("space-gap-small")};
      }
      .part.t-label {
        padding: 2px 6px;
        justify-content: center;
        border-radius: calc(var(--_tile-r, 22px) * 0.7);
      }
      /* Ne .plabel: tak se jmenují vlastní popisky karty (O147) a jejich okraj štítek posunul (koment O149). */
      .tlabel {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        height: 100%;
      }
      .tlabel .licon {
        --vi-icon-size: calc(var(--_ls, 16px) * 1.5);
        color: var(--_lic, inherit);
        flex: none;
      }
      /* Koment O356: kresba ikony má kolem sebe prázdný okraj (1/12); bez něj je obsah štítku opravdu na středu. */
      .tlabel .licon:not(:last-child) {
        margin-left: calc(var(--_ls, 16px) * -0.125);
      }
      .ltexts {
        display: grid;
        min-width: 0;
      }
      .ltexts b {
        font-size: var(--_ls, 16px);
        font-weight: 600;
        color: var(--_lc, inherit);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-variant-numeric: tabular-nums;
      }
      .ltexts .pname {
        padding-top: 0;
      }
      .part.pfault {
        border-color: color-mix(in srgb, ${tv("status-crit")} 75%, transparent);
        box-shadow: 0 0 14px color-mix(in srgb, ${tv("status-crit")} 40%, transparent);
      }
      .pbadges {
        display: inline-flex;
        gap: 2px;
        margin-left: auto;
        padding-top: 2px;
      }
      .pbadge {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: color-mix(in srgb, var(--_c) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
        background: color-mix(in srgb, var(--_c) 18%, transparent);
        --vi-icon-size: 12px;
      }
      /* COP na dlaždici čerpadla: barva podle hodnoty. */
      .pcop {
        display: inline-flex;
        align-items: baseline;
        padding: 1px 8px;
        border-radius: 10px;
        font-size: 10.5px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        color: ${tv("color-text-muted")};
        background: rgba(255, 255, 255, 0.07);
        width: fit-content;
      }
      .pcop.ok {
        color: ${stateText("status-ok")};
        background: color-mix(in srgb, var(--vi-status-ok, #3fcf7a) 15%, transparent);
      }
      .pcop.mid {
        color: ${stateText("status-warn")};
        background: color-mix(in srgb, ${tv("status-warn")} 15%, transparent);
      }
      .pcop.bad {
        color: ${stateText("status-crit")};
        background: color-mix(in srgb, ${tv("status-crit")} 15%, transparent);
      }
      /* Rychlý ohřev vody: tlačítko na dlaždici TUV, při ohřevu svítí a dlaždice pulzuje. */
      .pboost-btn {
        margin-top: 4px;
        min-height: 26px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 0 10px;
        border-radius: 13px;
        border: 1px solid color-mix(in srgb, ${tv("color-accent-2")} 50%, transparent);
        background: color-mix(in srgb, ${tv("color-accent-2")} 10%, transparent);
        color: ${stateText("color-accent-2")};
        font: inherit;
        font-size: 10.5px;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
        --vi-icon-size: 14px;
        position: relative;
      }
      /* Plocha jen do stran: nahoru a dolů brala dotyk − / + (kontrola dotykových ploch, návrh 20). */
      .pboost-btn::after {
        content: "";
        position: absolute;
        inset: 0 -4px;
      }
      .pboost-btn.small {
        margin-top: 0;
        width: 44px;
        min-height: 44px;
        justify-content: center;
        border-radius: 22px;
        --vi-icon-size: 18px;
      }
      /* Zapnuté tlačítko dlaždice bíle jako u všech karet, ne barvou (O266). */
      .pboost-btn.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
        border-color: transparent;
      }
      .part.pboost {
        animation: hboost 1.6s ease-in-out infinite;
      }
      @keyframes hboost {
        50% {
          box-shadow: 0 0 20px color-mix(in srgb, ${tv("color-accent-2")} 50%, transparent);
        }
      }
      .egraph.tap,
      .htitle.tap {
        cursor: pointer;
      }
      .egraph {
        margin-top: ${tv("space-row")};
        display: grid;
        gap: 4px;
      }
      .eg-head {
        display: flex;
        justify-content: space-between;
        gap: ${tv("space-row")};
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .eg-leg {
        font-size: ${tv("graph-stats-size")};
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-row")};
      }
      .eg-leg i {
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        margin-right: 4px;
      }
      .eg-svg {
        position: relative;
        height: var(--vi-energy-graph-height, 72px);
      }
      .eg-cur {
        position: absolute;
        inset: 0;
      }
      .eg-y {
        position: absolute;
        left: 4px;
        transform: translateY(-50%);
        font-size: var(--vi-energy-graph-axis-size, ${tv("graph-axis-size")});
        color: ${tv("color-text-muted")};
        text-shadow: 0 0 4px ${tv("color-surface-base")};
        font-variant-numeric: tabular-nums;
        pointer-events: none;
      }
      .eg-x {
        display: flex;
        justify-content: space-between;
        font-size: var(--vi-energy-graph-axis-size, ${tv("graph-axis-size")});
        color: ${tv("color-text-muted")};
        font-variant-numeric: tabular-nums;
      }
      .hrgraph {
        display: block;
        width: 100%;
        max-width: 160px;
        height: 22px;
        margin-top: 2px;
      }
      .pslide {
        display: flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        flex: 0 1 170px;
        min-width: 110px;
      }
      .pslide input {
        flex: 1;
        min-width: 0;
        min-height: 44px;
        accent-color: ${tv("color-accent-2")};
      }
      .pcirc {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
      }
      .part.t-circulation.ctext {
        padding: 8px 10px;
        align-items: stretch;
      }
      .ptexts {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .pmanual {
        margin-top: 4px;
        height: 24px;
        padding: 0 10px;
        border-radius: 12px;
        border: 1px solid ${tv("color-border")};
        background: ${tv("color-surface-2")};
        color: ${tv("color-text-muted")};
        font: inherit;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
        cursor: pointer;
        justify-self: start;
      }
      .pmanual.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
        border-color: transparent;
      }
      .htags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: ${tv("space-section")};
      }
      .htags.fill .htag {
        flex: 1 1 auto;
        justify-content: center;
      }
      .htag vi-icon {
        --vi-icon-size: 16px;
      }
      .htag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border-radius: 12px;
        font-size: ${tv("font-size-small")};
        background: ${tv("color-surface-2")};
        border: 1px solid ${tv("color-border")};
      }
      .htag.hot {
        color: ${stateText("color-heat")};
      }
      .htag.cold {
        color: ${stateText("color-cool")};
      }
      .htag.vio {
        color: ${stateText("var(--vi-color-circulation, #b388ff)")};
      }
      .hcurve {
        margin-top: ${tv("space-section")};
      }
      /* Schéma co největší (26. 11. 2026): plocha schématu a řada tlačítek sahají blízko k okraji
         karty, všude stejný odstup; záhlaví a ostatní texty zůstávají odsazené jako jinde. */
      .card.heat.wide {
        --_edge: ${tv("space-gap-small")};
        --_in: calc(${tv("space-card")} - var(--_edge));
        padding: var(--_edge);
      }
      .card.heat.wide > .stage-wrap,
      .card.heat.wide > .hmodes {
        border-radius: calc(${tv("radius-card")} - var(--_edge));
      }
      .card.heat.wide > .hhead {
        padding: var(--_in) var(--_in) 0;
      }
      /* Název karty odsazený jako jinde (připomínka 149: byl moc nahoře). */
      .card.heat.wide > .htitle {
        padding: var(--_in) var(--_in) 0;
      }
      /* Název s přepínačem Teď / Dnes (bez venkovní teploty) na stejném místě jako samotný název. */
      .card.heat.wide > .tdrow {
        padding: var(--_in) var(--_in) 0;
      }
      .card.heat.wide > .tdrow + .hhead {
        padding-top: 0;
      }
      .card.heat.wide > .htitle + .hhead {
        padding-top: 0;
      }
      .card.heat.wide > .htags,
      .card.heat.wide > .hcurve {
        margin-inline: var(--_in);
      }
      .card.heat.wide > .htags,
      .card.heat.wide > .hcurve {
        margin-bottom: var(--_in);
      }
      /* Topení má pod záhlavím vlastní odstup. */
      .card.heat > .vstat.p-top {
        margin-top: 0;
      }
      .card.heat.wide > .vstat,
      .card.heat.wide > .vstat-row {
        margin-inline: var(--_in);
      }
      @media (prefers-reduced-motion: reduce) {
        .part.pboost,
        .pflow,
        .part.ppulse,
        .ra-pulse,
        .ra-blink {
          animation: none !important;
        }
      }
    `,
  ];
}


