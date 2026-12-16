// Karta Místnost (vi-room-card, „Vi final“ fáze 2.8, průzkum docs/vyzkum/osoba-mistnost.md): oblast HA jako dlaždice.
// Název a ikona oblasti, teplota a vlhkost v záhlaví, hodnoty oblasti (CO2, osvětlení, příkon), štítky (přítomnost,
// otevřená okna a dveře, svítí N světel, hraje), rychlé přepínače světel a spínačů oblasti jako předvolby. Entity
// oblasti se najdou samy (oblast entity nebo zařízení, bez skrytých a diagnostických), výjimky a vlastní seznam.
// Vše ze sdílené kostry ViModeCard (záhlaví, hodnoty, předvolby, štítky, podoby). Zjednodušená: záhlaví a štítky.
import { css } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import type { ValueItem } from "../core/value-items";
import type { StatusChip } from "../parts/status-chips";

export const ROOM_CARD_TYPE = "vi-room-card";
export const ROOM_CARD_EDITOR = "vi-room-card-editor";

export interface RoomCardConfig extends ModeCardConfig {
  /** Oblast HA (id nebo název). */
  area?: string;
  temperature_entity?: string;
  humidity_entity?: string;
  /** Přepínače na kartě (jinak světla a spínače oblasti, nejvýš 6). */
  controls?: string[];
  /** Entity nebo části id, které se nehledají. */
  exclude?: string[];
  /** Štítky oblasti (výchozí všechny). */
  chips?: Partial<Record<"presence" | "windows" | "doors" | "lights" | "media", boolean>>;
}

export interface RoomFound {
  temperature?: string;
  humidity?: string;
  values: string[];
  lights: string[];
  controls: string[];
  presence: string[];
  windows: string[];
  doors: string[];
  media: string[];
}

/** Id oblasti z id nebo názvu. */
export function areaId(hass: HomeAssistant | undefined, area: string | undefined): string | undefined {
  if (!area) return undefined;
  const areas = hass?.areas ?? {};
  if (areas[area]) return area;
  const low = area.toLowerCase();
  return Object.keys(areas).find((id) => String(areas[id]?.name ?? "").toLowerCase() === low);
}

/** Entity oblasti (oblast entity, jinak zařízení), bez skrytých a diagnostických. */
export function areaEntities(hass: HomeAssistant | undefined, area: string | undefined, exclude: string[] = []): string[] {
  const id = areaId(hass, area);
  if (!id || !hass?.entities) return [];
  const out: string[] = [];
  for (const [eid, reg] of Object.entries(hass.entities)) {
    const r = reg as { area_id?: string | null; device_id?: string | null; entity_category?: string | null; hidden?: boolean };
    if (r.entity_category || r.hidden) continue;
    const a = r.area_id || (r.device_id ? hass.devices?.[r.device_id]?.area_id : undefined);
    if (a !== id || !hass.states?.[eid]) continue;
    if (exclude.some((x) => x && (eid === x || eid.includes(x)))) continue;
    out.push(eid);
  }
  return out.sort();
}

/** Čidla a ovládání oblasti podle domény a druhu. */
export function roomFind(hass: HomeAssistant | undefined, ids: string[]): RoomFound {
  const f: RoomFound = { values: [], lights: [], controls: [], presence: [], windows: [], doors: [], media: [] };
  for (const id of ids) {
    const st = hass?.states?.[id];
    const dom = id.split(".")[0];
    const dc = String(st?.attributes?.device_class ?? "");
    if (dom === "sensor") {
      if (dc === "temperature") f.temperature ??= id;
      else if (dc === "humidity") f.humidity ??= id;
      else if (["carbon_dioxide", "illuminance", "pm25", "power"].includes(dc) && !f.values.some((v) => hass?.states?.[v]?.attributes?.device_class === dc)) f.values.push(id);
    } else if (dom === "climate" && !f.temperature && st?.attributes?.current_temperature !== undefined) f.temperature = id;
    else if (dom === "binary_sensor") {
      if (["motion", "occupancy", "presence"].includes(dc)) f.presence.push(id);
      else if (dc === "window") f.windows.push(id);
      else if (["door", "garage_door", "opening"].includes(dc)) f.doors.push(id);
    } else if (dom === "light") {
      f.lights.push(id);
      f.controls.push(id);
    } else if (dom === "switch" || dom === "fan") f.controls.push(id);
    else if (dom === "media_player") f.media.push(id);
  }
  return f;
}

