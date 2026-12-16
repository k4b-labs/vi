// Karta Termostat (vi-thermostat-card, 24. 11. 2026, průzkum docs/vyzkum/termostat.md, návrh
// https://claude.ai/artifact/AWGtZp46PK7MM5DEo1z7ba): climate a water_heater. Kruhový ovladač karty
// Režim (všechny styly) nastavuje cílovou teplotu; uprostřed cíl a „nyní 21,4 °C“, na oblouku značka
// aktuální teploty a volitelně druhý (vnitřní) oblouk s vlastní hodnotou a vzhledem. Pod ovladačem
// tlačítka − / +, předvolby termostatu (doma, eco…), řada režimů, Další hodnoty a volitelně graf.
// Barva stavu podle činnosti (topí = teplá, chladí = studená). Podoby: normální, zjednodušená
// (jeden řádek − 23 °C +) a minimalistická (dlaždice s teplotou a ±).
import { graphHours, graphStyles, renderGraphBox, type GraphLook } from "../parts/mini-graph";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { GraphCursor } from "../parts/graph-cursor";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import { HistoryLoader } from "../core/history";
import { readValue } from "../core/value-source";
import type { DialOptions } from "../parts/dial";
import { renderStepper } from "../parts/stepper";
import { renderModes } from "../parts/modes";
import { renderPowerSwitch } from "../parts/switch";
import { switchLook } from "../tokens/control-looks";
import { renderPresets } from "../parts/presets";
import { renderSlider, temperatureGradient } from "../parts/slider";
import { closeFloat, floatSupported, renderFloat, toggleFloat } from "../parts/floating";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { ForecastLoader } from "../core/forecast";
import { relTime, type ValueItem } from "../core/value-items";
import { deviceSiblings, type DeviceChipsConfig } from "../parts/device-info";
import { renderTile } from "../parts/header";
import { press } from "../parts/press";
import { renderConfirm } from "../parts/confirm";
import { cssVar, TOKEN_DEFAULTS, tv } from "../tokens/tokens";
import { openWindows, windowChip, windowIds } from "../parts/window-sensor";
import type { StatusChip } from "../parts/status-chips";

export const THERMOSTAT_CARD_TYPE = "vi-thermostat-card";
export const THERMOSTAT_CARD_EDITOR = "vi-thermostat-card-editor";
export const THERMOSTAT_DOMAINS = ["climate", "water_heater"];

export interface ThermostatCardConfig extends ModeCardConfig {
  /** Barva dráhy posuvníku (návrh 37, z Bazénu): value = studená → teplá; výchozí akcent. */
  slider_color?: "accent" | "value";
  /** Vlastní čidlo aktuální teploty (místo current_temperature termostatu). */
  temperature_entity?: string;
  /** Značka aktuální teploty na oblouku (výchozí ano). */
  marker?: boolean;
  /** Druhý oblouk: nic, aktuální teplota, nebo jiná entita (s rozsahem). */
  second?: "none" | "current" | "entity";
  second_entity?: string;
  second_min?: number;
  second_max?: number;
  /** Režimy: zobrazit (výchozí ano) a které (jinak všechny, které termostat umí). */
  modes?: {
    show?: boolean;
    /** Režimy jako tlačítka, v plovoucí nabídce, nebo automaticky (nabídka od 5 režimů; návrh 32, bod 1). */
    display?: "buttons" | "menu" | "auto";
    /** Animace podle stavu u každého režimu (návrh 32, bod 2). */
    rules?: Record<string, AnimRule[]>;
    list?: string[]; fan?: boolean; swing?: boolean; fan_list?: string[]; swing_list?: string[]; names?: Record<string, string>; fan_names?: Record<string, string>; swing_names?: Record<string, string> };
  /** Volby grafu jako u Senzoru (návrh 13, bod 7): plynulá čára, od nuly, min / max, výška, osa Y. */
  /** Graf teploty (sdílený díl parts/mini-graph.ts). */
  graph?: GraphLook;
  texts?: ModeCardConfig["texts"] & { current?: boolean; last_active?: boolean };
  /** Zjednodušená podoba: svislý posuvník teploty místo − / + (návrh 32, bod 4). */
  compact_slider?: boolean;
  /** Rozvrh (návrh 34, bod 10): schedule.* nebo switch.schedule_* (Scheduler); řádek s další změnou a přepínačem. */
  schedule?: string;
  /** Čidla oken (návrh 35, bod 1): štítek „Okno otevřené“ a stav „Topí · okno otevřené“. */
  window_entities?: string[] | string;
  /** Najít vlhkost, venkovní teplotu a baterii u zařízení termostatu (návrh 45 bod 4; jen nově přidané karty). */
  auto_find?: boolean;
  humidity_entity?: string;
  outdoor_entity?: string;
}

