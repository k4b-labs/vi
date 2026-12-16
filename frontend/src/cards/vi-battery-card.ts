// Karta Baterie (vi-battery-card, „Vi final“ fáze 2.4, průzkum docs/vyzkum/baterie.md): přehled baterií zařízení.
// Řádky ze sdíleného dílu karty Entity (ikona, název, hodnota, barva podle prahů jako u Senzoru), seřazené od nejslabší.
// Baterie se najdou samy (sensor i binary_sensor s device_class battery), hledání se zapamatuje podle hass.states
// (slabý tablet). Výjimky, vlastní seznam, jen slabé, práh. Zjednodušená: jen záhlaví s počtem slabých.
import { nothing, type PropertyValues } from "lit";
import { ViEntitiesCard, type EntitiesCardConfig, type RowItem } from "./vi-entities-card";
import type { HomeAssistant, HassEntity } from "../core/types";
import { autoColumns, withWidth, type EntityStatus } from "../core/card-base";

export const BATTERY_CARD_TYPE = "vi-battery-card";
export const BATTERY_CARD_EDITOR = "vi-battery-card-editor";

export interface BatteryCardConfig extends EntitiesCardConfig {
  /** Práh slabé baterie v % (výchozí 20). */
  low?: number;
  /** Jen slabé baterie (výchozí ne = všechny, slabé nahoře). */
  only_low?: boolean;
  /** Najít baterie samy (výchozí ano). */
  auto_find?: boolean;
  /** Vlastní seznam baterií (přidá se k nalezeným, nebo je jediný při auto_find: false). */
  entities?: (string | { entity: string; name?: string })[];
  /** Výjimky: entity nebo části názvu (např. „telefon“). */
  exclude?: string[];
  /** Nejvýš tolik řádků (výchozí bez omezení). */
  max_rows?: number;
  /** Řazení: od nejslabší (výchozí), nebo podle názvu. */
  sort?: "level" | "name";
}

export interface BatteryRow {
  entity: string;
  name: string;
  /** Úroveň v %; binární čidlo: 0 = slabá, 100 = v pořádku. */
  level?: number;
  charging?: boolean;
  low: boolean;
}

/** Je entita baterie? (sensor v %, binární „slabá baterie“). */
export function isBattery(id: string, st: HassEntity | undefined): boolean {
  if (!st || st.attributes?.device_class !== "battery") return false;
  return id.startsWith("binary_sensor.") || (id.startsWith("sensor.") && st.attributes?.unit_of_measurement === "%");
}

/** Název bez „Baterie“ / „Battery“ na konci (zbytečně dlouhé názvy). */
export function batteryName(hass: HomeAssistant | undefined, id: string): string {
  const st = hass?.states?.[id];
  const dev = hass?.devices?.[hass?.entities?.[id]?.device_id ?? ""];
  const raw = String(st?.attributes?.friendly_name ?? dev?.name ?? id.split(".")[1] ?? id);
  const cut = raw.replace(/\s*[-–:]?\s*(battery( level| low)?|baterie( slabá)?|akku|batterie)\s*$/i, "").trim();
  return cut || raw;
}

/** Úroveň v % a slabá? */
export function batteryLevel(st: HassEntity | undefined, low: number): { level?: number; low: boolean } {
  if (!st || ["unknown", "unavailable"].includes(st.state)) return { low: false };
  if (st.entity_id.startsWith("binary_sensor.")) return { level: st.state === "on" ? 0 : 100, low: st.state === "on" };
  const n = Number(st.state);
  return Number.isFinite(n) ? { level: Math.max(0, Math.min(100, n)), low: n <= low } : { low: false };
}

const cache = new WeakMap<object, string[]>();

/** Všechny baterie v HA (zapamatované podle objektu hass.states – hledání jen po změně stavů). */
export function findBatteries(hass: HomeAssistant | undefined): string[] {
  const states = hass?.states;
  if (!states) return [];
  const hit = cache.get(states);
  if (hit) return hit;
  const out = Object.keys(states).filter((id) => isBattery(id, states[id]));
  cache.set(states, out);
  return out;
}

/** Řádky baterií: nalezené + vlastní, bez výjimek, seřazené (slabé nahoře). */
export function batteryRows(hass: HomeAssistant | undefined, c: BatteryCardConfig): BatteryRow[] {
  const low = Number.isFinite(c.low) ? Number(c.low) : 20;
  const names = new Map<string, string>();
  const own = (Array.isArray(c.entities) ? c.entities : [])
    .map((x) => {
      if (typeof x === "string") return x;
      if (x && typeof x === "object" && typeof x.entity === "string") {
        if (x.name) names.set(x.entity, x.name);
        return x.entity;
      }
      return "";
    })
    .filter(Boolean);
  const ids = [...new Set([...(c.auto_find === false ? [] : findBatteries(hass)), ...own])];
  const ex = (Array.isArray(c.exclude) ? c.exclude : []).filter((x): x is string => typeof x === "string" && !!x).map((x) => x.toLowerCase());
  const rows: BatteryRow[] = [];
  for (const id of ids) {
    const name = names.get(id) ?? batteryName(hass, id);
    if (ex.some((x) => id.toLowerCase() === x || id.toLowerCase().includes(x) || name.toLowerCase().includes(x))) continue;
    const st = hass?.states?.[id];
    const lv = batteryLevel(st, low);
    rows.push({ entity: id, name, level: lv.level, low: lv.low, charging: st?.attributes?.battery_charging === true || st?.attributes?.charging === true });
  }
  const byName = (a: BatteryRow, b: BatteryRow) => a.name.localeCompare(b.name);
  rows.sort(c.sort === "name" ? byName : (a, b) => (a.level ?? 101) - (b.level ?? 101) || byName(a, b));
  const list = c.only_low ? rows.filter((r) => r.low) : rows;
  const max = Number(c.max_rows);
  return Number.isFinite(max) && max > 0 ? list.slice(0, max) : list;
}

