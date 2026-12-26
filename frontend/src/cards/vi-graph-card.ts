// Karta Graf (vi-graph-card, 30. 11. 2026, průzkum docs/vyzkum/graf.md): to, co umí
// mini-graph-card, ApexCharts a pruhy průběhu, ve stylu Vi a s editorem. Druhy:
// - Historie: čára / plocha / schody / sloupce, až 8 řad, dvě osy Y, legenda (klepnutí řadu skryje),
// - Sloupce po obdobích: seskupení po hodinách / dnech / týdnech (průměr, min, max, součet, rozdíl),
// - Pruhy: aktuální hodnoty jako pruhy průběhu (baterie, nádrže, časovač),
// - Kruh: prstence s procenty.
// Kurzor tažením prstem (hodnoty všech řad a čas), období i kalendářní (dnes, týden, měsíc) a přepínač
// období na kartě, porovnání s předchozím obdobím (přerušovaně), pásma na pozadí (tarif, noc),
// min / průměr / max pod grafem. Delší období a sloupce berou dlouhodobé statistiky HA (rychlé i na
// tabletu), body se redukují na šířku grafu. Vychází z karty Režim a Senzor (stejné bloky).
import { stateColorVars } from "../core/state-color";
import { fmtDecimals, noNegZero } from "../core/format-number";
import { stillAtZero } from "../core/zero-still";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViModeCard, blockPart, cardBlocks, customRows, valuesWidth, type ModeCardConfig } from "./vi-mode-card";
import { DC_ICONS } from "./vi-sensor-card";
import type { HassEntity, HomeAssistant } from "../core/types";
import type { HaAction } from "../core/actions";
import type { ValueItem } from "../core/value-items";
import { autoColumns, textPx, WIDTH_COLUMNS, withWidth, type EntityStatus } from "../core/card-base";
import { loadHistory, loadStatistics, sinceWithCarry, statsOf, withCurrent, type Point, type StatPoint } from "../core/history";
import { loadForecast } from "../core/forecast";
import { aggregateList, listPoints } from "../core/list-attribute";
import { cleanThresholds, thresholdFor, type Threshold } from "../core/thresholds";
import { rangeColorAt, rangeModel } from "../core/color-ranges";
import { entityArea, entityName } from "../core/entity-filter";
import { stateText as entityStateText } from "../core/entity-actions";
import {
  aggregate,
  alignWindow,
  autoUnit,
  bucketStarts,
  monthsWindow,
  isMeter,
  meterUnit,
  hoursWindow,
  isPeriod,
  nextStart,
  periodWindow,
  previousWindow,
  reducePoints,
  shiftWindow,
  smoothPoints,
  valueAt,
  zoomWindow,
  type GroupFunc,
  type GroupUnit,
  type PeriodId,
  type TimeWindow,
} from "../core/series";
import { CHART_COLORS, chartMarks, chartRange, chartX, CHART_W, renderChart, renderProgress, renderRing, renderShares, shareAt, RING_ENDS, timeTicks, tok, type ChartBand, type ChartKind, type ChartSeries, type RingEnd, chartStyles, progressStyles } from "../parts/chart";
import { graphYPercent, niceAxis, type ValueGradient } from "../parts/graph";
import { renderTile } from "../parts/header";
import { FieldsController, renderFieldsDialog, type ScriptField } from "../parts/fields-dialog";
import { press } from "../parts/press";
import { renderStepper } from "../parts/stepper";
import type { TextSpec } from "../core/text-styles";
import { stateText, tv } from "../tokens/tokens";
import { knownBackground } from "../tokens/engine";
import { BIG_TEXT_CONTRAST, fitTextOn } from "../tokens/readable";
import { cursorTipStyles } from "../parts/graph-cursor";

export const GRAPH_CARD_TYPE = "vi-graph-card";
export const GRAPH_CARD_EDITOR = "vi-graph-card-editor";
export const GRAPH_DOMAINS = ["sensor", "input_number", "number", "counter", "timer", "climate", "water_heater", "binary_sensor"];
export const MAX_SERIES = 8;

/** Druhy grafu; rank = Porovnání (vodorovné sloupce), share = Podíly (návrh 21, body 5 a 6). */
export type GraphChart = "history" | "bars" | "rank" | "share" | "progress" | "ring";
export const GRAPH_CHARTS: GraphChart[] = ["history", "bars", "rank", "share", "progress", "ring"];

export interface GraphItem {
  entity: string;
  name?: string;
  color?: string;
  unit?: string;
  decimals?: number;
  /** Atribut místo stavu (např. current_temperature termostatu), i seznam hodnot s časy (historie v atributu). */
  attribute?: string;
  kind?: ChartKind;
  /** Schody: vybarvená plocha pod čárou (koment O298). */
  fill?: boolean;
  axis?: "left" | "right";
  /** Na začátku skrytá (v legendě jde zapnout). */
  hidden?: boolean;
  icon?: string;
  /** Pruhy a kruh: rozsah (max i jako entita). */
  min?: number;
  max?: number | string;
  /** Pruhy: hodnoty hned pod pruhem této entity (koment O316); šířka a řady podle voleb Hodnot karty. */
  values?: ValueItem[];
  func?: GroupFunc;
  /** Panel (graf nad sebou, od 0; návrh 21, bod 1). */
  panel?: number;
  /** Obrácené znaménko (odběr dolů; návrh 21, bod 4). */
  invert?: boolean;
  /** Porovnání na dvě strany: vlevo / vpravo (návrh 21, bod 5). */
  side?: "left" | "right";
  /** Předpověď do budoucna (návrh 22, bod 3): entita počasí nebo senzor s předpovědí v atributech. */
  forecast?: string;
  /** Hodnota z předpovědi (výchozí teplota u počasí, u senzoru se najde sama). */
  forecast_attribute?: string;
}

/** Hodnoty pod pruhem (jen seznam objektů). */
export const itemValues = (x: GraphItem): ValueItem[] => (Array.isArray(x.values) ? x.values.filter((v) => v && typeof v === "object") : []);

/** Pruh událostí pod grafem (návrh 22, bod 4): kdy byla entita v daném stavu. */
export interface GraphEvent {
  entity: string;
  name?: string;
  /** Barva pruhu (výchozí barva akcentu). */
  color?: string;
  /** Které stavy kreslit: zapnuto (výchozí), nebo všechny stavy různými barvami. */
  show?: "on" | "all";
  /** Vlastní stavy, které se kreslí (místo zapnuto). */
  states?: string[];
  /** Výška pruhu: tenký / střední / vysoký. */
  size?: "s" | "m" | "l";
  /** Název u pruhu (výchozí ano). */
  label?: boolean;
  /** Skrýt pruh (zůstane v nastavení). */
  hidden?: boolean;
}

/** Panel grafu nad sebou (návrh 21, bod 1): vlastní výška, druh, osa a pásma. Panel 1 bere i nastavení karty. */
/** Platná délka v měsících (1–60), jinak undefined. */
export const monthsOf = (v: unknown): number | undefined => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(60, n) : undefined;
};

export interface GraphPanel {
  name?: string;
  /** Násobek výšky grafu (0,5 / 1 / 2). */
  height?: number;
  kind?: ChartKind;
  /** Schody: vybarvená plocha pod čárou (koment O298). */
  fill?: boolean;
  smooth?: boolean | "light" | "strong";
  min?: number;
  max?: number;
  from_zero?: boolean;
  y_axis?: "none" | "minmax" | "grid";
  bands?: GraphBand[];
  stack?: "stack" | "percent";
  labels?: "on" | "inside";
  y_title?: string;
  y2_title?: string;
  /** Rozsah pravé osy (řady s `axis: right`); bez něj podle hodnot. */
  y2_min?: number;
  y2_max?: number;
  /** Vlastní období tohoto grafu (koment 322); bez něj období karty. Přepínač na kartě ho nemění. */
  period?: PeriodId;
  hours?: number;
  /** Vlastní délka v měsících (koment O195); přednost před `hours` a `period`. */
  months?: number;
  /** Body za hodinu jen pro tento graf (koment 322). */
  points_per_hour?: number;
  /** Ťuknutí a podržení na tomto grafu (koment 306); bez nich platí Chování → Graf. */
  tap_action?: HaAction;
  hold_action?: HaAction;
}

export interface GraphBand {
  entity: string;
  state?: string;
  color?: string;
}

/** Velká hodnota nahoře: entita řady a barva („line“ = barva čáry, jinak vlastní; bez = barva textu). */
export interface GraphValue {
  entity: string;
  color?: string;
  /** false = jen číslo bez názvu pod ním (koment O273). */
  show_name?: boolean;
}

export interface GraphCardConfig extends ModeCardConfig {
  chart?: GraphChart;
  entities?: (string | GraphItem)[];
  decimals?: number;
  unit?: string;
  period?: PeriodId;
  /** Přepínač období na kartě a jeho volby. */
  period_switch?: boolean;
  periods?: PeriodId[];
  group?: GroupUnit | "auto" | "none";
  func?: GroupFunc;
  kind?: ChartKind;
  /** Schody: vybarvená plocha pod čárou (koment O298). */
  fill?: boolean;
  /** Vyhlazení: false = vypnuté, light / strong = slabé / silné, chybí = střední. */
  smooth?: boolean | "light" | "strong";
  /** Body za hodinu při vyhlazení (návrh 22, jako points_per_hour); bez něj podle míry. */
  points_per_hour?: number;
  /** Vlastní délka období v hodinách (např. 0,2 = 12 min); přednost před `period`. */
  hours?: number;
  /** Vlastní délka v měsících (koment O195): sloupce po měsících; přednost před `hours` a `period`. */
  months?: number;
  /** Posun do minulosti tažením grafu (návrh 22, bod 2; O164). */
  period_nav?: boolean;
  /** K posunu i řádek se šipkami ◀ ▶ (koment O182; výchozí ne). */
  nav_arrows?: boolean;
  /** Na přepínači období volba „Od–do…“ (návrh 34, bod 1). */
  period_range?: boolean;
  /** Štítek „Po hodinách“ apod., když graf bere statistiku HA (návrh 34, bod 3). */
  source_badge?: boolean;
  /** Přiblížení dvěma prsty a kolečkem myši. */
  zoom?: boolean;
  /** Předpověď do budoucna: počet hodin, nebo do konce dne (bod 3). */
  future?: number | "day" | "tomorrow";
  /** Pruhy událostí pod grafem (bod 4). */
  events?: GraphEvent[];
  /** Trend u hodnoty (bod 5): šipka, nebo šipka a rozdíl; za kolik hodin, nebo celé období. */
  trend?: "arrow" | "delta";
  trend_span?: number | "period";
  trend_up_color?: string;
  trend_down_color?: string;
  min?: number;
  max?: number;
  from_zero?: boolean;
  height?: number;
  y_axis?: "none" | "minmax" | "grid";
  x_axis?: "none" | "time";
  cursor?: boolean;
  compare?: boolean;
  legend?: boolean;
  /** Legenda: za sebou (výchozí), nebo přes celou šířku (#294). */
  legend_layout?: "inline" | "fill";
  /** Pořadí částí karty (#295): záhlaví, přepínač období, graf, legenda, souhrn, hodnoty. */
  parts_order?: GraphPart[];
  /** Velké hodnoty nahoře (koment O102): které řady a v jakém pořadí; bez = jen první řada. */
  head_values?: GraphValue[];
  /** Víc hodnot: Auto = rozložené přes celou šířku, Za sebou = vedle sebe zleva. */
  head_values_layout?: "auto" | "inline";
  /** Jedna hodnota: vlevo, uprostřed, nebo vpravo (výchozí). */
  head_values_align?: "left" | "center" | "right";
  thresholds?: Threshold[];
  threshold_targets?: { value?: boolean; icon?: boolean; graph?: boolean };
  gradient?: ValueGradient;
  bands?: GraphBand[];
  texts?: ModeCardConfig["texts"] & { value?: boolean; stats?: boolean; /** Název pod kruhem (koment O161). */ ring?: boolean };
  /** Víc grafů nad sebou (návrh 21, bod 1). */
  panels?: GraphPanel[];
  /** Skládání řad: na sebe, nebo podíl v % (bod 2). */
  stack?: "stack" | "percent";
  /** Popisky hodnot v grafu: sloupce (nad / uvnitř), u čar nejnižší a nejvyšší bod (bod 3). */
  labels?: "on" | "inside";
  /** Barva sloupců pod nulou (bod 4); výchozí barva poruchy. */
  negative_color?: string;
  /** Graf přes celou šířku (pod popisky osy Y), nebo jen mezi nimi (30. 11.). */
  plot_area?: "full" | "between";
  /** Název osy Y (bod 8): jednotka, nebo vlastní text; true (výchozí) = svisle u osy, top / bottom = vodorovně nad / pod čísly (koment O169), false = bez názvu, jednotka u čísel. */
  axis_title?: boolean | "top" | "bottom";
  /** Velikost písma popisků os (px, 8–16; komenty 464, 471). Bez = malé písmo stylu. */
  axis_size?: number;
  y_title?: string;
  y2_title?: string;
  /** Rozsah pravé osy (řady s `axis: right`); bez něj podle hodnot. */
  y2_min?: number;
  y2_max?: number;
  /** Zkrácená čísla 9k, 1,2M (bod 8). */
  short_numbers?: boolean;
  /** Datum pod časem při přechodu přes půlnoc (bod 8). */
  x_dates?: boolean;
  /** Porovnání a Podíly: aktuální hodnota, nebo za období (body 5 a 6). */
  value_mode?: "current" | "period";
  sort?: "desc" | "asc";
  two_sided?: boolean;
  share_shape?: "ring" | "pie";
  share_center?: "total" | "none";
  share_labels?: "value" | "percent" | "both";
  /** Hodnoty vedle grafu (výchozí), nebo nahoře nad ním (koment O175). */
  share_legend?: "side" | "top";
  /** Čísla v legendě v barvě řady, bez jednotky a procent (koment O178). */
  legend_value_color?: boolean;
  /** Kruhy (koment O155): velikost v px (nejvýš šířka karty), šířka čáry v % velikosti, značka na konci. */
  ring_size?: number;
  ring_width?: number;
  ring_end?: RingEnd;
  ring_end_color?: string;
}

/** Meze velikosti kruhu (px) a výchozí velikost. */
export const RING_SIZE = { min: 60, max: 400, base: 88 };

export const GRAPH_TEXT_SPECS: TextSpec[] = [
  { id: "name", label: "editor.text_name", selector: ".title", sizeToken: "font-size-title", weightToken: "font-weight-title" },
  { id: "state", label: "editor.text_state", selector: ".status .state", sizeToken: "font-size-status", weightToken: "font-weight-label" },
  { id: "value", label: "sensor.text_value", selector: ".sv", sizeToken: "font-size-value", weightToken: "font-weight-number" },
  { id: "trend", label: "sensor.text_trend", selector: ".trend", sizeToken: "font-size-small", weightToken: "font-weight-label" },
  { id: "unit", label: "sensor.text_unit", selector: ".su", sizeToken: "font-size-unit", weightToken: "font-weight-label" },
  // Popisky os zvlášť od statistik a legendy (#480): velikost mění jen čísla os a název osy.
  { id: "axis", label: "graph.text_axis", selector: ".ylab, .xlab, .ytitle", sizeToken: "graph-axis-size", weightToken: "font-weight-label", sizeRange: [3, 25] },
  { id: "stats", label: "graph.text_stats", selector: ".gstats, .lg", sizeToken: "graph-stats-size", weightToken: "font-weight-label" },
  // Podíly i legenda čar a sloupců (koment O180).
  { id: "legend_value", label: "graph.text_legend_value", selector: ".lg b", sizeToken: "font-size-small", weightToken: "font-weight-number", sizeRange: [6, 60] },
  { id: "legend_name", label: "graph.text_legend_name", selector: ".lg .lgn", sizeToken: "font-size-small", weightToken: "font-weight-label", sizeRange: [6, 40] },
  { id: "center", label: "graph.text_center", selector: ".shc b", sizeToken: "font-size-body", weightToken: "font-weight-number", sizeRange: [6, 80] },
  { id: "panel", label: "graph.text_panel", selector: ".pname", sizeToken: "font-size-body", weightToken: "font-weight-title" },
  { id: "row", label: "graph.text_row", selector: ".prn, .rgn", sizeToken: "font-size-body", weightToken: "font-weight-label" },
];

const H = 3600_000;

/** Ruční skrytí řad v legendě, zapamatované v zařízení. Úložiště může být zakázané nebo plné. */
const HIDDEN_KEY = "vi-graph-hidden:";
function loadHidden(key: string): number[] | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(HIDDEN_KEY + key) ?? "null") as unknown;
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : undefined;
  } catch {
    return undefined;
  }
}
function saveHidden(key: string, list: number[] | undefined): void {
  try {
    if (list) localStorage.setItem(HIDDEN_KEY + key, JSON.stringify(list));
    else localStorage.removeItem(HIDDEN_KEY + key);
  } catch {
    /* volba platí jen do obnovení stránky */
  }
}

export type GraphPart = "head" | "switch" | "plot" | "legend" | "stats" | "values" | `block:${string}`;
export const GRAPH_PARTS: GraphPart[] = ["head", "switch", "plot", "legend", "stats", "values"];

/** Pořadí částí z konfigurace doplněné o chybějící (neznámé se zahodí). */
export function graphPartOrder(order: unknown, blocks: GraphPart[] = []): GraphPart[] {
  const known = [...GRAPH_PARTS, ...blocks];
  const own = Array.isArray(order) ? (order.filter((p, i) => known.includes(p as GraphPart) && order.indexOf(p) === i) as GraphPart[]) : [];
  return [...own, ...known.filter((p) => !own.includes(p))];
}

/** Název osy Y: bez nastavení svisle u osy (23. 12. 2026). */
export const axisTitle = (c: Pick<GraphCardConfig, "axis_title">): boolean | "top" | "bottom" => c.axis_title ?? true;

/** Řady grafu: hlavní entita (entity) a seznam entities, nejvýš 8. */
export function graphItems(c: Pick<GraphCardConfig, "entity" | "entities"> | undefined): GraphItem[] {
  const list = (Array.isArray(c?.entities) ? c!.entities : [])
    .map((x) => (typeof x === "string" ? { entity: x } : x))
    .filter((x): x is GraphItem => !!x && typeof x === "object" && typeof x.entity === "string" && x.entity !== "");
  if (typeof c?.entity === "string" && c.entity && list[0]?.entity !== c.entity) list.unshift({ entity: c.entity });
  return list.slice(0, MAX_SERIES);
}

/** Rozsah pruhu a kruhu: vlastní min / max (i z entity), jinak % nebo max entity, jinak 0–100. */
export function graphItemRange(hass: HomeAssistant | undefined, x: GraphItem, unit: string): [number, number] {
  const attr = hass?.states?.[x.entity]?.attributes?.max;
  const maxRaw = typeof x.max === "string" ? Number(hass?.states?.[x.max]?.state) : x.max;
  const hi = Number.isFinite(maxRaw) ? Number(maxRaw) : unit === "%" ? 100 : attr !== undefined && Number.isFinite(Number(attr)) ? Number(attr) : 100;
  return [x.min ?? 0, hi];
}

/** Pruhy událostí (návrh 22, bod 4): platné a neskryté, nejvýš 6. */
export function graphEvents(c: Pick<GraphCardConfig, "events"> | undefined): GraphEvent[] {
  return (Array.isArray(c?.events) ? c!.events : [])
    .filter((e): e is GraphEvent => !!e && typeof e === "object" && typeof e.entity === "string" && e.entity !== "" && !e.hidden)
    .slice(0, 6);
}

