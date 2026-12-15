// Karta Ventilátor (vi-fan-card, „Vi final“ fáze 2.1, průzkum docs/vyzkum/ventilator.md): ventilátor, čistička
// vzduchu (fan) a zvlhčovač / odvlhčovač (humidifier). Ventilátor: rychlost posuvníkem v % (skrytý u ventilátoru
// bez rychlosti), předvolby (Auto, Spánek…), Kmitání a Směr jako položky předvoleb, ikona se točí podle otáček.
// Zvlhčovač: kruhový ovladač cílové vlhkosti (ve zjednodušené podobě posuvník), režimy, aktuální vlhkost.
// Čidla téhož zařízení (vlhkost, teplota, PM2.5, filtr, voda) se najdou sama, jako u Rekuperace.
// Vše ze sdílených dílů karty Režim (posuvník, ovladač, předvolby, Další hodnoty, spotřební díly, štítky, range-bar).
import { css, html, type PropertyValues } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem, ResolvedItem } from "../core/entity-actions";
import { valueOf, type ValueItem } from "../core/value-items";
import { press } from "../parts/press";
import { rangeLevel, rangeSpecFor, rangeStyles, renderRangeBar } from "../parts/range-bar";
import { consumableKey, deviceSiblings, type Consumable, type ConsumablesConfig } from "../parts/device-info";
import type { StatusChip } from "../parts/status-chips";

export const FAN_CARD_TYPE = "vi-fan-card";
export const FAN_CARD_EDITOR = "vi-fan-card-editor";
export const FAN_DOMAINS = ["fan", "humidifier"];

export interface FanCardConfig extends ModeCardConfig, ConsumablesConfig {
  /** Najít čidla u téhož zařízení (výchozí ano). */
  auto_find?: boolean;
  humidity_entity?: string;
  temperature_entity?: string;
  pm25_entity?: string;
  /** Čidlo filtru: zbývající % nebo čas (binární čidlo = „vyměnit“). */
  filter_entity?: string;
  /** Životnost filtru ve dnech u čidel v časových jednotkách (výchozí 180). */
  filter_days?: number;
  filter_reset?: string;
  /** Nádržka na vodu: binární čidlo „prázdná“ nebo hladina v %. */
  water_entity?: string;
  /** Položky Kmitání a Směr (výchozí, když je ventilátor umí). */
  oscillate?: boolean;
  direction?: boolean;
  /** Ikona se točí rychleji s vyššími otáčkami (výchozí ano). */
  spin_speed?: boolean;
  /** Stupnice ideální zóny pod hodnotami: vlhkost a PM2.5 (výchozí ano, když čidlo je). */
  scales?: boolean;
}

export interface FanFound {
  humidity?: string;
  temperature?: string;
  pm25?: string;
  aqi?: string;
  filter?: string;
  water?: string;
}

const WATER_RE = /water|tank|nadr[zž]|nádr|wasser|vod[ay]/i;

/** Čidla téhož zařízení: vlhkost, teplota, PM2.5, index kvality, filtr, voda. */
export function fanFind(hass: HomeAssistant | undefined, entity: string | undefined): FanFound {
  const out: FanFound = {};
  for (const id of deviceSiblings(hass, entity)) {
    const st = hass?.states?.[id];
    if (!st) continue;
    const dom = id.split(".")[0];
    const dc = String(st.attributes?.device_class ?? "");
    const text = `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)} ${String(st.attributes?.friendly_name ?? "")}`;
    if ((dom === "sensor" || dom === "binary_sensor") && consumableKey(id, hass?.entities?.[id]?.translation_key) === "filter") out.filter ??= id;
    else if (WATER_RE.test(text) && (dom === "binary_sensor" || (dom === "sensor" && dc !== "humidity"))) out.water ??= id;
    else if (dom !== "sensor") continue;
    else if (dc === "humidity") out.humidity ??= id;
    else if (dc === "temperature") out.temperature ??= id;
    else if (dc === "pm25") out.pm25 ??= id;
    else if (dc === "aqi") out.aqi ??= id;
  }
  return out;
}

