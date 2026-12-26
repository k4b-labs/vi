// Karta Senzor (vi-sensor-card, 24. 11. 2026, průzkum docs/vyzkum/senzor.md, návrh
// https://claude.ai/artifact/CQ8bK4pNBaXhNNzwQKhjA7): hodnota velkým písmem s jednotkou, trend
// a mini graf historie (sdílený díl parts/graph.ts, core/history.ts); binární senzor = stav slovy
// a pruhy historie. Barvy podle hodnoty (core/thresholds.ts) obarví hodnotu, ikonu i graf.
// Až 4 senzory v jedné kartě: čáry v jednom grafu, vedle sebe, nebo pod sebou.
// Podoby: normální, zjednodušená (jeden řádek s malým grafem), minimalistická (dlaždice s hodnotou).
// Vychází z karty Režim (stejné bloky: texty, ťuknutí a podržení, Další hodnoty, záře, animace…).
import { changedAt } from "../core/last-change";
import { stateColorVars } from "../core/state-color";
import { fmtDecimals, noNegZero } from "../core/format-number";
import { stillAtZero } from "../core/zero-still";
import { graphStyles, renderGraphBox, renderSpark, sparkValue } from "../parts/mini-graph";
import type { SmoothLevel } from "../core/series";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { GraphCursor } from "../parts/graph-cursor";
import { ViModeCard, blockPart, cardBlocks, partOrder, type ModeCardConfig } from "./vi-mode-card";
import type { HassEntity, HomeAssistant } from "../core/types";
import { autoColumns, textPx, WIDTH_COLUMNS, withWidth, type EntityStatus } from "../core/card-base";
import { lastHistory, loadHistory, statsOf, withCurrent, type Point } from "../core/history";
import { ForecastLoader } from "../core/forecast";
import { cleanThresholds, thresholdFor, type Threshold } from "../core/thresholds";
import { relTime } from "../core/value-items";
import { stateText as entityStateText } from "../core/entity-actions";
import { entityArea, entityName } from "../core/entity-filter";
import { renderTimeline, type GraphKind, type ValueGradient } from "../parts/graph";
import { renderTile } from "../parts/header";
import { press } from "../parts/press";
import { ruleStyle } from "../core/anim-rules";
import type { TextSpec } from "../core/text-styles";
import { stateText, stateTextStr, tv } from "../tokens/tokens";
import { rangeSpecFor, rangeStyles, renderRangeBar, type RangeOverride } from "../parts/range-bar";

export const SENSOR_CARD_TYPE = "vi-sensor-card";
export const SENSOR_CARD_EDITOR = "vi-sensor-card-editor";
export const SENSOR_DOMAINS = ["sensor", "binary_sensor", "input_number", "number", "counter"];
/** Barvy dalších čar grafu (tokeny akcentů). */
const SERIES_COLORS = ["var(--vi-color-accent-1, #35c6ff)", "var(--vi-color-accent-3, #ffb43a)", "var(--vi-color-accent-2, #ff4fa3)", "var(--vi-status-on, #3fcf7a)"];

export interface SensorItem {
  entity: string;
  name?: string;
  unit?: string;
  decimals?: number;
  color?: string;
  /** Stupnice s ideální zónou (návrh 37): true = rozsah podle veličiny, objekt = vlastní rozsah. */
  range?: boolean | RangeOverride;
}

export interface GraphConfig {
  show?: boolean;
  /** Barva čáry podle hodnoty (gradient od – do). */
  gradient?: ValueGradient;
  hours?: number;
  kind?: GraphKind;
  /** Vyhlazení (návrh 22): vypnuté, slabé, střední (výchozí), silné. */
  smooth?: SmoothLevel;
  /** Body za hodinu (jako points_per_hour); přednost před mírou. */
  points_per_hour?: number;
  min?: number;
  max?: number;
  from_zero?: boolean;
  height?: number;
  place?: "bottom" | "inside";
  /** Osa Y: nic, popisky minima a maxima, nebo mřížka s popisky. */
  y_axis?: "none" | "minmax" | "grid";
  /** Osa X: nic, nebo časy (začátek, polovina, teď). */
  x_axis?: "none" | "time";
  /** Předpověď za „teď“ čárkovaně (návrh 31, bod 8): entita počasí nebo senzor s předpovědí v atributech. */
  forecast?: string;
  forecast_attribute?: string;
  /** Kolik hodin předpovědi ukázat (výchozí 6). */
  future?: number;
}

