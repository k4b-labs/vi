// Sdílený díl: akce podle typu entity (předvolby a další klikací položky karet).
//
// Pro každý typ (doménu) entity je přednastavené: co se stane po klepnutí, jestli se vpravo
// ukáže hodnota nebo ikona, jaká ikona a jaká animace hlavní ikony. Uživatel to v editoru
// u každé položky může změnit (21. 11. 2026).
import { fmtDecimals, noNegZero } from "./format-number";
import type { AnimRule } from "./anim-rules";
import type { HassEntity, HomeAssistant } from "./types";
import type { ConfirmConfig } from "../parts/confirm";
import type { HaAction } from "./actions";

export type ActionKind =
  | "set_value"
  | "toggle"
  | "turn_on"
  | "turn_off"
  | "activate"
  | "run"
  | "press"
  | "select_option"
  | "lock"
  | "unlock"
  | "start"
  | "stop"
  | "return_home"
  | "pause"
  | "increment"
  | "reset"
  | "more_info"
  | "light"
  | "install"
  | "oscillate"
  | "direction"
  | "none";
/** value = hodnota předvolby, icon = ikona, state = aktuální stav entity (např. 21,5 °C). */
export type DisplayKind = "value" | "icon" | "state";
export type AnimationKind = "light" | "spin" | "pulse" | "none";

export interface DomainDefaults {
  action: ActionKind;
  /** Akce, které dávají smysl (nabídka v editoru). */
  actions: ActionKind[];
  display: DisplayKind;
  icon: string;
  animation: AnimationKind;
}

const DEFAULTS: Record<string, DomainDefaults> = {
  input_number: { action: "set_value", actions: ["set_value"], display: "value", icon: "mdi:numeric", animation: "pulse" },
  number: { action: "set_value", actions: ["set_value"], display: "value", icon: "mdi:numeric", animation: "pulse" },
  light: { action: "toggle", actions: ["toggle", "turn_on", "turn_off", "set_value"], display: "icon", icon: "mdi:lightbulb", animation: "light" },
  switch: { action: "toggle", actions: ["toggle", "turn_on", "turn_off"], display: "icon", icon: "mdi:toggle-switch", animation: "pulse" },
  input_boolean: { action: "toggle", actions: ["toggle", "turn_on", "turn_off"], display: "icon", icon: "mdi:toggle-switch", animation: "pulse" },
  fan: { action: "toggle", actions: ["toggle", "turn_on", "turn_off", "set_value"], display: "icon", icon: "mdi:fan", animation: "spin" },
  scene: { action: "activate", actions: ["activate"], display: "icon", icon: "mdi:palette", animation: "pulse" },
  script: { action: "run", actions: ["run"], display: "icon", icon: "mdi:script-text-play", animation: "pulse" },
  automation: { action: "toggle", actions: ["toggle", "run"], display: "icon", icon: "mdi:robot", animation: "pulse" },
  button: { action: "press", actions: ["press"], display: "icon", icon: "mdi:gesture-tap-button", animation: "none" },
  input_button: { action: "press", actions: ["press"], display: "icon", icon: "mdi:gesture-tap-button", animation: "none" },
  cover: { action: "toggle", actions: ["toggle", "turn_on", "turn_off", "set_value"], display: "icon", icon: "mdi:window-shutter", animation: "none" },
  media_player: { action: "toggle", actions: ["toggle", "turn_on", "turn_off", "select_option"], display: "icon", icon: "mdi:speaker", animation: "pulse" },
  climate: { action: "set_value", actions: ["set_value", "toggle", "select_option"], display: "value", icon: "mdi:thermostat", animation: "pulse" },
  input_select: { action: "select_option", actions: ["select_option"], display: "icon", icon: "mdi:format-list-bulleted", animation: "pulse" },
  select: { action: "select_option", actions: ["select_option"], display: "icon", icon: "mdi:format-list-bulleted", animation: "pulse" },
  valve: { action: "toggle", actions: ["toggle", "turn_on", "turn_off", "set_value"], display: "icon", icon: "mdi:valve", animation: "none" },
  water_heater: { action: "set_value", actions: ["set_value", "toggle"], display: "value", icon: "mdi:water-boiler", animation: "pulse" },
  humidifier: { action: "set_value", actions: ["set_value", "toggle"], display: "value", icon: "mdi:air-humidifier", animation: "pulse" },
  lock: { action: "lock", actions: ["lock", "unlock"], display: "icon", icon: "mdi:lock", animation: "none" },
  vacuum: { action: "start", actions: ["start", "stop", "return_home"], display: "icon", icon: "mdi:robot-vacuum", animation: "pulse" },
  lawn_mower: { action: "start", actions: ["start", "stop", "return_home"], display: "icon", icon: "mdi:robot-mower", animation: "pulse" },
  siren: { action: "toggle", actions: ["toggle", "turn_on", "turn_off"], display: "icon", icon: "mdi:alarm-light", animation: "pulse" },
  timer: { action: "start", actions: ["start", "pause", "reset"], display: "icon", icon: "mdi:timer-outline", animation: "pulse" },
  counter: { action: "increment", actions: ["increment", "reset"], display: "icon", icon: "mdi:counter", animation: "pulse" },
  update: { action: "install", actions: ["install"], display: "state", icon: "mdi:package-up", animation: "none" },
  sensor: { action: "more_info", actions: ["more_info"], display: "state", icon: "mdi:eye", animation: "none" },
  binary_sensor: { action: "more_info", actions: ["more_info"], display: "state", icon: "mdi:checkbox-blank-circle-outline", animation: "none" },
  weather: { action: "more_info", actions: ["more_info"], display: "state", icon: "mdi:weather-partly-cloudy", animation: "none" },
};

