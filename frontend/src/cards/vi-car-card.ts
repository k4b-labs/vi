// Karta Auto (vi-car-card, 8. 12. 2026, průzkum docs/vyzkum/auto.md). Postavená stejně jako Robot na kartě
// Rolety (dědí, nic se nekopíruje): záhlaví, řada tlačítek, štítky, Další hodnoty, podoby. Entity auta karta
// najde sama u téhož zařízení (registr HA); každou jde přepsat. Na kartě: obrázek auta, dojezd a proužek
// baterie / paliva, nabíjení s limitem, Zamknout / Odemknout, klimatizace a další přepínače, otevřené dveře
// a okna, slabé pneumatiky.
import { changedAt } from "../core/last-change";
import { ICON_CHOICES_CAR } from "./vi-heating-card";
import { css, html, nothing, type TemplateResult } from "lit";
import { ViCoverCard, type CoverCardConfig } from "./vi-cover-card";
import type { CardSection } from "./vi-mode-card";
import type { HomeAssistant, HassEntity } from "../core/types";
import type { EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import type { StatusChip } from "../parts/status-chips";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { renderModes } from "../parts/modes";
import { EmbeddedPicture } from "../parts/embedded-picture";
import { pictureEntities } from "./vi-picture-card";
import { renderTabs } from "../parts/tabs";
import { createCard } from "../core/create-card";
import { openPopup } from "../parts/popup";
import { cableImage } from "../parts/car-cable";
import { serviceDue as carService } from "../parts/service";
export { serviceDue as carService } from "../parts/service";
import { CAR_POS, carTopStyles, guessCorner, guessPos, renderCarTop, type CarPos, type Corner } from "../parts/car-top";
import { BATTERY_DEFAULT, BATTERY_STATS, CAR_STATS, type BatteryStat, type CarStat, type CarStatsConfig } from "../parts/car-stats-view";
import type { CarPeriod } from "../parts/car-stats";
import { renderPresets, type PresetItem } from "../parts/presets";
import { renderSlider } from "../parts/slider";
import { press } from "../parts/press";
import { LOCK_BUTTONS, LockRunner, lockButtonText, lockStyles, lockActive, lockCmdIcon, type LockCmd } from "../parts/lock-control";
import { snapshotUrl } from "../parts/camera-view";
import { relTime, valueOf } from "../core/value-items";
import { tv } from "../tokens/tokens";
import { viAsset } from "../core/assets";
import { deviceProblemChips, deviceSiblings, renderProgressBar } from "../parts/device-info";

export const CAR_CARD_TYPE = "vi-car-card";
export const CAR_CARD_EDITOR = "vi-car-card-editor";
export const CAR_DOMAINS = ["lock", "device_tracker", "sensor", "binary_sensor", "climate", "cover", "switch", "input_boolean", "input_number"];

/** Role entit auta: každá je volitelná, bez ní karta hledá u zařízení hlavní entity. */
export const CAR_ROLES = [
  "lock",
  "level",
  "range",
  "fuel",
  "fuel_range",
  "charging",
  "plug",
  "power",
  "time",
  "limit",
  "charge_switch",
  "climate",
  "location",
  "odometer",
  "service",
  "flash",
  "horn",
  "trunk",
  "current",
  "energy",
  "energy_added",
  "home_energy",
  "solar_energy",
  "charge_mode",
  "departure",
  "precondition",
  "consumption",
  "soh",
  "capacity",
  "temp",
  "cell_min",
  "cell_max",
  "balancing",
  "v12",
  "trip_distance",
  "trip_duration",
  "trip_speed",
  "trip_consumption",
  "map",
] as const;
export type CarRole = (typeof CAR_ROLES)[number];

export const CAR_ROLE_DOMAINS: Record<CarRole, string[]> = {
  lock: ["lock"],
  level: ["sensor", "input_number", "number"],
  range: ["sensor", "input_number"],
  fuel: ["sensor", "input_number", "number"],
  fuel_range: ["sensor", "input_number"],
  charging: ["binary_sensor", "sensor", "input_boolean", "input_select"],
  plug: ["binary_sensor", "sensor", "input_boolean"],
  power: ["sensor", "input_number"],
  time: ["sensor", "input_number", "input_datetime"],
  limit: ["number", "input_number"],
  charge_switch: ["switch", "input_boolean"],
  climate: ["climate", "switch", "input_boolean"],
  location: ["device_tracker", "person", "input_select", "sensor"],
  odometer: ["sensor", "input_number"],
  service: ["sensor", "input_number", "input_datetime"],
  flash: ["button", "script", "input_button"],
  horn: ["button", "script", "input_button"],
  trunk: ["cover", "button", "script", "lock", "input_button", "input_boolean", "switch"],
  current: ["number", "input_number", "sensor"],
  energy: ["sensor", "input_number", "number"],
  energy_added: ["sensor", "input_number", "number"],
  home_energy: ["sensor", "input_number", "number"],
  solar_energy: ["sensor", "input_number", "number"],
  charge_mode: ["select", "input_select"],
  departure: ["input_datetime", "time", "datetime", "sensor"],
  precondition: ["switch", "input_boolean"],
  consumption: ["sensor", "input_number", "number"],
  soh: ["sensor", "input_number", "number"],
  capacity: ["sensor", "input_number", "number"],
  temp: ["sensor", "input_number", "number"],
  cell_min: ["sensor", "input_number", "number"],
  cell_max: ["sensor", "input_number", "number"],
  balancing: ["binary_sensor", "input_boolean"],
  v12: ["sensor", "input_number", "number"],
  trip_distance: ["sensor", "input_number", "number"],
  trip_duration: ["sensor", "input_number", "number"],
  trip_speed: ["sensor", "input_number", "number"],
  trip_consumption: ["sensor", "input_number", "number"],
  map: ["device_tracker", "person"],
};

export type CarAction = "climate" | "charge" | "flash" | "horn";
export const CAR_ACTIONS: CarAction[] = ["climate", "charge", "flash", "horn"];

/** Hodnoty nad proužky (koment 621): pořadí = zleva doprava (1 vlevo, 2 vlevo a vpravo, 3 i uprostřed). */
export type CarValue = "level" | "range" | "odometer" | "fuel_range" | "fuel";
export const CAR_VALUES: CarValue[] = ["level", "range", "odometer", "fuel_range", "fuel"];

/** Výchozí hodnoty: elektromobil „64 % · 312 km“, hybrid a spalovací dojezdy. */
export function carValueDefault(e: Partial<Record<CarRole, string>>): CarValue[] {
  return e.level && !e.fuel && !e.fuel_range ? ["level", "range"] : ["range", "fuel_range"];
}

/** Hodnoty nad proužky (výchozí dojezdy, najeto jen na přání), jen ty, pro které je entita. */
export function carValueItems(c: Pick<CarCardConfig, "range_values"> | undefined, e: Partial<Record<CarRole, string>>): { value?: CarValue; entity: string; name?: string }[] {
  const raw: CarValueItem[] = Array.isArray(c?.range_values) ? c!.range_values : carValueDefault(e);
  const out: { value?: CarValue; entity: string; name?: string }[] = [];
  for (const x of raw) {
    const item = typeof x === "string" ? { value: x } : x && typeof x === "object" ? x : undefined;
    if (!item) continue;
    const entity = ("entity" in item && item.entity) || (item.value && CAR_VALUES.includes(item.value) ? e[item.value] : undefined);
    if (entity) out.push({ ...item, entity });
  }
  return out;
}

export function carBars(c: Pick<CarCardConfig, "bars"> | undefined, e: Partial<Record<CarRole, string>>): { value: CarBar; name?: string }[] {
  const raw: CarBarItem[] = Array.isArray(c?.bars) ? c!.bars : ["level", "fuel"];
  return raw.map((x) => (typeof x === "string" ? { value: x } : x)).filter((x) => x && (x.value === "level" || x.value === "fuel") && !!e[x.value]);
}

export type CarListItem = string | { entity: string; name?: string; pos?: CarPos | Corner };

/** Hodnota nad proužky: klíč auta, vlastní název (koment 622) a případně jiná entita. */
export type CarValueItem = CarValue | { value?: CarValue; entity?: string; name?: string };
export type CarBar = "level" | "fuel";
export type CarBarItem = CarBar | { value: CarBar; name?: string };
/** Dlaždice: zámek, kufr, přepínače, nebo vlastní tlačítko. */
export type CarTile = "lock" | "trunk" | CarAction | { entity: string; name?: string; icon?: string };
export const CAR_TILES = ["lock", "climate", "charge", "trunk", "flash", "horn"] as const;
export type CarChargeMode = { option?: string; entity?: string; name?: string; icon?: string };
export type CarClimatePreset = { name?: string; temp?: number; entity?: string; icon?: string };
export type CarTab = "car" | "charge" | "stats";
export const CAR_TABS: CarTab[] = ["car", "charge", "stats"];

export interface CarCardConfig extends CoverCardConfig {
  lock_entity?: string;
  level_entity?: string;
  range_entity?: string;
  fuel_entity?: string;
  fuel_range_entity?: string;
  charging_entity?: string;
  plug_entity?: string;
  power_entity?: string;
  time_entity?: string;
  limit_entity?: string;
  charge_switch_entity?: string;
  climate_entity?: string;
  location_entity?: string;
  odometer_entity?: string;
  service_entity?: string;
  flash_entity?: string;
  horn_entity?: string;
  trunk_entity?: string;
  current_entity?: string;
  energy_entity?: string;
  energy_added_entity?: string;
  home_energy_entity?: string;
  solar_energy_entity?: string;
  charge_mode_entity?: string;
  departure_entity?: string;
  precondition_entity?: string;
  consumption_entity?: string;
  soh_entity?: string;
  capacity_entity?: string;
  temp_entity?: string;
  cell_min_entity?: string;
  cell_max_entity?: string;
  balancing_entity?: string;
  v12_entity?: string;
  trip_distance_entity?: string;
  trip_duration_entity?: string;
  trip_speed_entity?: string;
  trip_consumption_entity?: string;
  map_entity?: string;
  /** Obrázek auta (/local/…, adresa) nebo entita image / camera. */
  car_image?: string;
  image_entity?: string;
  range_values?: CarValueItem[];
  bars?: CarBarItem[];
  /** Proužek: tenký (výchozí), nebo široký s hodnotami uvnitř (běží při nabíjení). */
  bar_style?: "thin" | "wide";
  /** Krok posuvníku limitu v % (výchozí krok z auta, koment 620). */
  limit_step?: number;
  /** Nejvyšší výška obrázku v px (výchozí 260), šířka v % karty, zarovnání a posun (koment 625). */
  picture_size?: number;
  picture_width?: number;
  picture_align?: "left" | "center" | "right";
  picture_offset?: number;
  /** Jiný obrázek podle stavu (návrh 44, bod 5). */
  images?: { charging?: string; climate?: string; unlocked?: string; open?: string };
  /** Efekty na obrázku podle stavu (kabel, vzduch, obrys). */
  picture_fx?: boolean;
  /** Tok energie po kabelu na autě od Vi při nabíjení (výchozí zapnuto). */
  cable_anim?: boolean;
  /** Obrázek s prvky, plochami a vrstvami: nastavení Obrázkové karty (body 4 a 5). */
  picture_card?: Record<string, unknown>;
  /** Další hodnoty jako štítky s ikonou (bod 3). */
  values_style?: "list" | "chips";
  /** Tlačítka v řadách (výchozí), nebo dlaždice v jedné řadě (bod 6). */
  buttons_layout?: "rows" | "tiles";
  tiles?: CarTile[];
  /** Pohled shora: auto (výchozí, jen když je něco otevřené), vždy pod obrázkem, místo seznamů, ne. */
  top_view?: "auto" | "off" | "below" | "instead";
  /** Mapa HA: štítek (okno), na kartě, skrytá (výchozí). */
  map_show?: "chip" | "card" | "hidden";
  /** Nabíjení: řádek (výchozí), nebo panel (bod 8). */
  charge_style?: "line" | "panel";
  /** Kapacita baterie v kWh, objem nádrže v l, ceny (číslo nebo entita) a měna. */
  battery_kwh?: number;
  tank_l?: number;
  price_kwh?: number | string;
  price_l?: number | string;
  currency?: string;
  /** Režimy nabíjení (bez seznamu volby entity charge_mode). */
  charge_modes?: CarChargeMode[];
  limit_presets?: (number | { name?: string; value: number })[];
  climate_presets?: CarClimatePreset[];
  /** Záložky na kartě a jejich pořadí (bez volby bez záložek). */
  tabs?: CarTab[];
  /** Statistiky a jejich pořadí (bez volby žádné; podoba Statistiky = všechny dostupné). */
  stats?: CarStat[];
  stats_period?: CarPeriod;
  battery_stats?: BatteryStat[];
  /** Dveře, okna, kufr, kapota (bez volby nalezené u zařízení; prázdný seznam = žádné). */
  openings?: CarListItem[];
  openings_show?: "open" | "all" | "hidden";
  /** Tlaky pneumatik. */
  tires?: CarListItem[];
  tires_show?: "low" | "all" | "hidden";
  /** Pod kolik barů je pneumatika podhuštěná (výchozí 2,1). */
  tire_min?: number;
  /** Pod kolik % je baterie nebo palivo nízké (výchozí 20). */
  level_low?: number;
  /** Kolik dní / km před servisem ukázat štítek (výchozí 30 dní, 1500 km). */
  service_days?: number;
  service_km?: number;
  /** Přepínače pod tlačítky (výchozí klimatizace a nabíjení, když jsou). */
  commands?: CarAction[];
  car_rules?: Partial<Record<"lock" | "unlock" | "picture" | "bar" | CarAction, AnimRule[]>>;
  texts?: CoverCardConfig["texts"] & { location?: boolean; changed?: boolean; level?: boolean };
  elements?: CoverCardConfig["elements"] & { picture?: boolean; range?: boolean; charge?: boolean; limit?: boolean; actions?: boolean; openings?: boolean; tires?: boolean };
}

const BAD = ["unavailable", "unknown", "none", ""];

const keyOf = (hass: HomeAssistant | undefined, id: string): string => `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)}`.toLowerCase();

/** Najde entity auta u zařízení hlavní entity (i hlavní entita sama může být některou z rolí). */
export function carFind(hass: HomeAssistant | undefined, entity: string | undefined): Partial<Record<CarRole, string>> {
  const out: Partial<Record<CarRole, string>> = {};
  if (!entity) return out;
  const ids = [entity, ...deviceSiblings(hass, entity)].filter((id) => hass?.states?.[id]);
  const st = (id: string) => hass!.states[id];
  const dc = (id: string) => String(st(id).attributes?.device_class ?? "");
  const unit = (id: string) => String(st(id).attributes?.unit_of_measurement ?? "").toLowerCase();
  const find = (domains: string[], test: (id: string, k: string) => boolean) => ids.find((id) => domains.includes(id.split(".")[0]) && test(id, keyOf(hass, id)));
  const set = (role: CarRole, id: string | undefined) => {
    if (id) out[role] = id;
  };
  set("lock", find(["lock"], (_id, k) => !/charg|port|cable|plug|flap/.test(k)));
  const aux = /12v|12_v|aux|starter|key|phone|card|low_voltage/;
  const battery = ids.filter((id) => id.startsWith("sensor.") && unit(id) === "%" && !aux.test(keyOf(hass, id)) && !/fuel|palivo|tank|target|limit/.test(keyOf(hass, id)));
  set("level", battery.find((id) => /soc|state_of_charge|ev_battery|battery_level|traction|high_voltage/.test(keyOf(hass, id))) ?? battery.find((id) => dc(id) === "battery"));
  set("fuel", find(["sensor"], (id, k) => /fuel|tank|palivo/.test(k) && unit(id) === "%"));
  const ranges = ids.filter((id) => id.startsWith("sensor.") && ["km", "mi"].includes(unit(id)) && /range|dojezd|distance_to_empty/.test(keyOf(hass, id)));
  const fuelR = ranges.find((id) => /fuel|petrol|gas|diesel|combustion/.test(keyOf(hass, id)));
  const elR = ranges.find((id) => /elec|ev_|battery|_ev\b/.test(keyOf(hass, id)));
  const totalR = ranges.find((id) => /total|combined/.test(keyOf(hass, id)));
  if (out.level) set("range", elR ?? ranges.find((id) => id !== fuelR && id !== totalR) ?? totalR);
  else set("range", totalR ?? fuelR ?? ranges[0]);
  if (out.level && out.fuel) set("fuel_range", fuelR);
  set("charging", find(["binary_sensor"], (id) => dc(id) === "battery_charging") ?? find(["binary_sensor", "sensor"], (id, k) => /charging(_status|_state)?$|is_charging/.test(k) && !unit(id)));
  set("plug", find(["binary_sensor"], (id, k) => dc(id) === "plug" || /plug|charger_connected|cable/.test(k)));
  set("power", find(["sensor"], (id, k) => /charg/.test(k) && (dc(id) === "power" || unit(id) === "kw")));
  set("time", find(["sensor"], (_id, k) => /time_to_full|charg\w*_remaining|remaining_charg|estimated_charg|charging_end|charge_end|time_to_charge/.test(k)));
  set("limit", find(["number", "input_number"], (_id, k) => /charge_limit|target_soc|charge_target|charging_limit|target_charge/.test(k)));
  set("charge_switch", find(["switch"], (_id, k) => /charg/.test(k) && !/port|schedule|limit|lock/.test(k)));
  set("climate", find(["climate"], () => true) ?? find(["switch"], (_id, k) => /climat|precondition|preheat|heater|air_condition|defrost/.test(k)));
  set("location", find(["device_tracker"], () => true));
  set("odometer", find(["sensor"], (_id, k) => /odometer|mileage|tachometer/.test(k)));
  set("service", find(["sensor"], (_id, k) => /service|inspection|maintenance|servis|oil_change/.test(k)));
  set("flash", find(["button"], (_id, k) => /flash|lights/.test(k)));
  set("trunk", find(["cover", "button"], (_id, k) => /trunk|tailgate|liftgate|boot|kufr/.test(k)));
  set("current", find(["number"], (id, k) => /charg/.test(k) && unit(id) === "a"));
  set("energy_added", find(["sensor"], (_id, k) => /energy_added|charge_energy|session_energy|charged_energy/.test(k)));
  set("charge_mode", find(["select"], (_id, k) => /charg\w*_mode|charge_mode/.test(k)));
  set("consumption", find(["sensor"], (id, k) => /consumption|spotreb/.test(k) && /100|km|wh/.test(unit(id)) && !/trip|last/.test(k)));
  set("soh", find(["sensor"], (_id, k) => /state_of_health|battery_health|_soh\b/.test(k)));
  set("capacity", find(["sensor"], (id, k) => /capacity/.test(k) && unit(id) === "kwh"));
  set("temp", find(["sensor"], (id, k) => /batt/.test(k) && /temp/.test(k) && unit(id).includes("°")));
  set("cell_min", find(["sensor"], (_id, k) => /cell/.test(k) && /min|low/.test(k)));
  set("cell_max", find(["sensor"], (_id, k) => /cell/.test(k) && /max|high/.test(k)));
  set("balancing", find(["binary_sensor"], (_id, k) => /balanc/.test(k)));
  set("v12", find(["sensor"], (_id, k) => /12v|12_v|aux\w*_battery|low_voltage/.test(k)));
  set("trip_distance", find(["sensor"], (_id, k) => /trip|last_drive/.test(k) && /distance|mileage/.test(k)));
  set("trip_duration", find(["sensor"], (_id, k) => /trip|last_drive/.test(k) && /duration|time/.test(k)));
  set("trip_speed", find(["sensor"], (_id, k) => /trip|last_drive/.test(k) && /speed/.test(k)));
  set("trip_consumption", find(["sensor"], (_id, k) => /trip|last_drive/.test(k) && /consumption/.test(k)));
  set("map", out.location?.startsWith("device_tracker.") ? out.location : undefined);
  set("horn", find(["button"], (_id, k) => /horn|honk/.test(k)));
  return out;
}

/** Obrázek pro kreslení: s kabelem (nabíjecí), ať je po čem obkreslit cestu. */
export function carDrawImage(hass: HomeAssistant | undefined, c: CarCardConfig): string {
  if (c.images?.charging) return c.images.charging;
  const st = c.image_entity ? hass?.states?.[c.image_entity] : undefined;
  if (st && st.state !== "unavailable") return snapshotUrl(st);
  return c.car_image || viAsset("auto/auto-nabijeni.webp");
}

/** Entity auta: ruční volba má přednost před nalezenou. */
export function carEntities(hass: HomeAssistant | undefined, c: CarCardConfig | undefined): Partial<Record<CarRole, string>> {
  const out = carFind(hass, c?.entity);
  for (const r of CAR_ROLES) {
    const v = (c as unknown as Record<string, unknown> | undefined)?.[`${r}_entity`];
    if (typeof v === "string" && v) out[r] = v;
  }
  return out;
}

const listIds = (list: unknown): string[] =>
  Array.isArray(list) ? list.map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? String((x as { entity?: unknown }).entity ?? "") : "")).filter(Boolean) : [];