/** Ikony podle druhu senzoru (HA je posílá jen u některých entit). */
export const DC_ICONS: Record<string, [string, string?]> = {
  temperature: ["mdi:thermometer"],
  humidity: ["mdi:water-percent"],
  power: ["mdi:flash"],
  energy: ["mdi:lightning-bolt"],
  carbon_dioxide: ["mdi:molecule-co2"],
  carbon_monoxide: ["mdi:molecule-co"],
  illuminance: ["mdi:brightness-5"],
  pressure: ["mdi:gauge"],
  battery: ["mdi:battery"],
  voltage: ["mdi:sine-wave"],
  motion: ["mdi:motion-sensor", "mdi:motion-sensor-off"],
  occupancy: ["mdi:home-account", "mdi:home-outline"],
  presence: ["mdi:home-account", "mdi:home-outline"],
  door: ["mdi:door-open", "mdi:door-closed"],
  garage_door: ["mdi:garage-open", "mdi:garage"],
  window: ["mdi:window-open", "mdi:window-closed"],
  opening: ["mdi:square-outline", "mdi:square"],
  moisture: ["mdi:water-alert", "mdi:water-off"],
  smoke: ["mdi:smoke-detector-alert", "mdi:smoke-detector"],
};

export interface SensorCardConfig extends ModeCardConfig {
  decimals?: number;
  unit?: string;
  /** Další senzory (až 3, celkem 4). */
  entities?: (string | SensorItem)[];
  /** Více senzorů: čáry v jednom grafu, vedle sebe, pod sebou. */
  multi?: "graph" | "row" | "column" | "grid";
  thresholds?: Threshold[];
  /** Stupnice s ideální zónou pod hodnotou (návrh 37, z Bazénu): true = podle veličiny, objekt = vlastní rozsah. */
  range?: boolean | RangeOverride;
  /** Co prahy obarví (výchozí hodnota, ikona a graf). */
  threshold_targets?: { value?: boolean; icon?: boolean; graph?: boolean };
  graph?: GraphConfig;
  texts?: ModeCardConfig["texts"] & { value?: boolean; trend?: boolean; changed?: boolean };
}

export const SENSOR_TEXT_SPECS: TextSpec[] = [
  { id: "name", label: "editor.text_name", selector: ".title, .mname", sizeToken: "font-size-title", weightToken: "font-weight-title" },
  { id: "state", label: "editor.text_state", selector: ".status .state, .status .sub", sizeToken: "font-size-status", weightToken: "font-weight-label" },
  { id: "value", label: "sensor.text_value", selector: ".sv", sizeToken: "font-size-value", weightToken: "font-weight-number" },
  { id: "unit", label: "sensor.text_unit", selector: ".su", sizeToken: "font-size-unit", weightToken: "font-weight-label" },
  { id: "trend", label: "sensor.text_trend", selector: ".trend", sizeToken: "font-size-small", weightToken: "font-weight-label" },
];

/** Další senzory z konfigurace (nejvýš 3). */
export function sensorExtras(c: Pick<SensorCardConfig, "entities"> | undefined): SensorItem[] {
  return (Array.isArray(c?.entities) ? c!.entities : [])
    .map((x) => (typeof x === "string" ? { entity: x } : x))
    .filter((x): x is SensorItem => !!x && typeof x === "object" && typeof x.entity === "string" && x.entity !== "")
    .slice(0, 3);
}

const isBinary = (id: string | undefined) => !!id && id.startsWith("binary_sensor.");

export class ViSensorCard extends ViModeCard {
  /** Historie jednotlivých entit (načtená za období grafu). */
  private hist = new Map<string, Point[]>();
  private histAt = 0;
  private histKey = "";
  private histSeq = 0;