/** Stavy, které pruh událostí kreslí jako „zapnuto“. */
const EVENT_ON = ["on", "open", "home", "detected", "true", "heat", "heating", "cool", "cooling", "playing", "active", "running", "unlocked"];
const EVENT_SKIP = ["unavailable", "unknown", "", "off", "idle", "closed", "not_home", "standby", "false"];

const f2 = (n: number) => Math.round(n * 100) / 100;
const isTimer = (id: string) => id.startsWith("timer.");
const isBinary = (id: string) => id.startsWith("binary_sensor.");

/** „1:02:03“ → ms. */
export function parseDuration(v: unknown): number | undefined {
  if (typeof v !== "string") return undefined;
  const p = v.split(":").map(Number);
  if (!p.length || p.some((n) => !Number.isFinite(n))) return undefined;
  return p.reduce((a, n) => a * 60 + n, 0) * 1000;
}

export class ViGraphCard extends ViModeCard {
  private hist = new Map<string, Point[]>();
  private stats = new Map<string, StatPoint[]>();
  private loadKey = "";
  private loadSeq = 0;
  private loadAt = 0;
  /** Období vybrané přepínačem na kartě (neukládá se). */
  private pickedPeriod?: PeriodId;
  private hiddenSeries?: Set<number>;
  private cursorT?: number;
  /** Graf (z grafů nad sebou), nad kterým je kurzor. */
  private cursorPanel = 0;
  private dragging = false;
  private dragMoved = false;
  private dragX = 0;
  private cursorTimer?: number;
  private tick?: number;
  /** Posun do minulosti o celá období (návrh 22, bod 2), 0 = teď. */
  private shift = 0;
  /** Volný posun do minulosti tažením grafu (koment O164) v ms, navíc k `shift`; kladný = starší. */
  private panMs = 0;
  private panLoaded = 0;
  private panTimer?: number;
  private readTimer?: number;
  private dragPan?: { x: number; pan: number; ab: [number, number]; len: number; room: number };
  /** Vlastní období od–do vybrané na kartě (návrh 34, bod 1; neukládá se). */
  private range?: { from: number; to: number };
  private rangeDlg = new FieldsController(this);
  /** Přiblížení: výřez okna jako podíly 0–1. */
  private zoomAB?: [number, number];
  private pinch?: { d: number; mid: number; ab: [number, number] };
  private panX?: { x: number; ab: [number, number] };
  /** Předpovědi (bod 3): klíč entita|atribut → body. */
  private forecasts = new Map<string, Point[]>();
  private forecastAt = new Map<string, number>();