const listName = (list: unknown, id: string): string | undefined => {
  const x = Array.isArray(list) ? list.find((e) => e && typeof e === "object" && (e as { entity?: string }).entity === id) : undefined;
  return (x as { name?: string } | undefined)?.name || undefined;
};

/** Dveře, okna, kufr, kapota: nastavené, jinak čidla a „cover“ okna téhož zařízení. */
export function carOpenings(hass: HomeAssistant | undefined, c: CarCardConfig | undefined): string[] {
  if (Array.isArray(c?.openings)) return listIds(c!.openings);
  if (!c?.entity) return [];
  return deviceSiblings(hass, c.entity).filter((id) => {
    const k = keyOf(hass, id);
    if (/charg|port|flap/.test(k)) return false;
    if (id.startsWith("cover.")) return true;
    if (!id.startsWith("binary_sensor.")) return false;
    return ["door", "window", "opening", "garage_door"].includes(String(hass?.states?.[id]?.attributes?.device_class)) || /hood|bonnet|trunk|boot|tailgate|sunroof|frunk/.test(k);
  });
}

export const isOpen = (st: HassEntity | undefined): boolean => ["on", "open", "opening"].includes(String(st?.state));

/** Tlaky pneumatik: nastavené, jinak čidla tlaku pneumatik téhož zařízení. */
export function carTires(hass: HomeAssistant | undefined, c: CarCardConfig | undefined): string[] {
  if (Array.isArray(c?.tires)) return listIds(c!.tires);
  if (!c?.entity) return [];
  return deviceSiblings(hass, c.entity).filter((id) => id.startsWith("sensor.") && /tire|tyre|pneu/.test(keyOf(hass, id)) && /bar|kpa|psi|hpa/i.test(String(hass?.states?.[id]?.attributes?.unit_of_measurement ?? "")));
}

