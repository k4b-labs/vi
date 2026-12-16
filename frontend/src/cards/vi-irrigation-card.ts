// Karta Zavlažování (vi-irrigation-card, „Vi final“ fáze 2.9, průzkum docs/vyzkum/zavlazovani.md): zóny (ventily
// valve.* nebo spínače), co běží a jak dlouho, zbývá (čidlo zbývajícího času nebo délka), délka zálivky posuvníkem
// (number), pauza kvůli dešti (spínač nebo number dní), štítek deště z předpovědi (sdílený díl karty Počasí), vlhkost
// půdy a další zalévání jako hodnoty, Zastavit vše. Zóny jsou předvolby (sdílené dlaždice), zóny zařízení ovladače se
// najdou samy (jako Ventilátor a Nabíječka). Hlavní vypínač = povolení ovladače. Zjednodušená: záhlaví a zóny.
import { css, html, nothing } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import type { ValueItem } from "../core/value-items";
import { deviceSiblings } from "../parts/device-info";
import type { StatusChip } from "../parts/status-chips";
import { tv } from "../tokens/tokens";

export const IRRIGATION_CARD_TYPE = "vi-irrigation-card";
export const IRRIGATION_CARD_EDITOR = "vi-irrigation-card-editor";

export interface IrrigationZone {
  entity: string;
  name?: string;
  icon?: string;
  /** Vlhkost půdy zóny. */
  moisture_entity?: string;
  /** Zbývající čas zóny (sensor v min / s, nebo čas konce). */
  remaining_entity?: string;
}

export interface IrrigationCardConfig extends ModeCardConfig {
  /** Zóny (jinak se najdou u zařízení hlavní entity). */
  zones?: (string | IrrigationZone)[];
  auto_find?: boolean;
  /** Délka zálivky (number v min) – posuvník. */
  duration_entity?: string;
  /** Pauza kvůli dešti: spínač / input_boolean, nebo number (dny). */
  rain_delay_entity?: string;
  /** Předpověď počasí pro štítek „Déšť od…“. */
  weather_entity?: string;
  /** Další zalévání (sensor s časem). */
  next_run_entity?: string;
}

const RE = {
  zone: /zone|zona|zóna|station|stanice|valve|ventil|sprinkler|postrik|postřik|circuit|okruh/i,
  delay: /rain|déšť|delay|pause|pauza|odlo|(^|_)dest(_|$)/i,
  duration: /duration|delka|délka|runtime|run_time|minutes|minut/i,
  next: /next|dalsi|další|start/i,
  remaining: /remain|zbyva|zbývá|left/i,
  master: /enable|enabled|master|controller|povol|hlavni|hlavní|program/i,
};

/** Je zóna otevřená / běží? */
export function zoneRunning(state: string | undefined): boolean {
  return state === "on" || state === "open" || state === "opening";
}

export interface IrrigationFound {
  zones: string[];
  duration?: string;
  rain_delay?: string;
  next_run?: string;
  master?: string;
  remaining?: string;
  moisture: string[];
}

/** Zóny a ovládání ovladače téhož zařízení. */
export function irrigationFind(hass: HomeAssistant | undefined, entity: string | undefined): IrrigationFound {
  const f: IrrigationFound = { zones: [], moisture: [] };
  const ids = [...new Set([...(entity ? [entity] : []), ...deviceSiblings(hass, entity)])];
  for (const id of ids) {
    const st = hass?.states?.[id];
    if (!st) continue;
    const dom = id.split(".")[0];
    const dc = String(st.attributes?.device_class ?? "");
    const text = `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)}`;
    if (dom === "valve") f.zones.push(id);
    else if (dom === "binary_sensor" && RE.delay.test(text)) f.rain_delay ??= id;
    else if (dom === "switch") {
      if (RE.delay.test(text)) f.rain_delay ??= id;
      else if (RE.master.test(text) && !RE.zone.test(text)) f.master ??= id;
      else if (RE.zone.test(text)) f.zones.push(id);
    } else if (dom === "number") {
      if (RE.delay.test(text)) f.rain_delay ??= id;
      else if (RE.duration.test(text)) f.duration ??= id;
    } else if (dom === "sensor") {
      if (dc === "timestamp" && RE.next.test(text)) f.next_run ??= id;
      else if (RE.remaining.test(text)) f.remaining ??= id;
      else if (dc === "moisture") f.moisture.push(id);
    }
  }
  if (entity && /^(valve|switch)\./.test(entity) && !f.zones.includes(entity) && !(f.master === entity)) f.zones.unshift(entity);
  return f;
}