  static getConfigElement(): HTMLElement {
    return document.createElement(SENSOR_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const temp = ids.find((id) => id.startsWith("sensor.") && hass?.states?.[id]?.attributes?.device_class === "temperature");
    return { entity: temp ?? ids.find((id) => id.startsWith("sensor.")) ?? "" };
  }

  setConfig(config: SensorCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as SensorCardConfig;
    // Senzor nemá kruhový ovladač, posuvník ani přepínač.
    super.setConfig({ ...c, dial_entity: undefined, slider_entity: undefined, elements: { ...(c.elements ?? {}), power_button: false } } as SensorCardConfig);
  }

  private get sc(): SensorCardConfig {
    return (this.config ?? {}) as SensorCardConfig;
  }

  /** Štítky baterie a problémů zařízení (návrh 40, bod 8). */
  protected deviceChipsOn(): boolean {
    return true;
  }

  getCardSize(): number {
    return this.sc.layout === "compact" ? 1 : 3;
  }

  getGridOptions() {
    const c = this.sc;
    // Auto podle čitelnosti: název, hodnota, malý graf, počet senzorů (24. 11. 2026).
    const n = 1 + sensorExtras(c).length;
    const multi = n > 1 && c.multi !== "graph";
    const cellPx = 130;
    const cells = multi ? (c.multi === "column" ? cellPx * 2 : c.multi === "grid" ? 2 * cellPx : n * cellPx) : 0;
    const name = this.cardTitle();
    const v = this.valueParts(c.entity, c.decimals, c.unit);
    let need: number;
    if (c.layout === "minimal") need = Math.max(110, textPx(name, 14), textPx(`${v.value} ${v.unit}`, 26)) + 36;
    else if (c.layout === "graph") need = multi ? cells : 200;
    else if (c.layout === "compact") need = 52 + textPx(name, 16) + textPx(`${v.value} ${v.unit}`, 19) + (this.graphShown() ? 70 : 0) + 70;
    else need = Math.max(280, 60 + textPx(name, 20) + textPx(`${v.value} ${v.unit}`, 34) + 70, cells + 36);
    const min = c.layout === "graph" ? "quarter" : "third";
    return withWidth(c.width, { columns: autoColumns(need, min), min_columns: WIDTH_COLUMNS[min], rows: "auto" }, min);
  }

  protected textSpecs(): TextSpec[] {
    return SENSOR_TEXT_SPECS;
  }

  protected watchedEntities() {
    return [...super.watchedEntities(), ...sensorExtras(this.sc).map((x) => x.entity)];
  }

  private fc = new ForecastLoader(() => this.requestUpdate());
  /** Hodnota při přejetí po grafu (sdílený díl parts/graph-cursor.ts). */
  private gcur = new GraphCursor(() => this.requestUpdate());

  /** Předpověď v ms (jen u čárového grafu jedné entity s nastavenou předpovědí). */
  private futureMs(): number {
    const g = this.sc.graph;
    if (!g?.forecast || this.sc.multi === "graph" || g.kind === "bars") return 0;
    const f = Number(g.future);
    return ([3, 6, 12, 24].includes(f) ? f : 6) * 3600_000;
  }

  private hours(): number {
    const h = Number(this.sc.graph?.hours);
    return [1, 6, 24, 168].includes(h) ? h : 24;
  }

  private graphShown(): boolean {
    if (this.sc.layout === "graph") return true;
    return this.sc.graph?.show !== false && this.sc.elements?.graph !== false;
  }

  /** Je potřeba historie (graf, trend, nebo statistiky v Dalších hodnotách)? */
  private needsHistory(): boolean {
    const c = this.sc;
    return this.graphShown() || c.texts?.trend !== false || (Array.isArray(c.values) && c.values.some((v) => v?.attribute?.startsWith("stat_")));
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!changed.has("hass") && !changed.has("config")) return;
    if (!this.hass || !this.needsHistory()) return;
    const ids = [this.sc.entity, ...sensorExtras(this.sc).map((x) => x.entity)].filter((x): x is string => !!x);
    const key = `${ids.join(",")}|${this.hours()}`;
    // Historie se načte znovu po změně entit nebo období, jinak nejvýš jednou za 5 minut.
    if (key === this.histKey && Date.now() - this.histAt < 5 * 60_000) return;
    this.histKey = key;
    this.histAt = Date.now();
    const seq = ++this.histSeq;   // jen poslední dotaz smí zapsat (i při návratu ke stejnému klíči)
    const hours = this.hours();
    void Promise.all(ids.map(async (id) => [id, await loadHistory(this.hass, id, hours)] as const)).then((res) => {
      // Mezitím se změnily entity nebo období: pozdní odpověď nepoužít.
      if (key !== this.histKey || seq !== this.histSeq) return;
      for (const [id, pts] of res) this.hist.set(id, pts);
      this.requestUpdate();
    }, () => {
      // Chyba: zkusit znovu za minutu, ne při každé změně stavu.
      if (key === this.histKey && seq === this.histSeq) this.histAt = Date.now() - 4 * 60_000;
    });
  }

  private pointsOf(id: string | undefined): Point[] {
    if (!id) return [];
    return withCurrent(this.hist.get(id) ?? lastHistory(id, this.hours()), this.hass?.states?.[id]?.state, this.hours());
  }

  protected valueStats(entity: string) {
    return statsOf(this.pointsOf(entity));
  }

  private unitOf(st: HassEntity | undefined, own?: string): string {
    return own ?? (typeof st?.attributes?.unit_of_measurement === "string" ? (st.attributes.unit_of_measurement as string) : "");
  }