/** Typy entit, které předvolba umí ovládat (nabídka v editoru). */
export const ACTION_DOMAINS = Object.keys(DEFAULTS).filter((d) => !["sensor", "binary_sensor", "weather"].includes(d));
const FALLBACK: DomainDefaults = { action: "toggle", actions: ["toggle", "none"], display: "icon", icon: "mdi:circle-outline", animation: "none" };

export const domainOf = (entityId: string | undefined): string => (entityId ?? "").split(".")[0];

export function defaultsFor(entityId: string | undefined): DomainDefaults {
  return DEFAULTS[domainOf(entityId)] ?? FALLBACK;
}

/** Akce v nabídce editoru: akce typu entity a vždy i „otevřít podrobnosti“. */
export function actionsFor(entityId: string | undefined): ActionKind[] {
  const a = defaultsFor(entityId).actions.filter((x) => x !== "none");
  return a.includes("more_info") ? a : [...a, "more_info"];
}

/** Typ předvolby: hodnota posuvníku, hodnota kruhového ovladače, ovládat entitu, zobrazit stav. */
export type ItemKind = "slider" | "dial" | "entity" | "state" | "light";

/** Položka s akcí (předvolba). Chybějící volby doplní výchozí hodnoty typu entity. */
export interface ActionItem {
  /** Typ předvolby (editor ho zapíše; bez něj se odvodí z ostatních voleb). */
  type?: ItemKind;
  name?: string;
  entity?: string;
  action?: ActionKind;
  value?: number;
  /** Možnost seznamu (input_select, select). */
  option?: string;
  display?: DisplayKind;
  icon?: string;
  /** Název a ikona, když je entita vypnutá (Zimní / Letní režim, koment O232); bez nich platí name a icon. */
  name_off?: string;
  icon_off?: string;
  /**
   * Tlačítko podle stavu jiné entity (koment O317): když je zapnutá, svítí a dělá svou akci (Vypnout), když ne,
   * platí name_off, icon_off, entity_off a confirm_off (Zapnout). Bez entity_off je pak tlačítko neaktivní.
   */
  state_entity?: string;
  entity_off?: string;
  confirm_off?: ConfirmConfig;
  /** Počet desetinných míst při zobrazení stavu (display: state). */
  decimals?: number;
  /** Písmo názvu a hodnoty předvolby (core/text-styles.ts). */
  fonts?: { name?: import("./text-styles").TextStyle; value?: import("./text-styles").TextStyle };
  /** Velikost ikony předvolby (px) a předvolba bez ikony (Vzhled → Ikony → Ikony předvoleb). */
  icon_size?: string | number;
  hide_icon?: boolean;
  /** Zobrazit název (false = jen ikona nebo hodnota). */
  show_name?: boolean;
  /** Ikona před názvem (ikona položky, jinak ikona entity). */
  show_icon?: boolean;
  /** Použít jako hlavní ikonu karty (vlevo nahoře) s animací. */
  main_icon?: boolean;
  /** Animace hlavní ikony; false = bez animace. */
  animation?: AnimationKind | false;
  /** Probarvit světlo ikony skutečnou barvou žárovky (jinak teplá bílá). */
  tint?: boolean;
  /** Potvrzení před provedením (turn_on, turn_off u přepínání, change u ostatních akcí). */
  confirm?: ConfirmConfig;
  /** Ťuknutí na předvolbu místo její akce (zápis jako tap_action v HA); bez něj se provede akce předvolby. */
  tap_action?: HaAction;
  /** Podržení předvolby (zápis jako hold_action v HA). */
  hold_action?: HaAction;
  /** Animace podle stavu (core/anim-rules.ts). */
  animation_rules?: AnimRule[];
  /** Animace podle stavu vypnuté (pravidla zůstanou uložená). */
  animation_rules_off?: boolean;
  /** Předvolba světla (type: light): jas %, teplota bílé K, barva (#rrggbb), efekt, přechod s. */
  brightness?: number;
  kelvin?: number;
  color?: string;
  effect?: string;
  transition?: number;
  /** Rolety (návrh 29, bod 8): předvolba polohy nastaví po dojetí i natočení lamel (%). */
  tilt?: number;
}