  static getConfigElement(): HTMLElement {
    return document.createElement(GRAPH_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const temp = ids.find((id) => id.startsWith("sensor.") && hass?.states?.[id]?.attributes?.device_class === "temperature");
    return { entities: [temp ?? ids.find((id) => id.startsWith("sensor.")) ?? ""] };
  }

  setConfig(config: GraphCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as GraphCardConfig;
    const first = graphItems(c)[0]?.entity;
    // Graf nemá kruhový ovladač, posuvník ani přepínač; hlavní entita = první řada.
    super.setConfig({ ...c, entity: first ?? c.entity, dial_entity: undefined, slider_entity: undefined, elements: { ...(c.elements ?? {}), power_button: false } } as GraphCardConfig);
    this.hiddenSeries = undefined;
    this.loadKey = "";
  }

  /** Šířka karty, se kterou se naposledy kreslilo (popisky hodnot a času se podle ní vejdou, nebo ne). */
  private drawnW = 0;
  private widthRo?: ResizeObserver;

  private hostWidth(): number {
    // offsetWidth: zvětšování okna editoru (transform) šířku nezkreslí.
    this.drawnW = this.offsetWidth || 0;
    return this.drawnW || 380;
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Koment O157: v okně editoru se karta kreslí dřív, než má šířku; po změně šířky se popisky přepočítají.
    if (typeof ResizeObserver !== "function") return;
    this.widthRo ??= new ResizeObserver(() => {
      const w = this.offsetWidth;
      if (w && this.drawnW !== w && this.chart() !== "ring" && this.chart() !== "progress") this.requestUpdate();
    });
    this.widthRo.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.widthRo?.disconnect();
    if (this.tick) window.clearInterval(this.tick);
    this.tick = undefined;
    if (this.cursorTimer) window.clearTimeout(this.cursorTimer);
    window.clearTimeout(this.hotTimer);
    this.hotShare = undefined;
  }

  private get gc(): GraphCardConfig {
    return (this.config ?? {}) as GraphCardConfig;
  }

  private chart(): GraphChart {
    const k = this.gc.chart;
    return k && GRAPH_CHARTS.includes(k) ? k : "history";
  }

  /** Minimalistická podoba (návrh 32, bod 10): dlaždice s hodnotou a mini grafem bez os; jen u grafů v čase. */
  private minimal(): boolean {
    const k = this.chart();
    return this.gc.layout === "minimal" && k !== "progress" && k !== "ring" && k !== "rank" && k !== "share";
  }

  getCardSize(): number {
    return this.gc.layout === "compact" || this.minimal() ? (this.minimal() ? 2 : 1) : this.chart() === "progress" ? Math.max(2, graphItems(this.gc).length) : 4;
  }

  getGridOptions() {
    const c = this.gc;
    const items = graphItems(c);
    const chart = this.chart();
    let need: number;
    if (chart === "progress") need = Math.max(240, ...items.map((x) => 72 + textPx(this.itemName(x), 15) + textPx(this.valueText(x).text, 15)));
    else if (chart === "ring") need = Math.max(220, Math.min(4, items.length) * ((this.ringSize() ?? RING_SIZE.base) + 20) + 32);
    else if (this.minimal()) need = Math.max(130, textPx(this.cardTitle(), 14), textPx(this.valueText(items[0] ?? { entity: "" }).text, 26)) + 36;
    else if (c.layout === "compact") need = 52 + textPx(this.cardTitle(), 16) + textPx(this.valueText(items[0] ?? { entity: "" }).text, 19) + 110;
    else need = Math.max(340, 60 + textPx(this.cardTitle(), 20) + textPx(this.valueText(items[0] ?? { entity: "" }).text, 34) + 70);
    return withWidth(c.width, { columns: autoColumns(need, "third"), min_columns: WIDTH_COLUMNS.third, rows: "auto" }, "third");
  }

  protected textSpecs(): TextSpec[] {
    return GRAPH_TEXT_SPECS;
  }

  protected watchedEntities() {
    const c = this.gc;
    const maxes = graphItems(c).map((x) => (typeof x.max === "string" ? x.max : undefined));
    const panelBands = Array.isArray(c.panels) ? c.panels.flatMap((p) => (Array.isArray(p?.bands) ? p.bands.map((b) => b?.entity) : [])) : [];
    return [...super.watchedEntities(), ...graphItems(c).flatMap((x) => [x.entity, ...itemValues(x).map((v) => v.entity)]), ...maxes, ...(Array.isArray(c.bands) ? c.bands.map((b) => b?.entity) : []), ...panelBands, ...graphEvents(c).map((e) => e.entity), ...graphItems(c).flatMap((x) => (x.forecast ? [x.forecast] : []))];
  }

  // ---------- období a data ----------

  private period(): PeriodId {
    const c = this.gc;
    if (this.pickedPeriod && c.period_switch) return this.pickedPeriod;
    if (isPeriod(c.period)) return c.period;
    return this.chart() === "bars" ? "7d" : "24h";
  }

  /** Vlastní délka v měsících (koment O195), pokud ji nepřebije přepínač na kartě. */
  private customMonths(): number | undefined {
    return this.pickedPeriod && this.gc.period_switch ? undefined : monthsOf(this.gc.months);
  }

  /** Sloupce po měsících ukazují celé kalendářní měsíce. */
  private monthly(cfg?: GraphPanel): boolean {
    const chart = this.chart();
    return chart === "bars" || (chart === "history" && (cfg?.kind ?? this.gc.kind) === "bars");
  }

  /** Vlastní délka období v hodinách (hours_to_show), pokud ji nepřebije přepínač na kartě. */
  private customHours(): number | undefined {
    const c = this.gc;
    if (this.pickedPeriod && c.period_switch) return undefined;
    const h = Number(c.hours);
    return Number.isFinite(h) && h > 0 ? Math.min(8760, Math.max(0.05, h)) : undefined;
  }

  /** Předpověď do budoucna v ms (bod 3); jen u historie, bez posunu, když má některá entita předpověď. */
  private futureMs(now: number): number {
    const c = this.gc;
    if (this.chart() !== "history" || this.shift || this.panMs || !graphItems(c).some((x) => x.forecast || (this.listOf(x)?.slice(-1)[0]?.t ?? 0) > now)) return 0;
    if (c.future === "day" || c.future === "tomorrow") {
      const end = new Date(now);
      end.setHours(c.future === "day" ? 24 : 48, 0, 0, 0);
      return Math.max(0, end.getTime() - now);
    }
    const h = Number(c.future);
    return Number.isFinite(h) && h > 0 ? Math.min(240, h) * H : 0;
  }

  /** Okno bez přiblížení: období (nebo vlastní hodiny), posun do minulosti a předpověď. */
  private baseWindow(now = Date.now()): TimeWindow {
    const m = this.customMonths();
    const h = this.customHours();
    let w: TimeWindow = this.range ? { from: this.range.from, to: this.range.to, calendar: false } : m ? monthsWindow(m, now, this.monthly(), this.shift) : h ? hoursWindow(h, now) : periodWindow(this.period(), now);
    if (this.shift && (!m || this.range)) w = shiftWindow(w, h || this.range ? undefined : this.period(), -this.shift);
    w = this.panned(w);
    if (this.range) return w;
    const fut = this.futureMs(now);
    if (fut && !w.calendar) w = { from: w.from, to: w.to + fut, calendar: false };
    return w;
  }

  private window(now = Date.now()): TimeWindow {
    const w = this.baseWindow(now);
    return this.zoomAB ? zoomWindow(w, this.zoomAB[0], this.zoomAB[1]) : w;
  }

  /** Okno grafu bez přiblížení; sloupce po úsecích na celé úseky, ať poslední nepřečnívá (koment O154). */
  private panelBase(cfg: GraphPanel | undefined, now = Date.now()): TimeWindow {
    const w = this.panelRaw(cfg, now);
    const chart = this.chart();
    const bars = chart === "bars" || (chart === "history" && (cfg?.kind ?? this.gc.kind) === "bars" && !this.futureMs(now));
    const unit = bars ? this.unit(w, monthsOf(cfg?.months) ?? (cfg?.period || cfg?.hours ? undefined : this.customMonths())) : undefined;
    return unit ? alignWindow(w, unit, !!this.range) : w;
  }

  /** Vlastní období grafu nad sebou (koment 322), jinak období karty. */
  private panelRaw(cfg: GraphPanel | undefined, now: number): TimeWindow {
    const chart = this.chart();
    const h = Number(cfg?.hours);
    const ownM = chart === "history" || chart === "bars" ? monthsOf(cfg?.months) : undefined;
    const ownH = Number.isFinite(h) && h > 0 && (chart === "history" || chart === "bars") ? Math.min(8760, Math.max(0.05, h)) : undefined;
    const ownP = !ownH && isPeriod(cfg?.period) && (chart === "history" || chart === "bars") ? cfg!.period : undefined;
    if (!ownM && !ownH && !ownP) return this.baseWindow(now);
    let w: TimeWindow = ownM ? monthsWindow(ownM, now, this.monthly(cfg), this.shift) : ownH ? hoursWindow(ownH, now) : periodWindow(ownP!, now);
    if (this.shift && !ownM) w = shiftWindow(w, ownH ? undefined : ownP, -this.shift);
    w = this.panned(w);
    const fut = this.futureMs(now);
    if (fut && !w.calendar) w = { from: w.from, to: w.to + fut, calendar: false };
    return w;
  }

  private panelWindow(cfg: GraphPanel | undefined, now = Date.now()): TimeWindow {
    const w = this.panelBase(cfg, now);
    return this.zoomAB ? zoomWindow(w, this.zoomAB[0], this.zoomAB[1]) : w;
  }

  /** Nastavení grafu, ve kterém je entita (u jednoho grafu nastavení karty). */
  private panelOf(x: GraphItem | undefined): GraphPanel | undefined {
    const ps = this.panels();
    if (ps.length < 2 || !x) return ps[0]?.cfg;
    return ps[this.panelIndex(x)].cfg;
  }

  /** Index panelu řady oříznutý do rozsahu (-1 a 0 je týž panel; při jednom panelu vždy 0). */
  private panelIndex(x: GraphItem): number {
    const n = this.panels().length;
    return n < 2 ? 0 : Math.min(n - 1, Math.max(0, Math.floor(Number(x.panel) || 0)));
  }

  /** Okno entity: okno jejího grafu. */
  private itemWindow(x: GraphItem | undefined, now = Date.now()): TimeWindow {
    return this.panelWindow(this.panelOf(x), now);
  }

  private panned(w: TimeWindow): TimeWindow {
    return this.panMs ? { ...w, from: w.from - this.panMs, to: w.to - this.panMs } : w;
  }

  /** O kolik ms jde graf bez tažení posunout dopředu, než dojde k aktuálnímu období. */
  private forwardRoom(now: number): number {
    const [s, p] = [this.shift, this.panMs];
    this.panMs = 0;
    const cur = this.baseWindow(now).from;
    this.shift = 0;
    const base = this.baseWindow(now).from;
    this.shift = s;
    this.panMs = p;
    return Math.max(0, base - cur) + (this.range ? Math.max(0, now - this.range.to) : 0);
  }

  /** Tažení grafu (koment O164): o `d` šířky plochy; nejdřív posune přiblížený výřez, pak celé období. */
  private dragTo(d: number): void {
    const q = this.dragPan!;
    const len = q.ab[1] - q.ab[0];
    const a = q.ab[0] - d * len;
    const na = Math.min(1 - len, Math.max(0, a));
    this.panMs = Math.max(-q.room, q.pan + (na - a) * q.len);
    // Zpátky na aktuálním období: graf je zase živý.
    if (q.room + this.panMs < q.len * 0.005) {
      this.panMs = 0;
      if (!this.range) this.shift = 0;
      else this.panMs = -q.room;
    }
    if (len < 0.999) this.zoomAB = [na, na + len];
    this.cursorT = undefined;
    this.requestUpdate();
    // Starší data se dočtou při tažení nejvýš čtyřikrát za sekundu a hned po puštění.
    this.panTimer ??= window.setTimeout(() => this.loadPan(), 250);
  }

  private loadPan(): void {
    window.clearTimeout(this.panTimer);
    this.panTimer = undefined;
    if (this.panLoaded === this.panMs) return;
    this.panLoaded = this.panMs;
    this.requestUpdate("config");
  }

  /** Vrátí graf na aktuální období (tlačítko Teď). */
  private resetView(): void {
    this.shift = 0;
    this.panMs = 0;
    this.range = undefined;
    this.zoomAB = undefined;
    this.cursorT = undefined;
    this.loadKey = "";
    this.requestUpdate("config");
  }

  private shiftBy(d: number): void {
    const now = Date.now();
    if (d < 0 && !this.shift) {
      const w = this.baseWindow(now);
      this.panMs = Math.max(-this.forwardRoom(now), this.panMs - (this.range && !this.panMs ? 0 : w.to - w.from));
    }
    this.shift = Math.max(0, this.shift + d);
    if (this.panMs) this.panMs = Math.max(-this.forwardRoom(now), this.panMs);
    this.zoomAB = undefined;
    this.cursorT = undefined;
    this.loadKey = "";
    this.requestUpdate("config");
  }

  /** Přiblížení kolem bodu `at` (podíl 0–1 viditelného okna), `k` < 1 přiblíží. Nejmenší výřez 2 % období. */
  private zoomAt(at: number, k: number): void {
    const [a, b] = this.zoomAB ?? [0, 1];
    const len = Math.min(1, Math.max(0.02, (b - a) * k));
    const center = a + at * (b - a);
    const na = Math.min(1 - len, Math.max(0, center - at * len));
    this.zoomAB = len >= 0.999 ? undefined : [na, na + len];
    this.requestUpdate();
  }

  /** Posun přiblíženého výřezu o podíl `d` viditelného okna. */
  private panBy(ab: [number, number], d: number): void {
    const len = ab[1] - ab[0];
    const na = Math.min(1 - len, Math.max(0, ab[0] - d * len));
    this.zoomAB = [na, na + len];
    this.requestUpdate();
  }

  /** Seskupení: sloupce po obdobích vždy, historie jen na přání (jinak surové body). */
  private unit(w: TimeWindow, months = this.customMonths()): GroupUnit | undefined {
    const g = this.gc.group;
    if (g && g !== "auto" && g !== "none") return g;
    if (g === "none") return undefined;
    // Délka v měsících: sloupec = měsíc (jeden měsíc po dnech), i když je období kratší než čtyři měsíce.
    if (this.chart() === "bars" && months && !this.range) return months > 1 ? "month" : "day";
    if (this.chart() === "bars") return autoUnit(w);
    if (this.chart() === "rank" && this.gc.two_sided) return autoUnit(w);
    if ((this.chart() === "rank" || this.chart() === "share") && this.gc.value_mode === "period") return autoUnit(w);
    return undefined;
  }

  /** Historie uložená v atributu jako seznam hodnot s časy (PND, ceny); jinak undefined. */
  private listOf(x: GraphItem): Point[] | undefined {
    return x.attribute ? listPoints(this.hass?.states?.[x.entity]?.attributes, x.attribute, x.unit) : undefined;
  }

  private funcOf(x: GraphItem): GroupFunc {
    const f = x.func ?? this.gc.func;
    if (f) return f;
    if (this.listOf(x)) return this.chart() === "bars" ? "sum" : "avg";
    return isMeter(this.hass?.states?.[x.entity]?.attributes) ? "delta" : "avg";
  }

  /** Dlouhodobé statistiky: entita je má (state_class) a období je dlouhé nebo seskupené po dnech. */
  private statsUnit(x: GraphItem, w: TimeWindow): GroupUnit | undefined {
    if (x.attribute || isTimer(x.entity) || isBinary(x.entity)) return undefined;
    const st = this.hass?.states?.[x.entity];
    if (!st?.attributes?.state_class) return undefined;
    const u = this.unit(w);
    if (u && u !== "5minute") return u;
    if (!u && w.to - w.from > 2 * 24 * H) return "hour";
    return undefined;
  }

  /**
   * Graf jen mezi popisky: místo pro čísla osy Y podle skutečné šířky popisků (odhad z počtu znaků je
   * u malého písma o třetinu širší, graf pak stál daleko od čísel – koment 481). Mezera 4 px.
   */
  private fitBetween(): void {
    const root = this.shadowRoot;
    if (!root) return;
    for (const wrap of root.querySelectorAll<HTMLElement>(".gwrap")) {
      const plot = wrap.querySelector<HTMLElement>(".gplot.between");
      if (!plot) continue;
      const box = plot.getBoundingClientRect();
      if (!box.width) continue;
      const fit = (sel: string, side: "l" | "r") => {
        const els = [...plot.querySelectorAll<HTMLElement>(sel)];
        if (!els.length) return;
        const w = Math.max(...els.map((e) => { const r = e.getBoundingClientRect(); return side === "l" ? r.right - box.left : box.right - r.left; }));
        if (!(w > 0)) return;
        const v = `${Math.ceil(w + 4)}px`;
        const name = side === "l" ? "--_pl" : "--_pr";
        if (wrap.style.getPropertyValue(name) !== v) wrap.style.setProperty(name, v);
      };
      fit(":scope > .ylab:not(.r), :scope > .ytitle:not(.r):not(.h)", "l");
      fit(":scope > .ylab.r, :scope > .ytitle.r:not(.h)", "r");
    }
    // Koment O104: pruhy událostí pod grafem přesně pod plochou grafu (odhad odsazení se lišil o pár px).
    const ev = root.querySelector<HTMLElement>(".gevents");
    const charts = root.querySelectorAll<SVGElement>(".gwrap svg.chart");
    const chart = charts[charts.length - 1];
    if (ev && chart) {
      const a = chart.getBoundingClientRect();
      const b = ev.getBoundingClientRect();
      if (a.width && b.width) {
        const l = `${Math.max(0, Math.round(a.left - b.left))}px`;
        const r = `${Math.max(0, Math.round(b.right - a.right))}px`;
        if (ev.style.paddingLeft !== l) ev.style.paddingLeft = l;
        if (ev.style.paddingRight !== r) ev.style.paddingRight = r;
      }
    }
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    this.syncTick();
    this.fitBetween();
    if (!changed.has("hass") && !changed.has("config")) return;
    if (this.chart() === "progress" || this.chart() === "ring") {
      if (this.gc.layout !== "compact" || this.chart() === "ring") return;
    }
    const items = graphItems(this.gc);
    if (!items.length || !this.hass) return;
    const now = Date.now();
    // Data pro celé období (i při přiblížení), posun do minulosti načte starší úsek.
    // Grafy nad sebou mohou mít vlastní období (koment 322): načte se nejdelší z nich.
    const winOf = (x: GraphItem) => this.panelBase(this.panelOf(x), now);
    const panelKey = this.panels().map((p) => `${p.cfg.period ?? ""}/${p.cfg.hours ?? ""}/${p.cfg.months ?? ""}`).join(",");
    // Při tažení do minulosti načte i půl období dopředu, ať se okraj hned neukáže prázdný (koment O164).
    const fromOf = (w: TimeWindow) => (this.gc.compare ? previousWindow(w).from : w.from) - (this.panMs ? (w.to - w.from) / 2 : 0);
    const from = Math.min(fromOf(this.baseWindow(now)), ...items.map((x) => fromOf(winOf(x))));
    this.loadForecasts(items, now);
    const bands = [...(Array.isArray(this.gc.bands) ? this.gc.bands : []), ...(Array.isArray(this.gc.panels) ? this.gc.panels.flatMap((p) => (Array.isArray(p?.bands) ? p.bands : [])) : []), ...graphEvents(this.gc)].filter((b) => b?.entity);
    const key = `${items.map((x) => `${x.entity}.${x.attribute ?? ""}.${this.statsUnit(x, winOf(x)) ?? ""}.${this.panelIndex(x)}`).join(",")}|${bands.map((b) => b.entity).join(",")}|${this.period()}|${this.customHours() ?? ""}|${this.customMonths() ?? ""}|${this.range ? `${this.range.from}-${this.range.to}` : ""}|${panelKey}|${this.shift}|${this.panLoaded}|${this.gc.group ?? ""}|${this.gc.compare ? 1 : 0}`;
    if (key === this.loadKey && now - this.loadAt < 5 * 60_000) return;
    this.loadKey = key;
    this.loadAt = now;
    // Pozdní odpověď staršího načtení (i se stejným klíčem po A→B→A) nesmí přepsat novější data.
    const seq = ++this.loadSeq;
    const live = () => this.loadKey === key && this.loadSeq === seq;
    // Statistiky se ukládají podle entity a jednotky; panely s různým obdobím sdílí nejširší načtený úsek.
    const span = new Map<string, { from: number; to: number }>();
    for (const x of items) {
      const w = winOf(x);
      const su = this.statsUnit(x, w);
      if (!su) continue;
      const sk = this.statKey(x, su);
      const o = span.get(sk);
      span.set(sk, { from: Math.min(o?.from ?? Infinity, fromOf(w)), to: Math.max(o?.to ?? -Infinity, w.to) });
    }
    const hours = Math.ceil((now - from) / H) + 1;
    const hass = this.hass;
    void Promise.all([
      ...items.map(async (x) => {
        if (this.listOf(x)) return;
        const w = winOf(x);
        const su = this.statsUnit(x, w);
        const k = this.dataKey(x);
        if (su) {
          const sp = span.get(this.statKey(x, su)) ?? { from: fromOf(w), to: w.to };
          const s = await loadStatistics(hass, x.entity, sp.from, sp.to, su);
          // Mezitím se přepnulo období nebo entity: pozdní odpověď nesmí přepsat novější data.
          if (!live()) return;
          this.stats.set(this.statKey(x, su), s);
          // Bez statistik (nová entita) zkusí historii.
          if (s.length) return;
        }
        const h = await loadHistory(hass, x.entity, hours, now, x.attribute);
        if (live()) this.hist.set(k, h);
      }),
      ...bands.map(async (b) => {
        const h = await loadHistory(hass, b.entity, hours, now);
        if (live()) this.hist.set(`${b.entity}.`, h);
      }),
    ]).then(() => this.requestUpdate(), () => undefined);
  }

  /** Předpovědi (návrh 22, bod 3): počasí jednou za 30 minut, senzor z atributů při každé změně. */
  private loadForecasts(items: GraphItem[], now: number): void {
    if (!this.futureMs(now)) return;
    for (const x of items) {
      if (!x.forecast) continue;
      const key = this.forecastKey(x);
      const weather = x.forecast.startsWith("weather.");
      if (weather && now - (this.forecastAt.get(key) ?? 0) < 30 * 60_000) continue;
      this.forecastAt.set(key, now);
      void loadForecast(this.hass, x.forecast, x.forecast_attribute, this.unitOf(x)).then((pts) => {
        this.forecasts.set(key, pts);
        this.requestUpdate();
      });
    }
  }

  private forecastOf(x: GraphItem): Point[] {
    return x.forecast ? (this.forecasts.get(this.forecastKey(x)) ?? []) : [];
  }

  private forecastKey(x: GraphItem): string {
    return `${x.forecast}|${x.forecast_attribute ?? ""}|${this.unitOf(x)}`;
  }

  /** Úseky pruhu události v okně: od, do, stav. */
  private eventSegments(e: GraphEvent, w: TimeWindow, now: number): { from: number; to: number; s: string }[] {
    const pts = withCurrent(this.hist.get(`${e.entity}.`) ?? [], this.hass?.states?.[e.entity]?.state, Math.ceil((now - w.from) / H) + 1, now);
    const want = Array.isArray(e.states) && e.states.length ? new Set(e.states) : undefined;
    const out: { from: number; to: number; s: string }[] = [];
    pts.forEach((p, i) => {
      const ok = want ? want.has(p.s) : e.show === "all" ? !EVENT_SKIP.includes(p.s) : EVENT_ON.includes(p.s);
      if (!ok) return;
      const end = Math.min(pts[i + 1]?.t ?? now, now, w.to);
      const start = Math.max(p.t, w.from);
      if (end > start) out.push({ from: start, to: end, s: p.s });
    });
    return out;
  }

  /** Barva úseku: vlastní barva pruhu, u „všech stavů“ barva podle pořadí stavu. */
  private eventColor(e: GraphEvent, s: string, all: string[]): string {
    if (e.show === "all" && !(Array.isArray(e.states) && e.states.length)) return CHART_COLORS[Math.max(0, all.indexOf(s)) % CHART_COLORS.length];
    return e.color || tok("color-accent-1");
  }

  private eventName(e: GraphEvent): string {
    return e.name || entityName(this.hass?.states?.[e.entity], e.entity);
  }

  private eventStateText(e: GraphEvent, s: string): string {
    const st = this.hass?.states?.[e.entity];
    return st ? entityStateText({ ...st, state: s }, this.hass) || s : s;
  }

  /**
   * Pruhy událostí pod grafem (bod 4), zarovnané s plochou grafu. Čára kurzoru jde i přes ně a najetí myší
   * na pruh ji posouvá stejně jako v grafu (koment O121).
   */
  private renderEvents(w: TimeWindow, now: number, pl: number, pr: number, cur?: { move: (e: PointerEvent) => void; leave: (e: PointerEvent) => void }): TemplateResult | typeof nothing {
    const list = graphEvents(this.gc);
    if (!list.length) return nothing;
    const pct = (t: number) => ((t - w.from) / Math.max(1, w.to - w.from)) * 100;
    const line = this.cursorT;
    return html`<div class="gevents" part="events" style=${`padding-left: ${pl}px; padding-right: ${pr}px`}>
      <div class="gevin ${cur ? "cur" : ""}" @pointermove=${cur ? cur.move : nothing} @pointerleave=${cur ? cur.leave : nothing}>
      ${list.map((e) => {
        const segs = this.eventSegments(e, w, now);
        const all = [...new Set(segs.map((q) => q.s))];
        const name = this.eventName(e);
        const on = segs.reduce((a, q) => a + (q.to - q.from), 0);
        const label = `${name}: ${this.dur(on)}`;
        return html`<div class="gev ${e.size ?? "m"}">
          ${e.label === false ? nothing : html`<span class="gevn">${name}${e.show === "all" && all.length > 1 ? html` <small>${all.map((s2) => html`<i style=${`background: ${this.eventColor(e, s2, all)}`}></i>${this.eventStateText(e, s2)} `)}</small>` : nothing}</span>`}
          <div class="gevb" role="img" aria-label=${label}>
            ${segs.map((q) => html`<i style=${`left: ${pct(q.from)}%; width: ${Math.max(0.4, pct(q.to) - pct(q.from))}%; background: ${this.eventColor(e, q.s, all)}`}></i>`)}
          </div>
        </div>`;
      })}
      ${cur && line !== undefined && line >= w.from && line <= w.to ? html`<i class="gevc" style=${`left: ${(chartX(line, w.from, w.to) / CHART_W) * 100}%`}></i>` : nothing}
      </div>
    </div>`;
  }

  /** Délka v hodinách a minutách (popis pruhu pro čtečku). */
  private dur(ms: number): string {
    const m = Math.round(ms / 60_000);
    return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
  }

  /** Popis období: vlastní hodiny, nebo název období. */
  private periodText(): string {
    if (this.range) return this.rangeText({ ...this.range, calendar: false });
    const months = this.customMonths();
    if (months) {
      try {
        return months.toLocaleString(this.loc(), { style: "unit", unit: "month", unitDisplay: "long" });
      } catch {
        return `${months} ${this.t("graph.unit_months")}`;
      }
    }
    const h = this.customHours();
    if (h) {
      const n = (v: number) => {
        try {
          return v.toLocaleString(this.loc(), { maximumFractionDigits: 1 });
        } catch {
          return String(v);
        }
      };
      if (h >= 24 && h % 24 === 0) {
        try {
          return (h / 24).toLocaleString(this.loc(), { style: "unit", unit: "day", unitDisplay: "long" });
        } catch {
          /* bez jednotek: hodiny */
        }
      }
      return h < 1 ? this.t("graph.p_minutes", { n: n(Math.round(h * 60)) }) : this.t("graph.p_hours", { n: n(h) });
    }
    return this.t(`graph.p_${this.period()}`);
  }

  /** Popis zobrazeného úseku při posunu nebo přiblížení: datum, případně časy. */
  private rangeText(w: TimeWindow): string {
    try {
      const loc = this.loc();
      const day = (t: number) => new Date(t).toLocaleDateString(loc, { day: "numeric", month: "numeric" });
      const time = (t: number) => new Date(t).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
      const end = w.to - 1;
      const sameDay = new Date(w.from).toDateString() === new Date(end).toDateString();
      const midnight = new Date(w.from).getHours() === 0 && new Date(w.from).getMinutes() === 0;
      if (sameDay && midnight && w.to - w.from >= 23 * H) return day(w.from);
      if (sameDay) return `${day(w.from)} ${time(w.from)}–${time(w.to)}`;
      if (w.to - w.from > 3 * 24 * H) return `${day(w.from)} – ${day(end)}`;
      return `${day(w.from)} ${time(w.from)} – ${day(w.to)} ${time(w.to)}`;
    } catch {
      return "";
    }
  }

  /** Graf ukazuje jiný úsek než aktuální období (posun, přiblížení, vlastní od–do). */
  private away(): boolean {
    return this.shift > 0 || !!this.panMs || !!this.zoomAB || !!this.range;
  }

  /** Šipky ◀ ▶ (bod 2; koment O182: jen když si je člověk zapne). */
  private renderNav(): TemplateResult | typeof nothing {
    if (!this.gc.period_nav || !this.gc.nav_arrows) return nothing;
    return html`<div class="gnav" part="nav">${renderStepper({
      onMinus: () => this.shiftBy(1),
      onPlus: () => this.shiftBy(-1),
      minusLabel: this.t("graph.nav_back"),
      plusLabel: this.t("graph.nav_forward"),
      minusText: "◀",
      plusText: "▶",
      value: this.away() ? this.rangeText(this.panelWindow(this.panels()[0]?.cfg)) : this.periodText(),
      small: true,
    })}</div>`;
  }

  /** Návrat na aktuální období: ikona přes graf, karta se kvůli ní nezvětší (komenty O182 a O184). */
  private renderNow(): TemplateResult | typeof nothing {
    if (!this.away()) return nothing;
    const stop = (e: Event) => e.stopPropagation();
    return html`<button type="button" class="gnow" part="now-button" aria-label=${this.t("graph.nav_now")} title=${this.t("graph.nav_now")} @pointerdown=${stop} @pointerup=${stop} @click=${(e: Event) => (stop(e), this.resetView())}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a8 8 0 10-2.3 6.2M20 5v6.5h-6.5"></path></svg>
    </button>`;
  }

  /** Trend hodnoty (bod 5): rozdíl proti hodnotě před `trend_span` hodinami (nebo na začátku období). */
  private trendOf(x: GraphItem, now: number): { d: number; span: string } | undefined {
    const c = this.gc;
    if (!c.trend || this.chart() !== "history") return undefined;
    const cur = this.valueText(x).num;
    if (cur === undefined || !Number.isFinite(cur)) return undefined;
    const hist = this.listOf(x) ?? this.hist.get(this.dataKey(x)) ?? [];
    let t0: number;
    let span: string;
    if (c.trend_span === "period") {
      t0 = this.baseWindow(now).from;
      span = this.periodText();
    } else {
      const h = Number(c.trend_span) > 0 ? Math.min(168, Number(c.trend_span)) : 3;
      t0 = now - h * H;
      span = h < 1 ? this.t("graph.p_minutes", { n: String(Math.round(h * 60)) }) : this.t("graph.p_hours", { n: String(h) });
    }
    if (!hist.length || hist[0].t > t0 + 5 * 60_000) return undefined;
    const old = valueAt(hist, t0);
    if (old === undefined || !Number.isFinite(old)) return undefined;
    return { d: cur - old, span };
  }

  private renderTrend(x: GraphItem, now: number): TemplateResult | typeof nothing {
    const c = this.gc;
    const tr = this.trendOf(x, now);
    if (!tr) return nothing;
    const dec = x.decimals ?? c.decimals ?? 1;
    const flat = Math.abs(tr.d) < 0.5 * Math.pow(10, -Math.max(0, dec));
    const up = tr.d > 0;
    const arrow = flat ? "→" : up ? "↑" : "↓";
    const color = flat ? "" : up ? c.trend_up_color : c.trend_down_color;
    const text = this.fmt(Math.abs(tr.d), x);
    const aria = this.t(flat ? "graph.trend_flat" : up ? "graph.trend_up" : "graph.trend_down", { d: `${text} ${this.unitOf(x)}`.trim(), span: tr.span });
    return html`<span class="trend ${flat ? "flat" : up ? "up" : "down"}" part="trend" role="img" aria-label=${aria} style=${color ? `color: ${this.ink(color)}` : ""}
      >${arrow}${c.trend === "delta" && !flat ? ` ${text}${this.unitOf(x) ? ` ${this.unitOf(x)}` : ""} ${this.t("graph.trend_for", { span: tr.span })}` : ""}</span
    >`;
  }

  /** Časovač tiká každou sekundu, jen když nějaký běží. */
  private syncTick(): void {
    const running = graphItems(this.gc).some((x) => isTimer(x.entity) && this.hass?.states?.[x.entity]?.state === "active");
    if (running && !this.tick) this.tick = window.setInterval(() => this.requestUpdate(), 1000);
    else if (!running && this.tick) {
      window.clearInterval(this.tick);
      this.tick = undefined;
    }
  }

  private dataKey(x: GraphItem): string {
    return `${x.entity}.${x.attribute ?? ""}`;
  }

  /** Statistiky řady: pro danou jednotku, bez ní (přiblížení pod 2 dny) hodinové. Data jiné jednotky se nevrací. */
  private statsOf(x: GraphItem, unit: GroupUnit | undefined): StatPoint[] {
    return this.stats.get(this.statKey(x, unit ?? "hour")) ?? [];
  }

  private statKey(x: GraphItem, unit: GroupUnit | undefined): string {
    return `${this.dataKey(x)}|${unit ?? ""}`;
  }

  private currentRaw(x: GraphItem): string | undefined {
    const st = this.hass?.states?.[x.entity];
    if (!st) return undefined;
    const list = this.listOf(x);
    if (list) return list.length ? String(([...list].reverse().find((p) => p.t <= Date.now()) ?? list[0]).v) : undefined;
    if (x.attribute) return st.attributes?.[x.attribute] === undefined ? undefined : String(st.attributes[x.attribute]);
    return st.state;
  }

  /** Body řady v okně: surové (zredukované), nebo po úsecích (statistiky / seskupená historie). */
  private seriesPoints(x: GraphItem, w: TimeWindow, live: boolean, now = Date.now()): { points: Point[]; unit?: GroupUnit } {
    const list = this.listOf(x);
    if (list) {
      const u = this.unit(w);
      if (u) return { unit: u, points: aggregateList(list, bucketStarts(w, u), u, this.funcOf(x)) };
      return { points: reducePoints(list.filter((p) => p.t >= w.from - H && p.t <= w.to), w.from, w.to, CHART_W) };
    }
    const k = this.dataKey(x);
    const stats = this.statsOf(x, this.statsUnit(x, w));
    const hist = this.hist.get(k) ?? [];
    // Přiblížení dlouhého grafu pod 2 dny: načtené jsou jen hodinové statistiky, graf by zůstal prázdný.
    const onlyStats = !hist.length && stats.length > 0 && !this.unit(w) && !this.statsUnit(x, w);
    const unit = this.unit(w) ?? this.statsUnit(x, w) ?? (onlyStats ? "hour" : undefined);
    if (!unit) {
      const pts = live ? withCurrent(hist, this.currentRaw(x), Math.ceil((now - w.from) / H) + 1, now) : hist;
      return { points: reducePoints(sinceWithCarry(pts, w.from).filter((p) => p.t <= w.to), w.from, w.to, CHART_W) };
    }
    const func = this.funcOf(x);
    const starts = bucketStarts(w, unit);
    if (stats.length && (onlyStats || this.statsUnit(x, w))) {
      const pick = (s: StatPoint) => (func === "delta" || func === "sum" ? s.change : func === "min" ? s.min : func === "max" ? s.max : func === "last" ? (s.state ?? s.mean) : (s.mean ?? s.state));
      const by = new Map(stats.map((s) => [s.t, s]));
      return { unit, points: starts.map((t) => ({ t, v: by.has(t) ? (pick(by.get(t)!) ?? NaN) : NaN, s: "" })) };
    }
    const pts = live ? withCurrent(hist, this.currentRaw(x), Math.ceil((now - w.from) / H) + 1, now) : hist;
    return { unit, points: aggregate(pts, starts, unit, func, now) };
  }

  // ---------- texty a hodnoty ----------

  private loc(): string | undefined {
    return this.hass?.locale?.language ?? this.hass?.language;
  }

  private itemName(x: GraphItem): string {
    return x.name || entityName(this.hass?.states?.[x.entity], x.entity);
  }

  private unitOf(x: GraphItem): string {
    const st = this.hass?.states?.[x.entity];
    if (x.unit !== undefined) return x.unit;
    if (x.attribute && this.listOf(x) && (st?.attributes?.[x.attribute] as { pv_estimate?: unknown }[])?.[0]?.pv_estimate !== undefined) return "kW";
    if (x.attribute) return x.attribute.includes("temperature") ? String(st?.attributes?.temperature_unit ?? "°C") : "";
    return typeof st?.attributes?.unit_of_measurement === "string" ? meterUnit(st.attributes.unit_of_measurement as string, st.attributes) : "";
  }

  private fmt(v: number, x: GraphItem): string {
    // graphItems vrací u textových položek pokaždé nový objekt, proto porovnání podle entity a atributu.
    const first = graphItems(this.gc)[0];
    const d = x.decimals ?? (first && this.dataKey(x) === this.dataKey(first) ? this.gc.decimals : undefined);
    try {
      return d === undefined ? noNegZero(v, 1).toLocaleString(this.loc(), { maximumFractionDigits: Math.abs(v) < 100 ? 1 : 0 }) : fmtDecimals(v, this.loc(), d);
    } catch {
      return String(v);
    }
  }

  /** Velká energie v Pořadí a Podílech: od 10 000 kWh jsou všechny hodnoty v MWh, ať jdou porovnat (koment O211). */
  private inMwh(list: { x: GraphItem; v?: number }[], total = 0): boolean {
    const own = list.some((q) => q.x.unit !== undefined || this.unitOf(q.x) !== "kWh");
    return !this.gc.short_numbers && list.length > 0 && !own && Math.max(total, ...list.map((q) => Math.abs(q.v ?? 0))) >= 10000;
  }

  private amount(v: number, x: GraphItem, mwh: boolean): { num: string; unit: string } {
    if (!mwh) return { num: this.gc.short_numbers ? this.short(v, x) : this.fmt(v, x), unit: this.unitOf(x) };
    const m = v / 1000;
    const set = x.decimals ?? this.gc.decimals;
    return { num: set === undefined ? this.numText(m, 0, Math.abs(m) < 10 ? 2 : 1) : this.numText(m, set, set), unit: "MWh" };
  }

  private fmtU(v: number, x: GraphItem): string {
    const u = this.unitOf(x);
    return `${this.fmt(v, x)}${u ? ` ${u}` : ""}`;
  }

  /** Aktuální hodnota řady jako text (časovač: zbývající čas). */
  private valueText(x: GraphItem): { text: string; unit: string; num?: number } {
    const st = this.hass?.states?.[x.entity];
    if (!st || st.state === "unavailable" || st.state === "unknown") return { text: "—", unit: "" };
    if (isTimer(x.entity)) {
      const left = this.timerLeft(st);
      return { text: left === undefined ? entityStateText(st, this.hass) : this.clock(left), unit: "", num: left };
    }
    const raw = this.currentRaw(x);
    const n = Number(raw);
    if (raw !== undefined && raw.trim() !== "" && Number.isFinite(n)) return { text: this.fmt(n, x), unit: this.unitOf(x), num: n };
    return { text: raw === undefined ? "—" : entityStateText(st, this.hass), unit: "" };
  }

  private timerLeft(st: HassEntity): number | undefined {
    if (st.state === "active" && typeof st.attributes?.finishes_at === "string") return Math.max(0, Date.parse(st.attributes.finishes_at) - Date.now());
    if (st.state === "paused") return parseDuration(st.attributes?.remaining);
    if (st.state === "idle") return parseDuration(st.attributes?.duration);
    return undefined;
  }

  private clock(ms: number): string {
    const s = Math.round(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }

  /** Podíl 0–1 pro pruh a kruh; rozsah z položky, % a baterie 0–100, časovač podle délky. */
  private share(x: GraphItem): number {
    const st = this.hass?.states?.[x.entity];
    if (!st) return 0;
    if (isTimer(x.entity)) {
      const total = parseDuration(st.attributes?.duration);
      const left = this.timerLeft(st);
      return total && left !== undefined ? (st.state === "idle" ? 0 : left / total) : 0;
    }
    const v = this.valueText(x).num;
    if (v === undefined) return 0;
    const [lo, hi] = this.itemRange(x);
    return hi - lo > 0 ? (v - lo) / (hi - lo) : 0;
  }

  private itemRange(x: GraphItem): [number, number] {
    return graphItemRange(this.hass, x, this.unitOf(x));
  }

  private thresholdColor(v: number | undefined): string | undefined {
    const list = cleanThresholds(this.gc.thresholds);
    if (!list.length || v === undefined || this.gc.threshold_targets?.graph === false) return undefined;
    return thresholdFor(list, v)?.color;
  }

  private thresholdNow(): Threshold | undefined {
    const list = cleanThresholds(this.gc.thresholds);
    const x = graphItems(this.gc)[0];
    if (!list.length || !x) return undefined;
    const v = this.valueText(x).num;
    return v === undefined ? undefined : thresholdFor(list, v);
  }

  protected cardStyle(): string {
    const th = this.thresholdNow();
    return th?.color && this.gc.threshold_targets?.icon !== false ? stateColorVars(th.color) : "";
  }

  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    return super.stateText(s);
  }

  /** Velké hodnoty nahoře podle `values` (koment O102); bez nich a bez zarovnání nic (záhlaví jako dřív). */
  private multiValues(): { x: GraphItem; i: number; v: GraphValue }[] | undefined {
    const c = this.gc;
    if (!Array.isArray(c.head_values) && !c.head_values_align) return undefined;
    const items = graphItems(c);
    const src: GraphValue[] = Array.isArray(c.head_values) ? c.head_values : items[0] ? [{ entity: items[0].entity }] : [];
    const out = src.flatMap((v) => {
      const i = items.findIndex((x) => x.entity === v?.entity);
      return i < 0 ? [] : [{ x: items[i], i, v }];
    });
    return out.length ? out : undefined;
  }

  protected valuesSpread(): boolean {
    return true;
  }

  private renderValuesRow(mv: { x: GraphItem; i: number; v: GraphValue }[]): TemplateResult {
    const c = this.gc;
    const single = graphItems(c).length === 1;
    const align = mv.length === 1 ? (c.head_values_align ?? "right") : "";
    const layout = mv.length === 1 ? "one" : c.head_values_layout === "inline" ? "inline" : "auto";
    return html`<div class="svals ${layout} ${align ? `al-${align}` : ""}" part="values-row">
      ${mv.map(({ x, i, v }) => {
        const t = this.valueText(x);
        const col = v.color === "line" ? (this.colorOf(x, i, single) ?? CHART_COLORS[i % CHART_COLORS.length]) : v.color || "";
        const name = this.itemName(x);
        // Ťuknutí a podržení z editoru (Chování → Hodnota), koment O278.
        const g = this.gestures("value", x.entity, name, () => this.moreInfoOf(x.entity));
        const pr = press(g.tap, g.hold);
        const live = !!(g.tap || g.hold);
        return html`<div class="svi ${live ? "" : "still"}" role=${live ? "button" : "group"} tabindex=${live ? "0" : nothing} aria-label=${`${name}: ${t.text} ${t.unit}`}
          @pointerdown=${pr.down} @pointermove=${pr.move} @pointerup=${pr.up} @pointercancel=${pr.up} @click=${pr.click} @contextmenu=${pr.contextmenu} @keydown=${pr.keydown}>
          <span class="vline" style=${col ? `color: ${this.ink(col, true)}` : ""}><b class="sv" part="value">${t.text}</b>${t.unit ? html`<span class="su" part="unit">${t.unit}</span>` : nothing}</span>
          ${v.show_name === false ? nothing : html`<span class="svn">${name}</span>`}
        </div>`;
      })}
    </div>`;
  }

  /** Barva řady nebo prahu jako text: stejná jako čára, doladěná jen když by nešla přečíst (koment O267). */
  private ink(color: string, big = false): string {
    const m = /^var\((--[\w-]+)(?:,\s*([^)]+))?\)$/.exec(color.trim());
    const own = m ? getComputedStyle(this).getPropertyValue(m[1]).trim() || m[2] || color : color;
    return fitTextOn(own, this, { background: knownBackground(), min: big ? BIG_TEXT_CONTRAST : undefined }) ?? own;
  }