/** Zbývající minuty z čidla (minuty, sekundy, čas konce). */
export function remainingMinutes(state: string | undefined, unit?: string, dc?: string, now = Date.now()): number | undefined {
  if (!state || ["unknown", "unavailable", ""].includes(state)) return undefined;
  if (dc === "timestamp") {
    const t = new Date(state).getTime();
    return Number.isFinite(t) ? Math.max(0, Math.ceil((t - now) / 60000)) : undefined;
  }
  const n = Number(state);
  if (!Number.isFinite(n)) return undefined;
  const u = String(unit ?? "min").toLowerCase();
  return u === "s" ? Math.ceil(n / 60) : u === "h" ? Math.round(n * 60) : Math.round(n);
}

export class ViIrrigationCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(IRRIGATION_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => /^(valve|switch)\..*(zone|zona|sprinkl|irrig|zavlaz|zalev|opensprinkler|rachio)/i.test(id)) ?? "" };
  }

  setConfig(config: IrrigationCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as IrrigationCardConfig;
    // Minimalistická podoba ukazuje zbývající čas, ne posuvník délky.
    super.setConfig({ ...c, slider_entity: c.layout === "minimal" ? undefined : (c.duration_entity ?? c.slider_entity), presets_layout: c.presets_layout ?? "inline" } as IrrigationCardConfig);
  }

  private get ic(): IrrigationCardConfig {
    return (this.config ?? {}) as IrrigationCardConfig;
  }

  private memo?: { states: unknown; cfg: unknown; f: IrrigationFound };

  found(): IrrigationFound {
    if (this.ic.auto_find === false) return { zones: this.ic.entity && /^(valve|switch)\./.test(this.ic.entity) ? [this.ic.entity] : [], moisture: [] };
    const m = this.memo;
    if (m && m.states === this.hass?.states && m.cfg === this.config) return m.f;
    const f = irrigationFind(this.hass, this.ic.entity);
    this.memo = { states: this.hass?.states, cfg: this.config, f };
    return f;
  }

  zones(): IrrigationZone[] {
    const own = Array.isArray(this.ic.zones) ? this.ic.zones : [];
    const list = own.length ? own : this.found().zones;
    return list
      .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined))
      .filter((x): x is IrrigationZone => !!x?.entity);
  }

  private pick(k: "duration" | "rain_delay" | "next_run"): string | undefined {
    const own = { duration: this.ic.duration_entity, rain_delay: this.ic.rain_delay_entity, next_run: this.ic.next_run_entity }[k];
    return own || this.found()[k];
  }

  protected willUpdate(ch: Map<PropertyKey, unknown>): void {
    const d = this.pick("duration");
    if (d && this.config && this.ic.layout !== "minimal" && this.config.slider_entity !== d && !this.ic.slider_entity) this.config = { ...this.config, slider_entity: d };
    super.willUpdate?.(ch as never);
  }

  running(): IrrigationZone[] {
    return this.zones().filter((z) => zoneRunning(this.stateOf(z.entity)?.state));
  }

  private zoneName(z: IrrigationZone): string {
    return z.name || String(this.stateOf(z.entity)?.attributes?.friendly_name ?? z.entity.split(".")[1] ?? z.entity);
  }

  private delayed(): boolean {
    const id = this.pick("rain_delay");
    const st = this.stateOf(id);
    if (!st) return false;
    if (id?.startsWith("number.") || id?.startsWith("input_number.")) return Number(st.state) > 0;
    return st.state === "on";
  }

  /** Zbývá u běžící zóny: čidlo zóny / ovladače, jinak délka − uběhlo. */
  private left(z: IrrigationZone): number | undefined {
    const rid = z.remaining_entity || this.found().remaining;
    const rs = this.stateOf(rid);
    const r = remainingMinutes(rs?.state, rs?.attributes?.unit_of_measurement as string | undefined, rs?.attributes?.device_class as string | undefined);
    if (r !== undefined) return r;
    const dur = Number(this.stateOf(this.pick("duration"))?.state);
    const since = new Date(String(this.stateOf(z.entity)?.last_changed ?? "")).getTime();
    if (!Number.isFinite(dur) || !Number.isFinite(since)) return undefined;
    return Math.max(0, Math.ceil(dur - (Date.now() - since) / 60000));
  }

  protected mainStatus(): EntityStatus {
    if (!this.ic.entity && !this.zones().length) return "none";
    const s = this.ic.entity ? super.mainStatus() : "off";
    if (s === "missing" && !this.zones().length) return s;
    if (s === "unavailable") return s;
    return this.running().length ? "on" : "off";
  }

  /** „Trávník běží · zbývá 8 min“, „Pauza kvůli dešti“, „Další zalévání zítra 5:00“. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const run = this.running();
    let text: string;
    if (run.length) {
      const left = this.left(run[0]);
      text = [this.t("irrigation.running", { name: run.length > 1 ? this.t("irrigation.n_zones", { n: String(run.length) }) : this.zoneName(run[0]) }), left !== undefined ? this.t("irrigation.left", { n: String(left) }) : ""].filter(Boolean).join(" · ");
    } else if (this.delayed()) text = this.t("irrigation.rain_paused");
    else {
      const nx = this.stateOf(this.pick("next_run"))?.state;
      const t = nx ? new Date(nx) : undefined;
      text = t && Number.isFinite(t.getTime()) && t.getTime() > Date.now() ? this.t("irrigation.next", { when: this.when(t) }) : this.t("irrigation.idle");
    }
    const own = this.ic.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  private when(d: Date): string {
    const day = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    const time = d.toLocaleTimeString(this.hass?.language, { hour: "numeric", minute: "2-digit" });
    if (day === 0) return this.t("irrigation.today_at", { time });
    if (day === 1) return this.t("irrigation.tomorrow_at", { time });
    return `${d.toLocaleDateString(this.hass?.language, { weekday: "short", day: "numeric", month: "numeric" })} ${time}`;
  }

  protected cardTitle(): string {
    if (this.ic.name) return this.ic.name;
    return this.ic.entity && this.stateOf(this.ic.entity) && !/^(valve|switch)\./.test(this.ic.entity) ? super.cardTitle() : this.t("irrigation.title");
  }

  protected headerIcon(icon: string): string {
    if (this.ic.icon) return icon;
    return this.delayed() ? "mdi:weather-pouring" : "mdi:sprinkler-variant";
  }

  protected tileAnim(main: Parameters<ViModeCard["tileAnim"]>[0]): ReturnType<ViModeCard["tileAnim"]> {
    return main ? main.animation : "pulse";
  }

  /** Vypínač = povolení ovladače (jen když ho zařízení má). */
  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "power_button" && !this.found().master) return false;
    return super.shown(key);
  }

  protected async togglePower(): Promise<void> {
    const m = this.found().master;
    if (!m) return;
    const action = this.stateOf(m)?.state === "on" ? "turn_off" : "turn_on";
    if (!(await this.confirmPower(action))) return;
    await this.callService("switch", action, { entity_id: m });
  }

  protected minimalValue(): string | undefined {
    const run = this.running();
    if (!run.length) return undefined;
    const l = this.left(run[0]);
    return l !== undefined ? `${l} min` : this.t("irrigation.on");
  }

  protected minimalOffText(): string {
    return this.delayed() ? this.t("irrigation.paused") : this.t("irrigation.off");
  }

  protected watchedEntities() {
    const f = this.found();
    return [...super.watchedEntities(), ...this.zones().flatMap((z) => [z.entity, z.moisture_entity, z.remaining_entity]), f.remaining, f.master, ...f.moisture, this.pick("duration"), this.pick("rain_delay"), this.pick("next_run")];
  }

  getCardSize(): number {
    return this.ic.layout === "compact" || this.ic.layout === "minimal" ? 2 : 4;
  }

  getGridOptions() {
    const c = this.ic;
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(160, textPx(this.cardTitle(), 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: autoColumns(320, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected sectionDefaults(): CardSection[] {
    return ["values", "zones", "presets", "slider"];
  }

  protected sliderNameDefault(): string {
    return this.t("irrigation.duration");
  }

  /** Zóny jako předvolby (otevřít / zavřít), pauza kvůli dešti a Zastavit vše. */
  protected defaultPresets(): ActionItem[] {
    const out: ActionItem[] = this.zones().filter((z) => this.hass?.states?.[z.entity]).map((z) => ({ entity: z.entity, action: "toggle", name: z.name, icon: z.icon || "mdi:sprinkler" }) as ActionItem);
    const d = this.pick("rain_delay");
    if (d && /^(switch|input_boolean)\./.test(d)) out.push({ entity: d, action: "toggle", name: this.t("irrigation.rain_pause"), icon: "mdi:weather-pouring" } as ActionItem);
    return out;
  }

  /** Hodnoty: vlhkost půdy (zón, jinak zařízení) a další zalévání. */
  protected rowValues(): ValueItem[] {
    const own = super.rowValues();
    if (this.ic.layout === "compact") return own;
    const auto: ValueItem[] = [];
    const moist = this.zones().filter((z) => z.moisture_entity).map((z) => ({ entity: z.moisture_entity!, name: this.zoneName(z), icon: "mdi:water-percent" }));
    auto.push(...(moist.length ? moist : this.found().moisture.slice(0, 4).map((id) => ({ entity: id, icon: "mdi:water-percent" }))));
    return [...auto.filter((v) => !own.some((o) => o.entity === v.entity)), ...own];
  }

  /** Zastavit vše při běhu. */
  protected extraPart(p: CardSection): unknown {
    if (p !== "zones") return super.extraPart(p);
    const run = this.running();
    if (!run.length || this.ic.layout === "minimal") return nothing;
    return html`<button type="button" class="ir-stop" @click=${() => void this.stopAll()}><vi-icon icon="mdi:stop" still></vi-icon>${this.t("irrigation.stop_all")}</button>`;
  }

  private async stopAll(): Promise<void> {
    for (const z of this.running()) {
      const dom = z.entity.split(".")[0];
      await this.callService(dom, dom === "valve" ? "close_valve" : "turn_off", { entity_id: z.entity });
    }
  }

  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const d = this.pick("rain_delay");
    if (d && this.delayed() && /^(number|input_number)\./.test(d)) out.push({ kind: "custom", entity: d, name: this.t("irrigation.rain_days", { n: String(Number(this.stateOf(d)?.state)) }), icon: "mdi:weather-pouring", show: "always" });
    if (this.ic.weather_entity) out.push({ kind: "rain", entity: this.ic.weather_entity, show: "active" });
    return out;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
      .ir-stop {
        all: unset;
        box-sizing: border-box;
        min-height: 44px;
        margin-top: ${tv("space-section")};
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: ${tv("space-gap-small")};
        border-radius: ${tv("radius-preset")};
        background: ${tv("color-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        color: ${tv("color-text")};
        font-size: ${tv("font-size-body")};
        cursor: pointer;
        --mdc-icon-size: 18px;
      }
      .ir-stop:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
      }
    `,
  ];
}