export interface ResolvedItem {
  /** Tlačítko podle stavu jiné entity (state_entity): svítí / nesvítí, nebo teď nemá co dělat. */
  lit?: boolean;
  blocked?: boolean;
  tint?: boolean;
  name: string;
  entity?: string;
  action: ActionKind;
  value?: number;
  option?: string;
  display: DisplayKind;
  icon: string;
  decimals?: number;
  /** Ikona před názvem (předvolba se stavem s vybranou ikonou). */
  leadIcon?: string;
  hideIcon?: boolean;
  iconSize?: string | number;
  confirm?: ConfirmConfig;
  tap?: HaAction;
  hold?: HaAction;
  animation: AnimationKind;
  mainIcon: boolean;
  rules?: AnimRule[];
  /** Předvolba patří posuvníku nebo kruhovému ovladači karty (i když mají stejnou entitu). */
  target?: "slider" | "dial";
  /** Předvolba světla: hodnoty a text do řádku (např. „40 % · 2700 K“). */
  light?: { brightness?: number; kelvin?: number; color?: string; effect?: string; transition?: number };
  text?: string;
  /** Rolety: natočení lamel po dojetí na polohu předvolby. */
  tilt?: number;
}

/** Typ předvolby podle konfigurace a entit karty (posuvník, kruhový ovladač). */
export function itemKind(item: ActionItem, sliderEntity?: string, dialEntity?: string): ItemKind {
  if (item.type) return item.type;
  if (item.display === "state") return "state";
  if (dialEntity && item.entity === dialEntity) return "dial";
  if (sliderEntity && (!item.entity || item.entity === sliderEntity)) return "slider";
  return "entity";
}