export const MODE_ICONS: Record<string, string> = {
  heat: "mdi:fire",
  cool: "mdi:snowflake",
  heat_cool: "mdi:sun-snowflake-variant",
  auto: "mdi:thermostat-auto",
  dry: "mdi:water-percent",
  fan_only: "mdi:fan",
  off: "mdi:power",
};

/** Název režimu bez podtržítek: „auto_low“ → „Auto nízký“ (slova z překladů Vi, jinak jak jsou). */
export function humanMode(m: string, tOr: (key: string, fallback: string) => string): string {
  const words = String(m)
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => tOr(`thermo.w_${w.toLowerCase()}`, w));
  const text = words.join(" ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Vlhkost a venkovní teplota stejného zařízení. */
export function thermoFind(hass: HomeAssistant | undefined, entity: string | undefined): { humidity?: string; outdoor?: string } {
  const sensors = deviceSiblings(hass, entity).filter((id) => id.startsWith("sensor."));
  const dc = (id: string) => hass?.states?.[id]?.attributes?.device_class;
  return {
    humidity: sensors.find((id) => dc(id) === "humidity"),
    outdoor: sensors.find((id) => dc(id) === "temperature" && /outdoor|outside|exterior|venk/i.test(`${hass?.entities?.[id]?.translation_key ?? ""} ${id}`)),
  };
}

/** Vybraná tlačítka v pořadí uživatele (editor: přetažení ⠿); prázdné = všechna v pořadí zařízení. */
export function pickOrder(all: string[], list: string[] | undefined): string[] {
  return Array.isArray(list) && list.length ? list.filter((m) => all.includes(m)) : all;
}

export class ViThermostatCard extends ViModeCard {
  private history = new HistoryLoader(() => this.requestUpdate());
  private actHistory = new HistoryLoader(() => this.requestUpdate());
  private fc = new ForecastLoader(() => this.requestUpdate());
  /** Hodnota při přejetí po grafu (sdílený díl parts/graph-cursor.ts). */
  private gcur = new GraphCursor(() => this.requestUpdate());
  private vPreview?: number;

  static getConfigElement(): HTMLElement {
    return document.createElement(THERMOSTAT_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => id.startsWith("climate.")) ?? ids.find((id) => id.startsWith("water_heater.")) ?? "", auto_find: true };
  }

  setConfig(config: ThermostatCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as ThermostatCardConfig;
    // Ovladač nastavuje cílovou teplotu termostatu; posuvník karta nemá.
    super.setConfig({ ...c, dial_entity: c.entity, dial_attribute: "temperature", slider_entity: undefined } as ThermostatCardConfig);
  }

  /** Překlad, nebo náhradní text, když klíč chybí. */
  private tOr(key: string, fallback: string): string {
    const v = this.t(key);
    return v === key ? fallback : v;
  }

  private get tc(): ThermostatCardConfig {
    return (this.config ?? {}) as ThermostatCardConfig;
  }

  getCardSize(): number {
    return this.tc.layout === "compact" || this.tc.layout === "minimal" ? 1 : 5;
  }

  getGridOptions() {
    const c = this.tc;
    const name = this.cardTitle();
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(200, textPx(name, 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    if (c.layout === "compact") return withWidth(c.width, { columns: autoColumns(52 + textPx(name, 18) + 170 + 60, "half"), min_columns: 6, rows: "auto" }, "half");
    // Normální: ovladač a předvolby vedle sebe potřebují místo (Auto podle čitelnosti).
    return withWidth(c.width, { columns: autoColumns(360, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected watchedEntities() {
    return [...super.watchedEntities(), this.tc.temperature_entity, this.tc.second_entity, this.tc.schedule, this.tc.graph?.forecast, ...windowIds(this.tc), ...this.foundValues().map((v) => v.entity)];
  }

  /** Vlhkost a venkovní teplota: vybrané, jinak nalezené u zařízení. */
  private foundValues(): ValueItem[] {
    const c = this.tc;
    const found = c.auto_find ? thermoFind(this.hass, c.entity) : {};
    return [c.humidity_entity || found.humidity, c.outdoor_entity || found.outdoor].filter(Boolean).map((entity) => ({ entity }));
  }

  /** Nalezené hodnoty stojí před ručně přidanými; stejná entita se neopakuje. */
  protected rowValues(): ValueItem[] {
    const own = super.rowValues();
    return [...this.foundValues().filter((v) => !own.some((o) => o.entity === v.entity)), ...own];
  }

  /** Slabá baterie a problémy zařízení (u karet s hledáním nebo s vybranou baterií). */
  protected deviceChipsOn(): boolean {
    return this.tc.auto_find === true || !!(this.tc as DeviceChipsConfig).battery_entity;
  }

  /** Aktuální teplota: vlastní čidlo, jinak current_temperature termostatu. */
  private current(): number | undefined {
    const c = this.tc;
    if (c.temperature_entity) {
      const n = Number(this.hass?.states?.[c.temperature_entity]?.state);
      return Number.isFinite(n) ? n : undefined;
    }
    const a = this.stateOf(c.entity)?.attributes?.current_temperature;
    return typeof a === "number" ? a : typeof a === "string" && a !== "" && Number.isFinite(Number(a)) ? Number(a) : undefined;
  }

  private unit(): string {
    return readValue(this.hass, this.tc.entity, "temperature")?.unit ?? "°C";
  }

  private fmt(n: number | undefined): string {
    if (n === undefined) return "—";
    const lang = this.hass?.locale?.language ?? this.hass?.language;
    return `${n.toLocaleString(lang, { maximumFractionDigits: 1 })} ${this.unit()}`;
  }

  /** Činnost termostatu (topí, chladí, nečinný…) slovy. */
  private actionText(): string {
    const a = this.stateOf(this.tc.entity)?.attributes?.hvac_action;
    if (typeof a !== "string") return "";
    const ha = this.hass?.localize?.(`component.climate.entity_component._.state_attributes.hvac_action.state.${a}`);
    return ha || this.tOr(`thermo.action_${a}`, a);
  }

  private humanMode(m: string): string {
    return humanMode(m, (k, f) => this.tOr(k, f));
  }

  private modeText(m: string): string {
    const own = this.tc.modes?.names?.[m];
    if (own) return own;
    const ha = this.hass?.localize?.(`component.climate.entity_component._.state.${m}`);
    return ha || this.tOr(`thermo.mode_${m}`, this.humanMode(m));
  }

  /** Stav: činnost (nebo vypnuto) a aktuální teplota. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const st = this.stateOf(this.tc.entity);
    const what = st?.state === "off" ? this.t("card.off") : this.actionText() || this.modeText(st?.state ?? "");
    const own = this.tc.state_text;
    // Otevřené okno a k tomu topí / chladí (návrh 35, bod 1): „Topí · okno otevřené“.
    const a = st?.attributes?.hvac_action;
    const works = typeof a === "string" ? ["heating", "cooling", "preheating"].includes(a) : st?.state !== "off";
    const win = works && openWindows(this.hass, this.tc).length ? this.t("window.open_short") : "";
    const text = [what, win, this.current() !== undefined ? this.fmt(this.current()) : "", this.lastActiveText()].filter(Boolean).join(" · ");
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  /** Otevřené okno: oranžový štítek před nastavenými (návrh 35, bod 1). */
  /** Spotřební díly (návrh 40, bod 9). */
  protected wearOn(): boolean {
    return true;
  }

  /** Podoba Velký obrázek (návrh 40, bod 11). */
  protected pictureOn(): boolean {
    return true;
  }

  protected extraChips(): StatusChip[] {
    return [...super.extraChips(), ...windowChip((k, v) => this.t(k, v), this.hass, this.tc)];
  }

  /** „topil před 3 h“ (návrh 32, bod 3): konec posledního topení / chlazení z historie činnosti; jen když teď netopí. */
  private lastActiveText(): string {
    if (this.tc.texts?.last_active !== true) return "";
    const a = this.stateOf(this.tc.entity)?.attributes?.hvac_action;
    if (a === "heating" || a === "cooling" || a === "preheating") return "";
    const pts = this.actHistory.points(this.hass, this.tc.entity ?? "", 48, "hvac_action");
    for (let i = pts.length - 1; i >= 0; i--) {
      const s = pts[i].s;
      if (s === "heating" || s === "cooling" || s === "preheating") {
        const end = pts[i + 1]?.t ?? pts[i].t;
        const ago = relTime(new Date(end).toISOString(), this.hass);
        return ago ? this.t(s === "cooling" ? "thermo.last_cool" : "thermo.last_heat", { ago }) : "";
      }
    }
    return "";
  }

  /** Barva stavu podle činnosti: topí = teplá, chladí = studená (tokeny color-heat, color-cool). */
  protected cardStyle(): string {
    const a = this.stateOf(this.tc.entity)?.attributes?.hvac_action;
    const v = (n: "color-heat" | "color-cool" | "color-accent-1" | "color-accent-3") => `var(${cssVar(n)}, ${TOKEN_DEFAULTS[n]})`;
    const color = a === "heating" || a === "preheating" || a === "defrosting" ? v("color-heat") : a === "cooling" ? v("color-cool") : a === "drying" ? v("color-accent-3") : a === "fan" ? v("color-accent-1") : "";
    return color ? `--vi-state-color: ${color}` : "";
  }

  /** Předvolby termostatu (doma, eco, pryč…), když nejsou vlastní. */
  protected defaultPresets(): ActionItem[] {
    const list = this.stateOf(this.tc.entity)?.attributes?.preset_modes;
    if (!Array.isArray(list)) return [];
    return (list as string[])
      .filter((p) => p !== "none")
      .map((p) => ({ entity: this.tc.entity, action: "select_option", option: p, name: this.hass?.localize?.(`component.climate.entity_component._.state_attributes.preset_mode.state.${p}`) || this.tOr(`thermo.preset_${p}`, p) }) as ActionItem);
  }

  protected sectionDefaults(): CardSection[] {
    return ["dial", "presets", "modes", "fan", "schedule", "values", "graph"];
  }

  /** Rozsah od–do (topení i chlazení): oba cíle, když je termostat má. */
  protected dialPair(): [number, number] | undefined {
    const a = this.stateOf(this.tc.entity)?.attributes ?? {};
    const lo = a.target_temp_low;
    const hi = a.target_temp_high;
    if (typeof lo !== "number" || typeof hi !== "number") return undefined;
    return this.stateOf(this.tc.entity)?.state === "heat_cool" || typeof a.temperature !== "number" ? [lo, hi] : undefined;
  }

  protected async setPair(which: 0 | 1, value: number): Promise<void> {
    const p = this.dialPair();
    if (!p) return;
    const next: [number, number] = which === 0 ? [value, p[1]] : [p[0], value];
    await this.callService("climate", "set_temperature", { entity_id: this.tc.entity, target_temp_low: next[0], target_temp_high: next[1] });
  }

  /** Ovladač: popisek „nyní 21,4 °C“, značka aktuální teploty a druhý oblouk. */
  protected dialExtra(): Partial<DialOptions> {
    const c = this.tc;
    const cur = this.current();
    const out: Partial<DialOptions> = {};
    if (c.texts?.current !== false && cur !== undefined) out.caption = this.t("thermo.now", { value: this.fmt(cur) });
    if (c.marker !== false && cur !== undefined) out.marker = cur;
    const pair = this.dialPair();
    if (pair) out.range = pair;
    // Konce oblouku: rozsah teplot termostatu a ikony chladu a tepla.
    const n0 = readValue(this.hass, c.entity, "temperature");
    if (n0) {
      out.minLabel = c.dial_min_label ?? this.fmt(n0.min);
      out.maxLabel = c.dial_max_label ?? this.fmt(n0.max);
    }
    out.minIcon = "mdi:snowflake";
    out.maxIcon = "mdi:fire";
    if (c.second === "entity") Object.assign(out, super.dialExtra());
    else if (c.second === "current") {
      const n = readValue(this.hass, c.entity, "temperature");
      let value: number | undefined;
      let min = n?.min ?? 0;
      let max = n?.max ?? 100;
      if (c.second === "current") value = cur;
      else if (c.second_entity) {
        const s = Number(this.hass?.states?.[c.second_entity]?.state);
        value = Number.isFinite(s) ? s : undefined;
        min = c.second_min ?? 0;
        max = c.second_max ?? 100;
      }
      if (value !== undefined)
        out.second = {
          value,
          min,
          max,
          step: 0.1,
          look: this.innerLook(),
          scale: 1,
          stroke: this.innerStroke(),
          label: c.second === "current" ? this.t("thermo.now", { value: this.fmt(value) }) : String(value),
        };
    }
    return out;
  }

  private step(): number {
    return readValue(this.hass, this.tc.entity, "temperature")?.step ?? 0.5;
  }

  private nudge(dir: 1 | -1): void {
    const n = readValue(this.hass, this.tc.entity, "temperature");
    if (!n) return;
    const now = this.dialPreviewValue() ?? n.value;
    const v = Math.min(n.max, Math.max(n.min, Math.round((now + dir * this.step()) / this.step()) * this.step()));
    void this.setNumber(this.tc.entity, "dial", +v.toFixed(2));
  }

  private stepper(withValue: boolean): TemplateResult {
    const st = this.stateOf(this.tc.entity);
    const n = readValue(this.hass, this.tc.entity, "temperature");
    const off = !st || st.state === "off" || st.state === "unavailable";
    const val = this.dialPreviewValue() ?? n?.value;
    return renderStepper({
      onMinus: () => this.nudge(-1),
      onPlus: () => this.nudge(1),
      disabled: off,
      minusLabel: this.t("thermo.minus"),
      plusLabel: this.t("thermo.plus"),
      // Minimalistická dlaždice je úzká: hodnota jen se stupněm (24°).
      value: withValue ? (off ? this.t("card.off_short") : this.tc.layout === "minimal" && val !== undefined ? `${val.toLocaleString(this.hass?.locale?.language ?? this.hass?.language, { maximumFractionDigits: 1 })}°` : this.fmt(val)) : undefined,
    });
  }

  /** Svislý posuvník cílové teploty ve zjednodušené podobě (návrh 32, bod 4, jako u Režimu a Světla). */
  private vSlider(): TemplateResult {
    const st = this.stateOf(this.tc.entity);
    const n = readValue(this.hass, this.tc.entity, "temperature");
    if (!n) return this.stepper(true);
    const off = !st || st.state === "off" || st.state === "unavailable";
    const value = this.vPreview ?? n.value;
    return html`<div class="tvslider vfill">${renderSlider({
      ...n,
      value,
      id: "tv",
      label: this.t("thermo.target_short"),
      valueText: this.fmt(value),
      ticks: [],
      active: !off,
      disabled: off,
      vertical: true,
      gradient: this.tc.slider_color === "value" ? temperatureGradient() : undefined,
      live: this.liveDrag("dial"),
      onInput: (v) => {
        this.vPreview = v;
        this.requestUpdate();
      },
      onCommit: (v) => {
        this.vPreview = undefined;
        void this.setNumber(this.tc.entity, "dial", v);
      },
    })}</div>`;
  }

  protected dialBelow(): unknown {
    // U rozsahu od–do se nastavuje tažením obou jezdců (tlačítka by nevěděla, který cíl měnit).
    return this.tc.elements?.stepper === false || this.dialPair() ? nothing : this.stepper(false);
  }

  protected extraPart(p: CardSection): unknown {
    const c = this.tc;
    const st = this.stateOf(c.entity);
    if (p === "modes") {
      const all = Array.isArray(st?.attributes?.hvac_modes) ? (st!.attributes.hvac_modes as string[]) : [];
      const list = pickOrder(all, c.modes?.list);
      if (c.modes?.show === false || c.elements?.modes === false || c.layout === "compact" || list.length < 2) return nothing;
      const pick = (m: string) => void this.callService("climate", "set_hvac_mode", { entity_id: c.entity, hvac_mode: m });
      const disp = c.modes?.display ?? "buttons";
      // Bez plovoucí nabídky (starší prohlížeč) zůstanou tlačítka, jinak by režim nešel změnit.
      if (floatSupported && (disp === "menu" || (disp === "auto" && list.length >= 5))) {
        // Plovoucí nabídka jako zdroje u Audia: na kartě jen aktuální režim.
        const cur = st?.state ?? "";
        const r = ruleStyle(pickRule(c.modes?.rules?.[cur], this.hass, c.entity));
        return html`<button type="button" class="lt-menu tmodes" aria-haspopup="dialog" ?disabled=${!st || st.state === "unavailable"} @click=${(e: Event) => floatSupported && toggleFloat(e.currentTarget as HTMLElement, "th-modes")}>
            <span>${this.t("thermo.modes")}</span><b>${MODE_ICONS[cur] ? html`<vi-icon class="tm-icon ${r.cls}" style=${r.style} .icon=${MODE_ICONS[cur]}></vi-icon>` : nothing}${cur ? this.modeText(cur) : ""}</b><span class="lt-chev" aria-hidden="true">›</span>
          </button>
          ${floatSupported
            ? renderFloat({
                id: "th-modes",
                label: this.t("thermo.modes"),
                content: renderPresets({
                  items: list.map((m) => ({ name: this.modeText(m), value: 0, valueText: "", icon: MODE_ICONS[m] })),
                  activeIndex: list.indexOf(cur),
                  label: this.t("thermo.modes"),
                  onSelect: (_i, i) => {
                    if (floatSupported) closeFloat(this, "th-modes");
                    pick(list[i]);
                  },
                }),
              })
            : nothing}`;
      }
      return renderModes({
        items: list.map((m) => {
          const r = ruleStyle(pickRule(c.modes?.rules?.[m], this.hass, c.entity));
          return { id: m, label: this.modeText(m), icon: MODE_ICONS[m], cls: r.cls || undefined, style: r.style || undefined };
        }),
        active: st?.state,
        label: this.t("thermo.modes"),
        width: c.buttons?.width,
        animate: c.buttons?.animate,
        lang: this.hass?.locale?.language ?? this.hass?.language,
        disabled: !st || st.state === "unavailable",
        onSelect: pick,
      });
    }
    if (p === "fan") {
      // Ventilátor a výkyv klimatizace: jen když je zařízení umí.
      const a = st?.attributes ?? {};
      const fans = Array.isArray(a.fan_modes) && c.modes?.fan !== false && c.layout !== "compact" ? pickOrder(a.fan_modes as string[], c.modes?.fan_list) : [];
      const swings = Array.isArray(a.swing_modes) && c.modes?.swing !== false && c.layout !== "compact" ? pickOrder(a.swing_modes as string[], c.modes?.swing_list) : [];
      if (!fans.length && !swings.length) return nothing;
      const own = (kind: string, m: string) => (kind === "fan_mode" ? c.modes?.fan_names : c.modes?.swing_names)?.[m];
      const lab = (kind: string, m: string) => own(kind, m) || this.hass?.localize?.(`component.climate.entity_component._.state_attributes.${kind}.state.${m}`) || this.humanMode(m);
      const off = !st || st.state === "unavailable";
      const lang = this.hass?.locale?.language ?? this.hass?.language;
      return html`<div class="fanrow">
        ${fans.length > 1
          ? html`<span class="flabel">${this.t("thermo.fan")}</span>${renderModes({ items: fans.map((m) => ({ id: m, label: lab("fan_mode", m) })), active: a.fan_mode as string, label: this.t("thermo.fan"), width: c.buttons?.width, animate: c.buttons?.animate, lang, disabled: off, onSelect: (m) => void this.callService("climate", "set_fan_mode", { entity_id: c.entity, fan_mode: m }) })}`
          : nothing}
        ${swings.length > 1
          ? html`<span class="flabel">${this.t("thermo.swing")}</span>${renderModes({ items: swings.map((m) => ({ id: m, label: lab("swing_mode", m) })), active: a.swing_mode as string, label: this.t("thermo.swing"), width: c.buttons?.width, animate: c.buttons?.animate, lang, disabled: off, onSelect: (m) => void this.callService("climate", "set_swing_mode", { entity_id: c.entity, swing_mode: m }) })}`
          : nothing}
      </div>`;
    }
    if (p === "schedule") return this.scheduleRow();
    if (p === "graph") {
      if (c.graph?.show !== true || c.layout === "compact") return nothing;
      const g = c.graph;
      const hours = graphHours(g.hours);
      const id = c.temperature_entity || c.entity!;
      const attr = c.temperature_entity ? undefined : "current_temperature";
      const lang = this.hass?.locale?.language ?? this.hass?.language;
      // Sdílený díl parts/mini-graph.ts; předpověď (návrh 32, bod 5) je venkovní teplota, na vnitřní nenavazuje.
      return renderGraphBox({
        cls: "tgraph",
        id: "tg",
        label: this.t("thermo.graph"),
        look: g,
        hours,
        // Jedna barva čáry (Vzhled / graf → Barva čáry, komentář 459): token graph-color.
        lines: [{ points: this.history.points(this.hass, id, hours, attr), color: this.tokenValue("graph-color") && this.tokenValue("graph-color") !== "auto" && !g.gradient?.on ? this.tokenValue("graph-color") : undefined }],
        forecast: g.forecast ? this.fc.points(this.hass, g.forecast, g.forecast_attribute) : undefined,
        forecastJoin: false,
        fmt: (v, lo, hi) => `${v.toLocaleString(lang, { maximumFractionDigits: Math.abs(hi - lo) < 10 ? 1 : 0 })} °`,
        axis: { lang, nowText: this.t("sensor.now") },
        cursor: { c: this.gcur, names: [this.t("thermo.graph")], fmt: (v) => `${v.toLocaleString(lang, { maximumFractionDigits: 1 })} °`, lang },
      });
    }
    return super.extraPart(p);
  }

  /** Rozvrh (návrh 34, bod 10): „Rozvrh · další změna 17:00 → 22 °C“, u Scheduleru přepínač zapnout / vypnout. */
  private scheduleRow(): TemplateResult | typeof nothing {
    const c = this.tc;
    const id = c.schedule;
    if (!id || c.layout === "compact") return nothing;
    const st = this.stateOf(id);
    const lang = this.hass?.locale?.language ?? this.hass?.language;
    const unavailable = !st || st.state === "unavailable";
    const a = st?.attributes ?? {};
    // schedule.*: next_event; Scheduler: next_trigger a akce dalšího úseku (teplota, když ji nastavuje).
    const nextRaw = a.next_event ?? a.next_trigger;
    const next = typeof nextRaw === "string" ? Date.parse(nextRaw) : NaN;
    let temp: number | undefined;
    const slot = Number(a.next_slot);
    const actions = Array.isArray(a.actions) ? (a.actions as { service_data?: { temperature?: unknown }; data?: { temperature?: unknown } }[]) : [];
    const act = Number.isFinite(slot) ? actions[slot] : actions.length === 1 ? actions[0] : undefined;
    const tv0 = Number(act?.service_data?.temperature ?? act?.data?.temperature);
    if (Number.isFinite(tv0)) temp = tv0;
    let when = "";
    if (Number.isFinite(next)) {
      const d = new Date(next);
      const today = new Date().toDateString() === d.toDateString();
      try {
        when = today ? d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" }) : d.toLocaleString(lang, { weekday: "short", hour: "2-digit", minute: "2-digit" });
      } catch {
        when = d.toTimeString().slice(0, 5);
      }
    }
    const on = st?.state === "on";
    const canToggle = id.startsWith("switch.");
    const text = unavailable
      ? this.t("card.unavailable")
      : canToggle && !on
        ? this.t("thermo.schedule_off")
        : when
          ? `${this.t("thermo.schedule_next")} ${when}${temp !== undefined ? ` → ${temp.toLocaleString(lang)} °C` : ""}`
          : this.t("thermo.schedule_none");
    const name = this.t("thermo.schedule");
    return html`<div class="schrow" part="schedule">
      <button type="button" class="schinfo" aria-label=${`${name}: ${text}`} @click=${() => this.moreInfoOf(id)}>
        <vi-icon .icon=${"mdi:calendar-clock"} still></vi-icon>
        <span class="schtx"><b>${name}</b><small>${text}</small></span>
      </button>
      ${canToggle
        ? renderPowerSwitch({
            look: switchLook((n) => this.tokenValue(n)),
            on,
            label: name,
            texts: { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") },
            disabled: unavailable,
            onTap: () => void this.callService("switch", on ? "turn_off" : "turn_on", { entity_id: id }),
          })
        : nothing}
    </div>`;
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    const c = this.tc;
    if (c.graph?.show === true && (changed.has("hass") || changed.has("config"))) {
      const hours = [1, 6, 24, 168].includes(Number(c.graph?.hours)) ? Number(c.graph!.hours) : 24;
      this.history.update(this.hass, [c.temperature_entity ? { id: c.temperature_entity } : { id: c.entity ?? "", attr: "current_temperature" }], hours);
    }
    if (c.texts?.last_active === true && c.entity && (changed.has("hass") || changed.has("config"))) this.actHistory.update(this.hass, [{ id: c.entity, attr: "hvac_action" }], 48);
  }

  /** Zjednodušená (jeden řádek − 23 °C +) a minimalistická (dlaždice s teplotou a ±) podoba. */
  protected renderCard(): TemplateResult {
    const c = this.tc;
    if (c.layout !== "compact" && c.layout !== "minimal") return super.renderCard();
    const status = this.mainStatus();
    if (status === "none") return this.renderMessage(this.t("card.no_entity"));
    const unavailable = status === "unavailable" || status === "missing";
    const on = status === "on";
    const st = this.stateOf(c.entity);
    const title = this.cardTitle();
    const icon = (status === "off" && c.icon_off) || c.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") || "mdi:thermostat";
    const info = () => this.openMoreInfo();
    const iconG = this.gestures("icon", c.entity, title, info);
    const nameG = this.gestures("name", c.entity, title, info);
    const tp = press(nameG.tap, nameG.hold);
    const tile = this.tokenValue("icon-visible") === "off"
      ? nothing
      : renderTile({ icon, tileOn: on, iconOn: on, tileRanim: this.iconRanim(), classicIcons: this.tokenValue("icon-style") === "classic", image: c.image, title, stateText: "", buttons: [], infoLabel: this.t("card.more") }, iconG.tap, iconG.hold);
    const minimal = c.layout === "minimal";
    return html`<div class="card thermo ${this.hlClass()} ${minimal ? "min tmin" : `compact tcompact ${c.compact_slider === true ? "tvs" : ""}`} ${on ? "on" : "off"} ${unavailable ? "unavailable" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
      ${this.statusAt("top", minimal)}
      <div class=${minimal ? "tcol" : "head"} part="head">
        <div class="info">
          ${tile}
          <div class="titles" role="button" tabindex="0" @pointerdown=${tp.down} @pointermove=${tp.move} @pointerup=${tp.up} @pointercancel=${tp.up} @click=${tp.click} @contextmenu=${tp.contextmenu} @keydown=${tp.keydown}>
            ${this.textShown("name") ? html`<div class="title" part="title">${title}</div>` : nothing}
            ${!minimal && this.textShown("state") ? html`<div class="status" part="status"><span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${this.stateText(status)}</span></span></div>` : nothing}
          </div>
        </div>
        ${!minimal && c.compact_slider === true ? this.vSlider() : this.stepper(true)}
      </div>
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    graphStyles,
    css`
      .card.thermo .info {
        min-width: 0;
      }
      .tcompact .head {
        align-items: center;
        gap: ${tv("space-row")};
      }
      /* Zjednodušená podoba: název a stav se zkrátí třemi tečkami, tlačítka − / + mají vždy své místo. */
      .tcompact .info {
        flex: 1;
        min-width: 0;
      }
      .tcompact .titles {
        min-width: 0;
      }
      .tcompact .title,
      .tcompact .state {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* Řádek stavu se neořezává (záře tečky při jakékoli velikosti, #444, #447, #479); zkrátí se jen text stavu. */
      .tcompact .status {
        flex-wrap: nowrap;
        white-space: nowrap;
        min-width: 0;
      }
      .tcompact .stg {
        min-width: 0;
        max-width: 100%;
      }
      .tcompact .stepper {
        flex: none;
      }
      .tcompact .tvslider {
        flex: none;
      }
      /* Zjednodušená se svislým posuvníkem (komenty 413, 417, 419): velká ikona nahoře, název a stav
         pod ní na středu ikony; posuvník vpravo vyplní výšku od horní hrany ikony po stav, popis hned pod dráhou. */
      .tcompact.tvs .head,
      .tcompact.tvs .info {
        flex-wrap: nowrap;
      }
      .tcompact.tvs .head {
        align-items: stretch;
        justify-content: space-between;
      }
      .tcompact.tvs .info {
        flex: 0 1 auto;
        flex-direction: column;
        align-items: center;
        gap: ${tv("space-row")};
        text-align: center;
      }
      .tcompact.tvs .titles {
        max-width: 100%;
      }
      .tcompact.tvs .status {
        justify-content: center;
      }
      .tcompact.tvs .tile {
        width: calc(${tv("size-tile")} * 1.5);
        height: calc(${tv("size-tile")} * 1.5);
      }
      .tcompact.tvs .tile-icon:not(.drawn) {
        --vi-icon-size: calc(${tv("size-icon")} * 1.5);
      }
      .tcompact.tvs .tvslider {
        display: flex;
      }
      .tcompact.tvs .tvslider .slider.vertical {
        margin: 0;
      }
      .tcompact.tvs .tvslider .srow {
        line-height: 1.25;
      }
      /* Režimy v plovoucí nabídce (návrh 32, bod 1): ikona aktuálního režimu před názvem. */
      .tmodes b {
        display: inline-flex;
        align-items: center;
        gap: calc(${tv("space-row")} / 2);
      }
      .tm-icon {
        --vi-icon-size: ${tv("size-button-icon")};
      }
      /* Úzká zjednodušená karta (návrh 29, bod 13, jako Rolety): − / + pod názvem na celou šířku. */
      @container (max-width: 300px) {
        .tcompact .head {
          flex-wrap: wrap;
        }
        .tcompact .info {
          flex-basis: 100%;
        }
        .tcompact .stepper {
          flex: 1 1 100%;
          justify-content: space-between;
          min-width: 0;
          gap: 0;
        }
        /* Velmi úzká karta (180 px, koment 387): hodnota se zúží na jeden řádek, + nepřeteče přes okraj. */
        .tcompact .stv {
          flex: 1 1 auto;
          min-width: 0;
          white-space: nowrap;
        }
      }
      /* Velmi úzká karta (koment 401): menší − a +, aby se mezi ně vešla i hodnota „22,5 °C“. */
      @container (max-width: 220px) {
        .tcompact .stp {
          width: calc(${tv("size-touch")} * 0.75);
          height: calc(${tv("size-touch")} * 0.75);
        }
      }
      .tcol {
        display: grid;
        justify-items: center;
        gap: ${tv("space-gap-small")};
        text-align: center;
      }
      .tcol .info {
        flex-direction: column;
        align-items: center;
      }
      .tmin .stepper {
        gap: ${tv("space-panel")};
      }
      .tmin .stv {
        min-width: 0;
      }
      /* Rozvrh (návrh 34, bod 10). */
      .schrow {
        margin-top: ${tv("space-section")};
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: ${tv("space-row")};
        min-width: 0;
      }
      .schinfo {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        min-width: 0;
        min-height: ${tv("size-touch")};
        padding: 0;
        border: none;
        background: transparent;
        color: ${tv("color-text")};
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .schinfo:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      .schtx {
        display: grid;
        min-width: 0;
      }
      .schtx b {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
      }
      .schtx small {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .fanrow {
        margin-top: ${tv("space-section")};
        display: grid;
        gap: ${tv("space-panel")};
      }
      .fanrow .modes {
        margin-top: 0;
      }
      .flabel {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        padding: 0 ${tv("space-panel")};
      }
      /* Šest a víc režimů na střední kartě: nápis pod ikonou, jinak se delší slovo („Vysoušení“) vedle ikony
         rozdělí uprostřed. Užší karty skládají režimy do více řad a vejdou se. */
      @container (min-width: 481px) and (max-width: 680px) {
        .modes:has(> button:nth-of-type(6)) > .mode {
          flex-direction: column;
          gap: 2px;
          padding-block: ${tv("space-gap-small")};
        }
        .modes:has(> button:nth-of-type(6)) > .mode span {
          font-size: ${tv("font-size-small")};
        }
      }
      .tgraph {
        display: flex;
        flex-direction: column;
        height: ${tv("graph-height")};
      }
    `,
  ];
}