  /** Hodnota a jednotka (čísla podle jazyka a desetinných míst; text stavu jinak). */
  private valueParts(id: string | undefined, decimals?: number, unit?: string): { value: string; unit: string; num?: number } {
    const st = id ? this.hass?.states?.[id] : undefined;
    if (!st || st.state === "unavailable" || st.state === "unknown") return { value: "—", unit: "" };
    const n = Number(st.state);
    if (st.state.trim() !== "" && Number.isFinite(n)) {
      const lang = this.hass?.locale?.language ?? this.hass?.language;
      const text = decimals === undefined ? noNegZero(n).toLocaleString(lang) : fmtDecimals(n, lang, decimals);
      return { value: text, unit: this.unitOf(st, unit), num: n };
    }
    return { value: entityStateText(st, this.hass), unit: "" };
  }

  /** Trend: šipka a změna za období. */
  private trendText(id: string | undefined, decimals?: number, unit?: string): string {
    const s = statsOf(this.pointsOf(id));
    if (!s || (this.hist.get(id ?? "") === undefined && !lastHistory(id ?? "", this.hours()).length)) return "";
    const d = s.last - s.first;
    const lang = this.hass?.locale?.language ?? this.hass?.language;
    const abs = Math.abs(d).toLocaleString(lang, { maximumFractionDigits: decimals ?? 1 });
    const arrow = Math.abs(d) < 1e-9 ? "→" : d > 0 ? "↑" : "↓";
    const h = this.hours();
    const span = h >= 168 ? this.t("sensor.period_7d") : this.t("sensor.period_h", { h: String(h) });
    return `${arrow} ${abs}${unit ? ` ${unit}` : ""} ${span}`;
  }

  protected stateText(s: EntityStatus): string {
    const id = this.sc.entity;
    const st = id ? this.hass?.states?.[id] : undefined;
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const text = entityStateText(st, this.hass);
    // Bez překladu HA (starší verze, ukázka): zapnuto / vypnuto z překladů Vi.
    return !text || text === "on" || text === "off" ? super.stateText(s) : text;
  }

  /** Graf hlavní entity (a dalších senzorů v režimu „čáry v jednom grafu“). */
  private renderGraphPart(compact = false): TemplateResult | typeof nothing {
    const c = this.sc;
    if (!this.graphShown() || !c.entity) return nothing;
    const label = this.t("sensor.graph_label", { name: this.cardTitle() });
    if (isBinary(c.entity))
      return html`<div class="gwrap timeline-wrap ${compact ? "spark" : ""}">${renderTimeline({ points: this.pointsOf(c.entity), hours: this.hours(), label })}</div>`;
    const th = cleanThresholds(c.thresholds);
    const extras = c.multi === "graph" ? sensorExtras(c) : [];
    const gc = this.tokenValue("graph-color");
    const g = c.graph ?? {};
    // Sdílený díl parts/mini-graph.ts (hladká čára, předpověď z návrhu 31 čárkovaně za „teď“, osy, výška).
    const look = compact ? { ...g, kind: "line" as const, y_axis: "none" as const, x_axis: "none" as const, forecast: undefined, height: undefined } : g;
    const fut = !compact && this.futureMs() > 0;
    const unit = this.valueParts(c.entity, c.decimals, c.unit).unit;
    const lang = this.hass?.locale?.language ?? this.hass?.language;
    return renderGraphBox({
      cls: `gwrap ${compact ? "spark" : g.place === "inside" ? "inside" : "bottom"}`,
      id: `g${this.histKey.length}`,
      label,
      look,
      hours: this.hours(),
      lines: [
        { points: this.pointsOf(c.entity), color: gc && gc !== "auto" && !(th.length && c.threshold_targets?.graph !== false) ? gc : undefined },
        ...extras.map((x, i) => ({ points: this.pointsOf(x.entity), color: x.color ?? SERIES_COLORS[i % SERIES_COLORS.length] })),
      ],
      forecast: fut ? this.fc.points(this.hass, g.forecast, g.forecast_attribute, String(this.stateOf(this.sc.entity)?.attributes?.unit_of_measurement ?? "")) : undefined,
      thresholds: c.threshold_targets?.graph === false ? undefined : th,
      fmt: (v, lo, hi) => `${v.toLocaleString(lang, { maximumFractionDigits: Math.abs(hi - lo) < 10 ? 1 : 0 })}${unit ? ` ${unit}` : ""}`,
      axis: compact ? undefined : { lang, nowText: this.t("sensor.now") },
      cursor: compact
        ? undefined
        : {
            c: this.gcur,
            names: [entityName(this.stateOf(c.entity), c.entity), ...extras.map((x) => x.name || entityName(this.stateOf(x.entity), x.entity))],
            fmt: (v) => `${v.toLocaleString(lang, { maximumFractionDigits: c.decimals ?? 1 })}${unit ? ` ${unit}` : ""}`,
            lang,
          },
    });
  }