/** Doplní položku o výchozí hodnoty podle typu entity. */
export function resolveItem(raw: ActionItem, hass: HomeAssistant | undefined, fallbackEntity?: string): ResolvedItem {
  if (raw.state_entity) return resolveByState(raw, hass, fallbackEntity);
  const off = (raw.name_off || raw.icon_off) && raw.entity && hass?.states?.[raw.entity]?.state === "off";
  const item: ActionItem = off ? { ...raw, name: raw.name_off || raw.name, icon: raw.icon_off || raw.icon } : raw;
  // Hodnota posuvníku / ovladače patří vždy k entitě, kterou má karta teď (i po její změně)
  // a vždy nastavuje hodnotu – i u světla, ventilátoru, rolety nebo přehrávače (22. 11. 2026).
  const valueKind = item.type === "slider" || item.type === "dial";
  const lightKind = item.type === "light";
  const entity = valueKind && fallbackEntity ? fallbackEntity : (item.entity ?? fallbackEntity);
  const d = defaultsFor(entity);
  const st = entity ? hass?.states?.[entity] : undefined;
  const stIcon = typeof st?.attributes?.icon === "string" ? (st.attributes.icon as string) : undefined;
  // Položka jen s hodnotou (bez entity) je stará předvolba posuvníku: nastaví hodnotu.
  const isState = item.display === "state" || item.type === "state";
  const leadIcon = item.show_icon === true || (item.show_icon === undefined && !isState && domainOf(entity) === "update") ? (item.icon ?? stIcon ?? d.icon) : isState && item.icon ? item.icon : undefined;
  const action = valueKind
    ? "set_value"
    : lightKind
      ? "light"
      : item.action ??
    (isState ? "more_info" : item.value !== undefined && (!item.entity || d.actions.includes("set_value")) ? "set_value" : d.action);
  return {
    // Stav s ikonou: ikona, a název jen když je vyplněný.
    name:
      item.show_name === false
        ? ""
        : (item.name ?? (leadIcon && isState ? "" : st && typeof st.attributes?.friendly_name === "string" ? (st.attributes.friendly_name as string) : entity ?? "")),
    entity,
    action,
    value: item.value,
    option: item.option,
    display: isState ? "state" : valueKind || lightKind ? "value" : (item.display ?? (action === "set_value" ? "value" : d.display)),
    icon: item.icon ?? stIcon ?? d.icon,
    decimals: item.decimals,
    leadIcon,
    hideIcon: item.hide_icon === true,
    iconSize: item.icon_size,
    confirm: item.confirm,
    tap: item.tap_action,
    hold: item.hold_action,
    animation: item.animation === false ? "none" : (item.animation ?? d.animation),
    mainIcon: item.main_icon === true,
    rules: Array.isArray(item.animation_rules) && !item.animation_rules_off ? item.animation_rules : undefined,
    ...(lightKind ? lightPresetOf(item) : {}),
    tint: item.tint,
    ...(typeof item.tilt === "number" && Number.isFinite(item.tilt) ? { tilt: Math.min(100, Math.max(0, item.tilt)) } : {}),
  };
}

/** Předvolba řízená stavem jiné entity: vypnutá entita vymění název, ikonu, akci i potvrzení (nikdy nespustí akci zapnutého stavu). */
function resolveByState(raw: ActionItem, hass: HomeAssistant | undefined, fallbackEntity?: string): ResolvedItem {
  const { state_entity, entity_off, confirm_off, name_off, icon_off, ...on } = raw;
  const s = hass?.states?.[state_entity ?? ""]?.state;
  // Neznámý stav: tlačítko nesvítí a nic nespustí, protože není jasné, co má udělat.
  if (s === undefined || s === "unknown" || s === "unavailable") return { ...resolveItem(on, hass, fallbackEntity), lit: false, blocked: true };
  if (isOnState(s)) return { ...resolveItem(on, hass, fallbackEntity), lit: true };
  const look: ActionItem = { ...on, name: name_off || on.name, icon: icon_off || on.icon };
  if (!entity_off) return { ...resolveItem(look, hass, fallbackEntity), lit: false, blocked: true };
  const d = defaultsFor(entity_off);
  for (const k of ["action", "value", "option", "tap_action", "confirm", "type"] as const) delete look[k];
  return { ...resolveItem({ ...look, entity: entity_off, action: d.actions.includes("turn_on") ? "turn_on" : d.action, confirm: confirm_off }, hass), lit: false };
}