/** Tlak v barech (kPa, psi, hPa), nebo undefined. */
export function toBar(st: HassEntity | undefined): number | undefined {
  const v = Number(st?.state);
  if (!st || BAD.includes(String(st.state)) || !Number.isFinite(v)) return undefined;
  const u = String(st.attributes?.unit_of_measurement ?? "bar").toLowerCase();
  return u === "kpa" ? v / 100 : u === "psi" ? v / 14.5038 : u === "hpa" ? v / 1000 : v;
}

/** Nabíjí se? (binární čidlo, nebo textový stav „charging“). */
export function carCharging(st: HassEntity | undefined): boolean {
  const s = String(st?.state ?? "").toLowerCase();
  return s === "on" || (/charg/.test(s) && !/not|dis|complete|finished|stopped|no_/.test(s));
}

/** Je klimatizace zapnutá? */
export const carClimateOn = (st: HassEntity | undefined): boolean => !!st && !BAD.includes(st.state) && st.state !== "off";

/** Přepínače karty: vybrané, jinak klimatizace a nabíjení; jen ty, které mají entitu. */
export function carActions(c: Pick<CarCardConfig, "commands"> | undefined, e: Partial<Record<CarRole, string>>): CarAction[] {
  const want = Array.isArray(c?.commands) ? c!.commands.filter((x) => CAR_ACTIONS.includes(x)) : (["climate", "charge"] as CarAction[]);
  return [...new Set(want)].filter((a) => !!e[a === "charge" ? "charge_switch" : a]);
}

/** Části jednotlivých záložek. */
const TAB_PARTS: Record<CarTab, CardSection[]> = {
  car: ["photo", "topview", "range", "values", "modes", "covers", "tires", "map"],
  charge: ["range", "charge"],
  stats: ["stats"],
};

/** Statistiky, které karta ukáže: zvolené; v podobě Statistiky a na záložce bez volby ty, na které jsou data. */
export function carStatList(c: Pick<CarCardConfig, "stats" | "layout" | "tabs"> | undefined, e: Partial<Record<CarRole, string>>): CarStat[] {
  if (Array.isArray(c?.stats)) return [...new Set(c!.stats.filter((x) => CAR_STATS.includes(x)))];
  if ((c?.layout as string) !== "stats" && !c?.tabs?.includes("stats")) return [];
  return [
    ...(e.odometer ? (["consumption"] as CarStat[]) : []),
    ...(e.fuel ? (["refuel"] as CarStat[]) : []),
    ...(e.level ? (["charging", "battery"] as CarStat[]) : []),
    ...(e.odometer ? (["trips"] as CarStat[]) : []),
  ];
}

/** Části, které podoba karty sama vypíná (jdou v Rozložení doplnit). */
export const CAR_LAYOUT_OFF: Record<string, string[]> = {
  overview: ["buttons", "actions", "charge", "openings", "tires"],
  stats: ["picture", "range", "buttons", "actions", "charge", "openings", "tires", "values"],
};