export class ViRoomCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(ROOM_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const areas = Object.keys(hass?.areas ?? {});
    return { area: areas.find((a) => areaEntities(hass, a).length) ?? areas[0] ?? "" };
  }

  private get rc(): RoomCardConfig {
    return (this.config ?? {}) as RoomCardConfig;
  }

  /** Karta s oblastí nepotřebuje entitu. */
  protected validateConfig(): string {
    return "";
  }

  private memo?: { states: unknown; entities: unknown; cfg: unknown; f: RoomFound };

  found(): RoomFound {
    const m = this.memo;
    if (m && m.states === this.hass?.states && m.entities === this.hass?.entities && m.cfg === this.config) return m.f;
    const f = roomFind(this.hass, areaEntities(this.hass, this.rc.area, Array.isArray(this.rc.exclude) ? this.rc.exclude : []));
    this.memo = { states: this.hass?.states, entities: this.hass?.entities, cfg: this.config, f };
    return f;
  }

  private areaName(): string {
    const id = areaId(this.hass, this.rc.area);
    return (id && this.hass?.areas?.[id]?.name) || this.rc.area || "";
  }

  protected cardTitle(): string {
    return this.rc.name || this.areaName() || this.t("room.title");
  }

  protected headerIcon(icon: string): string {
    if (this.rc.icon) return icon;
    const id = areaId(this.hass, this.rc.area);
    const ai = id ? this.hass?.areas?.[id]?.icon : undefined;
    return ai || "mdi:sofa-outline";
  }

  private on(id: string): boolean {
    return ["on", "open", "playing", "home"].includes(String(this.stateOf(id)?.state));
  }

  private lightsOn(): number {
    return this.found().lights.filter((id) => this.on(id)).length;
  }

  private occupied(): boolean {
    return this.found().presence.some((id) => this.on(id));
  }

  protected mainStatus(): EntityStatus {
    if (!this.rc.area && !this.rc.entity) return "none";
    if (this.rc.area && !areaId(this.hass, this.rc.area)) return "missing";
    return this.lightsOn() > 0 || this.occupied() ? "on" : "off";
  }

  private fmtNum(id: string | undefined): string | undefined {
    const st = this.stateOf(id);
    if (!st) return undefined;
    const raw = id?.startsWith("climate.") ? st.attributes?.current_temperature : st.state;
    // Termostat bez naměřené teploty (null) není 0 °C.
    if (raw === null || raw === undefined || raw === "") return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n)) return undefined;
    const unit = id?.startsWith("climate.") ? ((this.hass as { config?: { unit_system?: { temperature?: string } } } | undefined)?.config?.unit_system?.temperature ?? "°C") : String(st.attributes?.unit_of_measurement ?? "");
    return `${n.toLocaleString(this.hass?.language, { maximumFractionDigits: 1 })}${unit === "%" ? " %" : unit ? ` ${unit}` : ""}`;
  }

  /** „22,5 °C · 45 % · Obsazeno“. */
  protected stateText(s: EntityStatus): string {
    if (s === "missing" || (this.rc.area && !areaId(this.hass, this.rc.area))) return this.t("room.no_area");
    const f = this.found();
    const parts = [this.fmtNum(this.rc.temperature_entity || f.temperature), this.fmtNum(this.rc.humidity_entity || f.humidity)].filter(Boolean) as string[];
    if (!parts.length) parts.push(this.lightsOn() ? this.t("room.lights_on", { n: String(this.lightsOn()) }) : this.occupied() ? this.t("room.occupied") : this.t("room.quiet"));
    const text = parts.join(" · ");
    const own = this.rc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected minimalValue(): string | undefined {
    return this.fmtNum(this.rc.temperature_entity || this.found().temperature);
  }

  protected minimalOffText(): string {
    return this.minimalValue() ?? "–";
  }

  protected watchedEntities() {
    const f = this.found();
    return [...super.watchedEntities(), this.rc.temperature_entity, this.rc.humidity_entity, f.temperature, f.humidity, ...f.values, ...f.controls, ...f.presence, ...f.windows, ...f.doors, ...f.media, ...(this.rc.controls ?? [])];
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    return key === "power_button" ? false : super.shown(key);
  }

  getCardSize(): number {
    return this.rc.layout === "compact" || this.rc.layout === "minimal" ? 1 : 3;
  }

  getGridOptions() {
    const c = this.rc;
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(160, textPx(this.cardTitle(), 15) + 60), "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: autoColumns(300, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected sectionDefaults(): CardSection[] {
    return ["values", "presets"];
  }

  /** Další hodnoty oblasti (CO2, osvětlení, PM2.5, příkon). */
  protected rowValues(): ValueItem[] {
    const own = super.rowValues();
    if (this.rc.layout === "compact") return own;
    const auto: ValueItem[] = this.found().values.map((id) => ({ entity: id }));
    return [...auto.filter((v) => !own.some((o) => o.entity === v.entity)), ...own];
  }

  /** Přepínače oblasti (světla, spínače, ventilátory) jako předvolby. */
  protected defaultPresets(): ActionItem[] {
    const ids = Array.isArray(this.rc.controls) && this.rc.controls.length ? this.rc.controls : this.found().controls.slice(0, 6);
    return ids.filter((id) => typeof id === "string" && this.hass?.states?.[id]).map((id) => ({ entity: id, action: "toggle" }) as ActionItem);
  }

  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const f = this.found();
    const show = (k: keyof NonNullable<RoomCardConfig["chips"]>) => this.rc.chips?.[k] !== false;
    const pres = f.presence.find((id) => this.on(id));
    if (show("presence") && pres) out.push({ kind: "custom", entity: pres, name: this.t("room.occupied"), icon: "mdi:motion-sensor", show: "always" });
    const win = f.windows.filter((id) => this.on(id));
    if (show("windows") && win.length) out.push({ kind: "custom", entity: win[0], name: this.t(win.length > 1 ? "room.windows_open" : "room.window_open", { n: String(win.length) }), icon: "mdi:window-open-variant", color: "var(--vi-status-warn, #ffb74d)", show: "always" });
    const door = f.doors.filter((id) => this.on(id));
    if (show("doors") && door.length) out.push({ kind: "custom", entity: door[0], name: this.t(door.length > 1 ? "room.doors_open" : "room.door_open", { n: String(door.length) }), icon: "mdi:door-open", color: "var(--vi-status-warn, #ffb74d)", show: "always" });
    const lit = f.lights.filter((id) => this.on(id));
    if (show("lights") && lit.length && this.rc.layout === "compact") out.push({ kind: "custom", entity: lit[0], name: this.t("room.lights_on", { n: String(lit.length) }), icon: "mdi:lightbulb-on", show: "always" });
    const play = f.media.find((id) => this.stateOf(id)?.state === "playing");
    if (show("media") && play) out.push({ kind: "custom", entity: play, name: String(this.stateOf(play)?.attributes?.media_title ?? this.t("room.playing")), icon: "mdi:play", show: "always" });
    return out;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
    `,
  ];
}