  private colorOf(x: GraphItem, i: number, single: boolean): string | undefined {
    if (x.color) return x.color;
    if (single) {
      const gc = this.tokenValue("graph-color");
      return gc && gc !== "auto" ? gc : undefined;
    }
    return CHART_COLORS[i % CHART_COLORS.length];
  }

  private hiddenSet(): Set<number> {
    if (!this.hiddenSeries) {
      const items = graphItems(this.gc);
      const saved = loadHidden(this.hiddenKey());
      this.hiddenSeries = new Set(items.flatMap((x, i) => ((saved ? saved.includes(i) : x.hidden) ? [i] : [])));
    }
    return this.hiddenSeries;
  }

  /** Karta nemá vlastní ID: stránka, název, druh grafu a entity (i s výchozím skrytím, ať změna v editoru platí hned). */
  private hiddenKey(): string {
    const c = this.gc;
    return JSON.stringify([location.pathname, c.name ?? "", this.chart(), c.period ?? "", graphItems(c).map((x) => `${this.dataKey(x)}${x.hidden ? "-" : ""}`)]);
  }

  /** Ťuknutí v legendě: skryje nebo ukáže řadu a zapamatuje si to v tomto zařízení (koment O176). */
  private toggleHidden(i: number): void {
    const h = this.hiddenSet();
    if (h.has(i)) h.delete(i);
    else h.add(i);
    const same = graphItems(this.gc).every((x, k) => h.has(k) === (x.hidden === true));
    saveHidden(this.hiddenKey(), same ? undefined : [...h]);
    this.requestUpdate();
  }

  // ---------- kreslení grafu ----------