/** Předvolba světla: hodnoty a krátký text do řádku předvolby. */
function lightPresetOf(item: ActionItem): Pick<ResolvedItem, "light" | "text"> {
  const light = { brightness: item.brightness, kelvin: item.kelvin, color: item.color, effect: item.effect, transition: item.transition };
  const parts = [
    item.brightness !== undefined ? `${item.brightness} %` : "",
    item.kelvin !== undefined ? `${item.kelvin} K` : "",
    item.color ? "●" : "",
    item.effect ?? "",
  ].filter(Boolean);
  return { light, text: parts.join(" · ") };
}

/** #rrggbb → [r, g, b] (neplatná barva = undefined). */
export function hexRgb(hex: string | undefined): [number, number, number] | undefined {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex ?? "").trim());
  if (!m) return undefined;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Atribut s nastavenou hodnotou u entit, které ji nemají ve stavu. */
const VALUE_ATTR: Record<string, string> = {
  fan: "percentage",
  cover: "current_position",
  valve: "current_position",
  climate: "temperature",
  water_heater: "temperature",
  humidifier: "humidity",
};

function currentValue(domain: string, st: HassEntity): number {
  const attr = VALUE_ATTR[domain];
  return parseFloat(String(attr ? st.attributes?.[attr] : st.state));
}

/** Je položka „aktivní“ (svítí jako vybraná)? */
export function isItemActive(r: ResolvedItem, st: HassEntity | undefined, step = 1): boolean {
  if (r.lit !== undefined) return r.lit;
  if (!st) return false;
  if (r.action === "set_value") {
    const v = domainOf(r.entity) === "light" ? brightnessPct(st) : currentValue(domainOf(r.entity), st);
    return r.value !== undefined && !isNaN(v) && Math.abs(v - r.value) < step / 2 + 1e-9;
  }
  if (r.action === "select_option")
    return (
      r.option !== undefined &&
      (domainOf(r.entity) === "climate" || domainOf(r.entity) === "fan"
        ? st.attributes?.preset_mode === r.option
        : domainOf(r.entity) === "media_player"
          ? st.attributes?.source === r.option
          : domainOf(r.entity) === "humidifier"
            ? st.attributes?.mode === r.option
            : st.state === r.option)
    );
  if (r.action === "light") {
    if (st.state !== "on" || !r.light) return false;
    const L = r.light;
    const a = st.attributes ?? {};
    if (L.brightness !== undefined && Math.abs(brightnessPct(st) - L.brightness) > 2) return false;
    if (L.kelvin !== undefined && !(Math.abs(Number(a.color_temp_kelvin) - L.kelvin) <= 60)) return false;
    if (L.effect !== undefined && a.effect !== L.effect) return false;
    if (L.color) {
      const want = hexRgb(L.color);
      const rgb = a.rgb_color as number[] | undefined;
      if (!want || !Array.isArray(rgb) || want.some((x, i) => Math.abs(x - rgb[i]) > 24)) return false;
    }
    return true;
  }
  // Ventilátor (karta Ventilátor): kmitání a zpětný chod svítí jako zapnutý přepínač.
  if (r.action === "oscillate") return st.attributes?.oscillating === true;
  if (r.action === "direction") return st.attributes?.direction === "reverse";
  if (r.action === "lock") return st.state === "locked";
  if (r.action === "unlock") return st.state === "unlocked";
  if (r.action === "start") return ["cleaning", "mowing", "active"].includes(st.state);
  if (r.action === "return_home") return ["docked", "returning"].includes(st.state);
  if (r.action === "pause") return st.state === "paused";
  if (["activate", "run", "press", "install", "stop", "increment", "reset", "more_info", "none"].includes(r.action)) return false;
  return isOnState(st.state);
}