  /** Popisky čar (více senzorů v jednom grafu). */
  private renderLegend(): TemplateResult | typeof nothing {
    const c = this.sc;
    const extras = sensorExtras(c);
    if (c.multi !== "graph" || !extras.length) return nothing;
    const items = [{ entity: c.entity!, name: c.name, decimals: c.decimals, unit: c.unit, color: "var(--vi-color-accent-2, #ff4fa3)" }, ...extras.map((x, i) => ({ ...x, color: x.color ?? SERIES_COLORS[i % SERIES_COLORS.length] }))];
    return html`<div class="legend" part="legend">
      ${items.map((x) => {
        const v = this.valueParts(x.entity, x.decimals, x.unit);
        return html`<span class="lg"><i style=${`background: ${x.color}`}></i>${x.name || entityName(this.hass?.states?.[x.entity], x.entity)} <b>${v.value}${v.unit ? ` ${v.unit}` : ""}</b></span>`;
      })}
    </div>`;
  }

  /** Buňky více senzorů (vedle sebe / pod sebou): název, hodnota a malý graf. */
  /** Pás stupnice pod hodnotou (jen pás, hodnota je nad ním). */
  private renderRange(id: string | undefined, o: boolean | RangeOverride | undefined, num: number | undefined, text: string): TemplateResult | typeof nothing {
    if (!o || !id) return nothing;
    const spec = rangeSpecFor(id, this.hass?.states?.[id]?.attributes, o);
    return spec ? html`<div class="srange">${renderRangeBar({ name: "", value: num, text, spec, bare: true })}</div>` : nothing;
  }

  private renderCells(): TemplateResult | typeof nothing {
    const c = this.sc;
    const extras = sensorExtras(c);
    if (!extras.length || c.multi === "graph") return nothing;
    const all: SensorItem[] = [{ entity: c.entity!, decimals: c.decimals, unit: c.unit, name: undefined, range: c.range }, ...extras];
    return html`<div class="cells ${c.multi === "column" ? "column" : c.multi === "grid" ? "grid" : "row"} ${c.values_dividers ? "divs" : ""}" role="list">
      ${all.map((x, i) => {
        const st = this.hass?.states?.[x.entity];
        const v = this.valueParts(x.entity, x.decimals, x.unit);
        const p = press(() => this.moreInfoOf(x.entity), () => this.moreInfoOf(x.entity));
        const th = i === 0 ? this.thresholdNow() : undefined;
        return html`<button
          type="button"
          role="listitem"
          class="cell"
          style=${x.color ? `--_cc: ${x.color}` : ""}
          aria-label=${`${x.name || entityName(st, x.entity)}: ${v.value} ${v.unit}`}
          @pointerdown=${p.down}
          @pointermove=${p.move}
          @pointerup=${p.up}
          @pointercancel=${p.up}
          @click=${p.click}
          @contextmenu=${p.contextmenu}
        >
          <span class="cn">${x.name || entityName(st, x.entity)}</span>
          <span class="cv" style=${th?.color && c.threshold_targets?.value !== false ? `color: ${stateTextStr(th.color)}` : ""}><b class="sv">${v.value}</b>${v.unit ? html`<span class="su">${v.unit}</span>` : nothing}</span>
          ${isBinary(x.entity) ? nothing : this.renderRange(x.entity, x.range, v.num, `${v.value} ${v.unit}`)}
          ${this.graphShown() && !isBinary(x.entity)
            ? renderSpark({ cls: "cg", tag: "span", id: `c${i}`, points: this.pointsOf(x.entity), hours: this.hours(), kind: "line", smooth: this.sc.graph?.smooth, pph: this.sc.graph?.points_per_hour, color: x.color ?? (i === 0 ? undefined : SERIES_COLORS[(i - 1) % SERIES_COLORS.length]), label: x.name || entityName(st, x.entity), cursor: { c: this.sparkCursor, fmt: sparkValue(this.hass, x.entity), lang: this.hass?.language, small: true } })
            : nothing}
        </button>`;
      })}
    </div>`;
  }

  /** Ikona podle druhu senzoru (u binárního i podle stavu). */
  private dcIcon(st: HassEntity | undefined, off: boolean): string {
    const dc = typeof st?.attributes?.device_class === "string" ? (st.attributes.device_class as string) : "";
    const pair = DC_ICONS[dc];
    return pair ? (off && pair[1] ? pair[1] : pair[0]) : "";
  }