  private timeLabel(t: number, w: TimeWindow, unit?: GroupUnit, long = false): string {
    const span = w.to - w.from;
    try {
      if (unit === "month" || (!unit && span > 100 * 24 * H && !long)) return new Date(t).toLocaleDateString(this.loc(), { month: long ? "long" : "short" });
      if (unit === "day" || unit === "week") return new Date(t).toLocaleDateString(this.loc(), long ? { weekday: "short", day: "numeric", month: "numeric" } : { day: "numeric", month: "numeric" });
      if (span > 3 * 24 * H)
        return long ? new Date(t).toLocaleString(this.loc(), { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : new Date(t).toLocaleDateString(this.loc(), { day: "numeric", month: "numeric" });
      if (span > 26 * H && !long) {
        const d = new Date(t);
        return d.getHours() === 0 ? d.toLocaleDateString(this.loc(), { weekday: "short" }) : d.toLocaleTimeString(this.loc(), { hour: "2-digit", minute: "2-digit" });
      }
      return new Date(t).toLocaleTimeString(this.loc(), { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

  /** Pásma na pozadí: úseky, kdy má entita daný stav (tarif, noc…). */
  private bandRanges(w: TimeWindow, now: number, list: GraphBand[] | undefined = this.gc.bands): ChartBand[] {
    const out: ChartBand[] = [];
    for (const b of Array.isArray(list) ? list : []) {
      if (!b?.entity) continue;
      const want = b.state ?? "on";
      // Koment O103: pásmo bez barvy převezme barvu stejné entity z pruhů událostí nebo řad.
      const same = b.color ? undefined : [...graphEvents(this.gc), ...graphItems(this.gc)].find((x) => x.entity === b.entity && x.color)?.color;
      const pts = withCurrent(this.hist.get(`${b.entity}.`) ?? [], this.hass?.states?.[b.entity]?.state, Math.ceil((now - w.from) / H) + 1, now);
      pts.forEach((p, i) => {
        if (p.s !== want) return;
        const end = pts[i + 1]?.t ?? now;
        if (end > w.from) out.push({ from: Math.max(w.from, p.t), to: Math.min(w.to, end), color: b.color || same });
      });
    }
    return out;
  }

  /** Panely grafu (návrh 21, bod 1): bez `panels` (nebo s jedním) jeden panel s nastavením karty. */
  private panels(): { cfg: GraphPanel; items: number[] }[] {
    const c = this.gc;
    const items = graphItems(c);
    const defined = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "")) as GraphPanel;
    const base: GraphPanel = defined({ kind: c.kind, fill: c.fill, smooth: c.smooth, y_axis: c.y_axis, stack: c.stack, labels: c.labels, from_zero: c.from_zero });
    const first: GraphPanel = { ...base, ...defined({ min: c.min, max: c.max, bands: c.bands, y_title: c.y_title, y2_title: c.y2_title, y2_min: c.y2_min, y2_max: c.y2_max }) };
    const list = Array.isArray(c.panels) ? c.panels.filter((p) => p && typeof p === "object") : [];
    const chart = this.chart();
    if (list.length < 2 || (chart !== "history" && chart !== "bars")) return [{ cfg: first, items: items.map((_, i) => i) }];
    const idx = (x: GraphItem) => Math.min(list.length - 1, Math.max(0, Math.floor(Number(x.panel) || 0)));
    return list.map((p, k) => ({ cfg: { ...(k === 0 ? first : base), ...defined(p) }, items: items.flatMap((x, i) => (idx(x) === k ? [i] : [])) }));
  }

  private renderPlot(compact: boolean): TemplateResult | typeof nothing {
    const items = graphItems(this.gc);
    if (!items.length) return nothing;
    const ps = this.panels();
    if (compact) return this.renderPanel({ cfg: ps[0].cfg, items: items.map((_, i) => i) }, 0, 1, true);
    const shown = ps.filter((p) => p.items.length);
    // Osa času pod posledním grafem a pod každým, jehož období se liší od grafu pod ním (koment 322).
    const now = Date.now();
    const wins = shown.map((p) => this.panelWindow(p.cfg, now));
    const same = (a: TimeWindow, b: TimeWindow) => Math.abs(a.from - b.from) < 60_000 && Math.abs(a.to - b.to) < 60_000;
    return html`${shown.map((p, k) => this.renderPanel(p, k, shown.length, false, k === shown.length - 1 || !same(wins[k], wins[k + 1])))}`;
  }

  /** Popisek osy: zkrácená čísla (9k) a jednotka (bez jednotky, když je u osy název). */
  private axisText(v: number, x: GraphItem, unit?: string, nice?: { step: number; digits: number }): string {
    const c = this.gc;
    const u = unit ?? this.unitOf(x);
    const n = c.short_numbers ? this.short(v, x, nice) : nice ? this.numText(v, nice.digits, nice.digits) : this.fmt(v, x);
    return axisTitle(c) ? n : `${n}${u ? ` ${u}` : ""}`;
  }

  /** 9 000 → 9k, 1 250 000 → 1,3M (návrh 21, bod 8). */
  private short(v: number, x: GraphItem, nice?: { step: number; digits: number }): string {
    const a = Math.abs(v);
    // Kulatá osa: tolik míst, kolik potřebuje krok (10,5k při kroku 500), jinak by se popisky opakovaly.
    const one = (by: number) => this.numText(v / by, 0, nice ? Math.min(12, Math.max(0, Math.ceil(-Math.log10(nice.step / by) - 1e-9))) : a / by < 10 ? 1 : 0);
    if (a >= 1e9) return `${one(1e9)}G`;
    if (a >= 1e6) return `${one(1e6)}M`;
    if (a >= 1e3) return `${one(1e3)}k`;
    return nice ? this.numText(v, 0, nice.digits) : this.fmt(v, x);
  }

  private numText(v: number, min: number, max: number): string {
    try {
      return noNegZero(v, max).toLocaleString(this.loc(), { minimumFractionDigits: min, maximumFractionDigits: max });
    } catch {
      return String(v);
    }
  }

  private renderPanel(pd: { cfg: GraphPanel; items: number[] }, k: number, n: number, compact: boolean, axisHere?: boolean): TemplateResult | typeof nothing {
    const c = this.gc;
    const cfg = pd.cfg;
    const items = graphItems(c);
    const now = Date.now();
    const w = this.panelWindow(cfg, now);
    // Okno sahá do budoucna (kalendářní období, předpověď); samotné zarovnání na úseky se nepočítá.
    const ahead = w.to > now + 60_000 && (w.calendar || !w.aligned);
    const hidden = this.hiddenSet();
    const single = items.length === 1;
    const chart = this.chart();
    const defKind: ChartKind = cfg.kind ?? (chart === "bars" ? "bars" : "area");
    const prepared = pd.items.map((i) => ({ x: items[i], i, ...this.seriesPoints(items[i], w, true, now) }));
    const shown = prepared.filter((p) => !hidden.has(p.i) && !isBinary(p.x.entity));
    const firstI = pd.items[0];
    // Vyhlazení (výchozí zapnuté): u čáry a plochy z historie průměr po krátkých úsecích, ne jen oblé spojnice.
    // Návrh 22, bod 1: méně bodů (výchozí asi 1 za hodinu u 24 h) a hladká křivka bez schodů;
    // Body za hodinu (points_per_hour) mají přednost před mírou.
    const pphRaw = Number(cfg.points_per_hour) > 0 ? cfg.points_per_hour : c.points_per_hour;
    const pph = Number(pphRaw) > 0 ? Math.min(600, Number(pphRaw)) : undefined;
    const smoothOf = (pts: Point[], unit: GroupUnit | undefined, kind: ChartKind, win: TimeWindow, list = false) => {
      if (cfg.smooth === false || unit || (kind !== "line" && kind !== "area")) return pts;
      // Seznam v atributu (předpověď) může mít i budoucí hodnoty.
      const end = list ? Math.min(win.to, Math.max(now, pts[pts.length - 1]?.t ?? now)) : Math.min(win.to, now);
      if (end <= win.from || (list && !pts.length)) return pts;
      const n = pph ? (pph * (end - win.from)) / H : ((cfg.smooth === "light" ? 60 : cfg.smooth === "strong" ? 12 : 24) * (end - win.from)) / (win.to - win.from);
      return smoothPoints(pts, win.from, end, Math.min(1200, Math.max(2, Math.round(n))));
    };
    const kindOf = (x: GraphItem, i: number): ChartKind => {
      if (compact) return defKind === "bars" ? "bars" : "line";
      // Sloupce po obdobích: řada může být čára přes sloupce (bod 7).
      if (chart === "bars") return x.kind === "line" ? "line" : "bars";
      return x.kind ?? (i === firstI || defKind === "bars" ? defKind : defKind === "area" ? "line" : defKind);
    };
    const negColor = c.negative_color || tok("status-crit");
    const series: ChartSeries[] = shown.map((p) => {
      const kind = kindOf(p.x, p.i);
      let pts = smoothOf(p.points, p.unit, kind, w, !!this.listOf(p.x));
      if (p.x.invert) pts = pts.map((q) => ({ ...q, v: -q.v }));
      const mid = chart === "bars" && kind === "line" && p.unit;
      if (mid) pts = pts.map((q) => ({ ...q, t: q.t + (nextStart(q.t, p.unit!) - q.t) / 2 }));
      return {
        points: pts,
        color: this.colorOf(p.x, p.i, single),
        kind,
        // Vlastní druh entity má i vlastní plochu; jinak ji má první řada, stejně jako u druhu Plocha.
        fill: kind === "step" && (p.x.kind === "step" ? p.x.fill === true : p.i === firstI && cfg.fill === true),
        axis: p.x.axis === "right" ? 1 : 0,
        smooth: cfg.smooth !== false,
        bucket: p.unit && !mid ? (t: number) => nextStart(t, p.unit!) - t : undefined,
        negColor: kind === "bars" ? negColor : undefined,
      };
    });
    // Skládání (bod 2): sloupce a plochy na stejné ose na sebe, nebo jako podíl v %.
    const percent = cfg.stack === "percent" && !compact;
    if ((cfg.stack === "stack" || percent) && !compact) {
      for (const axis of [0, 1]) {
        const grp = series.filter((s) => (s.axis ?? 0) === axis && (s.kind === "bars" || s.kind === "area"));
        if (!grp.length || (grp.length < 2 && !percent)) continue;
        const bucketed = grp.every((s) => s.bucket);
        const end = Math.min(w.to, now);
        const times = bucketed
          ? [...new Set(grp.flatMap((s) => s.points.map((q) => q.t)))].sort((x1, x2) => x1 - x2)
          : Array.from({ length: 121 }, (_, i) => w.from + ((end - w.from) * i) / 120);
        const vals = grp.map((s) => {
          const by = bucketed ? new Map(s.points.map((q) => [q.t, q.v])) : undefined;
          return times.map((t) => {
            const v = by ? by.get(t) : valueAt(s.points, t);
            return v !== undefined && Number.isFinite(v) ? v : 0;
          });
        });
        const totals = times.map((_, ti) => vals.reduce((a2, row) => a2 + Math.abs(row[ti]), 0));
        // Kladné hodnoty se skládají nahoru, záporné (obrácené znaménko) zvlášť dolů od nuly.
        const up = times.map(() => 0);
        const down = times.map(() => 0);
        grp.forEach((s, gi) => {
          const own = vals[gi].map((v, ti) => (percent ? (totals[ti] ? (v / totals[ti]) * 100 : 0) : v));
          s.base = times.map((t, ti) => ({ t, v: own[ti] < 0 ? down[ti] : up[ti], s: "" }));
          s.own = times.map((t, ti) => ({ t, v: own[ti], s: "" }));
          own.forEach((v, ti) => (v < 0 ? (down[ti] += v) : (up[ti] += v)));
          s.points = times.map((t, ti) => ({ t, v: (own[ti] < 0 ? down[ti] : up[ti]), s: "" }));
        });
      }
    }
    // Porovnání s předchozím obdobím: první řada přerušovaně, posunutá do tohoto okna (jen horní panel).
    if (c.compare && !compact && k === 0 && shown[0]) {
      const prev = previousWindow(w);
      const sp = this.seriesPoints(shown[0].x, prev, false, now);
      const shift = w.from - prev.from;
      series.push({
        points: smoothOf(sp.points, sp.unit, "line", prev).map((q) => ({ ...q, v: shown[0].x.invert ? -q.v : q.v, t: q.t + shift + (sp.unit ? (nextStart(q.t, sp.unit) - q.t) / 2 : 0) })),
        color: this.colorOf(shown[0].x, shown[0].i, false),
        kind: "line",
        axis: series[0]?.axis ?? 0,
        dash: true,
        smooth: cfg.smooth !== false,
      });
    }
    // Předpověď (návrh 22, bod 3): přerušovaně od aktuální hodnoty do konce okna.
    if (!compact && ahead) {
      for (const q of shown) {
        if (!q.x.forecast) continue;
        const fp = this.forecastOf(q.x).filter((r) => r.t > now && r.t <= w.to + H);
        if (!fp.length) continue;
        const cur = this.valueText(q.x).num;
        const pts = [...(cur !== undefined && Number.isFinite(cur) ? [{ t: now, v: cur, s: "" }] : []), ...fp];
        series.push({
          points: q.x.invert ? pts.map((r) => ({ ...r, v: -r.v })) : pts,
          color: this.colorOf(q.x, q.i, single) ?? CHART_COLORS[q.i % CHART_COLORS.length],
          kind: "line",
          axis: q.x.axis === "right" ? 1 : 0,
          dash: true,
          smooth: cfg.smooth !== false,
        });
      }
    }
    const left = series.filter((s) => (s.axis ?? 0) === 0);
    const right = series.filter((s) => s.axis === 1);
    const ranges: [number, number][] = [
      percent && left.some((s) => s.base) ? [0, 100] : chartRange(left.length ? left : series, { min: cfg.min, max: cfg.max, fromZero: cfg.from_zero }),
      percent && right.some((s) => s.base) ? [0, 100] : chartRange(right, { min: cfg.y2_min, max: cfg.y2_max }),
    ];
    const yAxis = compact ? "none" : (cfg.y_axis ?? "grid");
    const lastPanel = axisHere ?? k === n - 1;
    const xAxis = compact || !lastPanel ? "none" : (c.x_axis ?? "time");
    const hostW = this.hostWidth();
    // Kulatá čísla na ose (0, 2 000, 4 000); osa Min a max ukazuje dál skutečné krajní hodnoty.
    const nice = ranges.map((r, i) => {
      if (yAxis !== "grid") return undefined;
      const a = niceAxis(r[0], r[1], n > 1 ? 2 : 3, (i ? cfg.y2_max : cfg.max) !== undefined || (percent && (i ? right : left).some((s) => s.base)));
      r[1] = a.hi;
      return a.ticks;
    });
    const yTicks = nice[0] ? nice[0].values : yAxis === "minmax" ? [ranges[0][0], ranges[0][1]] : [];
    const yTicksR = right.length && yAxis !== "none" ? (nice[1] ? nice[1].values : [ranges[1][0], ranges[1][1]]) : [];
    const main = shown[0]?.x ?? items[pd.items[0]] ?? items[0];
    const rightItem = shown.find((q) => q.x.axis === "right")?.x;
    const uL = percent && left.some((s) => s.base) ? "%" : undefined;
    const uR = percent && right.some((s) => s.base) ? "%" : undefined;
    const yl = yTicks.map((v) => ({ v, text: this.axisText(v, main, uL, nice[0]) }));
    const yr = rightItem ? yTicksR.map((v) => ({ v, text: this.axisText(v, rightItem, uR, nice[1]) })) : [];
    // Název osy (bod 8): vlastní text, jinak jednotka.
    const at = axisTitle(c);
    const tl = at && yl.length ? cfg.y_title || uL || this.unitOf(main) : "";
    const tr = at && yr.length && rightItem ? cfg.y2_title || uR || this.unitOf(rightItem) : "";
    const th = at === "top" || at === "bottom" ? at : undefined;
    // Graf jen mezi popisky osy Y (30. 11.): místo vlevo a vpravo podle nejdelšího popisku.
    const between = c.plot_area === "between" && !compact;
    const gap = 6;
    // Velikost popisků os: Vzhled → Písmo → Popisky os (fonts.axis.size, #480); starší axis_size platí dál.
    const fontAx = parseFloat(String((c.fonts as Record<string, { size?: unknown }> | undefined)?.axis?.size ?? ""));
    const axf = Number.isFinite(c.axis_size) ? Math.min(25, Math.max(3, Number(c.axis_size))) : Number.isFinite(fontAx) && fontAx > 0 ? Math.min(25, Math.max(3, fontAx)) : undefined;
    const pl = between && yl.length ? Math.max(...yl.map((q) => textPx(q.text, axf ?? 9))) + 2 * gap + (tl && !th ? (axf ?? 9) + 4 : 0) : 0;
    const pr = between && yr.length ? Math.max(...yr.map((q) => textPx(q.text, axf ?? 9))) + 2 * gap + (tr && !th ? (axf ?? 9) + 4 : 0) : 0;
    // Název dole: krátký (jednotka) do řádku osy X vedle časů, delší nebo bez místa vedle do vlastního řádku.
    const fits = (text: string, labs: { text: string }[]) => !text || textPx(text, axf ?? 9) <= Math.max(...labs.map((q) => textPx(q.text, axf ?? 9)));
    const thRow = th === "bottom" && between && xAxis === "time" && !graphEvents(c).length && fits(tl, yl) && fits(tr, yr);
    const label = this.t("sensor.graph_label", { name: this.cardTitle() });
    const plotW = Math.max(60, hostW - 36 - pl - pr);
    const allTicks = compact ? [] : this.thinTicks(timeTicks(w.from, w.aligned ? w.to - 1 : w.to), plotW);
    const ticks = xAxis === "time" ? allTicks : [];
    const opts = {
      id: `gr${this.loadKey.length}p${k}`,
      series,
      from: w.from,
      to: w.to,
      ranges,
      gridV: yAxis === "grid" ? yTicks : [],
      zeroBase: true,
      gridX: c.x_axis === "none" || compact ? undefined : allTicks,
      thresholds: c.threshold_targets?.graph === false ? undefined : cleanThresholds(c.thresholds),
      gradient: c.gradient,
      bands: compact ? undefined : this.bandRanges(w, now, cfg.bands),
      cursor: this.cursorT,
      // Čára „teď“: kalendářní období, nebo okno s předpovědí do budoucna.
      now: w.calendar || ahead ? now : undefined,
      label,
    };
    const plot = renderChart(opts);
    const factor = typeof cfg.height === "number" && cfg.height > 0 ? Math.min(3, Math.max(0.4, cfg.height)) : 1;
    const height = typeof c.height === "number" ? Math.min(400, Math.max(60, c.height)) : undefined;
    // Popisky hodnot (bod 3): jen když se vejdou; uvnitř sloupce jen u dost vysokého sloupce.
    const plotH = (height ?? 84 * (hostW >= 560 ? 2.4 : 1.9)) * factor;
    const marks = cfg.labels && !compact ? chartMarks(opts).filter((m) => m.bar || cfg.labels === "on") : [];
    // Při grafu přes celou šířku leží čísla osy Y v grafu: popisek, který by na ně narazil, se schová.
    const zoneL = !between && yl.length ? Math.max(...yl.map((q) => textPx(q.text, axf ?? 9))) + 2 * gap : 0;
    const zoneR = !between && yr.length ? Math.max(...yr.map((q) => textPx(q.text, axf ?? 9))) + 2 * gap : 0;
    const markTpl = marks.map((m) => {
      const s2 = series[m.series];
      const item = shown[m.series]?.x ?? main;
      const pct = s2?.base && percent;
      const text = pct ? `${this.fmt(m.v, { ...item, decimals: 0 })} %` : this.short(m.v, item);
      const tw = textPx(text, 11) + 4;
      const xPx = (m.x / CHART_W) * plotW;
      if (xPx - tw / 2 < zoneL || xPx + tw / 2 > plotW - zoneR) return nothing;
      if (m.bar) {
        const bwPx = (m.w / CHART_W) * plotW;
        const bhPx = ((m.y0 - m.y) / 100) * plotH;
        const inside = cfg.labels === "inside" || !!s2?.base;
        if (bwPx * (inside ? 1 : 1.25) < tw) return nothing;
        if (inside && bhPx < 16) return nothing;
        const top = inside ? ((m.y + m.y0) / 2) : m.y;
        return html`<span class="vlab ${inside ? "in" : m.cut ? "pt low" : ""}" style=${`left: ${(m.x / CHART_W) * 100}%; top: ${top}%`}>${text}</span>`;
      }
      const isMax = marks.filter((q) => q.series === m.series && !q.bar).indexOf(m) === 1 || m.y < 50;
      return html`<span class="vlab pt ${isMax ? "" : "low"}" style=${`left: ${(m.x / CHART_W) * 100}%; top: ${m.y}%`}>${text}</span>`;
    });
    // Graf nad sebou může mít vlastní ťuknutí a podržení (koment 306), entita = první v grafu.
    const pe = items[pd.items[0]]?.entity ?? c.entity;
    const base = this.gestures("graph", pe, this.cardTitle(), () => (pe ? this.moreInfoOf(pe) : this.openMoreInfo()));
    const g = {
      tap: cfg.tap_action ? (cfg.tap_action.action === "none" ? undefined : () => this.runAction(cfg.tap_action!, pe, cfg.name || this.cardTitle())) : base.tap,
      hold: cfg.hold_action ? (cfg.hold_action.action === "none" ? undefined : () => this.runAction(cfg.hold_action!, pe, cfg.name || this.cardTitle())) : base.hold,
    };
    const p = press(g.tap, g.hold);
    const cursorOn = c.cursor !== false && !compact;
    // Bublina je u prvního grafu; s vlastním obdobím u toho pod kurzorem (jinak by čas neseděl s osou).
    const tipPanel = this.panels().some((x) => x.cfg.period || x.cfg.hours || x.cfg.months) ? this.cursorPanel : 0;
    const pos = (e: PointerEvent) => {
      const el = ((e.currentTarget as HTMLElement).querySelector(".gin") as HTMLElement | null) ?? (e.currentTarget as HTMLElement);
      const r = el.getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
      return w.from + frac * (w.to - w.from);
    };
    const show = (t: number) => {
      this.cursorT = Math.min(t, w.calendar ? now : w.to);
      this.cursorPanel = k;
      if (this.cursorTimer) window.clearTimeout(this.cursorTimer);
      this.requestUpdate();
    };
    const hide = (delay: number) => {
      if (this.cursorTimer) window.clearTimeout(this.cursorTimer);
      this.cursorTimer = window.setTimeout(() => {
        this.cursorT = undefined;
        this.requestUpdate();
      }, delay);
    };
    const xDates = c.x_dates === true && w.to - w.from <= 4 * 24 * H;
    const dayOf = (t: number) => new Date(t).toDateString();
    const dateText = (t: number) => {
      try {
        return new Date(t).toLocaleDateString(this.loc(), { day: "numeric", month: "short" });
      } catch {
        return "";
      }
    };
    const zoomOn = c.zoom === true && !compact;
    // Koment O164: s Posunem do minulosti se graf posouvá i tažením; na dotyku hodnoty ukáže podržení.
    const panOn = c.period_nav === true && !compact && (chart === "history" || chart === "bars");
    const endPan = () => {
      window.clearTimeout(this.readTimer);
      if (this.dragPan && this.dragMoved) this.loadPan();
      this.dragPan = undefined;
    };
    const fracOf = (el: HTMLElement, clientX: number) => {
      const g = (el.querySelector(".gin") as HTMLElement | null) ?? el;
      const r = g.getBoundingClientRect();
      return { f: Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width))), w: Math.max(1, r.width) };
    };
    // Přiblížení dvěma prsty (bod 2): bod pod prsty na začátku zůstane pod nimi, posun prsty posouvá.
    const onTouch = (e: TouchEvent) => {
      const el = e.currentTarget as HTMLElement;
      if (e.touches.length !== 2) {
        this.pinch = undefined;
        return;
      }
      e.preventDefault();
      const [a1, b1] = [e.touches[0].clientX, e.touches[1].clientX];
      const d = Math.max(20, Math.abs(a1 - b1));
      const mid = fracOf(el, (a1 + b1) / 2).f;
      if (!this.pinch || e.type === "touchstart") {
        this.pinch = { d, mid, ab: this.zoomAB ?? [0, 1] };
        this.dragging = false;
        this.cursorT = undefined;
        return;
      }
      const [a0, b0] = this.pinch.ab;
      const len0 = b0 - a0;
      const len = Math.min(1, Math.max(0.02, (len0 * this.pinch.d) / d));
      const anchor = a0 + this.pinch.mid * len0;
      const na = Math.min(1 - len, Math.max(0, anchor - mid * len));
      this.zoomAB = len >= 0.999 ? undefined : [na, na + len];
      this.requestUpdate();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const fr = fracOf(e.currentTarget as HTMLElement, e.clientX);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        if (this.zoomAB) this.panBy(this.zoomAB, -e.deltaX / fr.w);
        return;
      }
      this.zoomAt(fr.f, Math.exp(e.deltaY * 0.0015));
    };
    const style = [axf ? `--_axf: ${axf}px` : "", height && !compact ? `--_gh: ${height}px` : "", factor !== 1 ? `--_ph: ${factor}` : "", pl ? `--_pl: ${pl}px` : "", pr ? `--_pr: ${pr}px` : ""].filter(Boolean).join("; ");
    const src = !compact && this.gc.source_badge && k === 0 ? pd.items.map((i) => graphItems(this.gc)[i]).map((x) => x && this.statsUnit(x, this.panelBase(cfg))).find(Boolean) : undefined;
    return html`<div class="gwrap ${compact ? "spark" : ""} ${k > 0 ? "next" : ""}" style=${style}>
      ${n > 1 && cfg.name ? html`<div class="pname">${cfg.name}</div>` : nothing}
      ${k === 0 && !compact ? this.renderNow() : nothing}
      <div
        role=${g.tap || g.hold ? "button" : nothing}
        tabindex=${g.tap || g.hold ? 0 : nothing}
        aria-label=${g.tap || g.hold ? cfg.name || this.cardTitle() : nothing}
        @keydown=${g.tap || g.hold ? p.keydown : nothing}
        class="gplot ${cursorOn ? "cur" : ""} ${panOn ? "pan" : ""} ${tl && !th ? "ytl" : ""} ${tr && !th ? "ytr" : ""} ${th && (tl || tr) && !thRow ? `yth-${th}` : ""} ${between ? "between" : ""}"
        @wheel=${zoomOn ? onWheel : nothing}
        @touchstart=${zoomOn ? onTouch : nothing}
        @touchmove=${zoomOn ? onTouch : nothing}
        @touchend=${zoomOn ? onTouch : nothing}
        @pointerdown=${(e: PointerEvent) => {
          p.down(e);
          this.dragging = true;
          this.dragMoved = false;
          this.dragX = e.clientX;
          // Myš v přiblíženém grafu: tažením se posouvá.
          if (panOn && e.isPrimary !== false && e.button === 0) {
            const t0 = Date.now();
            const b = this.panelBase(cfg, t0);
            this.dragPan = { x: e.clientX, pan: this.panMs, ab: this.zoomAB ?? [0, 1], len: b.to - b.from, room: this.forwardRoom(t0) };
            window.clearTimeout(this.readTimer);
            if (cursorOn && e.pointerType !== "mouse") {
              const t = pos(e);
              this.readTimer = window.setTimeout(() => {
                if (!this.dragPan || this.dragMoved || this.pinch) return;
                this.dragPan = undefined;
                if (!g.hold) this.dragMoved = true;
                show(t);
              }, 300);
            }
          } else if (zoomOn && this.zoomAB && e.pointerType === "mouse") this.panX = { x: e.clientX, ab: this.zoomAB };
          if (cursorOn && e.pointerType === "mouse") show(pos(e));
        }}
        @pointermove=${(e: PointerEvent) => {
          p.move(e);
          if (this.pinch) {
            this.dragPan = undefined;
            return;
          }
          if (this.dragPan && (e.buttons || e.pointerType !== "mouse")) {
            const dx = e.clientX - this.dragPan.x;
            if (!this.dragMoved && Math.abs(dx) > 6) {
              this.dragMoved = true;
              try {
                (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
              } catch {
                /* ukazatel už skončil */
              }
            }
            if (this.dragMoved) this.dragTo(dx / fracOf(e.currentTarget as HTMLElement, e.clientX).w);
            return;
          }
          if (this.panX && e.buttons) {
            if (Math.abs(e.clientX - this.panX.x) > 4) this.dragMoved = true;
            this.panBy(this.panX.ab, (e.clientX - this.panX.x) / fracOf(e.currentTarget as HTMLElement, e.clientX).w);
            return;
          }
          if (!cursorOn) return;
          if (this.dragging && Math.abs(e.clientX - this.dragX) > 8) this.dragMoved = true;
          if (e.pointerType === "mouse" || (this.dragging && this.dragMoved)) show(pos(e));
        }}
        @pointerup=${(e: PointerEvent) => {
          p.up(e);
          endPan();
          this.dragging = false;
          this.panX = undefined;
          if (cursorOn && e.pointerType !== "mouse") hide(2500);
        }}
        @pointercancel=${(e: PointerEvent) => {
          p.up(e);
          endPan();
          this.dragging = false;
          this.panX = undefined;
          hide(0);
        }}
        @pointerleave=${(e: PointerEvent) => {
          if (e.pointerType === "mouse") hide(0);
        }}
        @click=${(e: Event) => {
          if (this.dragMoved) {
            this.dragMoved = false;
            return;
          }
          p.click(e);
        }}
        @contextmenu=${p.contextmenu}
      >
        ${tl ? html`<span class="ytitle ${th ? `h ${th}` : ""}">${tl}</span>` : nothing}
        ${tr ? html`<span class="ytitle r ${th ? `h ${th}` : ""}">${tr}</span>` : nothing}
        ${yl.map((q) => html`<span class="ylab" style=${`top: ${graphYPercent(q.v, ranges[0][0], ranges[0][1])}%`}>${q.text}</span>`)}
        ${yr.map((q) => html`<span class="ylab r" style=${`top: ${graphYPercent(q.v, ranges[1][0], ranges[1][1])}%`}>${q.text}</span>`)}
        <div class="gin">
          ${src ? html`<span class="gsrc" part="source">${this.t(`graph.u_${src}`)}</span>` : nothing}
          ${plot}
          ${markTpl}
          ${cursorOn && k === tipPanel && this.cursorT !== undefined ? this.renderTip(this.tipList(w, now), w) : nothing}
        </div>
      </div>
      ${lastPanel && !compact ? this.renderEvents(w, now, pl, pr, cursorOn ? { move: (e) => e.pointerType === "mouse" && show(pos(e)), leave: (e) => e.pointerType === "mouse" && hide(0) } : undefined) : nothing}
      ${xAxis === "time"
        ? html`<div class="xaxis ${xDates ? "dates" : ""}" aria-hidden="true">${ticks.map((t, i) => html`<span class="xlab ${i === 0 ? "first" : i === ticks.length - 1 ? "last" : ""}" style=${`left: ${(chartX(t, w.from, w.to) / CHART_W) * 100}%`}>${this.timeLabel(t, w)}${xDates && (i === 0 || dayOf(t) !== dayOf(ticks[i - 1])) ? html`<small>${dateText(t)}</small>` : nothing}</span>`)}</div>`
        : nothing}
    </div>`;
  }