export class ViCarCard extends ViCoverCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(CAR_CARD_EDITOR);
  }

  /** Nová karta: zámek auta (jinak poloha s baterií nebo dojezdem téhož zařízení); odemknutí s potvrzením. */
  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const isCar = (id: string) => {
      const f = carFind(hass, id);
      return !!(f.range || f.odometer || f.fuel);
    };
    const id = ids.find((x) => x.startsWith("lock.") && isCar(x)) ?? ids.find((x) => x.startsWith("device_tracker.") && isCar(x)) ?? ids.find((x) => x.startsWith("sensor.") && /range|odometer|dojezd/.test(x)) ?? "";
    return { entity: id, confirm: { turn_on: true } };
  }

  setConfig(config: CarCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as CarCardConfig;
    const layout = c.layout as string | undefined;
    // Přehled: jen obrázek, dojezd a proužky. Statistiky: jen statistiky. Obojí jde v Rozložení doplnit.
    const off = (Object.hasOwn(CAR_LAYOUT_OFF, layout ?? "") ? CAR_LAYOUT_OFF[layout ?? ""] : []);
    const elements: Record<string, boolean | undefined> = { ...(c.elements as Record<string, boolean> | undefined) };
    for (const k of off) if (elements[k] === undefined) elements[k] = false;
    super.setConfig((off.length ? { ...c, elements } : c) as CarCardConfig);
  }

  private get ac(): CarCardConfig {
    return (this.config ?? {}) as CarCardConfig;
  }

  private tab: CarTab = "car";

  private tabList(): CarTab[] {
    const t = this.ac.tabs;
    const list = Array.isArray(t) ? [...new Set(t.filter((x) => CAR_TABS.includes(x)))] : [];
    return this.full() && list.length > 1 ? list : [];
  }

  private activeTab(): CarTab | undefined {
    const list = this.tabList();
    return list.length ? (list.includes(this.tab) ? this.tab : list[0]) : undefined;
  }

  private cacheKey?: unknown[];
  private cache: Partial<Record<CarRole, string>> = {};

  /** Entity auta (hledání jen při změně nastavení nebo registru). */
  private ent(): Partial<Record<CarRole, string>> {
    const key = [this.config, this.hass?.entities, !!this.hass];
    if (!this.cacheKey || key.some((v, i) => v !== this.cacheKey![i])) {
      this.cacheKey = key;
      this.cache = carEntities(this.hass, this.ac);
    }
    return this.cache;
  }

  private of(role: CarRole): HassEntity | undefined {
    const id = this.ent()[role];
    return id ? this.stateOf(id) : undefined;
  }

  private locker = new LockRunner(this, { t: (k, v) => this.t(k, v), hass: () => this.hass, call: (d, s, x) => this.callService(d, s, x), confirm: this.confirm });

  protected watchedEntities() {
    const c = this.ac;
    const rules = Object.values(c.car_rules ?? {}).flatMap((r) => (Array.isArray(r) ? r.map((x) => x?.entity) : []));
    return [...super.watchedEntities(), ...Object.values(this.ent()), ...(c.tiles ?? []).map((t) => (typeof t === "object" ? t.entity : undefined)), ...(c.climate_presets ?? []).map((p) => p?.entity), ...(c.charge_modes ?? []).map((p) => p?.entity), ...deviceSiblings(this.hass, c.entity), ...carOpenings(this.hass, c), ...carTires(this.hass, c), c.image_entity, ...(c.picture_card ? pictureEntities(c.picture_card) : []), ...rules];
  }

  /** „Zapnuto“ (karta svítí): nabíjí se nebo běží klimatizace. */
  protected mainStatus(): EntityStatus {
    const s = super.mainStatus();
    if (s === "none" || s === "missing") return s;
    // Hlavní entita bývá poloha nebo čidlo: nedostupná karta je jen, když nejsou data žádná.
    const any = [this.ac.entity, ...Object.values(this.ent())].some((id) => id && this.stateOf(id) && !BAD.includes(this.stateOf(id)!.state));
    if (!any) return "unavailable";
    return carCharging(this.of("charging")) || carClimateOn(this.of("climate")) ? "on" : "off";
  }

  protected feats() {
    return { position: false, tilt: false, stop: false, open: false, close: false };
  }

  protected defaultPresets(): ActionItem[] {
    return [];
  }

  private num0(role: CarRole): number | undefined {
    const st = this.of(role);
    const v = Number(st?.state);
    return st && !BAD.includes(st.state) && Number.isFinite(v) ? v : undefined;
  }

  private fmtNum(v: number, digits = 0): string {
    return new Intl.NumberFormat(this.hass?.locale?.language ?? this.hass?.language ?? "cs", { maximumFractionDigits: digits }).format(v);
  }

  /** Hodnota s jednotkou („312 km“); prázdné, když není. */
  private valueText(role: CarRole, digits = 0): string {
    const v = this.num0(role);
    if (v === undefined) return "";
    return `${this.fmtNum(v, digits)} ${String(this.of(role)?.attributes?.unit_of_measurement ?? "")}`.trim();
  }

  private openList(): string[] {
    return carOpenings(this.hass, this.ac).filter((id) => isOpen(this.stateOf(id)));
  }

  private openPositions(): Set<CarPos> {
    const c = this.ac;
    const out = new Set<CarPos>();
    for (const id of this.openList()) {
      const own = (Array.isArray(c.openings) ? c.openings.find((x) => typeof x === "object" && x.entity === id) : undefined) as { pos?: CarPos } | undefined;
      const pos = own?.pos && CAR_POS.includes(own.pos) ? own.pos : guessPos(`${this.openingName(id)} ${id}`, this.stateOf(id)?.attributes?.device_class as string | undefined);
      if (pos) out.add(pos);
    }
    return out;
  }

  private openingName(id: string): string {
    const own = listName(this.ac.openings, id);
    if (own) return own;
    const st = this.stateOf(id);
    const full = String(st?.attributes?.friendly_name ?? id);
    const car = this.cardTitle();
    // „Škoda Enyaq Kufr“ → „Kufr“ (název auta v řádku neopakovat).
    const rest = full.toLowerCase().startsWith(`${car.toLowerCase()} `) ? full.slice(car.length + 1) : full;
    return rest.charAt(0).toUpperCase() + rest.slice(1);
  }

  private lowTires(): string[] {
    const min = this.ac.tire_min ?? 2.1;
    return carTires(this.hass, this.ac).filter((id) => {
      const b = toBar(this.stateOf(id));
      return b !== undefined && b < min;
    });
  }

  private full(): boolean {
    return this.ac.layout !== "compact" && this.ac.layout !== "minimal";
  }

  private openingsListed(): boolean {
    const c = this.ac;
    return this.full() && c.elements?.openings !== false && c.openings_show !== "hidden" && !this.topReplaces();
  }

  /** Pohled shora (výchozí „auto“): ukáže se, jen když je něco otevřené nebo podhuštěné. */
  private topShown(): boolean {
    const mode = this.ac.top_view ?? "auto";
    if (!this.full() || mode === "off") return false;
    return mode !== "auto" || this.openPositions().size > 0 || this.lowTires().some((id) => !!guessCorner(`${this.openingName(id)} ${id}`));
  }

  /** Místo seznamů: „instead“ vždy; „auto“, když na obrázku jde ukázat všechno otevřené i podhuštěné. */
  private topReplaces(): boolean {
    const c = this.ac;
    if (c.top_view === "instead") return true;
    if ((c.top_view ?? "auto") !== "auto" || !this.topShown() || c.openings_show === "all" || c.tires_show === "all") return false;
    const open = this.openList();
    return this.openPositions().size >= open.length && this.lowTires().every((id) => !!guessCorner(`${this.openingName(id)} ${id}`));
  }

  /** Otevřené dveře (když nejsou v seznamu), nízká baterie / palivo, pneumatiky, servis, problémy zařízení. */
  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const c = this.ac;
    const warn = "var(--vi-status-warn, #ffb43a)";
    const chip = (entity: string | undefined, name: string, icon: string): StatusChip => ({ kind: "custom", entity, name, icon, color: warn, show: "always", text_attr: "-" });
    const open = this.openList();
    if (open.length && !this.openingsListed())
      out.push(chip(open[0], open.length > 1 ? this.t("car.open_n", { n: String(open.length) }) : this.t("car.open_one", { name: this.openingName(open[0]) }), "mdi:car-door"));
    if (c.layout === "minimal") return out;
    const low = c.level_low ?? 20;
    const lvl = this.num0("level");
    if (lvl !== undefined && lvl <= low && !carCharging(this.of("charging"))) out.push(chip(this.ent().level, this.t("car.battery_low", { n: this.fmtNum(lvl) }), "mdi:battery-alert-variant-outline"));
    const fuel = this.num0("fuel");
    if (fuel !== undefined && fuel <= low) out.push(chip(this.ent().fuel, this.t("car.fuel_low", { n: this.fmtNum(fuel) }), "mdi:gas-station"));
    const tires = this.lowTires();
    if (tires.length && !(this.full() && c.elements?.tires !== false && c.tires_show !== "hidden" && !this.topReplaces()))
      out.push(chip(tires[0], this.t("car.tire_low"), "mdi:car-tire-alert"));
    const s = carService(this.of("service"));
    if (s.days !== undefined && s.days <= (c.service_days ?? 30)) out.push(chip(this.ent().service, s.days < 0 ? this.t("car.service_due") : this.t("car.service_days", { n: String(s.days) }), "mdi:wrench-clock"));
    else if (s.km !== undefined && s.km <= (c.service_km ?? 1500)) out.push(chip(this.ent().service, s.km < 0 ? this.t("car.service_due") : this.t("car.service_km", { n: this.fmtNum(s.km) }), "mdi:wrench-clock"));
    out.push(...deviceProblemChips(this.hass, c.entity));
    if (c.map_show === "chip" && this.ent().map && this.full())
      out.push({ kind: "custom", entity: this.ent().map, name: this.t("car.map"), icon: "mdi:map-marker", color: "var(--vi-color-text, #eef2f5)", show: "always", text_attr: "-" });
    return out;
  }

  private locationText(): string {
    const st = this.of("location");
    if (!st || BAD.includes(st.state)) return "";
    if (st.state === "home") return this.t("car.home");
    return st.state === "not_home" ? this.t("car.away") : st.state;
  }

  private lockWordOf(): string {
    const id = this.ent().lock;
    return id && this.of("lock") ? this.locker.word(id) : "";
  }

  /** Čas do nabití: časové razítko = „hotovo v 14:30“, číslo = „ještě 1 h 20 min“. */
  private chargeTime(): string {
    const st = this.of("time");
    if (!st || BAD.includes(st.state)) return "";
    if (/^\d{4}-\d{2}-\d{2}T/.test(st.state)) {
      const t = new Date(st.state);
      return Number.isFinite(t.getTime()) && t.getTime() > Date.now() ? this.t("car.done_at", { time: t.toLocaleTimeString(this.hass?.locale?.language ?? this.hass?.language ?? "cs", { hour: "2-digit", minute: "2-digit" }) }) : "";
    }
    const v = Number(st.state);
    if (!Number.isFinite(v) || v <= 0) return "";
    const u = String(st.attributes?.unit_of_measurement ?? "min");
    const min = Math.round(u === "h" ? v * 60 : u === "s" ? v / 60 : v);
    return this.t("car.remaining", { time: min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min` });
  }

  /** Stav: „Zamčeno · Doma“, „Nabíjí se · 11 kW“, v malých podobách s dojezdem. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const c = this.ac;
    const small = !this.full();
    const charging = carCharging(this.of("charging"));
    const dist = this.valueText("range") || this.valueText("fuel_range");
    const lvl = this.num0("level") ?? this.num0("fuel");
    if (c.layout === "minimal") return dist || (lvl !== undefined ? `${this.fmtNum(lvl)} %` : this.lockWordOf());
    const open = this.openList().length;
    const parts = [
      small ? dist : "",
      small && c.texts?.level !== false && lvl !== undefined ? `${this.fmtNum(lvl)} %` : "",
      charging ? this.t("car.charging") : "",
      this.lockWordOf(),
      open && !small ? this.t("car.open_short") : "",
      c.texts?.location !== false && !small ? this.locationText() : "",
      c.texts?.changed === true && this.of("lock") ? relTime(changedAt(this.of("lock"), this.hass), this.hass) : "",
    ];
    const text = parts.filter(Boolean).join(" · ") || this.locationText() || dist;
    return c.state_text ? c.state_text.replace(/\{state\}/g, text) : text;
  }

  protected headerIcon(icon: string): string {
    const c = this.ac;
    if (c.icon) return icon;
    return "mdi:car";
  }

  protected cardTitle(): string {
    const c = this.ac;
    if (c.name) return c.name;
    if (!c.entity) return this.t("car.title");
    const dev = this.hass?.entities?.[c.entity]?.device_id;
    const d = dev ? this.hass?.devices?.[dev] : undefined;
    return d?.name_by_user || d?.name || super.cardTitle();
  }

  // ---------- Tlačítka ----------

  private lockCmd(cmd: LockCmd): Promise<void> {
    const id = this.ent().lock;
    return this.locker.run(id ? [id] : [], cmd, this.cardTitle(), this.ac.confirm, this.renderRoot.querySelector<HTMLElement>(".mode[data-flash]"));
  }

  protected async togglePower(): Promise<void> {
    if (!this.ent().lock) return this.openMoreInfo();
    return this.lockCmd(this.of("lock")?.state === "locked" ? "unlock" : "lock");
  }

  protected async press(): Promise<void> {
    return this.togglePower();
  }

  /** Zamknout / Odemknout; minimalistická dlaždice jen jedno tlačítko podle stavu. */
  protected buttons(show: "both" | "icon" | "text", small = false): TemplateResult | typeof nothing {
    const c = this.ac;
    const id = this.ent().lock;
    const st = this.of("lock");
    if (!id) return nothing;
    const off = !st || BAD.includes(st.state);
    const minimal = small && c.layout === "minimal";
    const cmds: LockCmd[] = minimal ? [st?.state === "locked" ? "unlock" : "lock"] : [...LOCK_BUTTONS];
    const items = cmds.map((k) => {
      const r = ruleStyle(pickRule(c.car_rules?.[k as "lock" | "unlock"], this.hass, id));
      return { id: k, label: lockButtonText((x) => this.t(x), k, show === "icon" || minimal ? undefined : st?.state), icon: lockCmdIcon(k), show, cls: r.cls, style: r.style, iconOn: k === "unlock" };
    });
    const busy = ["locking", "unlocking"].includes(String(st?.state));
    return html`<div class="cbar ${small ? "small" : ""} ${busy ? "lk-busy" : ""}">${renderModes({
      items,
      active: minimal ? undefined : lockActive(st?.state),
      label: this.t("car.lock_buttons"),
      width: small ? "inline" : c.buttons?.width,
      animate: c.buttons?.animate,
      lang: this.hass?.locale?.language ?? this.hass?.language,
      disabled: off,
      flash: true,
      onSelect: (x) => void this.lockCmd(x as LockCmd),
    })}</div>`;
  }

  async runCarAction(a: CarAction): Promise<void> {
    const id = this.ent()[a === "charge" ? "charge_switch" : a];
    if (!id) return;
    const [domain] = id.split(".");
    const name = this.t(`car.act_${a}`);
    if (a === "flash" || a === "horn") {
      const conf = this.ac.confirm?.change;
      if (!(await this.confirmGate(conf === true ? this.t("car.confirm_action", { name }) : typeof conf === "string" ? conf.replace(/\{name\}/g, name) : undefined, true, { name }))) return;
      await this.callService(domain === "script" ? "script" : domain === "input_button" ? "input_button" : "button", domain === "script" ? "turn_on" : "press", { entity_id: id });
      return;
    }
    const on = a === "climate" ? carClimateOn(this.stateOf(id)) : this.stateOf(id)?.state === "on";
    await this.callService(domain === "climate" ? "climate" : "homeassistant", on ? "turn_off" : "turn_on", { entity_id: id });
  }

  /** Dlaždice v jedné řadě (bod 6): pořadí z konfigurace. */
  private tileList(): CarTile[] {
    const raw: CarTile[] = Array.isArray(this.ac.tiles) ? this.ac.tiles : ["lock", "climate", "charge", "trunk"];
    const e = this.ent();
    return raw.filter((t) => (typeof t === "string" ? !!e[t === "charge" ? "charge_switch" : t] : !!t?.entity));
  }

  private renderTiles(): TemplateResult | typeof nothing {
    const e = this.ent();
    const list = this.tileList();
    if (!list.length) return nothing;
    return html`<div class="car-tiles" role="group" aria-label=${this.t("car.buttons")}>
      ${list.map((t) => {
        let label: string;
        let icon: string;
        let on: boolean;
        let run: () => void;
        let rule: { cls: string; style: string } = { cls: "", style: "" };
        if (t === "lock") {
          const state = this.of("lock")?.state;
          label = this.lockWordOf();
          icon = lockCmdIcon(state === "locked" ? "lock" : "unlock");
          on = state !== "locked";
          run = () => void this.lockCmd(state === "locked" ? "unlock" : "lock");
          rule = ruleStyle(pickRule(this.ac.car_rules?.[state === "locked" ? "lock" : "unlock"], this.hass, e.lock));
        } else if (t === "trunk") {
          label = this.t("car.trunk");
          icon = "mdi:car-back";
          on = ["open", "on", "unlocked"].includes(String(this.stateOf(e.trunk)?.state));
          run = () => void this.runEntity(e.trunk!, label);
        } else if (typeof t === "string") {
          const id = e[t === "charge" ? "charge_switch" : t]!;
          label = this.t(`car.act_${t}`);
          icon = { climate: "mdi:fan", charge: "mdi:ev-station", flash: "mdi:car-light-high", horn: "mdi:bullhorn-outline" }[t];
          on = t === "climate" ? carClimateOn(this.stateOf(id)) : t === "charge" && this.stateOf(id)?.state === "on";
          run = () => void this.runCarAction(t);
          rule = ruleStyle(pickRule(this.ac.car_rules?.[t], this.hass, id));
        } else {
          const st = this.stateOf(t.entity);
          label = t.name || String(st?.attributes?.friendly_name ?? t.entity);
          icon = t.icon || String(st?.attributes?.icon ?? "mdi:gesture-tap-button");
          on = ["on", "open", "unlocked"].includes(String(st?.state));
          run = () => void this.runEntity(t.entity, label);
        }
        return html`<button type="button" class="car-tile ${on ? "on" : ""} ${rule.cls}" style=${rule.style} aria-pressed=${on} @click=${run}>
          <vi-icon .icon=${icon} .on=${on}></vi-icon><span>${label}</span>
        </button>`;
      })}
    </div>`;
  }

  private renderActions(): TemplateResult | typeof nothing {
    const c = this.ac;
    if (!this.full() || c.elements?.actions === false) return nothing;
    const e = this.ent();
    const acts = carActions(c, e);
    if (!acts.length) return nothing;
    const icons: Record<CarAction, string> = { climate: "mdi:fan", charge: "mdi:ev-station", flash: "mdi:car-light-high", horn: "mdi:bullhorn-outline" };
    const items: PresetItem[] = acts.map((a, i) => {
      const id = e[a === "charge" ? "charge_switch" : a]!;
      const st = this.stateOf(id);
      const on = a === "climate" ? carClimateOn(st) : a === "charge" ? st?.state === "on" : false;
      const temp = a === "climate" && on ? Number(st?.attributes?.temperature) : NaN;
      const r = ruleStyle(pickRule(c.car_rules?.[a], this.hass, id));
      return { ranim: r, name: Number.isFinite(temp) ? `${this.t("car.act_climate")} ${this.fmtNum(temp, 1)}°` : this.t(`car.act_${a}`), valueText: "", value: i, icon: icons[a], on, plain: a === "flash" || a === "horn" };
    });
    return html`<div class="car-actions">${renderPresets({
      items,
      activeIndex: -1,
      label: this.t("car.actions"),
      inline: true,
      onSelect: (_p, i) => void this.runCarAction(acts[i]),
    })}</div>`;
  }

  // ---------- Části karty ----------

  private pictureUrl(): string {
    const c = this.ac;
    const alt = this.openList().length
      ? c.images?.open
      : carCharging(this.of("charging"))
        ? c.images?.charging
        : carClimateOn(this.of("climate"))
          ? c.images?.climate
          : this.of("lock")?.state === "unlocked"
            ? c.images?.unlocked
            : undefined;
    if (alt) return alt;
    if (c.image_entity) {
      const st = this.stateOf(c.image_entity);
      return st && st.state !== "unavailable" ? snapshotUrl(st) : "";
    }
    if (c.car_image) return c.car_image;
    // Bez vlastního obrázku auto od Vi; při nabíjení s kabelem.
    return viAsset(`auto/${carCharging(this.of("charging")) ? "auto-nabijeni" : "auto-3d"}.webp`);
  }

  private ownPicture(): boolean {
    return !!(this.ac.car_image || this.ac.image_entity);
  }

  /** Obrázek s tokem po kabelu: jen přes nabíjecí fotku od Vi (u vlastního obrázku kabel neznáme). */
  private cableFlow(url: string): string {
    // Vlastní nakreslená cesta nahradí vestavěný tok.
    const drawn = (this.ac.picture_card?.flows as { area?: boolean }[] | undefined)?.some((f) => !f.area);
    return !drawn && this.ac.cable_anim !== false && url === viAsset("auto/auto-nabijeni.webp") ? cableImage(this) : "";
  }

  /** Vložená Obrázková karta (prvky, plochy a vrstvy na obrázku auta). */
  private pictureBox = new EmbeddedPicture(() => this.requestUpdate());

  private embeddedPicture(): HTMLElement | undefined {
    const c = this.ac;
    if (!c.picture_card) return undefined;
    const flow = this.cableFlow(this.pictureUrl());
    const charge = this.ent().charging;
    const layers = Array.isArray(c.picture_card.layers) ? c.picture_card.layers : [];
    return this.pictureBox.get(
      {
        ...c.picture_card,
        image: this.pictureUrl() || (c.picture_card.image as string | undefined),
        allow_flows: true,
        icon_choices: ICON_CHOICES_CAR,
        flow_entity: this.ent().power ?? this.ent().charging,
        ...(flow && charge ? { layers: [...layers, { image: flow, entity: charge, state: this.stateOf(charge)?.state }] } : {}),
      },
      this.hass,
    );
  }

  private renderCarPicture(): TemplateResult | typeof nothing {
    const c = this.ac;
    if (!this.full() || c.elements?.picture === false) return nothing;
    // Výchozí auto nahradí při otevření pohled shora (karta neposkočí); vlastní obrázek zůstane.
    if ((c.top_view ?? "auto") === "auto" && !this.ownPicture() && !c.picture_card && this.topShown()) return nothing;
    const url = this.pictureUrl();
    const width = Number(c.picture_width) || 100;
    const offset = Number(c.picture_offset) || 0;
    const size = Number(c.picture_size);
    const align = c.picture_align ?? "center";
    const rule = ruleStyle(pickRule(c.car_rules?.picture, this.hass, c.entity));
    const style = `--vi-car-width:${width}%;${size > 0 ? `--vi-car-picture:${Math.round(size)}px;` : ""}${offset ? `--vi-car-offset:${offset}px;` : ""}${rule.style}`;
    const fx = c.picture_fx
      ? [carCharging(this.of("charging")) ? "fx-charging" : "", carClimateOn(this.of("climate")) ? "fx-climate" : "", this.openList().length ? "fx-open" : this.of("lock")?.state === "unlocked" ? "fx-unlocked" : ""].join(" ")
      : "";
    const embedded = this.embeddedPicture();
    if (embedded) return html`<div class="car-pic embed a-${align} ${fx} ${rule.cls}" part="picture" style=${style}>${embedded}</div>`;
    if (!url) return nothing;
    const flow = this.cableFlow(url);
    const title = this.cardTitle();
    const g = this.gestures("icon", c.entity, title, () => this.openMoreInfo(this.ent().location ?? c.entity));
    const p = press(g.tap, g.hold);
    return html`<div class="car-pic a-${align} ${fx} ${rule.cls}" part="picture" role="button" tabindex="0" aria-label=${title} style=${style}
      @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
      <span class="car-ph"><img src=${url} alt="" />${flow ? html`<img class="car-flow" part="cable" src=${flow} alt="" />` : nothing}</span>
      ${fx.includes("fx-charging") && this.ownPicture() ? html`<span class="car-cable" aria-hidden="true"></span>` : nothing}
      ${fx.includes("fx-climate") ? html`<span class="car-air" aria-hidden="true"><i></i><i></i><i></i></span>` : nothing}
    </div>`;
  }

  /** Dojezd velkým číslem a proužky baterie / paliva (s limitem nabíjení). */
  private renderRange(): TemplateResult | typeof nothing {
    const c = this.ac;
    if (!this.full() || c.elements?.range === false) return nothing;
    const e = this.ent();
    const textOf = (id: string) => {
      const st = this.stateOf(id);
      if (!st || BAD.includes(st.state)) return "";
      const v = Number(st.state);
      return `${Number.isFinite(v) ? this.fmtNum(v) : st.state} ${String(st.attributes?.unit_of_measurement ?? "")}`.trim();
    };
    const items = carValueItems(c, e).filter((x) => textOf(x.entity));
    // Tři vedle sebe: krátké popisky, ať se nelámou.
    const short = items.length > 2;
    const key: Record<CarValue, string> = {
      level: "car.battery",
      fuel: "car.fuel",
      odometer: "car.odometer",
      fuel_range: short ? "car.fuel" : "car.range_fuel",
      range: e.fuel_range ? (short ? "car.battery" : "car.range_electric") : "car.range",
    };
    const label = (x: { value?: CarValue; entity: string; name?: string }) => x.name || (x.value ? this.t(key[x.value]) : String(this.stateOf(x.entity)?.attributes?.friendly_name ?? x.entity));
    const low = c.level_low ?? 20;
    const wide = c.bar_style === "wide";
    const charging = carCharging(this.of("charging"));
    const ranim = ruleStyle(pickRule(c.car_rules?.bar, this.hass, e.level ?? c.entity));
    const bars = carBars(c, e).flatMap((bar) => {
      const v = this.num0(bar.value);
      if (v === undefined) return [];
      const name = bar.name || this.t(bar.value === "level" ? "car.battery" : "car.fuel");
      const limit = bar.value === "level" ? this.num0("limit") : undefined;
      const run = charging && bar.value === "level";
      // Procenta už jsou velkým číslem nad proužkem: bez popisku.
      const bare = items.some((x) => x.value === bar.value);
      if (!wide) return [renderProgressBar({ label: name, text: `${this.fmtNum(v)} %`, pct: v, marker: limit, low: v <= low, bare })];
      const dist = this.valueText(bar.value === "level" ? "range" : e.level ? "fuel_range" : "range");
      return [
        html`<div class="car-wide ${v <= low ? "low" : ""} ${run ? "run" : ""}" role="progressbar" aria-label=${name} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(v)}>
          <i style="width:${Math.max(0, Math.min(100, v))}%"></i>
          ${limit !== undefined ? html`<u style="left:${Math.max(0, Math.min(100, limit))}%"></u>` : nothing}
          <span><b>${this.fmtNum(v)} % ${run ? this.t("car.charging").toLowerCase() : name}</b><b>${dist}</b></span>
        </div>`,
      ];
    });
    if (!items.length && !bars.length) return nothing;
    return html`<div class="car-range ${ranim.cls}" style=${ranim.style} part="range">
      ${items.length
        ? html`<div class="car-dist n${items.length}">
            ${items.map((x) => {
              const np = press(() => this.moreInfoOf(x.entity));
              return html`<span class="car-d" role="button" tabindex="0" @pointerdown=${np.down} @pointermove=${np.move} @pointerup=${np.up} @pointercancel=${np.up} @click=${np.click} @keydown=${np.keydown}
                ><b>${textOf(x.entity)}</b><small>${label(x)}</small></span
              >`;
            })}
          </div>`
        : nothing}
      ${bars}
    </div>`;
  }

  /** Odhad času do limitu z výkonu a kapacity, když auto čas nehlásí. */
  private estimate(): string {
    const kwh = Number(this.ac.battery_kwh);
    const level = this.num0("level");
    let power = this.num0("power");
    if (String(this.of("power")?.attributes?.unit_of_measurement ?? "").toLowerCase() === "w" && power !== undefined) power /= 1000;
    if (!kwh || level === undefined || !power || power <= 0) return "";
    const min = Math.round((((this.num0("limit") ?? 100) - level) / 100) * kwh * (60 / power) * 1.08);
    if (min <= 0) return "";
    return this.t("car.estimate", { time: min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min` });
  }

  private setNumberValue(id: string, value: number): void {
    void this.callService(id.split(".")[0], "set_value", { entity_id: id, value });
  }

  private drag: Partial<Record<"limit" | "current", number>> = {};

  private numberSlider(role: "limit" | "current", label: string, unit: string, step: number): TemplateResult | typeof nothing {
    const id = this.ent()[role];
    const value = this.num0(role);
    if (value === undefined || !id || id.startsWith("sensor.")) return nothing;
    const a = this.of(role)?.attributes;
    const shown = this.drag[role] ?? value;
    const done = () => {
      delete this.drag[role];
      this.requestUpdate();
    };
    return renderSlider({
      id: "main",
      label,
      value: shown,
      valueText: `${this.fmtNum(shown)} ${unit}`,
      min: Number(a?.min ?? 0),
      max: Number(a?.max ?? 100),
      step,
      ticks: [],
      active: true,
      live: false,
      look: this.sliderLookFor("slider"),
      onInput: (v) => {
        this.drag[role] = v;
        this.requestUpdate();
      },
      onCancel: done,
      onCommit: (v) => {
        done();
        this.setNumberValue(id, v);
      },
    });
  }

  private chipRow(label: string, items: PresetItem[], active: number, onSelect: (i: number) => void): TemplateResult | typeof nothing {
    if (!items.length) return nothing;
    return html`<div class="car-chips"><span class="car-label">${label}</span>${renderPresets({ items, activeIndex: active, label, inline: true, width: "fill", onSelect: (_p, i) => onSelect(i) })}</div>`;
  }

  /** Spustit nebo přepnout entitu vlastního tlačítka (skript, tlačítko, vypínač, scéna, zámek, kryt). */
  private async runEntity(id: string, name?: string): Promise<void> {
    const d = id.split(".")[0];
    const conf = this.ac.confirm?.change;
    const label = name ?? String(this.stateOf(id)?.attributes?.friendly_name ?? id);
    // Zámek (kufr, vlastní dlaždice): stejné potvrzení a kód jako hlavní zámek auta.
    if (d === "lock") {
      // Vlastní potvrzení tlačítka (`change`) platí i pro zámek, jen když karta nemá výslovné potvrzení zamknutí / odemknutí.
      const own = this.ac.confirm;
      return this.locker.toggle(id, label, conf ? { ...own, turn_on: own?.turn_on ?? conf, turn_off: own?.turn_off ?? conf } : own);
    }
    // Kryt (vrata, kufr): jedno potvrzení jako u karty Rolety (vlastní `change`, výchozí z Nastavení Vi, hodiny); směr podle stavu.
    if (d === "cover") {
      const sc = this.stateOf(id);
      const dir = sc?.state === "closed" || sc?.state === "closing" ? "open" : "close";
      const own = this.ac.confirm;
      const base = conf ? { ...own, turn_on: own?.turn_on ?? conf, turn_off: own?.turn_off ?? conf } : own;
      if (!(await this.confirmMove(id, dir, label, String(sc?.state ?? ""), base))) return;
    } else if (!(await this.confirmGate(conf === true ? this.t("car.confirm_action", { name: label }) : typeof conf === "string" ? conf.replace(/\{name\}/g, label) : undefined, true, { name: label }))) return;
    const call: [string, string] =
      d === "button" || d === "input_button" ? [d, "press"] : d === "script" || d === "scene" ? [d, "turn_on"] : d === "cover" ? [d, "toggle"] : ["homeassistant", "toggle"];
    await this.callService(call[0], call[1], { entity_id: id });
  }

  private chargeModes(): TemplateResult | typeof nothing {
    const c = this.ac;
    const id = this.ent().charge_mode;
    const st = id ? this.stateOf(id) : undefined;
    const options = Array.isArray(st?.attributes?.options) ? (st!.attributes.options as unknown[]).map(String) : [];
    const list: CarChargeMode[] = Array.isArray(c.charge_modes) ? c.charge_modes.filter((m) => m && typeof m === "object") : options.map((option) => ({ option }));
    const items: PresetItem[] = list.map((m, i) => ({
      name: m.name || (m.option ? m.option.replace(/_/g, " ") : String(this.stateOf(m.entity)?.attributes?.friendly_name ?? m.entity ?? "")),
      valueText: "",
      value: i,
      icon: m.icon,
      on: !!m.entity && this.stateOf(m.entity)?.state === "on",
    }));
    return this.chipRow(this.t("car.charge_modes"), items, list.findIndex((m) => m.option !== undefined && m.option === st?.state), (i) => {
      const m = list[i];
      if (m.entity) void this.runEntity(m.entity, m.name);
      else if (id && m.option !== undefined) void this.callService(id.split(".")[0], "select_option", { entity_id: id, option: m.option });
    });
  }

  private limitChipList(): { name?: string; value: number }[] {
    const raw = this.ac.limit_presets;
    return Array.isArray(raw) ? raw.map((x) => (typeof x === "number" ? { value: x } : x)).filter((x) => x && Number.isFinite(x.value)) : [];
  }

  private climatePresets(): TemplateResult | typeof nothing {
    const list = Array.isArray(this.ac.climate_presets) ? this.ac.climate_presets.filter((p) => p && typeof p === "object") : [];
    const id = this.ent().climate;
    const st = id ? this.stateOf(id) : undefined;
    const items: PresetItem[] = list.map((p, i) => ({
      name: p.name || (p.temp !== undefined ? `${this.fmtNum(p.temp, 1)}°` : String(this.stateOf(p.entity)?.attributes?.friendly_name ?? p.entity ?? "")),
      valueText: "",
      value: i,
      icon: p.icon,
      on: !!p.entity && this.stateOf(p.entity)?.state === "on",
    }));
    const active = list.findIndex((p) => p.temp !== undefined && carClimateOn(st) && Number(st?.attributes?.temperature) === p.temp);
    return this.chipRow(this.t("car.act_climate"), items, active, (i) => {
      const p = list[i];
      if (p.entity) void this.runEntity(p.entity, p.name);
      else if (id?.startsWith("climate.") && p.temp !== undefined)
        void this.callService("climate", "set_temperature", { entity_id: id, temperature: p.temp }).then(() => (carClimateOn(this.stateOf(id)) ? undefined : this.callService("climate", "turn_on", { entity_id: id })));
      else if (id) void this.callService("homeassistant", "turn_on", { entity_id: id });
    });
  }

  /** Plán odjezdu: čas, cíl nabití a předehřev. */
  private renderPlan(): TemplateResult | typeof nothing {
    const e = this.ent();
    const id = e.departure;
    const st = id ? this.stateOf(id) : undefined;
    if (!id || !st) return nothing;
    const time = /(\d{1,2}):(\d{2})/.exec(st.state)?.[0] ?? "";
    const limit = this.num0("limit");
    const pre = e.precondition ? this.stateOf(e.precondition) : undefined;
    const editable = /^(input_datetime|time)\./.test(id);
    const set = (v: string) => {
      if (!v) return;
      const [domain] = id.split(".");
      void this.callService(domain, domain === "time" ? "set_value" : "set_datetime", { entity_id: id, time: `${v}:00` });
    };
    return html`<div class="car-plan">
      <label><span class="car-label">${this.t("car.departure")}</span><input type="time" .value=${time.padStart(5, "0")} ?disabled=${!editable} @change=${(ev: Event) => set((ev.target as HTMLInputElement).value)} /></label>
      ${limit !== undefined ? html`<span class="car-plan-v"><span class="car-label">${this.t("car.target")}</span><b>${this.fmtNum(limit)} %</b></span>` : nothing}
      ${pre
        ? html`<button type="button" class="car-pre ${pre.state === "on" ? "on" : ""}" aria-pressed=${pre.state === "on"} @click=${() => void this.callService("homeassistant", pre.state === "on" ? "turn_off" : "turn_on", { entity_id: e.precondition })}>${this.t("car.precondition")}</button>`
        : nothing}
    </div>`;
  }

  /** Nabíjení: řádek nebo panel, proud, limit, předvolby, režimy a plán odjezdu. */
  private renderCharge(): TemplateResult | typeof nothing {
    const c = this.ac;
    if (!this.full() || c.elements?.charge === false) return nothing;
    const charging = carCharging(this.of("charging"));
    const plugged = charging || ["on", "connected", "plugged", "plugged_in"].includes(String(this.of("plug")?.state).toLowerCase());
    const onTab = this.activeTab() === "charge";
    const panel = c.charge_style === "panel" && (plugged || onTab);
    const limit = this.num0("limit");
    const showLimit = limit !== undefined && c.elements?.limit !== false && (plugged || onTab || c.elements?.limit === true);
    const time = charging ? this.chargeTime() || this.estimate() : "";
    let info: unknown = nothing;
    if (panel) {
      const added = this.num0("energy_added");
      const priceState = typeof c.price_kwh === "string" ? this.stateOf(c.price_kwh)?.state : undefined;
      const price = c.price_kwh !== undefined ? Number(priceState ?? c.price_kwh) : NaN;
      const level = this.num0("level");
      const km = added !== undefined && c.battery_kwh && level && this.num0("range") ? (added / c.battery_kwh) * 100 * (this.num0("range")! / level) : undefined;
      const tiles = [
        ...(this.num0("current") !== undefined ? [{ l: this.t("car.current"), v: this.valueText("current") }] : []),
        ...(added !== undefined ? [{ l: this.t("car.added"), v: this.valueText("energy_added", 1) }] : []),
        ...(km !== undefined ? [{ l: this.t("car.added_range"), v: `+${this.fmtNum(km)} km` }] : []),
        ...(added !== undefined && Number.isFinite(price) ? [{ l: this.t("car.price"), v: `${this.fmtNum(added * price)} ${c.currency ?? "Kč"}` }] : []),
      ];
      info = html`<div class="car-panel">
        <div class="car-dist">
          <span class="car-d"><b>${charging ? this.valueText("power", 1) || "–" : this.t(plugged ? "car.plugged" : "car.unplugged")}</b><small>${this.t(charging ? "car.power" : "car.charging_part")}</small></span>
          ${time ? html`<span class="car-d"><b class="car-time">${time}</b><small>${this.t("car.charging")}</small></span>` : nothing}
        </div>
        ${tiles.length ? html`<div class="car-tiles-info">${tiles.map((t) => html`<span><b>${t.v}</b><small>${t.l}</small></span>`)}</div>` : nothing}
      </div>`;
    } else if (plugged) {
      const text = [this.t(charging ? "car.charging" : "car.plugged"), charging ? this.valueText("power", 1) : "", time].filter(Boolean).join(" · ");
      info = html`<div class="car-info ${charging ? "on" : ""}"><vi-icon .icon=${"mdi:ev-station"} .on=${charging}></vi-icon><span>${text}</span></div>`;
    }
    const current = panel ? this.numberSlider("current", this.t("car.current"), "A", Number(this.of("current")?.attributes?.step ?? 1) || 1) : nothing;
    const slider = showLimit ? this.numberSlider("limit", this.t("car.limit"), "%", Number(c.limit_step ?? this.of("limit")?.attributes?.step ?? 1) || 1) : nothing;
    const presets = this.limitChipList();
    const chips = presets.length && limit !== undefined
      ? this.chipRow(this.t("car.limit"), presets.map((p, i) => ({ name: p.name || `${this.fmtNum(p.value)} %`, valueText: "", value: i })), presets.findIndex((p) => p.value === limit), (i) => this.setNumberValue(this.ent().limit!, presets[i].value))
      : nothing;
    const modes = this.chargeModes();
    const plan = this.renderPlan();
    if ([info, current, slider, chips, modes, plan].every((x) => x === nothing)) return nothing;
    return html`<div class="car-charge" part="charge">${info}${current}${slider}${chips}${modes}${plan}</div>`;
  }

  private row(id: string, name: string, value: string, warn: boolean): TemplateResult {
    const np = press(() => this.moreInfoOf(id));
    return html`<div class="cv-member car-row ${warn ? "on rb-low" : ""}" role="listitem">
      <div class="cv-mrow">
        <span class="cv-mname" role="button" tabindex="0" @pointerdown=${np.down} @pointermove=${np.move} @pointerup=${np.up} @pointercancel=${np.up} @click=${np.click} @keydown=${np.keydown}
          ><span class="cv-mtitle">${name}</span><span class="cv-mstate">${value}</span></span
        >
      </div>
    </div>`;
  }

  private renderOpenings(): TemplateResult | typeof nothing {
    if (!this.openingsListed()) return nothing;
    const c = this.ac;
    const all = carOpenings(this.hass, c).filter((id) => this.stateOf(id));
    const list = c.openings_show === "all" ? all : all.filter((id) => isOpen(this.stateOf(id)));
    if (!list.length) return nothing;
    return html`<div class="cv-members car-openings" role="list" aria-label=${this.t("car.openings")}>
      ${list.map((id) => {
        const st = this.stateOf(id);
        const open = isOpen(st);
        const value = !st || BAD.includes(st.state) ? this.t("card.unavailable") : this.t(open ? "car.is_open" : "car.is_closed");
        return this.row(id, this.openingName(id), value, open);
      })}
    </div>`;
  }

  private renderTires(): TemplateResult | typeof nothing {
    const c = this.ac;
    if (!this.full() || c.elements?.tires === false || c.tires_show === "hidden") return nothing;
    const lowSet = new Set(this.lowTires());
    const list = carTires(this.hass, c).filter((id) => this.stateOf(id) && (c.tires_show === "all" || lowSet.has(id)));
    if (!list.length) return nothing;
    return html`<div class="cv-members car-tires" role="list" aria-label=${this.t("car.tires")}>
      ${list.map((id) => {
        const st = this.stateOf(id)!;
        const v = Number(st.state);
        const value = Number.isFinite(v) ? `${this.fmtNum(v, 1)} ${String(st.attributes?.unit_of_measurement ?? "")}`.trim() : this.t("card.unavailable");
        const own = listName(c.tires, id);
        return this.row(id, own ?? this.openingName(id), value, lowSet.has(id));
      })}
    </div>`;
  }

  /** Vložená karta mapy HA. */
  private mapEl?: HTMLElement & { hass?: unknown };
  private mapKey = "";

  private renderMapPart(): TemplateResult | typeof nothing {
    const id = this.ent().map;
    if (!this.full() || this.ac.map_show !== "card" || !id) return nothing;
    if (this.mapKey !== id) {
      this.mapKey = id;
      this.mapEl = undefined;
      void createCard({ type: "map", entities: [id], hours_to_show: 0, aspect_ratio: "16:9" })
        .then((el) => {
          if (this.mapKey !== id) return;
          this.mapEl = el;
          this.requestUpdate();
        })
        .catch(() => undefined);
    }
    if (this.mapEl) this.mapEl.hass = this.hass;
    return this.mapEl ? html`<div class="car-map">${this.mapEl}</div>` : nothing;
  }

  private renderTop(): TemplateResult | typeof nothing {
    const c = this.ac;
    if (!this.topShown()) return nothing;
    const min = c.tire_min ?? 2.1;
    const tires = carTires(this.hass, c).flatMap((id) => {
      const st = this.stateOf(id);
      const own = (Array.isArray(c.tires) ? c.tires.find((x) => typeof x === "object" && x.entity === id) : undefined) as { pos?: Corner } | undefined;
      const corner = own?.pos ?? guessCorner(`${this.openingName(id)} ${id}`);
      const v = Number(st?.state);
      const bar = toBar(st);
      return corner && Number.isFinite(v) ? [{ corner, text: this.fmtNum(v, 1), low: bar !== undefined && bar < min }] : [];
    });
    return renderCarTop({ open: this.openPositions(), tires, charging: carCharging(this.of("charging")), flow: this.ac.cable_anim !== false, label: this.t("car.top_view") });
  }

  /** Další hodnoty jako štítky s ikonou (bod 3). */
  private renderValueChips(): TemplateResult | typeof nothing {
    const list = this.rowValues();
    if (!list.length || !this.shown("values") || !this.full()) return nothing;
    return html`<div class="car-vchips">
      ${list.map((v) => {
        const r = valueOf(v, this.hass, this.ac.entity);
        const np = press(() => this.moreInfoOf(r.entity));
        return html`<span class="car-vchip" role="button" tabindex="0" @pointerdown=${np.down} @pointermove=${np.move} @pointerup=${np.up} @pointercancel=${np.up} @click=${np.click} @keydown=${np.keydown}>
          ${v.hide_icon || !r.icon ? nothing : html`<vi-icon .icon=${r.icon}></vi-icon>`}${v.show_name === false ? nothing : html`<small>${r.name}</small>`}<b>${r.text}</b>
        </span>`;
      })}
    </div>`;
  }

  private statsCfg?: CarStatsConfig;

  private renderStatsPart(): TemplateResult | typeof nothing {
    const c = this.ac;
    const e = this.ent();
    const stats = carStatList(c, e);
    if (!stats.length || !this.full()) return nothing;
    const next: CarStatsConfig = {
      stats,
      period: c.stats_period,
      battery: Array.isArray(c.battery_stats) ? c.battery_stats.filter((x) => BATTERY_STATS.includes(x)) : BATTERY_DEFAULT,
      ent: e,
      tank: c.tank_l,
      capacity: c.battery_kwh,
      priceKwh: c.price_kwh,
      priceL: c.price_l,
      currency: c.currency,
      logKey: `car.${c.entity ?? "auto"}`,
    };
    // Stejný objekt, dokud se nic nezměnilo (statistiky se nenačítají znovu při každé změně stavu).
    if (JSON.stringify(next) !== JSON.stringify(this.statsCfg)) this.statsCfg = next;
    return html`<vi-car-stats .hass=${this.hass} .config=${this.statsCfg}></vi-car-stats>`;
  }

  /** Přepínač záložek (sdílený segment). */
  protected bodyHeader(): unknown {
    return renderTabs({
      tabs: this.tabList(),
      name: (t) => this.t(`car.tab_${t}`),
      active: this.activeTab(),
      label: this.t("car.tabs"),
      lang: this.hass?.locale?.language ?? this.hass?.language,
      onSelect: (id) => {
        this.tab = id as CarTab;
        this.requestUpdate();
      },
    });
  }

  protected sectionDefaults(): CardSection[] {
    return ["values", "photo", "topview", "range", "charge", "modes", "covers", "tires", "map", "stats"];
  }

  protected extraPart(p: CardSection): unknown {
    const tab = this.activeTab();
    if (tab && !TAB_PARTS[tab].includes(p)) return nothing;
    const instead = this.topReplaces();
    if (p === "photo") return this.renderCarPicture();
    if (p === "topview") return this.renderTop();
    if (p === "range") return this.renderRange();
    if (p === "charge") return this.renderCharge();
    if (p === "covers") return instead ? nothing : this.renderOpenings();
    if (p === "tires") return instead ? nothing : this.renderTires();
    if (p === "map") return this.renderMapPart();
    if (p === "stats") return this.renderStatsPart();
    if (p === "values" && this.ac.values_style === "chips") return this.renderValueChips();
    if (p === "modes") {
      const tiles = this.ac.buttons_layout === "tiles" && this.full();
      const b = this.ac.elements?.buttons === false ? nothing : tiles ? this.renderTiles() : this.buttons(this.ac.buttons_show ?? "both");
      const a = tiles ? nothing : this.renderActions();
      const cl = this.full() && this.ac.elements?.actions !== false ? this.climatePresets() : nothing;
      return b === nothing && a === nothing && cl === nothing ? nothing : html`${b}${a}${cl}`;
    }
    return super.extraPart(p);
  }

  /** Štítek Mapa otevře mapu v okně. */
  protected moreInfoOf(entityId: string | undefined): void {
    if (this.ac.map_show === "chip" && entityId && entityId === this.ent().map && !this.hasAttribute("data-in-editor")) {
      openPopup({ id: `vi-car-map-${entityId}`, title: this.cardTitle(), icon: "mdi:map", hass: this.hass, width: "min(960px, 96vw)", cards: [{ type: "map", entities: [entityId], hours_to_show: 24 }] });
      return;
    }
    super.moreInfoOf(entityId);
  }

  /** Okno pro kód zámku patří ke každé podobě karty. Bez entity: auto od Vi a výzva. */
  protected renderCard(): TemplateResult {
    if (!this.ac.entity)
      return html`<div class="card off" part="card" style=${this.cardStyle()}>
        <div class="car-empty">
          <div class="car-empty-title">${this.cardTitle()}</div>
          <div class="car-pic a-center"><img src=${this.ac.car_image || viAsset("auto/auto-3d.webp")} alt="" /></div>
          <div class="car-label">${this.t("card.no_entity")}</div>
        </div>
      </div>`;
    return html`${super.renderCard()}${this.locker.render()}`;
  }

  getCardSize(): number {
    return this.full() ? 3 + (this.pictureUrl() ? 3 : 0) + (carStatList(this.ac, this.ent()).length ? 6 : 0) : 1;
  }

  static styles = [
    ...ViCoverCard.styles,
    lockStyles,
    carTopStyles,
    css`
      .car-pic {
        position: relative;
        display: grid;
        justify-items: center;
        cursor: pointer;
        width: var(--vi-car-width, 100%);
        margin-top: ${tv("space-section")};
        margin-left: calc((100% - var(--vi-car-width, 100%)) / 2);
        transform: translateY(var(--vi-car-offset, 0px));
      }
      .car-pic.a-left {
        margin-left: 0;
      }
      .car-pic.a-right {
        margin-left: calc(100% - var(--vi-car-width, 100%));
      }
      .car-pic img {
        width: 100%;
        max-height: var(--vi-car-picture, 260px);
        object-fit: contain;
        display: block;
        border-radius: ${tv("radius-panel")};
      }
      .car-ph {
        position: relative;
        display: block;
        width: 100%;
      }
      .car-pic .car-ph img.car-flow {
        position: absolute;
        inset: 0;
        height: 100%;
        filter: none;
        pointer-events: none;
      }
      .car-pic.embed {
        display: block;
        cursor: auto;
        width: var(--vi-car-width, 100%);
      }
      /* Vložená karta má kontejnerové dotazy: bez zadané šířky by měla šířku 0. */
      .car-pic.embed vi-picture-card {
        display: block;
        width: 100%;
        min-width: 100%;
      }
      .car-pic vi-picture-card::part(card) {
        background: none;
        border: 0;
        box-shadow: none;
        padding: 0;
        backdrop-filter: none;
      }
      .car-pic.fx-unlocked img {
        filter: drop-shadow(0 0 8px ${tv("status-warn")});
      }
      .car-pic.fx-open img {
        filter: drop-shadow(0 0 8px ${tv("status-crit")});
      }
      .car-cable {
        position: absolute;
        right: 6%;
        bottom: 10%;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: ${tv("status-ok")};
        box-shadow: 0 0 12px ${tv("status-ok")};
        animation: car-pulse 1.4s ease-in-out infinite;
      }
      .car-air {
        position: absolute;
        left: 38%;
        top: 4%;
        display: flex;
        gap: 14px;
      }
      .car-air i {
        width: 3px;
        height: 18px;
        border-radius: 2px;
        background: ${tv("color-accent-1")};
        animation: car-air 1.6s ease-in-out infinite;
      }
      .car-air i:nth-child(2) {
        animation-delay: 0.3s;
      }
      .car-air i:nth-child(3) {
        animation-delay: 0.6s;
      }
      .car-range,
      .car-charge {
        margin-top: ${tv("space-section")};
      }
      .car-range .rb-prog {
        margin-top: ${tv("space-gap-small")};
      }
      .car-wide {
        position: relative;
        height: 30px;
        margin-top: ${tv("space-gap-small")};
        border-radius: ${tv("radius-button")};
        background: ${tv("color-track")};
        overflow: hidden;
      }
      .car-wide i {
        position: absolute;
        inset: 0 auto 0 0;
        background: linear-gradient(90deg, ${tv("color-accent-1")}, ${tv("color-accent-2")});
        opacity: 0.55;
      }
      .car-wide.low i {
        background: ${tv("status-warn")};
      }
      .car-wide.run i {
        opacity: 0.7;
        background-image: repeating-linear-gradient(45deg, ${tv("status-ok")} 0 10px, transparent 10px 20px);
        background-size: 28.28px 28.28px;
        animation: car-run 1.2s linear infinite;
      }
      .car-wide u {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 3px;
        margin-left: -1px;
        background: ${tv("color-text")};
      }
      .car-wide span {
        position: relative;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: ${tv("space-gap-small")};
        height: 100%;
        padding: 0 ${tv("space-preset-x")};
        color: ${tv("color-text")};
        font-size: ${tv("font-size-small")};
        white-space: nowrap;
      }
      @keyframes car-run {
        to {
          background-position: 28.28px 0;
        }
      }
      @keyframes car-pulse {
        50% {
          opacity: 0.3;
        }
      }
      @keyframes car-air {
        50% {
          transform: translateY(8px);
          opacity: 0.2;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .car-cable,
        .car-air i,
        .car-wide.run i {
          animation: none;
        }
      }
      .car-vchips {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-section")};
      }
      .car-vchip {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 32px;
        padding: 0 ${tv("space-preset-x")};
        border-radius: ${tv("radius-button")};
        background: ${tv("color-panel")};
        font-size: ${tv("font-size-small")};
        cursor: pointer;
      }
      .car-vchip small,
      .car-label,
      .car-tiles-info small {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .car-vchip vi-icon {
        --vi-icon-size: 18px;
      }
      .car-charge {
        display: grid;
        gap: ${tv("space-gap-small")};
      }
      .car-chips {
        display: grid;
        gap: 4px;
        margin-top: ${tv("space-gap-small")};
      }
      .car-chips .car-label {
        padding-left: ${tv("space-preset-x")};
      }
      .car-chips .presets {
        margin: 0;
      }
      .car-tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(76px, 1fr));
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-section")};
      }
      .car-tile {
        display: grid;
        justify-items: center;
        gap: 4px;
        min-width: 0;
        min-height: 60px;
        padding: ${tv("space-gap-small")} 4px;
        border: 0;
        border-radius: ${tv("radius-button")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        cursor: pointer;
      }
      .car-tile.on,
      .car-pre.on {
        /* Pomocné proměnné: --vi-color-on-light se u ikony přepíná, barvy se musí spočítat tady. */
        --_selbg: var(--vi-color-selected, ${tv("color-light")});
        --_selfg: var(--vi-color-on-selected, ${tv("color-on-light")});
        background: var(--_selbg);
        color: var(--_selfg);
      }
      .car-tile.on vi-icon {
        --vi-color-light: var(--_selfg);
        --vi-color-on-light: var(--_selbg);
        --vi-icon-metal-back: var(--_selbg);
      }
      .car-tile vi-icon {
        --vi-icon-size: 24px;
      }
      .car-tile span {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .car-panel {
        display: grid;
        gap: ${tv("space-gap-small")};
      }
      .car-tiles-info {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(70px, 1fr));
        gap: ${tv("space-gap-small")};
      }
      .car-tiles-info span {
        display: grid;
        justify-items: center;
        padding: ${tv("space-gap-small")} 4px;
        border-radius: ${tv("radius-button")};
        background: ${tv("color-panel")};
      }
      .car-d b.car-time {
        font-size: ${tv("font-size-title")};
        white-space: normal;
      }
      .car-plan {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: ${tv("space-gap-small")};
      }
      .car-plan label,
      .car-plan-v {
        display: grid;
        gap: 2px;
      }
      .car-plan input,
      .car-pre {
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: 0;
        border-radius: ${tv("radius-button")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        color-scheme: dark light;
        cursor: pointer;
      }
      .car-empty {
        display: grid;
        gap: ${tv("space-gap-small")};
        text-align: center;
      }
      .car-empty-title {
        text-align: left;
        font-size: ${tv("font-size-title")};
        font-weight: ${tv("font-weight-title")};
      }
      .car-map {
        margin-top: ${tv("space-section")};
        border-radius: ${tv("radius-panel")};
        overflow: hidden;
      }
      /* Nikdy přes sebe: co se nevejde, přejde na další řádek. */
      .car-dist {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: flex-start;
        gap: ${tv("space-gap-small")};
        padding: 0 ${tv("space-preset-x")};
      }
      .car-d {
        display: grid;
        justify-items: start;
        flex: 0 0 auto;
        cursor: pointer;
      }
      .car-d:last-child:not(:first-child) {
        justify-items: end;
        text-align: right;
      }
      .car-d:not(:first-child):not(:last-child) {
        justify-items: center;
        text-align: center;
      }
      .car-d b {
        font-size: calc(${tv("font-size-title")} * 1.5);
        font-weight: ${tv("font-weight-title")};
        line-height: 1.15;
        white-space: nowrap;
      }
      .car-d small {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .car-dist.n3 b {
        font-size: ${tv("font-size-title")};
      }
      @container (max-width: 330px) {
        .car-dist b {
          font-size: calc(${tv("font-size-title")} * 1.2);
        }
        .car-dist.n3 b {
          font-size: calc(${tv("font-size-title")} * 0.85);
        }
      }
      .car-charge {
        display: grid;
        gap: ${tv("space-gap-small")};
      }
      .car-info {
        display: flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        padding: 0 ${tv("space-preset-x")};
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .car-info.on {
        color: ${tv("color-text")};
      }
      .car-info vi-icon {
        --vi-icon-size: 20px;
        flex: none;
      }
      .car-actions {
        display: grid;
        margin-top: ${tv("space-gap-small")};
      }
      .car-row .cv-mname {
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: ${tv("space-row")};
        padding-right: ${tv("space-preset-x")};
      }
    `,
  ];
}