  private thresholdNow(): Threshold | undefined {
    const c = this.sc;
    const list = cleanThresholds(c.thresholds);
    if (!list.length || !c.entity) return undefined;
    const st = this.hass?.states?.[c.entity];
    if (!st) return undefined;
    const n = Number(st.state);
    return thresholdFor(list, st.state.trim() !== "" && Number.isFinite(n) ? n : st.state);
  }

  protected cardStyle(): string {
    const th = this.thresholdNow();
    return th?.color && this.sc.threshold_targets?.icon !== false ? stateColorVars(th.color) : "";
  }

  protected renderCard(): TemplateResult {
    const c = this.sc;
    const status = this.mainStatus();
    if (status === "none") return this.renderMessage(this.t("card.no_entity"));
    const unavailable = status === "unavailable" || status === "missing";
    // Jen graf (24. 11. 2026): bez ikony, názvu a hodnot, graf přes celou kartu.
    if (c.layout === "graph") {
      const extrasG = sensorExtras(c);
      const gp0 = press(this.gestures("graph", c.entity, this.cardTitle(), () => this.openMoreInfo()).tap, this.gestures("graph", c.entity, this.cardTitle()).hold);
      return html`<div class="card sensor gonly ${unavailable ? "unavailable" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
        ${extrasG.length && c.multi !== "graph"
          ? this.renderCells()
          : html`<div class="gtap" role="button" tabindex="0" aria-label=${this.cardTitle()} @keydown=${gp0.keydown} @pointerdown=${gp0.down} @pointermove=${gp0.move} @pointerup=${gp0.up} @pointercancel=${gp0.up} @click=${gp0.click} @contextmenu=${gp0.contextmenu}>${this.renderGraphPart(false)}</div>`}
      </div>`;
    }
    const st = this.stateOf(c.entity);
    const binary = isBinary(c.entity);
    const on = binary ? status === "on" : !unavailable;
    const title = this.cardTitle();
    const icon =
      (status === "off" && c.icon_off) ||
      c.icon ||
      (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") ||
      this.dcIcon(st, status === "off") ||
      (binary ? (status === "off" ? "mdi:checkbox-blank-circle-outline" : "mdi:checkbox-marked-circle") : "mdi:gauge");
    const info = () => this.openMoreInfo();
    const iconG = this.gestures("icon", c.entity, title, info);
    const nameG = this.gestures("name", c.entity, title, info);
    const valueG = this.gestures("value", c.entity, title, info);
    const graphG = this.gestures("graph", c.entity, title, info);
    const th = this.thresholdNow();
    const v = this.valueParts(c.entity, c.decimals, c.unit);
    const valueText = c.state_text && !unavailable ? c.state_text.replace(/\{state\}/g, v.value) : v.value;
    const showValue = c.texts?.value !== false && !binary;
    const changed = c.texts?.changed ?? binary;
    const ago = changed ? relTime(changedAt(st, this.hass), this.hass) : "";
    const dc = typeof st?.attributes?.device_class === "string" ? (st.attributes.device_class as string) : "";
    const dcName = dc ? this.hass?.localize?.(`component.${binary ? "binary_sensor" : "sensor"}.entity_component.${dc}.name`) ?? "" : "";
    const sub = c.subtitle ?? ((c.entity ? entityArea(this.hass, c.entity) : "") || dcName);
    const extras = sensorExtras(c);
    const multiCells = extras.length > 0 && c.multi !== "graph";
    // Stavový řádek: binární senzor stav slovy, jinak podtitul; volitelně kdy se změnil.
    const statusParts = [binary || unavailable ? this.stateText(status) : this.textShown("subtitle") ? sub : "", ago].filter(Boolean);
    const thAnim = th?.animation && th.animation !== "static" ? ruleStyle({ animation: th.animation, speed: th.speed, color: th.color }) : undefined;
    const compact = c.layout === "compact";
    const minimal = c.layout === "minimal";
    const tile = this.tokenValue("icon-visible") === "off"
      ? nothing
      : renderTile(
          {
            icon,
            tileOn: on,
            iconOn: on,
            // Při nule ikona svítí, ale nehýbe se (koment O256).
            tileAnimation: !binary && stillAtZero(v.num, c.decimals, v.unit) ? "none" : undefined,
            tileRanim: this.iconRanim() ?? thAnim,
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
    const gp = press(graphG.tap, graphG.hold);
    const valueTpl = showValue
      ? html`<div
          class="sval"
          role="button"
          tabindex="0"
          aria-label=${`${title}: ${valueText} ${v.unit}`}
          @pointerdown=${vp.down}
          @pointermove=${vp.move}
          @pointerup=${vp.up}
          @pointercancel=${vp.up}
          @click=${vp.click}
          @contextmenu=${vp.contextmenu}
          @keydown=${vp.keydown}
        >
          <span class="vline" style=${th?.color && c.threshold_targets?.value !== false ? `color: ${stateTextStr(th.color)}` : ""}><b class="sv" part="value">${valueText}</b>${v.unit ? html`<span class="su" part="unit">${v.unit}</span>` : nothing}</span>
          ${c.texts?.trend !== false && !compact && !minimal && !multiCells ? html`<span class="trend" part="trend">${this.trendText(c.entity, c.decimals, v.unit)}</span>` : nothing}
        </div>`
      : nothing;
    const titles = html`<div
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
      ${statusParts.length && !minimal
        ? html`<div class="status" part="status"><span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${statusParts.join(" · ")}</span></span></div>`
        : nothing}
    </div>`;
    const graphTpl = html`<div class="gtap" role=${graphG.tap || graphG.hold ? "button" : nothing} tabindex=${graphG.tap || graphG.hold ? 0 : nothing} aria-label=${graphG.tap || graphG.hold ? this.cardTitle() : nothing} @keydown=${graphG.tap || graphG.hold ? gp.keydown : nothing} @pointerdown=${gp.down} @pointermove=${gp.move} @pointerup=${gp.up} @pointercancel=${gp.up} @click=${gp.click} @contextmenu=${gp.contextmenu}>${this.renderGraphPart(compact)}</div>`;
    const order = partOrder(c.order, ["graph" as never, "values", ...cardBlocks(c.blocks).map(blockPart)]).filter((p) => (p as string) === "graph" || p === "values" || p.startsWith("block:"));
    return html`<div
      class="card sensor ${on ? "on" : "off"} ${unavailable ? "unavailable" : ""} ${compact ? "compact" : ""} ${minimal ? "min" : ""} ${multiCells ? "multi" : ""}"
      part="card"
      style=${this.cardStyle() + this.selBgStyle()}
    >
      ${this.statusAt("top", minimal)}
      ${minimal
        ? html`<div class="mincol">${tile}${valueTpl}${titles}</div>`
        : html`<div class="head shead ${this.tokenValue("icon-visible") === "off" ? "noicon" : ""}" part="head">
            <div class="info">${tile}${titles}</div>
            ${multiCells ? nothing : compact ? html`${valueTpl}${graphTpl}` : valueTpl}
          </div>`}
      ${multiCells && !minimal ? this.renderCells() : nothing}
      ${!multiCells && !minimal && !compact && showValue ? this.renderRange(c.entity, c.range, v.num, `${valueText} ${v.unit}`) : nothing}
      ${compact || minimal || multiCells
        ? nothing
        : order.map((p) => ((p as string) === "graph" ? html`${graphTpl}${this.renderLegend()}` : p === "values" ? this.extraPart("values") : this.blockRows(p)))}
      ${multiCells && !compact && !minimal ? html`${this.extraPart("values")}${this.blockRows()}` : nothing}
      ${this.blockError()}
      ${status === "missing" ? html`<div class="err" part="error" role="alert">${this.t("card.missing", { entity: c.entity ?? "" })}</div>` : nothing}
    </div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    graphStyles,
    rangeStyles,
    css`
      .srange {
        min-width: 0;
      }
      .card > .srange {
        margin-top: ${tv("space-gap-small")};
      }
      .cell .srange {
        width: 100%;
      }
      .shead {
        align-items: flex-start;
      }
      .sval {
        flex: none;
        display: grid;
        justify-items: end;
        text-align: right;
        cursor: pointer;
        border-radius: ${tv("radius-row")};
      }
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
      .su {
        font-size: ${tv("font-size-unit")};
        color: ${tv("color-text-muted")};
        font-weight: ${tv("font-weight-label")};
      }
      .trend {
        margin-top: ${tv("space-status-top")};
        font-size: ${tv("font-size-small")};
        color: ${stateText("color-accent-3")};
      }
      .gtap {
        cursor: pointer;
      }
      .gwrap {
        display: flex;
        flex-direction: column;
        height: ${tv("graph-height")};
        margin-top: ${tv("space-gap")};
      }
      .gwrap.bottom .ylab {
        left: ${tv("space-card")};
      }
      .gwrap.bottom .xaxis {
        padding-left: ${tv("space-card")};
        padding-right: ${tv("space-card")};
      }
      /* Graf dole až k okrajům karty (graf může jít k okrajům). */
      .gwrap.bottom {
        margin: ${tv("space-gap")} calc(-1 * ${tv("space-card")}) calc(-1 * (${tv("space-card")} + ${tv("space-card-extra")}));
      }
      /* Když pod grafem ještě něco je (popisky čar, další hodnoty), nesahá až ke spodnímu okraji. */
      .gtap:not(:last-child) .gwrap.bottom {
        margin-bottom: ${tv("space-gap-small")};
      }
      .gwrap.spark {
        flex: none;
        width: calc(${tv("size-touch")} * 1.6);
        height: ${tv("size-touch")};
        margin: 0;
      }
      .gwrap.timeline-wrap {
        height: auto;
        margin: ${tv("space-gap")} 0 0;
      }
      .gwrap.timeline-wrap.spark {
        margin: 0;
        align-self: center;
      }
      .timeline {
        display: block;
        width: 100%;
        height: ${tv("size-dot")};
        min-height: 10px;
        border-radius: ${tv("radius-row")};
        overflow: hidden;
      }
      .tl-off {
        fill: ${tv("color-panel")};
      }
      .tl-on {
        fill: var(--_state);
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")} ${tv("space-row")};
        margin-top: ${tv("space-gap-small")};
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .lg {
        display: inline-flex;
        align-items: center;
        gap: ${tv("space-panel-gap")};
      }
      .lg i {
        width: ${tv("size-dot")};
        height: ${tv("size-dot")};
        border-radius: 50%;
      }
      .lg b {
        color: ${tv("color-text")};
      }
      .cells {
        display: grid;
        gap: ${tv("space-panel-gap")};
        margin-top: ${tv("space-gap")};
        padding: ${tv("space-panel")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      /* Svislé čáry rovně mezi buňkami (buňka má zaoblení, proto ne okraj buňky). */
      .cells.row.divs .cell {
        position: relative;
      }
      .cells.row.divs .cell + .cell::before {
        content: "";
        position: absolute;
        left: calc(${tv("space-panel-gap")} / -2);
        top: 15%;
        bottom: 15%;
        border-left: 1px solid ${tv("color-border")};
      }
      .cells.row {
        grid-template-columns: repeat(auto-fit, minmax(calc(${tv("size-touch")} * 2), 1fr));
      }
      .cell {
        display: grid;
        gap: ${tv("space-panel-gap")};
        min-height: ${tv("size-touch")};
        padding: ${tv("space-panel")} ${tv("space-preset-x")};
        border: 0;
        border-radius: ${tv("radius-preset")};
        background: transparent;
        color: ${tv("color-text")};
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .cells.column .cell {
        grid-template-columns: minmax(0, 1fr) auto calc(${tv("size-touch")} * 1.6);
        align-items: center;
      }
      .cn {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .cv {
        display: inline-flex;
        align-items: baseline;
        gap: ${tv("space-panel-gap")};
      }
      .cv .sv {
        font-size: calc(${tv("font-size-value")} * 0.5);
      }
      .cells.grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .cg {
        display: block;
        height: calc(${tv("size-touch")} * 0.9);
      }
      .cg .gline {
        stroke-width: 2;
      }
      /* Zjednodušená podoba: jeden řádek, hodnota a malý graf vpravo. */
      .card.sensor.compact .shead {
        align-items: center;
        gap: ${tv("space-row")};
      }
      .card.sensor.compact .sv {
        font-size: calc(${tv("font-size-value")} * 0.55);
      }
      /* Jen graf: bez okrajů, graf přes celou kartu; u více senzorů jen jejich grafy. */
      .card.sensor.gonly {
        padding: 0;
      }
      .gonly .gwrap {
        margin: 0;
      }
      .gonly .gwrap.timeline-wrap {
        margin: ${tv("space-card")};
      }
      .gonly .cells {
        margin: 0;
        padding: ${tv("space-panel")};
        background: none;
        border-radius: 0;
      }
      .gonly .cn,
      .gonly .cv {
        display: none;
      }
      .gonly .cell {
        padding: 0;
      }
      .gonly .cg {
        height: calc(${tv("graph-height")} * 0.7);
      }
      /* Minimalistická: dlaždice, velká hodnota a název pod sebou. */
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
      }
      /* Úzká karta (návrh 22, bod 6b): menší hodnota, ať zůstane na řádku s názvem (jako Graf). */
      @container (max-width: 300px) {
        .card.sensor:not(.compact):not(.min) .sv {
          font-size: calc(${tv("font-size-value")} * 0.72);
        }
      }
    `,
  ];
}