/** Ikona baterie podle úrovně (mdi:battery-10 … mdi:battery, slabá, nabíjí). */
export function batteryIcon(level: number | undefined, charging?: boolean): string {
  if (level === undefined) return "mdi:battery-unknown";
  if (charging) return level >= 95 ? "mdi:battery-charging-100" : `mdi:battery-charging-${Math.max(10, Math.round(level / 10) * 10)}`;
  if (level <= 5) return "mdi:battery-alert-variant-outline";
  if (level >= 95) return "mdi:battery";
  return `mdi:battery-${Math.max(10, Math.round(level / 10) * 10)}`;
}

export class ViBatteryCard extends ViEntitiesCard {
  private own: BatteryCardConfig = {} as BatteryCardConfig;
  private builtFor?: object;
  private list: BatteryRow[] = [];

  static getConfigElement(): HTMLElement {
    return document.createElement(BATTERY_CARD_EDITOR);
  }

  static getStubConfig(): Record<string, unknown> {
    return {};
  }

  setConfig(config: BatteryCardConfig): void {
    this.own = (config && typeof config === "object" ? { ...config } : {}) as BatteryCardConfig;
    this.builtFor = undefined;
    super.setConfig(this.withRows());
  }

  private get bc(): BatteryCardConfig {
    return this.own;
  }

  private low(): number {
    return Number.isFinite(this.bc.low) ? Number(this.bc.low) : 20;
  }

  /** Konfigurace karty Entity s řádky baterií (barva podle prahů: červená pod prahem, oranžová do dvojnásobku). */
  private withRows(): BatteryCardConfig {
    this.list = batteryRows(this.hass, this.bc);
    const low = this.low();
    const th = [
      { value: 0, color: "var(--vi-status-crit, #ff6b6b)" },
      { value: low + 0.001, color: "var(--vi-status-warn, #ffb43a)" },
      { value: Math.min(100, low * 2) + 0.001, color: "var(--vi-status-ok, #3fcf7a)" },
    ];
    const rows: RowItem[] = this.list.map((r) => ({ entity: r.entity, name: r.name, icon: batteryIcon(r.level, r.charging), control: "value", secondary: "changed", thresholds: r.entity.startsWith("binary_sensor.") ? [{ value: "on", color: th[0].color }] : th }) as RowItem);
    const c = this.bc;
    return { ...c, rows, name: c.name ?? this.t("battery.title"), layout: c.layout === "minimal" ? "compact" : c.layout, elements: { ...(c.elements ?? {}), power_button: false } } as BatteryCardConfig;
  }

  /** Řádky znovu jen při změně stavů (hledání je zapamatované podle hass.states). */
  protected willUpdate(ch: PropertyValues): void {
    if (ch.has("hass") && this.hass?.states && this.builtFor !== this.hass.states) {
      this.builtFor = this.hass.states;
      const next = this.withRows();
      const ids = (r: BatteryCardConfig) => JSON.stringify((r.rows ?? []).map((x) => (typeof x === "string" ? x : [x.entity, x.icon])));
      if (ids(next) !== ids(this.config as BatteryCardConfig)) super.setConfig(next);
    }
    super.willUpdate?.(ch);
  }

  getCardSize(): number {
    return this.bc.layout === "compact" || this.bc.layout === "minimal" ? 1 : Math.max(2, Math.min(10, this.list.length + 1));
  }

  getGridOptions() {
    return withWidth(this.bc.width, { columns: autoColumns(300, "third"), min_columns: 4, rows: "auto" }, "third");
  }

  /** Všechny baterie bez ohledu na počet zobrazených řádků (max_rows), pro souhrn a stav karty. */
  private everything(): BatteryRow[] {
    return batteryRows(this.hass, { ...this.bc, only_low: false, max_rows: undefined });
  }

  protected headerIcon(icon: string): string {
    if (this.bc.icon) return icon;
    return this.everything().some((r) => r.low) ? "mdi:battery-alert-variant-outline" : "mdi:battery-high";
  }

  /** Zvýrazněná (zapnutá) karta = něco je slabé. */
  protected mainStatus(): EntityStatus {
    return this.everything().some((r) => r.low) ? "on" : "off";
  }

  /** „2 slabé z 14“ / „Vše v pořádku · 14 baterií“. */
  protected stateText(): string {
    const rows = this.everything();
    const all = rows.length;
    const n = rows.filter((r) => r.low).length;
    if (!all) return this.t("battery.none");
    const text = n ? this.t("battery.low_count", { n: String(n), all: String(all) }) : this.t("battery.all_ok", { all: String(all) });
    const own = this.bc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected emptyRows(): unknown {
    return nothing;
  }

  protected hasHeaderState(): boolean {
    return true;
  }

  protected validateConfig(): string {
    return "";
  }
}