  /** Řady pro bublinu kurzoru: všechny viditelné ze všech panelů. */
  private tipList(w: TimeWindow, now: number): { x: GraphItem; i: number; points: Point[]; unit?: GroupUnit }[] {
    const hidden = this.hiddenSet();
    return graphItems(this.gc).flatMap((x, i) => {
      if (hidden.has(i) || isBinary(x.entity)) return [];
      const sp = this.seriesPoints(x, w, true, now);
      // Za čarou „teď“ ukazuje kurzor předpověď (návrh 22, bod 3).
      const fut = w.to > now && (w.calendar || !w.aligned) && x.forecast ? this.forecastOf(x).filter((q) => q.t > now) : [];
      return [{ x, i, ...sp, points: fut.length ? [...sp.points, ...fut] : sp.points }];
    });
  }

  /** Popisky osy X: nejvýš tolik, kolik se vejde (asi 64 px na popisek). */
  private thinTicks(ticks: number[], plotPx?: number): number[] {
    const wpx = plotPx ?? this.hostWidth();
    const max = Math.max(2, Math.floor(wpx / 64));
    if (ticks.length <= max) return ticks;
    const k = Math.ceil(ticks.length / max);
    return ticks.filter((_, i) => i % k === 0);
  }

  /** Bublina kurzoru: čas a hodnoty všech řad. */
  private renderTip(list: { x: GraphItem; i: number; points: Point[]; unit?: GroupUnit }[], w: TimeWindow): TemplateResult {
    const t = this.cursorT!;
    const single = graphItems(this.gc).length === 1;
    const unit = list[0]?.unit;
    const at = (q: { points: Point[]; unit?: GroupUnit }) => {
      if (!q.unit) return valueAt(q.points, t);
      let hit: Point | undefined;
      for (const p of q.points) if (p.t <= t) hit = p;
      return hit && Number.isFinite(hit.v) ? hit.v : undefined;
    };
    const bucketT = unit ? (list[0].points.filter((p) => p.t <= t).pop()?.t ?? t) : t;
    const xPct = (chartX(t, w.from, w.to) / CHART_W) * 100;
    return html`<div class="ctip ${xPct > 55 ? "left" : ""}" style=${`left: ${xPct}%`} role="status">
      <b>${this.timeLabel(bucketT, w, unit, true)}</b>
      ${list.map((q) => {
        const v = at(q);
        const color = this.colorOf(q.x, q.i, false) ?? CHART_COLORS[0];
        return html`<span class="tr"><i style=${`background: ${single && !q.x.color ? CHART_COLORS[0] : color}`}></i>${this.itemName(q.x)} <b>${v === undefined ? "—" : this.fmtU(v, q.x)}</b></span>`;
      })}
      ${graphEvents(this.gc).map((e) => {
        // Stav pruhu události v čase kurzoru (bod 4).
        let s2: string | undefined;
        for (const p of this.hist.get(`${e.entity}.`) ?? []) if (p.t <= t) s2 = p.s;
        if (t >= Date.now() - 60_000) s2 = this.hass?.states?.[e.entity]?.state ?? s2;
        const segs = this.eventSegments(e, w, Date.now());
        const all = [...new Set(segs.map((q) => q.s))];
        const inSeg = segs.find((q) => q.from <= t && q.to >= t);
        return html`<span class="tr ev"><i style=${`background: ${inSeg ? this.eventColor(e, inSeg.s, all) : "transparent"}`}></i>${this.eventName(e)} <b>${s2 === undefined ? "—" : this.eventStateText(e, s2)}</b></span>`;
      })}
    </div>`;
  }

  private renderLegend(): TemplateResult | typeof nothing {
    const c = this.gc;
    const items = graphItems(c);
    if (c.legend === false || (items.length < 2 && c.legend !== true)) return nothing;
    const hidden = this.hiddenSet();
    return html`<div class="legend ${c.legend_layout === "fill" ? "fill" : ""}" part="legend" role="group">
      ${items.map((x, i) => {
        // Sloupce spotřeby: v legendě součet za období (ne stav měřiče).
        const sum = this.chart() === "bars" && (this.funcOf(x) === "delta" || this.funcOf(x) === "sum") ? this.aggSum(x) : undefined;
        const v = sum !== undefined ? { text: this.fmt(sum, x), unit: this.unitOf(x) } : this.valueText(x);
        const off = hidden.has(i);
        const p = press(
          () => this.toggleHidden(i),
          () => this.moreInfoOf(x.entity),
        );
        return html`<button
          type="button"
          class="lg ${off ? "off" : ""}"
          aria-pressed=${off ? "false" : "true"}
          @pointerdown=${p.down}
          @pointermove=${p.move}
          @pointerup=${p.up}
          @pointercancel=${p.up}
          @click=${p.click}
          @contextmenu=${p.contextmenu}
        >
          <i style=${`background: ${this.colorOf(x, i, false)}`}></i><span class="lgn">${this.itemName(x)}</span> <b>${this.legendNumber(v.text, this.colorOf(x, i, false))}${v.unit ? ` ${v.unit}` : ""}</b>
        </button>`;
      })}
    </div>`;
  }

  private aggSum(x: GraphItem): number | undefined {
    const now = Date.now();
    const vals = this.seriesPoints(x, this.itemWindow(x, now), true, now).points.map((q) => q.v).filter(Number.isFinite);
    return vals.length ? vals.reduce((a2, b2) => a2 + b2, 0) : undefined;
  }

  /** Minimum, průměr, maximum (u rozdílu po úsecích součet) hlavní řady za období. */
  private renderStats(): TemplateResult | typeof nothing {
    const c = this.gc;
    if (c.texts?.stats === false) return nothing;
    const x = graphItems(c)[0];
    if (!x || isBinary(x.entity) || isTimer(x.entity)) return nothing;
    const now = Date.now();
    const w = this.itemWindow(x, now);
    const sp = this.seriesPoints(x, w, true, now);
    const nums = sp.points.filter((p) => Number.isFinite(p.v));
    if (!nums.length) return nothing;
    const parts: [string, number][] = [];
    if (sp.unit) {
      const vals = nums.map((p) => p.v);
      const f = this.funcOf(x);
      // Spotřeba: celkem, průměr a maximum za úsek; jinak minimum, průměr, maximum.
      if (f === "delta" || f === "sum") parts.push([this.t("graph.st_total"), vals.reduce((a, b) => a + b, 0)]);
      else parts.push([this.t("graph.st_min"), Math.min(...vals)]);
      parts.push([this.t("graph.st_avg"), vals.reduce((a, b) => a + b, 0) / vals.length], [this.t("graph.st_max"), Math.max(...vals)]);
    } else {
      const s = statsOf(nums.filter((p) => p.t >= w.from));
      if (!s) return nothing;
      parts.push([this.t("graph.st_min"), s.min], [this.t("graph.st_avg"), s.mean], [this.t("graph.st_max"), s.max]);
    }
    return html`<div class="gstats" part="stats">${parts.map(([k, v]) => html`<span><small>${k}</small> <b>${this.fmtU(v, x)}</b></span>`)}</div>`;
  }

  private renderPeriodSwitch(): TemplateResult | typeof nothing {
    const c = this.gc;
    if (!c.period_switch) return nothing;
    const list = (Array.isArray(c.periods) ? c.periods.filter(isPeriod) : []).slice(0, 5);
    const opts: PeriodId[] = list.length ? list : this.chart() === "bars" ? ["today", "7d", "30d"] : ["24h", "7d", "30d"];
    const cur = this.period();
    return html`<div class="pswitch">${this.segment(
      opts.map((p) => ({
        label: this.t(`graph.p_${p}`),
        active: p === cur && !this.range,
        pick: () => {
          this.pickedPeriod = p;
          this.range = undefined;
          this.shift = 0;
          this.panMs = 0;
          this.zoomAB = undefined;
          this.loadKey = "";
          this.cursorT = undefined;
          this.requestUpdate("config");
        },
      })).concat(
        c.period_range && (this.chart() === "history" || this.chart() === "bars")
          ? [{ label: this.t("graph.p_range"), active: !!this.range, pick: () => void this.pickRange() }]
          : [],
      ),
      this.t("graph.ed_period"),
    )}</div>`;
  }

  /** Vlastní období od–do (návrh 34, bod 1): sdílené okno s poli, dva údaje datum a čas. */
  private async pickRange(): Promise<void> {
    const now = Date.now();
    const w = this.baseWindow(now);
    const loc = (t: number) => {
      const d = new Date(t);
      const z = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;
    };
    const fields: ScriptField[] = [
      { key: "from", name: this.t("graph.range_from"), required: true },
      { key: "to", name: this.t("graph.range_to"), required: true },
    ];
    const v = await this.rangeDlg.askFields(this.t("graph.range_title"), fields, { from: loc(w.from), to: loc(Math.min(w.to, now)) });
    if (!v) return;
    let a = new Date(String(v.from)).getTime();
    let b = new Date(String(v.to)).getTime();
    if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return;
    if (a > b) [a, b] = [b, a];
    this.range = { from: a, to: Math.min(b, now) > a ? Math.min(b, now) : b };
    this.shift = 0;
    this.panMs = 0;
    this.zoomAB = undefined;
    this.cursorT = undefined;
    this.loadKey = "";
    this.requestUpdate("config");
  }

  private renderRangeField = (f: ScriptField, v: unknown): TemplateResult =>
    html`<input
      type="datetime-local"
      aria-label=${f.name || f.key}
      .value=${v === undefined || v === null ? "" : String(v)}
      @input=${(e: Event) => this.rangeDlg.setValue(f.key, (e.target as HTMLInputElement).value, this)}
    />`;

  // ---------- porovnání a podíly (návrh 21, body 5 a 6) ----------

  /** Hodnota položky: aktuální, nebo za období (spotřeba = součet, jinak průměr). */
  private aggValue(x: GraphItem, w: TimeWindow, now: number): number | undefined {
    let v: number | undefined;
    if (this.gc.value_mode !== "period") v = this.valueText(x).num;
    else {
      const sp = this.seriesPoints(x, w, true, now);
      const vals = sp.points.filter((q) => Number.isFinite(q.v) && q.t >= w.from - 1).map((q) => q.v);
      if (vals.length) {
        const f = this.funcOf(x);
        v = f === "delta" || f === "sum" ? vals.reduce((a2, b2) => a2 + b2, 0) : f === "max" ? Math.max(...vals) : f === "min" ? Math.min(...vals) : vals.reduce((a2, b2) => a2 + b2, 0) / vals.length;
      }
    }
    return v !== undefined && x.invert ? -v : v;
  }

  private itemColor(x: GraphItem, i: number): string {
    return x.color || (graphItems(this.gc).length === 1 ? tok("color-accent-1") : CHART_COLORS[i % CHART_COLORS.length]);
  }

  private renderRank(): TemplateResult {
    const c = this.gc;
    const items = graphItems(c);
    const now = Date.now();
    const w = this.window(now);
    const hidden = this.hiddenSet();
    const neg = c.negative_color || tok("status-crit");
    type Seg = { v: number; color: string; text: string };
    type Row = { key: string; name: string; segs: Seg[]; entity?: string };
    let rows: Row[];
    const two = c.two_sided === true && items.some((x) => x.side === "right");
    if (two) {
      // Na dvě strany (pyramida): řádky = úseky období, vlevo součet levých položek, vpravo pravých.
      const L = items.map((x, i) => ({ x, i })).filter((q) => q.x.side !== "right" && !hidden.has(q.i));
      const R = items.map((x, i) => ({ x, i })).filter((q) => q.x.side === "right" && !hidden.has(q.i));
      const pts = new Map<number, [number, number]>();
      const unit = this.unit(w);
      const add = (list: typeof L, side: 0 | 1) =>
        list.forEach((q) => {
          for (const pt of this.seriesPoints(q.x, w, true, now).points) {
            if (!Number.isFinite(pt.v)) continue;
            const r = pts.get(pt.t) ?? [0, 0];
            r[side] += q.x.invert ? -pt.v : pt.v;
            pts.set(pt.t, r);
          }
        });
      add(L, 0);
      add(R, 1);
      const lx = L[0]?.x ?? items[0];
      const rx = R[0]?.x ?? items[0];
      rows = [...pts.entries()]
        .sort((a2, b2) => a2[0] - b2[0])
        .slice(-31)
        .map(([t, [lv, rv]]) => ({
          key: String(t),
          name: this.timeLabel(t, w, unit),
          segs: [
            { v: -Math.abs(lv), color: L[0] ? this.itemColor(L[0].x, L[0].i) : neg, text: this.short(Math.abs(lv), lx) },
            { v: Math.abs(rv), color: R[0] ? this.itemColor(R[0].x, R[0].i) : neg, text: this.short(Math.abs(rv), rx) },
          ],
        }));
    } else {
      const list = items.map((x, i) => ({ x, i, v: this.aggValue(x, w, now) })).filter((q) => !hidden.has(q.i));
      if (c.sort === "desc" || c.sort === "asc") list.sort((a2, b2) => ((a2.v ?? -Infinity) - (b2.v ?? -Infinity)) * (c.sort === "asc" ? 1 : -1));
      const mwh = this.inMwh(list);
      const text = (v: number, x: GraphItem) => {
        const a = this.amount(v, x, mwh);
        return `${a.num}${a.unit ? ` ${a.unit}` : ""}`;
      };
      rows = list.map((q) => ({
        key: q.x.entity,
        entity: q.x.entity,
        name: this.itemName(q.x),
        segs: q.v === undefined ? [] : [{ v: q.v, color: q.v < 0 ? neg : this.itemColor(q.x, q.i), text: text(q.v, q.x) }],
      }));
    }
    const all = rows.flatMap((r) => r.segs.map((sg) => sg.v));
    const lo = Math.min(0, ...all);
    const hi = Math.max(0, ...all);
    const span = hi - lo || 1;
    const zero = (-lo / span) * 100;
    return html`<div class="rlist ${two ? "two" : ""}" role="group">
      ${rows.map((r) => {
        const pr = r.entity ? press(() => this.moreInfoOf(r.entity!), () => this.moreInfoOf(r.entity!)) : undefined;
        const bar = html`<span class="rbar">${r.segs.map((sg) => {
          const wpct = (Math.abs(sg.v) / span) * 100;
          const left = sg.v < 0 ? zero - wpct : zero;
          return html`<i style=${`left: ${left}%; width: ${Math.max(0.5, wpct)}%; background: ${sg.color}`}></i>`;
        })}${zero > 0 && zero < 100 ? html`<b class="rzero" style=${`left: ${zero}%`}></b>` : nothing}</span>`;
        return html`<button
          type="button"
          class="rrow"
          aria-label=${`${r.name}: ${r.segs.map((sg) => sg.text).join(" / ") || "—"}`}
          @pointerdown=${pr?.down}
          @pointermove=${pr?.move}
          @pointerup=${pr?.up}
          @pointercancel=${pr?.up}
          @click=${pr?.click}
          @contextmenu=${pr?.contextmenu}
        >
          <span class="rn">${r.name}</span>
          ${two ? html`<span class="rv l">${r.segs[0]?.text ?? ""}</span>${bar}<span class="rv">${r.segs[1]?.text ?? ""}</span>` : html`${bar}<span class="rv">${r.segs[0]?.text ?? "—"}</span>`}
        </button>`;
      })}
    </div>`;
  }

  /** Číslo v legendě, na přání v barvě řady; jednotka a procenta zůstávají v barvě textu (koment O178). */
  private legendNumber(text: string, color: string | undefined): TemplateResult | string {
    return this.gc.legend_value_color && color ? html`<span class="lgv" style=${`color: ${this.ink(color)}`}>${text}</span>` : text;
  }

  private hotShare?: number;
  private hotTimer?: number;

  private setHot(i: number | undefined, ms = 0): void {
    window.clearTimeout(this.hotTimer);
    if (ms && i !== undefined) this.hotTimer = window.setTimeout(() => this.setHot(undefined), ms);
    if (this.hotShare === i) return;
    this.hotShare = i;
    this.requestUpdate();
  }