/** Délka jedné otáčky ikony v sekundách podle otáček (10 % pomalu, 100 % rychle). */
export function spinSeconds(pct: number): number {
  const p = Math.min(100, Math.max(1, pct));
  return Math.round((2.4 - (2 * p) / 100) * 100) / 100;
}

/** Umí ventilátor rychlost (posuvník)? */
export function fanHasSpeed(attrs: Record<string, unknown> | undefined): boolean {
  if (!attrs) return false;
  return typeof attrs.percentage === "number" || attrs.percentage_step !== undefined || (Number(attrs.supported_features ?? 0) & 1) === 1;
}

export class ViFanCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(FAN_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => id.startsWith("fan.") && !/rekuper|recup|hrv|erv/i.test(id)) ?? ids.find((id) => id.startsWith("humidifier.")) ?? "" };
  }

  setConfig(config: FanCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as FanCardConfig;
    const hum = (c.entity ?? "").startsWith("humidifier.");
    // Ventilátor: rychlost posuvníkem; zvlhčovač: cílová vlhkost kruhovým ovladačem (zjednodušená = posuvník).
    // Minimalistická podoba je skutečná minimalistická karta Režimu (název a hodnota, ikona a posuvník).
    super.setConfig({ ...c, dial_entity: hum ? c.entity : undefined, slider_entity: hum ? undefined : c.entity } as FanCardConfig);
  }

  private get fc(): FanCardConfig {
    return (this.config ?? {}) as FanCardConfig;
  }

  private isHum(): boolean {
    return (this.fc.entity ?? "").startsWith("humidifier.");
  }

  private found(): FanFound {
    return this.fc.auto_find === false ? {} : fanFind(this.hass, this.fc.entity);
  }

  private pick(k: keyof FanFound): string | undefined {
    const own = { humidity: this.fc.humidity_entity, temperature: this.fc.temperature_entity, pm25: this.fc.pm25_entity, filter: this.fc.filter_entity, water: this.fc.water_entity, aqi: undefined }[k];
    return own || this.found()[k];
  }

  private attrs(): Record<string, unknown> {
    return (this.stateOf(this.fc.entity)?.attributes ?? {}) as Record<string, unknown>;
  }

  getCardSize(): number {
    return this.fc.layout === "compact" || this.fc.layout === "minimal" ? 1 : 4;
  }

  getGridOptions() {
    const c = this.fc;
    const name = this.cardTitle();
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(160, textPx(name, 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    if (c.layout === "compact") return withWidth(c.width, { columns: autoColumns(52 + textPx(name, 18) + 200 + 60, "half"), min_columns: 6, rows: "auto" }, "half");
    return withWidth(c.width, { columns: autoColumns(this.isHum() ? 320 : 300, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected watchedEntities() {
    const c = this.fc;
    return [...super.watchedEntities(), ...Object.values(this.found()), c.humidity_entity, c.temperature_entity, c.pm25_entity, c.filter_entity, c.filter_reset, c.water_entity];
  }

  /** Posuvník rychlosti jen u ventilátoru, který rychlost umí. */
  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "slider" && !this.isHum() && this.stateOf(this.fc.entity) && !fanHasSpeed(this.attrs())) return false;
    return super.shown(key);
  }

  /** Ikona bez vlastní volby: zvlhčovač, odvlhčovač, čistička (s čidlem PM2.5 nebo filtrem), jinak ventilátor (ikony Vi). */
  protected headerIcon(icon: string): string {
    const c = this.fc;
    if (c.icon || typeof this.attrs().icon === "string" || (this.statusOf(c.entity) === "off" && c.icon_off)) return icon;
    if (this.isHum()) return this.attrs().device_class === "dehumidifier" ? "vi:dehumidifier" : "vi:humidifier";
    const f = this.found();
    return f.pm25 || f.aqi || c.pm25_entity || /purif|čisti|cisti|luftreini/i.test(`${c.entity} ${String(this.attrs().friendly_name ?? "")} ${c.name ?? ""}`) ? "vi:air-purifier" : "mdi:fan";
  }

  protected sectionDefaults(): CardSection[] {
    return ["values", "dial", "slider", "presets", "wear"];
  }

  protected dialNameDefault(): string {
    return this.t("fan.target");
  }

  protected sliderNameDefault(): string {
    return this.t("fan.speed");
  }

  /** Ikona v záhlaví: ventilátor se točí, zvlhčovač pulzuje (předvolba s main_icon má přednost). */
  protected tileAnim(main: ResolvedItem | undefined): ResolvedItem["animation"] | undefined {
    return main ? main.animation : this.isHum() ? "pulse" : "spin";
  }

  protected updated(ch: PropertyValues): void {
    super.updated(ch);
    const pct = Number(this.attrs().percentage);
    if (!this.isHum() && this.fc.spin_speed !== false && Number.isFinite(pct) && pct > 0) this.style.setProperty("--_spin", `${spinSeconds(pct)}s`);
    else this.style.removeProperty("--_spin");
  }

  private presetName(p: string): string {
    const slug = p.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    for (const k of [`fan.preset_${slug}`, `vent.preset_${slug}`]) {
      const v = this.t(k);
      if (v !== k) return v;
    }
    return p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, " ");
  }

  /** Předvolby: režimy ventilátoru / zvlhčovače, u ventilátoru Kmitání a Směr. */
  protected defaultPresets(): ActionItem[] {
    const c = this.fc;
    const a = this.attrs();
    const list = this.isHum() ? a.available_modes : a.preset_modes;
    const items: ActionItem[] = Array.isArray(list) ? (list as string[]).filter((p) => p !== "none").map((p) => ({ entity: c.entity, action: "select_option", option: p, name: this.presetName(p) }) as ActionItem) : [];
    if (this.isHum()) return items;
    if (c.oscillate !== false && typeof a.oscillating === "boolean")
      items.push({ entity: c.entity, action: "oscillate", option: a.oscillating ? "off" : "on", name: this.t("fan.oscillate"), icon: "mdi:arrow-oscillating", display: "icon" } as ActionItem);
    if (c.direction !== false && typeof a.direction === "string")
      items.push({ entity: c.entity, action: "direction", option: a.direction === "reverse" ? "forward" : "reverse", name: this.t("fan.reverse"), icon: "mdi:rotate-left", display: "icon" } as ActionItem);
    return items;
  }

  /** Další hodnoty: aktuální vlhkost (zvlhčovač), vlhkost, teplota, PM2.5, kvalita, voda; stejná entita se neopakuje. */
  protected rowValues(): ValueItem[] {
    const c = this.fc;
    const t = (k: string) => this.t(`fan.${k}`);
    const auto: ValueItem[] = [];
    const sc = this.scaleKinds();
    if (this.isHum() && typeof this.attrs().current_humidity === "number" && !this.pick("humidity")) auto.push({ entity: c.entity, attribute: "current_humidity", name: t("humidity_now"), icon: "mdi:water-percent", unit: "%" });
    const add = (k: keyof FanFound, icon: string) => {
      const id = this.pick(k);
      if (id && !sc.includes(k as "humidity" | "pm25")) auto.push({ entity: id, name: t(k === "humidity" && this.isHum() ? "humidity_now" : k), icon });
    };
    add("humidity", "mdi:water-percent");
    add("temperature", "mdi:thermometer");
    add("pm25", "mdi:blur");
    add("aqi", "mdi:air-filter");
    const w = this.pick("water");
    if (w?.startsWith("sensor.")) auto.push({ entity: w, name: t("water"), icon: "mdi:cup-water" });
    const own = super.rowValues();
    return [...auto.filter((v) => !own.some((o) => o.entity === v.entity && o.attribute === v.attribute)), ...own];
  }

  /** Stupnice ideální zóny: vlhkost a PM2.5 (jen s čidlem, ne ve zjednodušené podobě). */
  private scaleKinds(): ("humidity" | "pm25")[] {
    const c = this.fc;
    if (c.scales === false || c.layout === "compact" || c.layout === "minimal" || !this.shown("values")) return [];
    return (["humidity", "pm25"] as const).filter((k) => !!this.pick(k));
  }

  protected renderValueRow(): unknown {
    const row = super.renderValueRow();
    const kinds = this.scaleKinds();
    if (!kinds.length) return row;
    const bars = kinds.map((k) => {
      const id = this.pick(k)!;
      const st = this.stateOf(id);
      const spec = rangeSpecFor(id, { ...(st?.attributes ?? {}), device_class: k }, true);
      if (!spec) return null;
      const num = Number(st?.state);
      const known = !!st && Number.isFinite(num);
      const r = valueOf({ entity: id }, this.hass, this.fc.entity);
      const text = known ? `${r.text} · ${this.t(`fan.lvl_${k}_${rangeLevel(num, spec)}`)}` : "–";
      return renderRangeBar({ name: this.t(`fan.${k === "humidity" && this.isHum() ? "humidity_now" : k}`), value: known ? num : undefined, text, spec, icon: k === "pm25" ? "mdi:blur" : "mdi:water-percent", handlers: press(() => this.moreInfoOf(id)) });
    });
    return html`${row}<div class="vscales" part="scales">${bars}</div>`;
  }

  /** Stav: „Běží 60 % · Auto · kmitá“, u zvlhčovače „Zvlhčuje · cíl 50 % · Eko“. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const st = this.stateOf(this.fc.entity);
    if (!st || st.state === "off") return this.t("card.off");
    const a = this.attrs();
    let parts: string[];
    if (this.isHum()) {
      const act = typeof a.action === "string" && ["humidifying", "drying", "idle"].includes(a.action) ? this.t(`fan.action_${a.action}`) : this.t("card.on");
      const target = Number(a.humidity);
      parts = [act, Number.isFinite(target) ? this.t("fan.target_n", { n: String(Math.round(target)) }) : "", typeof a.mode === "string" && a.mode !== "normal" ? this.presetName(a.mode) : ""];
    } else {
      const pct = Number(a.percentage);
      const preset = typeof a.preset_mode === "string" && a.preset_mode !== "none" ? this.presetName(a.preset_mode) : "";
      parts = [Number.isFinite(pct) && pct > 0 ? this.t("fan.running", { n: String(Math.round(pct)) }) : this.t("card.on"), preset, a.oscillating === true ? this.t("fan.oscillating") : ""];
    }
    const text = parts.filter(Boolean).join(" · ");
    const own = this.fc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected deviceChipsOn(): boolean {
    return this.fc.auto_find !== false;
  }

  /** Spotřební díl: filtr (% nebo zbývající čas). */
  protected wearOn(): boolean {
    return true;
  }

  protected wearList(): Consumable[] {
    const c = this.fc;
    const own = super.wearList();
    if (Array.isArray(c.consumables)) return own;
    const id = this.pick("filter");
    if (!id || id.startsWith("binary_sensor.")) return own;
    return [{ entity: id, name: this.t("fan.filter"), max: (c.filter_days ?? 180) * 24, reset: c.filter_reset }];
  }

  /** Štítky: doplnit vodu, vyměnit filtr (binární čidla). */
  protected extraChips(): StatusChip[] {
    const out: StatusChip[] = [...super.extraChips()];
    const w = this.pick("water");
    const ws = w ? this.stateOf(w) : undefined;
    const low = w?.startsWith("binary_sensor.") ? ws?.state === "on" : Number(ws?.state) <= 10 && ws?.attributes?.unit_of_measurement === "%";
    if (w && low) out.push({ kind: "custom", entity: w, name: this.t("fan.water_refill"), icon: "mdi:cup-water", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    const f = this.pick("filter");
    if (f?.startsWith("binary_sensor.") && this.stateOf(f)?.state === "on") out.push({ kind: "custom", entity: f, name: this.t("fan.filter_replace"), icon: "mdi:air-filter", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    return out;
  }

  static styles = [
    ...ViModeCard.styles,
    rangeStyles,
    css`
      :host {
        display: block;
      }
    `,
  ];
}