export const isOnState = (s: string): boolean => ["on", "open", "playing", "heat", "cool", "auto", "home", "unlocked"].includes(s);

export function brightnessPct(st: HassEntity): number {
  if (st.state !== "on") return 0;
  const b = st.attributes?.brightness;
  return typeof b === "number" ? Math.round((b / 255) * 100) : 100;
}

/** Služba HA pro položku: [doména, služba, data] nebo undefined (nic se nedělá). */
/** Minuty → „H:MM:SS“ (délka časovače). */
export function minutesHms(min: number): string {
  const sec = Math.max(0, Math.round(min * 60));
  const z = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(sec / 3600)}:${z(Math.floor((sec % 3600) / 60))}:${z(sec % 60)}`;
}

export function serviceFor(r: ResolvedItem): [string, string, Record<string, unknown>] | undefined {
  const id = r.entity;
  if (!id || r.action === "none") return undefined;
  const domain = domainOf(id);
  const base = { entity_id: id };
  switch (r.action) {
    case "light": {
      const L = r.light ?? {};
      const rgb = hexRgb(L.color);
      const data: Record<string, unknown> = { ...base };
      if (L.brightness !== undefined) data.brightness_pct = L.brightness;
      if (rgb) data.rgb_color = rgb;
      else if (L.kelvin !== undefined) data.color_temp_kelvin = L.kelvin;
      if (L.effect) data.effect = L.effect;
      if (L.transition !== undefined) data.transition = L.transition;
      return ["light", "turn_on", data];
    }
    case "set_value":
      if (domain === "light") return ["light", "turn_on", { ...base, brightness_pct: r.value }];
      if (domain === "fan") return ["fan", "set_percentage", { ...base, percentage: r.value }];
      if (domain === "cover") return ["cover", "set_cover_position", { ...base, position: r.value }];
      if (domain === "climate" || domain === "water_heater") return [domain, "set_temperature", { ...base, temperature: r.value }];
      if (domain === "valve") return ["valve", "set_valve_position", { ...base, position: r.value }];
      if (domain === "humidifier") return ["humidifier", "set_humidity", { ...base, humidity: r.value }];
      return [domain, "set_value", { ...base, value: r.value }];
    case "toggle":
      if (domain === "cover") return ["cover", "toggle", base];
      if (domain === "media_player") return ["media_player", "media_play_pause", base];
      if (domain === "automation" || domain === "valve" || domain === "siren" || domain === "humidifier") return [domain, "toggle", base];
      return [domain === "input_boolean" || domain === "switch" || domain === "light" || domain === "fan" ? domain : "homeassistant", "toggle", base];
    case "turn_on":
      if (domain === "cover") return ["cover", "open_cover", base];
      if (domain === "valve") return ["valve", "open_valve", base];
      // Skupina vlastní službu nemá.
      return [domain === "group" ? "homeassistant" : domain, "turn_on", base];
    case "turn_off":
      if (domain === "cover") return ["cover", "close_cover", base];
      if (domain === "valve") return ["valve", "close_valve", base];
      // Skupina vlastní službu nemá.
      return [domain === "group" ? "homeassistant" : domain, "turn_off", base];
    case "select_option":
      if (r.option === undefined) return undefined;
      // Termostat: předvolba (doma, eco, pryč…).
      if (domain === "climate") return ["climate", "set_preset_mode", { ...base, preset_mode: r.option }];
      // Rekuperace (ventilátor): předvolba (auto, boost, noc…).
      if (domain === "fan") return ["fan", "set_preset_mode", { ...base, preset_mode: r.option }];
      // Přehrávač: zdroj (TV, Spotify, Rádio…).
      if (domain === "media_player") return ["media_player", "select_source", { ...base, source: r.option }];
      // Zvlhčovač: režim (normal, eco, boost…).
      if (domain === "humidifier") return ["humidifier", "set_mode", { ...base, mode: r.option }];
      return [domain, "select_option", { ...base, option: r.option }];
    // Ventilátor: option = cílový stav („on“ / „off“, „forward“ / „reverse“), karta ho počítá z aktuálního.
    case "oscillate":
      return ["fan", "oscillate", { ...base, oscillating: r.option !== "off" }];
    case "direction":
      return ["fan", "set_direction", { ...base, direction: r.option === "reverse" ? "reverse" : "forward" }];
    case "lock":
    case "unlock":
      return ["lock", r.action, base];
    case "start":
      if (domain === "lawn_mower") return ["lawn_mower", "start_mowing", base];
      // Časovač: hodnota položky = délka v minutách (předvolby délek karty Časovač).
      if (domain === "timer" && r.value !== undefined && r.value > 0) return ["timer", "start", { ...base, duration: minutesHms(r.value) }];
      return [domain, "start", base];
    case "stop":
      return domain === "lawn_mower" ? ["lawn_mower", "pause", base] : [domain, "stop", base];
    case "return_home":
      return domain === "lawn_mower" ? ["lawn_mower", "dock", base] : ["vacuum", "return_to_base", base];
    case "pause":
      return [domain, "pause", base];
    // Časovač: přidat (nebo ubrat) minuty běžícímu časovači.
    case "increment":
      return ["counter", "increment", base];
    case "reset":
      return domain === "timer" ? ["timer", "cancel", base] : ["counter", "reset", base];
    case "activate":
      return ["scene", "turn_on", base];
    case "run":
      return domain === "automation" ? ["automation", "trigger", base] : ["script", "turn_on", base];
    case "press":
      return [domain, "press", base];
    case "install":
      return ["update", "install", base];
  }
  return undefined;
}

/** Text stavu entity pro předvolbu (display: state): číslo s jednotkou, jinak stav podle HA. */
export function stateText(st: HassEntity | undefined, hass: HomeAssistant | undefined, decimals?: number): string {
  if (!st) return "";
  const unit = typeof st.attributes?.unit_of_measurement === "string" ? (st.attributes.unit_of_measurement as string) : "";
  const n = Number(st.state);
  if (st.state !== "" && !isNaN(n)) {
    const lang = hass?.locale?.language ?? hass?.language;
    const text =
      decimals === undefined ? noNegZero(n).toLocaleString(lang) : fmtDecimals(n, lang, decimals);
    return unit ? `${text} ${unit}` : text;
  }
  const fmt = (hass as unknown as { formatEntityState?: (s: HassEntity) => string } | undefined)?.formatEntityState;
  if (typeof fmt === "function") {
    try {
      return fmt(st);
    } catch {
      /* starší HA: syrový stav */
    }
  }
  return unit ? `${st.state} ${unit}` : st.state;
}

/** Které potvrzení platí pro akci: zapnutí, vypnutí (podle stavu u přepnutí), jiná změna, nebo žádné. */
export function confirmKey(action: ActionKind, st: HassEntity | undefined): "turn_on" | "turn_off" | "change" | undefined {
  if (action === "more_info" || action === "none") return undefined;
  if (action === "turn_on" || action === "turn_off") return action;
  if (action === "toggle") return st && isOnState(st.state) ? "turn_off" : "turn_on";
  return "change";
}

/** Potvrzení, která dávají smysl pro akci (nabídka v editoru). */
export function confirmKeysFor(action: ActionKind): ("turn_on" | "turn_off" | "change")[] {
  // Instalace se ptá vždy, není co vypínat.
  if (action === "install" || action === "more_info" || action === "none") return [];
  if (action === "toggle") return ["turn_on", "turn_off"];
  if (action === "turn_on" || action === "turn_off") return [action];
  return ["change"];
}