  private renderShare(): TemplateResult {
    const c = this.gc;
    const items = graphItems(c);
    const now = Date.now();
    const w = this.window(now);
    const hidden = this.hiddenSet();
    const list = items.map((x, i) => ({ x, i, v: this.aggValue(x, w, now) }));
    const parts = list.map((q) => ({ v: hidden.has(q.i) ? 0 : Math.max(0, q.v ?? 0), color: this.itemColor(q.x, q.i) }));
    const total = parts.reduce((a2, q) => a2 + q.v, 0);
    const main = items[0];
    const mwh = this.inMwh(list, total);
    const mid = main ? this.amount(total, main, mwh) : { num: "", unit: "" };
    const lab = c.share_labels ?? "both";
    const center = (c.share_shape ?? "ring") === "ring" && c.share_center !== "none";
    const top = c.share_legend === "top";
    // Díl pod myší (na dotyku po ťuknutí, za chvíli zmizí) se zvětší, zvýrazní se i jeho řádek (koment O179).
    const shape = c.share_shape === "pie" ? "pie" : "ring";
    const hot = this.hotShare !== undefined && parts[this.hotShare]?.v > 0 ? this.hotShare : undefined;
    const over = (e: PointerEvent) => {
      const touch = e.pointerType !== "mouse";
      if (touch && e.type !== "pointerdown") return;
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      this.setHot(shareAt(parts, shape, (e.clientX - r.left) / Math.max(1, r.width), (e.clientY - r.top) / Math.max(1, r.height)), touch ? 2500 : 0);
    };
    return html`<div class="sharew ${top ? "top" : ""}">
      <div class="shw" @pointermove=${over} @pointerdown=${over} @pointerleave=${(e: PointerEvent) => e.pointerType === "mouse" && this.setHot(undefined)}>
        ${renderShares({ parts, shape, label: this.cardTitle(), hot })}
        ${center && main ? html`<span class="shc"><b>${mid.num}</b>${mid.unit ? html`<small>${mid.unit}</small>` : nothing}</span>` : nothing}
      </div>
      <div class="shl" role="group">
        ${list.map((q, k) => {
          const off = hidden.has(q.i);
          const pr = press(
            () => this.toggleHidden(q.i),
            () => this.moreInfoOf(q.x.entity),
          );
          const v = q.v ?? NaN;
          const pct = total > 0 && Number.isFinite(v) && !off ? (Math.max(0, v) / total) * 100 : NaN;
          const am = Number.isFinite(v) ? this.amount(v, q.x, mwh) : { num: "—", unit: "" };
          const vt = html`${this.legendNumber(am.num, parts[k].color)}${am.unit ? ` ${am.unit}` : ""}`;
          const pt = Number.isFinite(pct) ? `${Math.round(pct)} %` : "";
          const text = lab === "percent" ? pt : lab === "value" || !pt ? vt : html`${vt} · ${pt}`;
          const dot = html`<i style=${`background: ${parts[k].color}`}></i><span class="lgn">${this.itemName(q.x)}</span>`;
          const value = html`<b>${text}</b>`;
          return html`<button
            type="button"
            class="lg shr ${off ? "off" : ""} ${hot === undefined ? "" : hot === k ? "hot" : "dim"}"
            style=${hot === k ? `--_hc: ${parts[k].color}` : nothing}
            @pointerenter=${(e: PointerEvent) => e.pointerType === "mouse" && parts[k].v > 0 && this.setHot(k)}
            @pointerleave=${() => this.setHot(undefined)}
            @focus=${(e: Event) => (e.currentTarget as HTMLElement).matches(":focus-visible") && parts[k].v > 0 && this.setHot(k)}
            @blur=${() => this.setHot(undefined)}
            aria-pressed=${off ? "false" : "true"}
            @pointerdown=${pr.down}
            @pointermove=${pr.move}
            @pointerup=${pr.up}
            @pointercancel=${pr.up}
            @click=${pr.click}
            @contextmenu=${pr.contextmenu}
          >
            ${top ? html`${value}<span class="lgt">${dot}</span>` : html`${dot}${value}`}
          </button>`;
        })}
      </div>
    </div>`;
  }

  // ---------- pruhy a kruh ----------

  private rowPress(x: GraphItem) {
    return press(
      () => this.moreInfoOf(x.entity),
      () => this.moreInfoOf(x.entity),
    );
  }

  private fillColor(x: GraphItem, i: number): string | undefined {
    return this.thresholdColor(this.valueText(x).num) ?? (x.color || (graphItems(this.gc).length > 1 && this.gc.legend === true ? CHART_COLORS[i % CHART_COLORS.length] : undefined));
  }

  /** Barva kruhu: prahy, vlastní barva entity, rozsahy barev podle hodnoty (komenty O155, O159), jinak výchozí. */
  private ringColor(x: GraphItem, i: number): string | undefined {
    const v = this.valueText(x).num;
    const g = this.gc.gradient;
    if (!g?.on || x.color || v === undefined || this.thresholdColor(v)) return this.fillColor(x, i);
    const [lo, hi] = this.itemRange(x);
    return rangeColorAt(rangeModel(g, lo, hi), lo, hi, v);
  }

  /** Vlastní velikost kruhu v px; undefined = výchozí. */
  private ringSize(): number | undefined {
    const n = Number(this.gc.ring_size);
    return Number.isFinite(n) && n > 0 ? Math.min(RING_SIZE.max, Math.max(RING_SIZE.min, n)) : undefined;
  }

  private renderProgressRows(compact: boolean): TemplateResult {
    const c = this.gc;
    const items = graphItems(this.gc);
    return html`<div class="prows ${compact ? "compact" : ""}" role="group">
      ${items.map((x, i) => {
        const v = this.valueText(x);
        const p = this.rowPress(x);
        const st = this.hass?.states?.[x.entity];
        const icon = x.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") || (isTimer(x.entity) ? "mdi:timer-outline" : "");
        const name = this.itemName(x);
        return html`<button
          type="button"
          class="prow ${!st || v.text === "—" ? "na" : ""}"
          aria-label=${`${name}: ${v.text} ${v.unit}`}
          @pointerdown=${p.down}
          @pointermove=${p.move}
          @pointerup=${p.up}
          @pointercancel=${p.up}
          @click=${p.click}
          @contextmenu=${p.contextmenu}
        >
          <span class="prh">
            ${icon && !compact ? html`<vi-icon class="pri" .icon=${icon}></vi-icon>` : nothing}
            <span class="prn">${name}</span>
            <span class="prv"><b>${v.text}</b>${v.unit ? html`<small>${v.unit}</small>` : nothing}</span>
          </span>
          ${renderProgress({ share: this.share(x), color: this.fillColor(x, i), label: name })}
        </button>
        ${!compact && itemValues(x).length
          ? html`<div class="prvals">${this.valuesView(itemValues(x), c.values_dividers === true, valuesWidth(c.values_width), this.valuesSpread(), `s${i}-`, customRows(c.values_width, c.values_rows), c.values_edges === true)}</div>`
          : nothing}`;
      })}
    </div>`;
  }

  private renderRings(compact: boolean): TemplateResult {
    const items = graphItems(this.gc);
    const c = this.gc;
    const size = compact ? undefined : this.ringSize();
    const end = c.ring_end && RING_ENDS.includes(c.ring_end) ? c.ring_end : undefined;
    return html`<div class="rings ${compact ? "compact" : ""} ${size ? "sized" : ""}" style=${size ? `--_rs: ${size}px; --_rk: ${f2(size / RING_SIZE.base)}` : ""} role="group">
      ${items.map((x, i) => {
        const v = this.valueText(x);
        const p = this.rowPress(x);
        const name = this.itemName(x);
        return html`<button
          type="button"
          class="rg"
          aria-label=${`${name}: ${v.text} ${v.unit}`}
          @pointerdown=${p.down}
          @pointermove=${p.move}
          @pointerup=${p.up}
          @pointercancel=${p.up}
          @click=${p.click}
          @contextmenu=${p.contextmenu}
        >
          <span class="rgw">${renderRing({ share: this.share(x), color: this.ringColor(x, i), label: name, width: c.ring_width, end: v.num === undefined && !isTimer(x.entity) ? undefined : end, endColor: c.ring_end_color })}<span class="rgv"><b>${v.text}</b>${v.unit ? html`<small>${v.unit}</small>` : nothing}</span></span>
          ${c.texts?.ring === false ? nothing : html`<span class="rgn">${name}</span>`}
        </button>`;
      })}
    </div>`;
  }

  // ---------- karta ----------

  protected renderCard(): TemplateResult {
    const c = this.gc;
    const items = graphItems(c);
    if (!items.length) return this.renderMessage(this.t("card.no_entity"));
    const status = this.mainStatus();
    const unavailable = status === "unavailable" || status === "missing";
    const chart = this.chart();
    const lists = chart === "progress" || chart === "ring";
    const cats = chart === "rank" || chart === "share";
    const minimal = this.minimal();
    const compact = c.layout === "compact" || (c.layout === "minimal" && !minimal);
    const main = items[0];
    const st = this.stateOf(main.entity);
    const title = this.cardTitle();
    const dc = typeof st?.attributes?.device_class === "string" ? DC_ICONS[st.attributes.device_class as string]?.[0] : undefined;
    const icon = c.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") || (!lists && dc) || (chart === "bars" ? "mdi:chart-bar" : chart === "rank" ? "mdi:format-list-bulleted" : chart === "share" ? "mdi:chart-pie" : chart === "progress" ? "mdi:format-list-bulleted" : chart === "ring" ? "mdi:chart-donut" : "mdi:chart-areaspline");
    const info = () => this.openMoreInfo();
    const iconG = this.gestures("icon", main.entity, title, info);
    const nameG = this.gestures("name", main.entity, title, info);
    const valueG = this.gestures("value", main.entity, title, info);
    const th = this.thresholdNow();
    const v = this.valueText(main);
    // Sloupce s rozdílem (energie po dnech): v záhlaví součet za období.
    let valueShown = v;
    if (chart === "bars" && (this.funcOf(main) === "delta" || this.funcOf(main) === "sum")) {
      const now = Date.now();
      const sp = this.seriesPoints(main, this.itemWindow(main, now), true, now);
      const vals = sp.points.map((p) => p.v).filter(Number.isFinite);
      if (vals.length) {
        valueShown = { text: this.fmt(vals.reduce((a, b) => a + b, 0), main), unit: this.unitOf(main) };
      }
    }
    const still = (lists ? items : [main]).every((x) => {
      const n = x === main ? v : this.valueText(x);
      return stillAtZero(n.num, x.decimals ?? c.decimals ?? 1, n.unit);
    });
    const showValue = c.texts?.value !== false && !lists && !cats;
    // Při posunu nebo přiblížení je v podtitulu zobrazený úsek (místo řádku navíc).
    const moved = (chart === "history" || chart === "bars") && this.away();
    const sub = moved ? this.rangeText(this.panelWindow(this.panels()[0]?.cfg)).replace(/\. (?=\d)/g, ".").replace(" – ", "–") : c.subtitle ?? (lists || (cats && c.value_mode !== "period" && !c.two_sided) ? "" : this.periodText());
    const statusParts = [unavailable && !lists ? this.stateText(status) : this.textShown("subtitle") ? sub || entityArea(this.hass, main.entity) : ""].filter(Boolean);
    const tile =
      this.tokenValue("icon-visible") === "off"
        ? nothing
        : renderTile(
            {
              icon,
              tileOn: !unavailable,
              iconOn: !unavailable,
              // Při nule ikona svítí, ale nehýbe se (koment O256); kruh a postupy, když jsou na nule všechny položky.
              tileAnimation: still ? "none" : undefined,
              tileRanim: this.iconRanim(),
              classicIcons: this.tokenValue("icon-style") === "classic",
              image: c.image,
              title,
              stateText: "",
              buttons: [],
              infoLabel: this.t("card.more"),
            },
            iconG.tap,
            iconG.hold,
          );
    const vp = press(valueG.tap, valueG.hold);
    const tp = press(nameG.tap, nameG.hold);
    const valueTpl = showValue
      ? html`<div
          class="sval"
          role="button"
          tabindex="0"
          aria-label=${`${title}: ${valueShown.text} ${valueShown.unit}`}
          @pointerdown=${vp.down}
          @pointermove=${vp.move}
          @pointerup=${vp.up}
          @pointercancel=${vp.up}
          @click=${vp.click}
          @contextmenu=${vp.contextmenu}
          @keydown=${vp.keydown}
        >
          <span class="vline" style=${th?.color && c.threshold_targets?.value !== false ? `color: ${this.ink(th.color, true)}` : ""}><b class="sv" part="value">${valueShown.text}</b>${valueShown.unit ? html`<span class="su" part="unit">${valueShown.unit}</span>` : nothing}</span>
          ${compact || minimal ? nothing : this.renderTrend(main, Date.now())}
        </div>`
      : nothing;
    const plotOn = (c.elements as Record<string, boolean> | undefined)?.plot !== false;
    // Koment O102: víc velkých hodnot (nebo jedna zarovnaná) v samostatném řádku přes celou šířku.
    const mv = showValue && !compact && !minimal ? this.multiValues() : undefined;
    if (minimal) {
      // Dlaždice jako minimalistický Senzor: ikona, hodnota, název a pod nimi graf bez os a přepínače období.
      return html`<div class="card graph ${chart} min ${unavailable ? "unavailable" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
        ${this.statusAt("top", true)}
        <div class="mincol" part="head">
          ${tile}${valueTpl}
          ${this.textShown("name") ? html`<div class="titles" role="button" tabindex="0" aria-label=${title} @pointerdown=${tp.down} @pointermove=${tp.move} @pointerup=${tp.up} @pointercancel=${tp.up} @click=${tp.click} @contextmenu=${tp.contextmenu} @keydown=${tp.keydown}><div class="title" part="title">${title}</div></div>` : nothing}
        </div>
        ${plotOn ? html`<div class="minspark">${this.renderPlot(true)}</div>` : nothing}
        ${status === "missing" ? html`<div class="err" part="error" role="alert">${this.t("card.missing", { entity: main.entity })}</div>` : nothing}
      </div>`;
    }
    const header = (c.elements as Record<string, boolean> | undefined)?.header === false
      ? nothing
      : html`<div class="head shead ${tile === nothing ? "noicon" : ""}" part="head">
          <div class="info">
            ${tile}
            <div
              class="titles"
              role="button"
              tabindex="0"
              aria-label=${title}
              @pointerdown=${tp.down}
              @pointermove=${tp.move}
              @pointerup=${tp.up}
              @pointercancel=${tp.up}
              @click=${tp.click}
              @contextmenu=${tp.contextmenu}
              @keydown=${tp.keydown}
            >
              ${this.textShown("name") ? html`<div class="title" part="title">${title}</div>` : nothing}
              ${statusParts.length && !compact ? html`<div class="status ${moved ? "one" : ""}" part="status"><span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${statusParts.join(" · ")}</span></span></div>` : nothing}
            </div>
          </div>
          ${compact && !lists && !cats && plotOn ? html`${valueTpl}<div class="sparkw">${this.renderPlot(true)}</div>` : mv ? nothing : valueTpl}
        </div>`;
    const headEmpty = tile === nothing && !this.textShown("name") && !(statusParts.length && !compact);
    const headAll = mv ? html`${headEmpty ? nothing : header}${this.renderValuesRow(mv)}` : header;
    return html`<div class="card graph ${chart} ${unavailable ? "unavailable" : ""} ${compact ? "compact" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
      ${this.statusAt("top")}
      ${graphPartOrder(c.parts_order, cardBlocks(c.blocks).map(blockPart) as GraphPart[]).map((p) => {
        // Části karty v pořadí z editoru (Rozložení → Části karty); skrytá část = nothing.
        if (p === "head") return headAll;
        if (p === "values") return compact ? nothing : this.extraPart("values");
        if (p.startsWith("block:")) return compact ? nothing : this.blockRows(p);
        if (lists) return p === "plot" && plotOn ? (chart === "progress" ? this.renderProgressRows(compact) : this.renderRings(compact)) : nothing;
        if (cats) {
          if (p === "switch") return c.value_mode === "period" || c.two_sided ? this.renderPeriodSwitch() : nothing;
          return p === "plot" && plotOn ? (chart === "rank" ? this.renderRank() : this.renderShare()) : nothing;
        }
        if (compact) return nothing;
        if (p === "switch") return html`${this.renderPeriodSwitch()}${this.renderNav()}`;
        if (p === "plot") return plotOn ? this.renderPlot(false) : nothing;
        if (p === "legend") return this.renderLegend();
        return this.renderStats();
      })}
      ${this.blockError()}
      ${status === "missing" ? html`<div class="err" part="error" role="alert">${this.t("card.missing", { entity: main.entity })}</div>` : nothing}
    </div>${renderFieldsDialog(this.rangeDlg, { cancel: this.t("confirm.cancel"), ok: this.t("graph.range_ok") }, this.renderRangeField)}`;
  }

  static styles = [
    ...ViModeCard.styles,
    cursorTipStyles,
    progressStyles,
    css`
      .shead {
        align-items: flex-start;
      }
      .card.compact .shead {
        align-items: center;
        gap: ${tv("space-row")};
      }
      .sval {
        flex: none;
        display: grid;
        justify-items: end;
        text-align: right;
        cursor: pointer;
        border-radius: ${tv("radius-row")};
      }
      /* Koment O102: víc velkých hodnot – Auto přes celou šířku (krajní u okrajů), Za sebou zleva. */
      .svals {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-gap")};
        justify-content: space-between;
        margin-bottom: ${tv("space-gap-small")};
      }
      /* Velké hodnoty se nelepí na název ani ikonu (koment O277). */
      .shead + .svals {
        margin-top: ${tv("space-gap-small")};
      }
      .svi.still {
        cursor: default;
      }
      .svals.inline {
        justify-content: flex-start;
        column-gap: calc(${tv("space-gap")} * 2);
      }
      .svi {
        display: grid;
        gap: 2px;
        justify-items: center;
        text-align: center;
        min-width: 0;
        cursor: pointer;
        border-radius: ${tv("radius-row")};
      }
      .svals.auto .svi:first-child,
      .svals.inline .svi,
      .svals.al-left .svi {
        justify-items: start;
        text-align: left;
      }
      .svals.auto .svi:last-child:not(:first-child),
      .svals.al-right .svi {
        justify-items: end;
        text-align: right;
      }
      .svals.al-center .svi {
        justify-items: center;
        text-align: center;
      }
      .svals.al-left {
        justify-content: flex-start;
      }
      .svals.al-center {
        justify-content: center;
      }
      .svals.al-right {
        justify-content: flex-end;
      }
      .svn {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
      }
      .svi:focus-visible,
      .sval:focus-visible,
      .titles:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      .vline {
        display: inline-flex;
        align-items: baseline;
        gap: ${tv("space-panel-gap")};
        white-space: nowrap;
      }
      .sv {
        font-size: ${tv("font-size-value")};
        font-weight: ${tv("font-weight-number")};
        font-variant-numeric: tabular-nums;
        line-height: 1;
      }
      .card.compact .sv {
        font-size: calc(${tv("font-size-value")} * 0.55);
      }
      .su {
        font-size: ${tv("font-size-unit")};
        color: ${tv("color-text-muted")};
        font-weight: ${tv("font-weight-label")};
      }
      .pswitch {
        margin-top: ${tv("space-gap")};
      }
      /* Zobrazený úsek při posunu vždy na jeden řádek, ať karta nepovyroste (koment O182). */
      .status.one,
      .status.one .stg {
        flex-wrap: nowrap;
        min-width: 0;
        max-width: 100%;
      }
      .status.one .state {
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* Posun do minulosti ◀ ▶ a Teď (návrh 22, bod 2). */
      .gnav {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-wrap: wrap;
        gap: ${tv("space-panel-gap")};
        margin-top: ${tv("space-gap")};
      }
      .gnav .stepper {
        flex: 1 1 auto;
        max-width: 100%;
      }
      .gnav .stv {
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .gnow {
        position: absolute;
        z-index: 3;
        top: 0;
        right: var(--_pr, 0px);
        display: grid;
        place-items: center;
        width: calc(${tv("size-touch")} * 0.75);
        height: calc(${tv("size-touch")} * 0.75);
        padding: 0;
        border: none;
        border-radius: 50%;
        background: color-mix(in srgb, ${tv("color-surface-base")} 70%, transparent);
        color: ${tv("color-text")};
        cursor: pointer;
      }
      .gnow svg {
        width: 20px;
        height: 20px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .gnow:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      /* Pruhy událostí pod grafem (bod 4). */
      /* Název patří ke svému pruhu (těsně nad ním), od ostatních pruhů ho dělí velká mezera (koment O106). */
      .gevents {
        margin-top: ${tv("space-gap")};
      }
      .gevin {
        position: relative;
        display: grid;
        gap: ${tv("space-gap")};
      }
      .gevin.cur {
        cursor: crosshair;
      }
      /* Čára kurzoru přes pruhy: navazuje na čáru v grafu (koment O121). */
      .gevc {
        position: absolute;
        top: calc(-1 * ${tv("space-gap")});
        bottom: 0;
        border-left: 1px solid ${tv("color-text")};
        pointer-events: none;
      }
      .gev {
        display: grid;
        gap: ${tv("space-panel-gap")};
      }
      .gevn {
        display: block;
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text-muted")};
        line-height: 1.3;
      }
      .gevn small i {
        display: inline-block;
        width: 0.6em;
        height: 0.6em;
        border-radius: 50%;
        margin: 0 0.25em 0 0.4em;
      }
      .gevb {
        position: relative;
        height: var(--vi-graph-event-height, 8px);
        border-radius: ${tv("radius-button")};
        background: ${tv("color-track")};
        overflow: hidden;
      }
      .gev.s .gevb {
        height: calc(var(--vi-graph-event-height, 8px) * 0.6);
      }
      .gev.l .gevb {
        height: calc(var(--vi-graph-event-height, 8px) * 1.8);
      }
      .gevb i {
        position: absolute;
        top: 0;
        bottom: 0;
        border-radius: 2px;
      }
      /* Trend u hodnoty (bod 5). */
      /* Stejně jako trend u Senzoru: malým písmem pod hodnotou, barva akcentu. */
      .trend {
        margin-top: ${tv("space-status-top")};
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
        color: ${stateText("color-accent-3")};
        white-space: nowrap;
        line-height: 1.2;
      }
      .gwrap {
        position: relative;
        display: flex;
        flex-direction: column;
        margin-top: ${tv("space-gap")};
      }
      .gplot {
        position: relative;
        height: calc(var(--_gh, calc(${tv("graph-height")} * 1.9)) * var(--_ph, 1));
        touch-action: pan-y;
        cursor: pointer;
        user-select: none;
        -webkit-user-select: none;
      }
      .gplot.cur {
        cursor: crosshair;
      }
      .gplot.pan:active {
        cursor: grabbing;
      }
      .gwrap.spark {
        margin: 0;
      }
      /* Minimalistická podoba (návrh 32, bod 10): jako dlaždice Senzoru, graf přes celou šířku dole. */
      .mincol {
        display: grid;
        justify-items: center;
        gap: ${tv("space-gap-small")};
        text-align: center;
      }
      .mincol .sval {
        justify-items: center;
        text-align: center;
      }
      .mincol .titles {
        text-align: center;
        min-width: 0;
        max-width: 100%;
      }
      .mincol .title {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .minspark {
        margin-top: ${tv("space-gap-small")};
      }
      .sparkw {
        flex: none;
        width: calc(${tv("size-touch")} * 2);
      }
      .gwrap.spark .gplot {
        height: ${tv("size-touch")};
      }
      /* Plocha grafu: přes celou šířku, nebo jen mezi popisky osy Y (--_pl / --_pr). */
      .gin {
        position: absolute;
        top: 0;
        bottom: 0;
        left: var(--_pl, 0px);
        right: var(--_pr, 0px);
      }
      .gwrap.next {
        margin-top: ${tv("space-gap-small")};
      }
      /* Název grafu nad sebou: výraznější než popisky osy (koment 315), upravitelný v Písmu. */
      /* Štítek zdroje dat (návrh 34, bod 3): statistika HA místo přesné historie. */
      .gsrc {
        position: absolute;
        top: 0;
        right: 0;
        z-index: 1;
        padding: 1px 6px;
        border-radius: ${tv("radius-row")};
        background: ${tv("color-panel")};
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
        pointer-events: none;
      }
      .pname {
        font-size: ${tv("font-size-body")};
        color: ${tv("color-text")};
        font-weight: ${tv("font-weight-title")};
        margin-bottom: 4px;
      }
      .ytitle {
        position: absolute;
        top: 50%;
        left: 0;
        font-size: var(--_axf, ${tv("graph-axis-size")});
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        pointer-events: none;
        transform: translate(-50%, -50%) rotate(-90deg) translateY(50%);
        transform-origin: center;
      }
      .ytitle.r {
        left: auto;
        right: 0;
        transform: translate(50%, -50%) rotate(90deg) translateY(50%);
      }
      /* Název osy vodorovně nad nebo pod čísly (koment O169): vlastní řádek, nebo řádek osy X. */
      .ytitle.h {
        top: 100%;
        left: ${tv("space-panel-gap")};
        max-width: calc(50% - 2 * ${tv("space-panel-gap")});
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: ${tv("space-panel-gap")};
        transform: none;
      }
      .ytitle.h.top {
        top: auto;
        bottom: 100%;
        margin-top: 0;
      }
      .ytitle.h.r {
        left: auto;
        right: ${tv("space-panel-gap")};
      }
      .gplot.yth-top {
        margin-top: calc(var(--_axf, ${tv("graph-axis-size")}) * 1.6);
      }
      .gplot.yth-bottom {
        margin-bottom: calc(var(--_axf, ${tv("graph-axis-size")}) * 1.6);
      }
      .gplot.ytl .ylab:not(.r) {
        left: calc(${tv("space-panel-gap")} + 1.3em);
      }
      .gplot.ytr .ylab.r {
        right: calc(${tv("space-panel-gap")} + 1.3em);
      }
      .xaxis {
        margin-left: var(--_pl, 0px);
        margin-right: var(--_pr, 0px);
      }
      .xaxis.dates {
        height: calc(${tv("font-size-small")} * 3);
      }
      .xlab small {
        display: block;
        text-align: center;
        font-size: inherit;
        opacity: 0.8;
      }
      .xlab.first small {
        text-align: left;
      }
      .xlab.last small {
        text-align: right;
      }
      /* Popisky hodnot v grafu (návrh 21, bod 3). */
      .vlab {
        position: absolute;
        transform: translate(-50%, calc(-100% - 2px));
        font-size: calc(${tv("font-size-small")} * 0.92);
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
        white-space: nowrap;
        pointer-events: none;
        font-variant-numeric: tabular-nums;
        text-shadow: 0 0 3px ${tv("color-surface-base")};
      }
      .vlab.in {
        transform: translate(-50%, -50%);
      }
      .vlab.pt.low {
        transform: translate(-50%, 3px);
      }
      .carea.stk {
        opacity: calc(${tv("graph-fill-opacity")} + 0.25);
      }
      /* Porovnání: vodorovné sloupce (návrh 21, bod 5). */
      .rlist {
        display: grid;
        grid-template-columns: minmax(0, max-content) minmax(0, 1fr) max-content;
        gap: ${tv("space-gap-small")} ${tv("space-row")};
        margin-top: ${tv("space-gap")};
        align-items: center;
      }
      .rlist.two {
        grid-template-columns: max-content max-content minmax(0, 1fr) max-content;
      }
      .rrow {
        /* Řádek přes všechny sloupce mřížky (subgrid: Chrome 117+), sloupce zarovnané pod sebou. */
        display: grid;
        grid-column: 1 / -1;
        grid-template-columns: subgrid;
        align-items: center;
        padding: 0;
        border: 0;
        background: transparent;
        text-align: left;
        font: inherit;
        color: inherit;
        cursor: pointer;
      }
      .rn {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 40cqi;
        font-size: ${tv("font-size-body")};
        color: ${tv("color-text-muted")};
        min-height: calc(${tv("size-touch")} * 0.6);
        display: flex;
        align-items: center;
      }
      .rbar {
        position: relative;
        height: calc(${tv("size-touch")} * 0.36);
        border-radius: ${tv("radius-preset")};
        background: ${tv("color-panel")};
        overflow: hidden;
      }
      .rbar i {
        position: absolute;
        top: 0;
        bottom: 0;
        border-radius: inherit;
      }
      .rzero {
        position: absolute;
        top: -2px;
        bottom: -2px;
        width: 1px;
        background: ${tv("color-text-muted")};
      }
      .rv {
        font-weight: ${tv("font-weight-number")};
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        text-align: right;
      }
      .rv.l {
        text-align: right;
        color: ${tv("color-text-muted")};
      }
      /* Podíly: prstenec / koláč a legenda (návrh 21, bod 6). */
      .sharew {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        margin-top: ${tv("space-gap")};
      }
      .shw {
        position: relative;
        flex: none;
        width: clamp(96px, 38%, 180px);
        aspect-ratio: 1;
      }
      .shares {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      .shg {
        transform-origin: 50px 50px;
        transition: transform ${tv("motion-fast")} ${tv("motion-ease")}, opacity ${tv("motion-fast")} ${tv("motion-ease")};
      }
      .shg.hot {
        transform: scale(1.07);
      }
      .shg.dim {
        opacity: 0.4;
      }
      .lg.shr {
        transition: opacity ${tv("motion-fast")} ${tv("motion-ease")}, box-shadow ${tv("motion-fast")} ${tv("motion-ease")};
      }
      .lg.shr.hot {
        box-shadow: inset 0 0 0 2px var(--_hc);
        color: ${tv("color-text")};
      }
      .lg.shr.dim {
        opacity: 0.55;
      }
      .shares .share {
        fill: none;
        transition: stroke-dasharray ${tv("motion-slow")} ${tv("motion-ease")};
      }
      .shares .ring-track {
        fill: none;
        stroke: ${tv("color-panel")};
      }
      .shc {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        text-align: center;
        line-height: 1.1;
        pointer-events: none;
      }
      .shc b {
        font-size: calc(${tv("font-size-value")} * 0.5);
        font-weight: ${tv("font-weight-number")};
      }
      .shc small {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .shl {
        display: grid;
        gap: ${tv("space-gap-small")};
        min-width: 0;
        flex: 1 1 auto;
      }
      /* Hodnoty nad grafem (koment O175): velká hodnota, pod ní tečka a název. */
      .sharew.top {
        flex-direction: column;
        align-items: stretch;
      }
      .sharew.top .shw {
        align-self: center;
        width: clamp(120px, 55%, 260px);
      }
      .sharew.top .shl {
        order: -1;
        display: flex;
        flex-wrap: wrap;
      }
      .sharew.top .lg {
        flex: 1 1 auto;
        flex-direction: column;
        justify-content: center;
        gap: 0;
        padding: ${tv("space-panel-gap")} ${tv("space-panel")};
      }
      .lgt {
        display: inline-flex;
        align-items: center;
        gap: ${tv("space-panel-gap")};
        max-width: 100%;
      }
      .sharew.top .lg b {
        margin: 0;
        padding: 0;
        font-size: calc(${tv("font-size-value")} * 0.5);
        font-weight: ${tv("font-weight-number")};
        white-space: nowrap;
      }
      .shl .lg {
        justify-content: flex-start;
      }
      .shl .lg b {
        margin-left: auto;
        padding-left: ${tv("space-panel-gap")};
      }
      ${chartStyles}
      .ylab,
      .xlab {
        position: absolute;
        font-size: var(--_axf, ${tv("graph-axis-size")});
        color: ${tv("color-text-muted")};
        pointer-events: none;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .ylab {
        left: ${tv("space-panel-gap")};
        transform: translateY(-50%);
        text-shadow: 0 0 4px ${tv("color-surface-base")};
      }
      .ylab.r {
        left: auto;
        right: ${tv("space-panel-gap")};
      }
      .xaxis {
        position: relative;
        height: calc(${tv("font-size-small")} * 1.6);
        margin-top: ${tv("space-panel-gap")};
      }
      .xlab {
        top: 0;
        transform: translateX(-50%);
      }
      .xlab.first {
        transform: none;
      }
      .xlab.last {
        transform: translateX(-100%);
      }
      .lg i {
        flex: none;
        width: ${tv("size-dot")};
        height: ${tv("size-dot")};
        border-radius: 50%;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-gap-small")};
      }
      .lg {
        display: inline-flex;
        align-items: center;
        gap: ${tv("space-panel-gap")};
        min-height: calc(${tv("size-touch")} * 0.75);
        max-width: 100%;
        padding: 0 ${tv("space-panel")};
        border: 0;
        border-radius: ${tv("radius-preset")};
        background: ${tv("color-panel")};
        color: ${tv("color-text-muted")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        cursor: pointer;
      }
      .legend.fill .lg {
        flex: 1 1 0;
        justify-content: center;
        min-width: max-content;
      }
      /* Koment O101: odstup tečka–název jako dvě mezery, název–hodnota jako jedna. */
      .legend .lg i,
      .shl .lg i {
        margin-right: var(--vi-graph-legend-dot-gap, 0.4em);
      }
      .legend .lg b {
        margin-left: var(--vi-graph-legend-value-gap, 0.1em);
      }
      .lgn {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .lg b {
        color: ${tv("color-text")};
        white-space: nowrap;
      }
      .lg.off {
        opacity: 0.45;
      }
      .lg.off i {
        background: transparent !important;
        box-shadow: inset 0 0 0 1px ${tv("color-text-muted")};
      }
      .gstats {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: ${tv("space-gap-small")} ${tv("space-row")};
        margin-top: ${tv("space-gap-small")};
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .gstats b {
        color: ${tv("color-text")};
        font-variant-numeric: tabular-nums;
      }
      .gstats small {
        font-size: inherit;
      }
      /* Pruhy průběhu */
      .prows {
        display: grid;
        gap: ${tv("space-panel-gap")};
        margin-top: ${tv("space-gap")};
      }
      .shead + .prows {
        margin-top: ${tv("space-gap")};
      }
      .prow {
        display: grid;
        gap: ${tv("space-panel-gap")};
        min-height: ${tv("size-touch")};
        padding: ${tv("space-panel-gap")} ${tv("space-panel")};
        border: 0;
        border-radius: ${tv("radius-preset")};
        background: transparent;
        color: ${tv("color-text")};
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      /* Hodnoty pruhu (O316): patří k čáře nad nimi, bez vlastního panelu. */
      .prvals .vals {
        margin-top: 0;
        padding: 0;
        border: 0;
        background: none;
      }
      /* Jen doplňující údaj (O326): drobně, tlumeně a nízko pod čárou. */
      .prvals .val {
        --vi-size-button-icon: calc(${tv("font-size-small")} * 0.95);
        min-height: 0;
        padding-block: 2px;
      }
      .prvals .vn {
        font-size: calc(${tv("font-size-small")} * 0.85);
      }
      .prvals .vv {
        font-size: calc(${tv("font-size-small")} * 0.95 * var(--_vf, 1));
        font-weight: ${tv("font-weight-caption")};
        color: ${tv("color-text-muted")};
      }
      .prvals + .prow {
        margin-top: ${tv("space-gap-small")};
      }
      .prow.na {
        opacity: 0.55;
      }
      .prh {
        display: flex;
        align-items: center;
        gap: ${tv("space-panel-gap")};
        min-width: 0;
      }
      .pri {
        --vi-icon-size: calc(${tv("size-touch")} * 0.45);
        color: ${tv("color-text-muted")};
        flex: none;
      }
      .prn {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: ${tv("font-size-body")};
      }
      .prv {
        flex: none;
        display: inline-flex;
        align-items: baseline;
        gap: 3px;
        font-variant-numeric: tabular-nums;
      }
      .prv small,
      .rgv small {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .prows.compact .pbar {
        height: calc(${tv("size-dot")} * 0.8);
      }
      .prows.compact .prow {
        min-height: calc(${tv("size-touch")} * 0.9);
      }
      /* Kruhy */
      .rings {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(calc(${tv("size-touch")} * 2.1), 1fr));
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-gap")};
      }
      .rg {
        display: grid;
        justify-items: center;
        gap: ${tv("space-panel-gap")};
        min-width: 0;
        padding: ${tv("space-panel-gap")};
        border: 0;
        border-radius: ${tv("radius-preset")};
        background: transparent;
        color: ${tv("color-text")};
        font: inherit;
        cursor: pointer;
      }
      .rgw {
        position: relative;
        width: calc(${tv("size-touch")} * 2);
        aspect-ratio: 1;
      }
      .rings.compact .rgw {
        width: calc(${tv("size-touch")} * 1.4);
      }
      /* Vlastní velikost (koment O155): nejvýš šířka karty, číslo uprostřed roste s kruhem a vejde se do něj. */
      .rings.sized {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--_rs) + 2 * ${tv("space-panel-gap")})), 1fr));
      }
      .rings.sized .rgw {
        width: min(100%, var(--_rs));
        /* Kruh je dole otevřený: název sahá až k jeho koncům (koment O291). */
        aspect-ratio: 100 / 86;
        min-height: 0;
        container-type: inline-size;
      }
      .rings.sized .ring {
        height: auto;
        aspect-ratio: 1;
      }
      .rings.sized .rgv {
        bottom: auto;
        height: calc(100% / 0.86);
      }
      .rings.sized .rgv b {
        font-size: min(calc(${tv("font-size-value")} * 0.5 * var(--_rk, 1)), 19cqi);
      }
      .rings.sized .rgv small {
        font-size: clamp(${tv("font-size-small")}, calc(${tv("font-size-small")} * 0.8 * var(--_rk, 1)), 10cqi);
      }
      .ring-end {
        transform-origin: 50px 50px;
        transition: transform ${tv("motion-base")} ${tv("motion-ease")};
      }
      .ring-end circle,
      .ring-end line {
        fill: none;
        stroke: ${tv("color-text")};
        stroke-width: 3;
        stroke-linecap: round;
      }
      .ring-end.re-dot circle {
        fill: ${tv("color-text")};
        stroke: none;
      }
      .ring {
        display: block;
        width: 100%;
        height: 100%;
      }
      .ring-track,
      .ring-fill {
        fill: none;
        stroke-width: 9;
        stroke-linecap: round;
      }
      .ring-track {
        stroke: ${tv("color-panel")};
      }
      .ring-fill {
        stroke: ${tv("color-accent-1")};
        transition: stroke-dasharray ${tv("motion-base")} ${tv("motion-ease")};
      }
      .rgv {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
        font-variant-numeric: tabular-nums;
      }
      .rgv b {
        font-size: calc(${tv("font-size-value")} * 0.5);
        font-weight: ${tv("font-weight-number")};
      }
      .rings.compact .rgv b {
        font-size: calc(${tv("font-size-value")} * 0.38);
      }
      .rgn {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .prow:focus-visible,
      .rg:focus-visible,
      .lg:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      /* Úzká karta: menší hodnota, ať zbude místo na název; široká: vyšší graf. */
      @container (max-width: 300px) {
        .sharew {
          flex-direction: column;
          align-items: stretch;
        }
        .shw {
          align-self: center;
          width: 60%;
        }
        .card.graph:not(.compact) .sv {
          font-size: calc(${tv("font-size-value")} * 0.72);
        }
      }
      @container (min-width: 560px) {
        .card.graph .gplot {
          height: calc(var(--_gh, calc(${tv("graph-height")} * 2.4)) * var(--_ph, 1));
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .pfill,
        .shg,
        .lg.shr,
        .ring-fill,
        .ring-end {
          transition: none;
        }
      }
    `,
  ];
}

