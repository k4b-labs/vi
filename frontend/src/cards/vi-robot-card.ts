// Karta Robot (vi-robot-card, 7. 12. 2026, průzkum docs/vyzkum/robot.md). Vysavače (vacuum) a sekačky
// (lawn_mower). Postavená stejně jako Zabezpečení na kartě Rolety (dědí, nic se nekopíruje): záhlaví, řada
// tlačítek, štítky, Další hodnoty, podoby. Nové: tlačítka Uklidit / Pauza / Domů (jen co robot umí; Stop,
// Najít a Bodový úklid volitelně), místnosti jako přepínače (vybrané = bílé, Uklidit pak uklidí jen je),
// sací výkon, spotřební díly s proužkem a vynulováním, mapa (kamera / obrázek). Baterii, chybu a spotřební
// díly karta bez nastavování najde u téhož zařízení (registr entit HA).
import { changedAt } from "../core/last-change";
import { EmbeddedPicture } from "../parts/embedded-picture";
import { renderTabs } from "../parts/tabs";
import { css, html, nothing, type TemplateResult } from "lit";
import { ViCoverCard, type CoverCardConfig } from "./vi-cover-card";
import type { CardSection } from "./vi-mode-card";
import type { HomeAssistant, HassEntity } from "../core/types";
import type { EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import type { HaAction } from "../core/actions";
import type { StatusChip } from "../parts/status-chips";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { renderModes } from "../parts/modes";
import { renderPresets, type PresetItem } from "../parts/presets";
import { press } from "../parts/press";
import { buttonsCountClass, lockStyles } from "../parts/lock-control";
import { snapshotUrl } from "../parts/camera-view";
import { openPopup } from "../parts/popup";
import { relTime } from "../core/value-items";
import { tv } from "../tokens/tokens";
import {
  consumableKey,
  consumableList,
  consumablesChip,
  consumableName,
  deviceBattery,
  deviceProblemChips,
  deviceSiblings,
  isPicture,
  lowConsumables,
  renderConsumables,
  renderProgressBar,
  renderPicture,
  resetCall,
  type Consumable,
} from "../parts/device-info";

export { consumableKey, consumableLeft, deviceSiblings, isPicture } from "../parts/device-info";

export const ROBOT_CARD_TYPE = "vi-robot-card";
export const ROBOT_CARD_EDITOR = "vi-robot-card-editor";
export const ROBOT_DOMAINS = ["vacuum", "lawn_mower"];

export type RobotCmd = "start" | "pause" | "stop" | "dock" | "locate" | "spot";
export const ROBOT_CMDS: RobotCmd[] = ["start", "pause", "stop", "dock", "locate", "spot"];
export const ROBOT_DEFAULT_CMDS: RobotCmd[] = ["start", "pause", "dock"];

export interface RobotRoom {
  name?: string;
  icon?: string;
  /** Oblast HA (HA 2026: vacuum.clean_area – integrace sama ví, který segment k oblasti patří). */
  area?: string;
  /** Číslo (id) segmentu místnosti v robotovi (Roborock, Xiaomi, Dreame…), když robot clean_area neumí. */
  segment?: number | string;
  /** Vlastní akce místnosti (např. skript „Uklidit kuchyň“): spustí se tlačítkem Uklidit, když je místnost vybraná (koment 576). */
  tap_action?: HaAction;
}

export type RobotConsumable = Consumable;

export interface RobotCardConfig extends CoverCardConfig {
  /** Tlačítka a jejich pořadí (výchozí Uklidit, Pauza, Domů – jen ty, které robot umí). */
  commands?: RobotCmd[];
  /** Místnosti: přepínače; vybrané uklidí tlačítko Uklidit. */
  rooms?: RobotRoom[];
  /**
   * Služba úklidu místností (výchozí vacuum.send_command app_segment_clean – Roborock, Xiaomi). Zástupci v
   * hodnotách dat: "{segments}" (seznam segmentů), "{repeat}", "{entity}".
   */
  rooms_service?: { action: string; data?: Record<string, unknown> };
  /** Kolikrát místnosti projet (výchozí 1). */
  rooms_repeat?: number;
  /** Baterie (výchozí senzor baterie téhož zařízení, jinak atribut battery_level). */
  battery_entity?: string;
  /** Pod kolik % je baterie nízká (štítek; výchozí 20). */
  battery_low?: number;
  /** Chyba robota (výchozí senzor chyby téhož zařízení, jinak atribut error). */
  error_entity?: string;
  /** Spotřební díly (bez volby = najít u zařízení; prázdný seznam = žádné). */
  consumables?: (string | RobotConsumable)[];
  /** Seznam dílů: jen opotřebené (výchozí), všechny, skrytý (štítek zůstane). */
  consumables_show?: "low" | "all" | "hidden";
  /** Pod kolik % životnosti je díl opotřebený (výchozí 10). */
  consumables_low?: number;
  /** Mapa: kamera nebo obrázek (image) z integrace robota (bez volby nalezená u zařízení). */
  map_entity?: string;
  /** Mapa na kartě, štítkem Mapa (okno), nebo skrytá (výchozí: nastavená na kartě, nalezená štítkem). */
  map_show?: "card" | "chip" | "hidden";
  /** Záložky na kartě (návrh 45 bod 5); bez volby je vše pod sebou. */
  tabs?: RobotTab[];
  /** Vlastní půdorys místo mapy: Obrázková karta (návrh 45 bod 6). */
  picture_card?: Record<string, unknown>;
  /** Velký obrázek: ikona robota (výchozí) nebo mapa. */
  picture?: "icon" | "map";
  /** Co robot dělá: aktuální místnost, plocha, doba, průběh (bez volby čidla zařízení). */
  info?: RobotInfo;
  /** Výběry na kartě (režim úklidu, voda, mop): select / input_select; bez volby výběry zařízení. */
  selects?: (string | { entity: string; name?: string })[];
  /** Tlačítka stanice (vysypat, umýt mop, sušit): button / script / input_button; bez volby tlačítka zařízení. */
  station?: (string | { entity: string; name?: string })[];
  /** Uložené úklidy: jedním ťuknutím místnosti, sací výkon, výběry a opakování. */
  programs?: RobotProgram[];
  /** Animace tlačítek podle stavu. */
  robot_rules?: Partial<Record<RobotCmd, AnimRule[]>>;
  /** Ve stavu: baterie a kdy naposledy (obojí výchozí zapnuto). */
  texts?: CoverCardConfig["texts"] & { battery?: boolean; changed?: boolean; room?: boolean; area?: boolean; time?: boolean };
  elements?: CoverCardConfig["elements"] & {
    rooms?: boolean;
    fan_speed?: boolean;
    consumables?: boolean;
    map?: boolean;
    progress?: boolean;
    selects?: boolean;
    station?: boolean;
    programs?: boolean;
  };
}

export interface RobotInfo {
  room?: string;
  area?: string;
  time?: string;
  progress?: string;
}

export interface RobotProgram {
  name?: string;
  icon?: string;
  /** Místnosti: názvy, oblasti nebo segmenty (prázdné = celý byt). */
  rooms?: (string | number)[];
  fan_speed?: string;
  /** Výběry: entita → volba (např. select.robot_mop_mode: deep). */
  options?: Record<string, string>;
  repeat?: number;
}

// Funkce robota (supported_features).
const VAC = { area: 16384, pause: 4, stop: 8, dock: 16, fan: 32, locate: 512, spot: 1024, start: 8192, turn_on: 1 };
const MOW = { start: 1, pause: 2, dock: 4 };

const isMower = (id: string | undefined): boolean => (id ?? "").startsWith("lawn_mower.");

/** Umí robot příkaz? Bez supported_features se nic neskrývá. */
export function robotSupports(entity: string | undefined, attrs: Record<string, unknown> | undefined, cmd: RobotCmd): boolean {
  const f = Number(attrs?.supported_features);
  if (!Number.isFinite(f) || !attrs || attrs.supported_features === undefined) return !isMower(entity) || ["start", "pause", "dock"].includes(cmd);
  if (isMower(entity)) return cmd === "start" ? !!(f & MOW.start) : cmd === "pause" ? !!(f & MOW.pause) : cmd === "dock" ? !!(f & MOW.dock) : false;
  if (cmd === "start") return !!(f & (VAC.start | VAC.turn_on));
  return !!(f & VAC[cmd]);
}

/** Tlačítka karty: vybraná (commands) nebo výchozí, jen ta, která robot umí; aspoň jedno. */
export function robotCommands(c: Pick<RobotCardConfig, "commands" | "entity"> | undefined, attrs: Record<string, unknown> | undefined): RobotCmd[] {
  const want = Array.isArray(c?.commands) && c!.commands.length ? c!.commands.filter((x) => ROBOT_CMDS.includes(x)) : ROBOT_DEFAULT_CMDS;
  const out = [...new Set(want)].filter((x) => robotSupports(c?.entity, attrs, x));
  return out.length ? out : want.slice(0, 1);
}

/** Služba příkazu. */
export function robotService(entity: string | undefined, cmd: RobotCmd): [string, string] {
  if (isMower(entity)) return ["lawn_mower", cmd === "start" ? "start_mowing" : cmd === "dock" ? "dock" : "pause"];
  return ["vacuum", { start: "start", pause: "pause", stop: "stop", dock: "return_to_base", locate: "locate", spot: "clean_spot" }[cmd]];
}

/** Vybrané tlačítko podle stavu robota. */
export function robotActive(state: string | undefined): RobotCmd | undefined {
  if (state === "cleaning" || state === "mowing") return "start";
  if (state === "paused") return "pause";
  if (state === "docked" || state === "returning") return "dock";
  return undefined;
}

/** Robot pracuje (karta „svítí“): uklízí, seká nebo se vrací. */
export function robotWorking(state: string | undefined): boolean {
  return ["cleaning", "mowing", "returning"].includes(String(state));
}

/** Umí robot úklid podle oblastí HA (vacuum.clean_area)? */
export function robotCleansAreas(entity: string | undefined, attrs: Record<string, unknown> | undefined): boolean {
  return !isMower(entity) && !!(Number(attrs?.supported_features) & VAC.area);
}

/**
 * Úklid vybraných místností: oblasti HA přes vacuum.clean_area (když to robot umí, žádná vlastní služba není
 * nastavená a všechny vybrané místnosti mají oblast), jinak segmenty (roomsCall). undefined = nic k úklidu.
 */
export function roomsPlan(entity: string, rooms: RobotRoom[], attrs: Record<string, unknown> | undefined, repeat: number, svc?: RobotCardConfig["rooms_service"]): { domain: string; service: string; data: Record<string, unknown> } | undefined {
  if (!rooms.length) return undefined;
  if (!svc?.action && robotCleansAreas(entity, attrs) && rooms.every((r) => !!r.area))
    return { domain: "vacuum", service: "clean_area", data: { entity_id: entity, cleaning_area_id: rooms.map((r) => r.area!) } };
  const seg = rooms.filter((r) => r.segment !== undefined && r.segment !== "").map((r) => r.segment!);
  return seg.length ? roomsCall(entity, seg, repeat, svc) : undefined;
}

/** Místnosti z robota (HA 2026: vacuum/get_segments + přiřazení oblastí v registru entit). */
export async function loadRobotRooms(hass: HomeAssistant | undefined, entity: string | undefined): Promise<RobotRoom[]> {
  if (!hass?.callWS || !entity || isMower(entity)) return [];
  const seg = await hass.callWS<{ segments?: { id: string; name?: string }[] }>({ type: "vacuum/get_segments", entity_id: entity }).catch(() => undefined);
  const reg = await hass.callWS<{ options?: { vacuum?: { area_mapping?: Record<string, string[]> } } }>({ type: "config/entity_registry/get", entity_id: entity }).catch(() => undefined);
  const map = reg?.options?.vacuum?.area_mapping;
  const attrs = hass.states?.[entity]?.attributes as Record<string, unknown> | undefined;
  if (map && Object.keys(map).length && robotCleansAreas(entity, attrs)) return Object.keys(map).map((area) => ({ area }));
  return (seg?.segments ?? []).map((s) => ({ name: s.name || s.id, segment: /^\d+$/.test(s.id) ? Number(s.id) : s.id }));
}

/** Data služby úklidu místností (zástupci {segments}, {repeat}, {entity}). */
export function roomsCall(entity: string, segments: (number | string)[], repeat: number, svc?: RobotCardConfig["rooms_service"]): { domain: string; service: string; data: Record<string, unknown> } {
  const fill = (v: unknown): unknown => {
    if (v === "{segments}") return segments;
    if (v === "{repeat}") return repeat;
    if (v === "{entity}") return entity;
    if (Array.isArray(v)) return v.map(fill);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, fill(x)]));
    return v;
  };
  const action = svc?.action && svc.action.includes(".") ? svc.action : "vacuum.send_command";
  const [domain, service] = action.split(".", 2);
  const data = svc?.action
    ? (fill(svc.data ?? (action === "vacuum.send_command" ? { command: "app_segment_clean", params: [{ segments, repeat }] } : {})) as Record<string, unknown>)
    : { command: "app_segment_clean", params: [{ segments, repeat }] };
  return { domain, service, data: { entity_id: entity, ...data } };
}

/** Spotřební díly: nastavené, nebo nalezené u zařízení (senzory času / % kartáčů, filtru, čidel…). */
export function robotConsumables(hass: HomeAssistant | undefined, c: Pick<RobotCardConfig, "consumables" | "entity">): RobotConsumable[] {
  if (Array.isArray(c.consumables)) return consumableList(c.consumables);
  const sib = deviceSiblings(hass, c.entity);
  const out: RobotConsumable[] = [];
  for (const id of sib) {
    if (!id.startsWith("sensor.")) continue;
    const st = hass?.states?.[id];
    const unit = String(st?.attributes?.unit_of_measurement ?? "");
    const key = consumableKey(id, hass?.entities?.[id]?.translation_key);
    if (!key || !["%", "h", "min", "s", "d"].includes(unit) || st?.attributes?.device_class === "battery" || /battery|area|time_cleaned|cleaning_time|total/.test(id)) continue;
    const reset = sib.find((b) => b.startsWith("button.") && consumableKey(b, hass?.entities?.[b]?.translation_key) === key);
    out.push({ entity: id, ...(reset ? { reset } : {}) });
  }
  return out;
}

/** Baterie robota v % (nastavená entita, senzor baterie zařízení, atribut battery_level). */
export function robotBattery(hass: HomeAssistant | undefined, c: Pick<RobotCardConfig, "battery_entity" | "entity">): { value?: number; entity?: string; charging?: boolean } {
  return deviceBattery(hass, c.entity, c.battery_entity);
}

const NO_ERROR = ["", "none", "ok", "no_error", "noerror", "0", "unknown", "unavailable", "-", "–", "null", "idle", "charging"];

/** Text chyby robota (nastavená entita, senzor chyby zařízení, atribut error), nebo "". */
export function robotError(hass: HomeAssistant | undefined, c: Pick<RobotCardConfig, "error_entity" | "entity">): string {
  const st = hass?.states?.[c.entity ?? ""];
  const id = c.error_entity || deviceSiblings(hass, c.entity).find((x) => x.startsWith("sensor.") && /error/.test(`${hass?.entities?.[x]?.translation_key ?? ""} ${x}`));
  const v = id ? hass?.states?.[id]?.state : (st?.attributes?.error as string | undefined);
  const s = typeof v === "string" ? v.trim() : "";
  return NO_ERROR.includes(s.toLowerCase()) ? "" : s.replace(/_/g, " ");
}

/** Text pro hledání entity zařízení: translation_key a id bez domény. */
const keyOf = (hass: HomeAssistant | undefined, id: string): string => `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)}`.toLowerCase();

const INFO_RE: Record<keyof RobotInfo, RegExp> = {
  room: /current_room|room_name|current_segment|cleaning_room/,
  area: /clean(ing|ed)?_area|area_cleaned/,
  time: /clean(ing)?_time|cleaning_duration|time_cleaned/,
  progress: /progress|clean_percent/,
};

/** Co robot právě dělá (návrh 40, bod 2): nastavené entity, jinak čidla téhož zařízení. */
export function robotInfo(hass: HomeAssistant | undefined, c: Pick<RobotCardConfig, "info" | "entity">): RobotInfo {
  const sib = deviceSiblings(hass, c.entity).filter((x) => x.startsWith("sensor.") && !/total|last/.test(x));
  const out: RobotInfo = {};
  for (const k of Object.keys(INFO_RE) as (keyof RobotInfo)[]) {
    const id = c.info?.[k] || sib.find((x) => INFO_RE[k].test(keyOf(hass, x)));
    if (id) out[k] = id;
  }
  return out;
}

/** Entity ze seznamu (řetězce nebo { entity, name }). */
export const listIds = (list: unknown[]): string[] =>
  list.map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? String((x as { entity?: unknown }).entity ?? "") : "")).filter(Boolean);

/** Vlastní název položky seznamu. */
export const listName = (list: unknown, id: string): string | undefined => {
  const x = Array.isArray(list) ? list.find((e) => e && typeof e === "object" && (e as { entity?: string }).entity === id) : undefined;
  return (x as { name?: string } | undefined)?.name || undefined;
};

/** Druh výběru zařízení: režim úklidu, voda, mop. */
export function selectKind(hass: HomeAssistant | undefined, id: string): "mode" | "water" | "mop" | undefined {
  const s = keyOf(hass, id);
  if (/mop_mode|mop_route|route/.test(s)) return "mop";
  if (/water|mop_intensity|humidity|scrub/.test(s)) return "water";
  if (/clean(ing)?_mode|work_mode|suction_mode|mode/.test(s)) return "mode";
  return undefined;
}

/** Výběry na kartě (bod 3): nastavené, jinak výběry (select) zařízení v pořadí režim, voda, mop. */
export function robotSelects(hass: HomeAssistant | undefined, c: Pick<RobotCardConfig, "selects" | "entity">): string[] {
  if (Array.isArray(c.selects)) return listIds(c.selects);
  const order = ["mode", "water", "mop"];
  return deviceSiblings(hass, c.entity)
    .filter((x) => x.startsWith("select.") && selectKind(hass, x))
    .sort((a, b) => order.indexOf(selectKind(hass, a)!) - order.indexOf(selectKind(hass, b)!));
}

/** Druh tlačítka stanice: vysypat, umýt mop, sušit. */
export function stationKind(hass: HomeAssistant | undefined, id: string): "empty" | "wash" | "dry" | undefined {
  const s = keyOf(hass, id);
  if (/reset/.test(s)) return undefined;
  if (/empty|evacuat|dust_collect|collect_dust/.test(s)) return "empty";
  if (/dry/.test(s)) return "dry";
  if (/wash|clean_mop|mop_clean|self_clean/.test(s)) return "wash";
  return undefined;
}

/** Tlačítka stanice (bod 4): nastavená, jinak tlačítka (button) zařízení. */
export function robotStation(hass: HomeAssistant | undefined, c: Pick<RobotCardConfig, "station" | "entity">): string[] {
  if (Array.isArray(c.station)) return listIds(c.station);
  const order = ["empty", "wash", "dry"];
  return deviceSiblings(hass, c.entity)
    .filter((x) => x.startsWith("button.") && stationKind(hass, x))
    .sort((a, b) => order.indexOf(stationKind(hass, a)!) - order.indexOf(stationKind(hass, b)!));
}

/** Mapa (bod 5): nastavená, jinak obrázek (image) nebo kamera zařízení, přednostně s „map“ v názvu. */
export type RobotTab = "clean" | "map" | "care";
export const ROBOT_TABS: RobotTab[] = ["clean", "map", "care"];
const TAB_PARTS: Record<RobotTab, CardSection[]> = { clean: ["progress", "modes", "rooms"], map: ["map"], care: ["values", "covers"] };

export function robotMap(hass: HomeAssistant | undefined, c: Pick<RobotCardConfig, "map_entity" | "entity">): string | undefined {
  if (c.map_entity) return c.map_entity;
  const sib = deviceSiblings(hass, c.entity).filter((x) => x.startsWith("image.") || x.startsWith("camera."));
  return sib.find((x) => /map/.test(keyOf(hass, x))) ?? sib.find((x) => x.startsWith("image."));
}

/** Jak ukázat mapu: nastavená na kartě, nalezená štítkem (okno). */
export function robotMapShow(c: Pick<RobotCardConfig, "map_entity" | "map_show" | "elements">): "card" | "chip" | "hidden" {
  if (c.elements?.map === false) return "hidden";
  return c.map_show ?? (c.map_entity ? "card" : "chip");
}

/** Délka úklidu jako text („18 min“, „1 h 5 min“). */
export function robotDuration(st: HassEntity | undefined): string {
  const v = Number(st?.state);
  if (!st || !Number.isFinite(v)) return "";
  const unit = String(st.attributes?.unit_of_measurement ?? "min");
  const min = Math.round(unit === "s" ? v / 60 : unit === "h" ? v * 60 : v);
  return min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`;
}

/** Místnosti uloženého úklidu: podle názvu, oblasti nebo segmentu. */
export function programRooms(p: RobotProgram, rooms: RobotRoom[], name: (r: RobotRoom, i: number) => string): number[] {
  const want = (p.rooms ?? []).map((x) => String(x).toLowerCase());
  return rooms.map((r, i) => (want.some((w) => w === name(r, i).toLowerCase() || w === String(r.area ?? "").toLowerCase() || w === String(r.segment ?? "").toLowerCase()) ? i : -1)).filter((i) => i >= 0);
}

/** Plán u Robota bez přichytávání do přímky a bez ikon a obrázků (návrh 47 Robota nezahrnul). */
export const ROBOT_PLAN_EXTRA = { polar: false, icons: false };

export class ViRobotCard extends ViCoverCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(ROBOT_CARD_EDITOR);
  }

  /** Nová karta: první vysavač (jinak sekačka); chyba = tlačítko Domů dvakrát červeně blikne. */
  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const id = ids.find((x) => x.startsWith("vacuum.")) ?? ids.find((x) => x.startsWith("lawn_mower.")) ?? "";
    return { entity: id };
  }

  private get rc(): RobotCardConfig {
    return (this.config ?? {}) as RobotCardConfig;
  }

  /** Vybrané místnosti (indexy); po spuštění úklidu se smažou. */
  private picked = new Set<number>();

  private attrs(): Record<string, unknown> | undefined {
    return this.stateOf(this.rc.entity)?.attributes as Record<string, unknown> | undefined;
  }

  private st(): string | undefined {
    return this.stateOf(this.rc.entity)?.state;
  }

  /** Místnosti načtené z robota, když v editoru žádné nejsou (návrh 40, bod 1). */
  private autoRooms: RobotRoom[] = [];
  private autoKey = "";

  private rooms(): RobotRoom[] {
    const c = this.rc;
    if (Array.isArray(c.rooms)) return c.rooms.filter((r) => r && typeof r === "object");
    if (c.elements?.rooms === false || !c.entity || !this.hass?.callWS) return [];
    if (this.autoKey !== c.entity) {
      const key = c.entity;
      this.autoKey = key;
      this.autoRooms = [];
      void loadRobotRooms(this.hass, key)
        .then((list) => {
          if (this.autoKey !== key) return;
          this.autoRooms = list;
          this.requestUpdate();
        })
        .catch(() => undefined);
    }
    return this.autoRooms;
  }

  private info(): RobotInfo {
    return robotInfo(this.hass, this.rc);
  }

  private consumables(): RobotConsumable[] {
    return robotConsumables(this.hass, this.rc);
  }

  private battery() {
    return robotBattery(this.hass, this.rc);
  }

  protected watchedEntities() {
    const c = this.rc;
    const rules = Object.values(c.robot_rules ?? {}).flatMap((r) => (Array.isArray(r) ? r.map((x) => x?.entity) : []));
    const sib = deviceSiblings(this.hass, c.entity);
    return [
      ...super.watchedEntities(),
      c.battery_entity,
      c.error_entity,
      c.map_entity,
      ...Object.values(c.info ?? {}),
      ...(Array.isArray(c.selects) ? listIds(c.selects) : []),
      ...(Array.isArray(c.station) ? listIds(c.station) : []),
      ...sib,
      ...this.consumables().map((x) => x.entity),
      ...rules,
    ];
  }

  /** Pracuje = zapnuto; v doku, pauza, nečinný a chyba = vypnuto. */
  protected mainStatus(): EntityStatus {
    const s = super.mainStatus();
    if (s !== "on" && s !== "off") return s;
    return robotWorking(this.st()) ? "on" : "off";
  }

  protected feats() {
    return { position: false, tilt: false, stop: false, open: false, close: false };
  }

  protected defaultPresets(): ActionItem[] {
    return [];
  }

  private lowParts(): RobotConsumable[] {
    return lowConsumables(this.hass, this.consumables(), this.rc.consumables_low ?? 10);
  }

  private partName(x: RobotConsumable): string {
    return consumableName(this.hass, x, (k) => this.t(k));
  }

  /** Chyba (červeně), nízká baterie a opotřebené díly (oranžově): štítky bez nastavování. */
  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const c = this.rc;
    // Minimalistická dlaždice: jen chyba (na baterii a díly tam není místo).
    if (c.layout === "minimal") {
      const err = robotError(this.hass, c);
      if (this.st() === "error" || err) out.push({ kind: "fault", entity: c.error_entity || c.entity, name: this.t("robot.state_error"), icon: "mdi:robot-vacuum-alert", show: "always", text_attr: "-" });
      return out;
    }
    const err = this.errorText();
    if (this.st() === "error" || err)
      out.push({ kind: "fault", entity: c.error_entity || c.entity, name: err ? this.t("robot.error_named", { error: err }) : this.t("robot.error"), icon: "mdi:robot-vacuum-alert", show: "always", text_attr: "-" });
    // Problémy hlášené zařízením (plná nádoba, chybí voda, mop…): binární čidla „problem“ téhož zařízení.
    out.push(...deviceProblemChips(this.hass, c.entity));
    const b = this.battery();
    if (b.value !== undefined && b.value <= (c.battery_low ?? 20) && !robotWorking(this.st()) && this.st() !== "docked" && !b.charging)
      out.push({ kind: "custom", entity: b.entity ?? c.entity, name: this.t("robot.battery_low", { n: String(b.value) }), icon: "mdi:battery-alert-variant-outline", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    // Mapa štítkem (bod 5): ťuknutí otevře mapu v okně.
    const map = robotMap(this.hass, c);
    if (map && robotMapShow(c) === "chip" && this.full() && !(isPicture(c) && c.picture === "map"))
      out.push({ kind: "custom", entity: map, name: this.t("robot.map"), icon: "mdi:map-outline", color: "var(--vi-color-text, #eef2f5)", show: "always", text_attr: "-" });
    out.push(...consumablesChip(this.hass, this.lowParts(), (k, v) => this.t(k, v)));
    return out;
  }

  /** Robot bez přiřazených oblastí (vacuum.clean_area): kde to nastavit. */
  protected serviceErrorText(err: unknown): string {
    const k = (err as { translation_key?: string } | undefined)?.translation_key;
    if (k === "area_mapping_not_configured") return this.t("robot.err_area_mapping");
    return super.serviceErrorText(err);
  }

  /** Chyba robota přeložená HA (senzor chyby integrace má přeložené stavy), jinak surový text. */
  private errorText(): string {
    const c = this.rc;
    const raw = robotError(this.hass, c);
    if (!raw) return "";
    const id = c.error_entity || deviceSiblings(this.hass, c.entity).find((x) => x.startsWith("sensor.") && /error/.test(`${this.hass?.entities?.[x]?.translation_key ?? ""} ${x}`));
    const st = id ? this.stateOf(id) : undefined;
    const fmt = (this.hass as unknown as { formatEntityState?: (s: HassEntity) => string } | undefined)?.formatEntityState;
    if (st && typeof fmt === "function") {
      try {
        const t = fmt(st);
        if (t && t !== st.state) return t;
      } catch {
        /* surový text */
      }
    }
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  /** Slovo stavu robota (Uklízí, Seká, V doku, Nabíjí se…). */
  private word(): string {
    const s = this.st();
    const mower = isMower(this.rc.entity);
    if (s === "docked") {
      const b = this.battery();
      const charging = b.charging ?? (b.value !== undefined && b.value < 100);
      return this.t(charging ? "robot.state_charging" : "robot.state_docked");
    }
    const key = `robot.state_${s === "cleaning" && mower ? "mowing" : s}`;
    const w = this.t(key);
    return w.startsWith("robot.") ? String(s ?? "") : w;
  }

  /** Stav: „Uklízí · 64 %“, „V doku · nabíjí se · 80 %“, „Nečinný · před 2 h“. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const c = this.rc;
    const b = this.battery();
    const st = this.stateOf(c.entity);
    const busy = robotWorking(st?.state);
    const picked = this.picked.size && !busy ? this.t("robot.rooms_picked", { n: String(this.picked.size) }) : "";
    const ago = c.texts?.changed !== false && !busy ? relTime(changedAt(st, this.hass), this.hass) : "";
    // Při úklidu: místnost, plocha a doba z čidel robota (bod 2).
    const inf = busy ? this.info() : {};
    const room = inf.room && c.texts?.room !== false ? this.stateOf(inf.room)?.state ?? "" : "";
    const areaSt = inf.area && c.texts?.area !== false ? this.stateOf(inf.area) : undefined;
    const area = areaSt && Number.isFinite(Number(areaSt.state)) ? `${Math.round(Number(areaSt.state))} ${String(areaSt.attributes?.unit_of_measurement ?? "m²")}` : "";
    const time = inf.time && c.texts?.time !== false ? robotDuration(this.stateOf(inf.time)) : "";
    const roomText = NO_ERROR.includes(room.toLowerCase()) ? "" : room;
    const text = [this.word(), roomText, picked, area, time, c.texts?.battery !== false && b.value !== undefined ? `${b.value} %` : "", ago].filter(Boolean).join(" · ");
    return c.state_text ? c.state_text.replace(/\{state\}/g, text) : text;
  }

  protected headerIcon(icon: string): string {
    const c = this.rc;
    if (c.icon || typeof this.stateOf(c.entity)?.attributes?.icon === "string") return icon;
    const s = this.st();
    if (isMower(c.entity)) return "mdi:robot-mower";
    return s === "error" ? "mdi:robot-vacuum-alert" : "mdi:robot-vacuum";
  }

  protected cardTitle(): string {
    return this.rc.entity ? super.cardTitle() : this.rc.name || this.t("robot.title");
  }

  private commands(): RobotCmd[] {
    return robotCommands(this.rc, this.attrs());
  }

  private robotIcon(cmd: RobotCmd): string {
    if (cmd === "start") return isMower(this.rc.entity) ? "mdi:robot-mower" : "mdi:play";
    return { pause: "mdi:pause", stop: "mdi:stop", dock: "mdi:home-import-outline", locate: "mdi:map-marker-question-outline", spot: "mdi:target", start: "mdi:play" }[cmd];
  }

  private cmdLabel(cmd: RobotCmd): string {
    if (cmd === "start") {
      if (this.picked.size) return this.t("robot.start_rooms", { n: String(this.picked.size) });
      if (this.st() === "paused") return this.t("robot.resume");
      return this.t(isMower(this.rc.entity) ? "robot.start_mow" : "robot.start");
    }
    return this.t(`robot.${cmd}`);
  }

  /** Minimalistická podoba: pracuje → pauza, jinak uklidit. */
  private toggleCmd(): RobotCmd {
    return robotWorking(this.st()) && this.st() !== "returning" ? "pause" : "start";
  }

  protected async togglePower(): Promise<void> {
    return this.run(this.toggleCmd());
  }

  protected async press(): Promise<void> {
    return this.togglePower();
  }

  /** Akce místnosti: vlastní potvrzení se vynechá, jen když se už ptala karta. */
  private roomAction(r: RobotRoom): HaAction {
    return (this.rc.confirm?.turn_on ? { ...r.tap_action!, confirmation: undefined } : r.tap_action!) as HaAction;
  }

  /** Příkaz s potvrzením; Uklidit s vybranými místnostmi = úklid místností. */
  async run(cmd: RobotCmd): Promise<void> {
    const c = this.rc;
    if (!c.entity) return;
    const name = this.cardTitle();
    if (cmd === "start" && this.picked.size) {
      const rooms = this.rooms();
      const picked = [...this.picked].map((i) => rooms[i]).filter((r): r is RobotRoom => !!r);
      // Místnosti s vlastní akcí spustí svou akci, ostatní jdou do úklidu oblastí / segmentů (koment 576).
      const acts = picked.filter((r) => r.tap_action);
      const call = roomsPlan(c.entity, picked.filter((r) => !r.tap_action), this.attrs(), Math.max(1, Math.round(c.rooms_repeat ?? 1)), c.rooms_service);
      if (!call && !acts.length) return;
      const names = picked.map((r) => this.roomName(r)).join(", ");
      if (!(await this.confirmGate(c.confirm?.turn_on === true || typeof c.confirm?.turn_on === "string" ? this.t("robot.confirm_rooms", { rooms: names }) : undefined, true, { name }))) return;
      for (const r of acts) this.runAction(this.roomAction(r), c.entity, this.roomName(r));
      if (!call || (await this.callService(call.domain, call.service, call.data))) {
        this.picked.clear();
        this.requestUpdate();
      }
      return;
    }
    // Úklid místa také rozjede robota.
    const go = cmd === "start" || cmd === "spot";
    const conf = go ? c.confirm?.turn_on : cmd === "dock" || cmd === "stop" ? c.confirm?.turn_off : undefined;
    if (!(await this.confirmGate(conf === true ? this.t(`robot.confirm_${go ? "start" : "stop"}`, { name }) : typeof conf === "string" ? conf.replace(/\{name\}/g, name) : undefined, go, { name }))) return;
    const [d, s] = robotService(c.entity, cmd);
    await this.callService(d, s, { entity_id: c.entity });
  }

  /** Řada tlačítek; minimalistická dlaždice jen jedno (Uklidit / Pauza). */
  protected buttons(show: "both" | "icon" | "text", small = false): TemplateResult | typeof nothing {
    const c = this.rc;
    const st = this.stateOf(c.entity);
    const off = !st || st.state === "unavailable" || st.state === "unknown";
    const minimal = small && c.layout === "minimal";
    const ids = minimal ? [this.toggleCmd()] : this.commands();
    if (!ids.length) return nothing;
    const items = ids.map((k) => {
      const r = ruleStyle(pickRule(c.robot_rules?.[k], this.hass, c.entity));
      return { id: k, label: this.cmdLabel(k), icon: this.robotIcon(k), show, cls: r.cls, style: r.style };
    });
    const busy = st?.state === "returning";
    // Čtyři tlačítka: nápis pod ikonou na úzké kartě, pět a šest: dvě řady na telefonu (sdílené lockStyles).
    const many = buttonsCountClass(show, items.length);
    return html`<div class="cbar ${small ? "small" : ""} ${busy ? "lk-busy" : ""} ${many}">${renderModes({
      items,
      active: minimal ? undefined : robotActive(st?.state),
      label: this.t("robot.buttons"),
      width: small ? "inline" : c.buttons?.width,
      animate: c.buttons?.animate,
      lang: this.hass?.locale?.language ?? this.hass?.language,
      disabled: off,
      flash: true,
      onSelect: (id) => void this.run(id as RobotCmd),
    })}</div>`;
  }

  private full(): boolean {
    return this.rc.layout !== "compact" && this.rc.layout !== "minimal";
  }

  /** Název místnosti: vlastní, oblast HA, nebo „Místnost 16“. */
  private roomName(r: RobotRoom, i = 0): string {
    return r.name || (r.area ? this.hass?.areas?.[r.area]?.name : undefined) || `${this.t("robot.room")} ${r.segment ?? i + 1}`;
  }

  /** Místnosti (přepínače Za sebou, bílé = vybrané); místnost s vlastní akcí ji hned spustí. */
  private renderRooms(): TemplateResult | typeof nothing {
    const c = this.rc;
    const rooms = this.rooms();
    if (!rooms.length || !this.full() || c.elements?.rooms === false) return nothing;
    const st = this.stateOf(c.entity);
    const off = !st || st.state === "unavailable" || st.state === "unknown";
    const items: PresetItem[] = rooms.map((r, i) => ({
      name: this.roomName(r, i),
      valueText: "",
      value: i,
      icon: r.icon || (r.area ? this.hass?.areas?.[r.area]?.icon ?? undefined : undefined),
      on: this.picked.has(i),
      plain: true,
    }));
    return html`<div class="rb-rooms">${renderPresets({
      items,
      activeIndex: -1,
      label: this.t("robot.rooms"),
      inline: true,
      disabled: off,
      onSelect: (_p, i) => {
        if (this.picked.has(i)) this.picked.delete(i);
        else this.picked.add(i);
        this.requestUpdate();
      },
    })}</div>`;
  }

  /** Sací výkon (fan_speed_list): přepínače Za sebou, vybraný = aktuální. */
  private renderFan(): TemplateResult | typeof nothing {
    const c = this.rc;
    const a = this.attrs();
    const list = Array.isArray(a?.fan_speed_list) ? (a!.fan_speed_list as unknown[]).map(String) : [];
    if (c.elements?.fan_speed !== true || !this.full() || !list.length || isMower(c.entity)) return nothing;
    const cur = String(a?.fan_speed ?? "");
    const items: PresetItem[] = list.map((f, i) => {
      const k = this.t(`robot.fan_${f.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`);
      return { name: k.startsWith("robot.") ? f.replace(/_/g, " ") : k, valueText: "", value: i };
    });
    return html`<div class="rb-fan"><span class="rb-label">${this.t("robot.fan_speed")}</span>${renderPresets({
      items,
      activeIndex: list.indexOf(cur),
      label: this.t("robot.fan_speed"),
      inline: true,
      disabled: !this.stateOf(c.entity) || this.st() === "unavailable",
      onSelect: (_p, i) => void this.callService("vacuum", "set_fan_speed", { entity_id: c.entity, fan_speed: list[i] }),
    })}</div>`;
  }

  /** Spotřební díly: jen opotřebené (výchozí) nebo všechny; proužek životnosti a Vynulovat. */
  private renderWear(): TemplateResult | typeof nothing {
    const c = this.rc;
    if (!this.full() || c.elements?.consumables === false || c.consumables_show === "hidden") return nothing;
    return renderConsumables({
      hass: this.hass,
      list: this.consumables(),
      // Na záložce Údržba všechny díly, jinak by bývala prázdná.
      show: c.consumables_show ?? (this.activeTab() === "care" ? "all" : undefined),
      low: c.consumables_low ?? 10,
      t: (k) => this.t(k),
      onInfo: (id) => this.moreInfoOf(id),
      onReset: (x, b) => void this.resetPart(x, b),
    });
  }

  private async resetPart(x: RobotConsumable, button: string): Promise<void> {
    const name = this.partName(x);
    if (!(await this.confirmGate(this.t("robot.confirm_reset", { name }), false, { name }))) return;
    await this.callService(...resetCall(button));
  }

  /** Mapa (kamera nebo obrázek); ťuknutí = velká mapa v okně (kamera) nebo podrobnosti. */
  private renderMap(): TemplateResult | typeof nothing {
    const c = this.rc;
    const mapId = robotMap(this.hass, c);
    const onTab = this.activeTab() === "map";
    if (c.picture_card && this.full() && c.map_show !== "hidden") {
      const plan = this.plan.get({ ...c.picture_card, ...ROBOT_PLAN_EXTRA }, this.hass);
      return plan ? html`<div class="rb-plan" part="map">${plan}</div>` : nothing;
    }
    if (!mapId || !this.full() || (robotMapShow(c) !== "card" && !onTab) || (isPicture(c) && c.picture === "map")) return nothing;
    const st = this.stateOf(mapId);
    const url = st && st.state !== "unavailable" ? snapshotUrl(st) : "";
    const open = () => {
      if (this.hasAttribute("data-in-editor")) return;
      if (mapId.startsWith("camera."))
        openPopup({ id: `vi-robot-map-${mapId}`, title: this.cardTitle(), icon: "mdi:map", hass: this.hass, width: "min(960px, 96vw)", cards: [{ type: "custom:vi-camera-card", entity: mapId, in_popup: true, aspect_ratio: "auto", texts: { name: false, subtitle: false } }] });
      else this.moreInfoOf(mapId);
    };
    const np = press(open, () => this.moreInfoOf(mapId));
    return html`<div class="rb-map" part="map" role="button" tabindex="0" aria-label=${this.t("robot.map")} @pointerdown=${np.down} @pointermove=${np.move} @pointerup=${np.up} @pointercancel=${np.up} @click=${np.click} @keydown=${np.keydown}>
      ${url ? html`<img src=${url} alt="" loading="lazy" />` : html`<span class="rb-nomap">${this.t("robot.no_map")}</span>`}
    </div>`;
  }

  /** Průběh úklidu (bod 2, koment k bodu 2): proužek jako u dílů, jen při úklidu a s čidlem průběhu. */
  private renderProgress(): TemplateResult | typeof nothing {
    const c = this.rc;
    const id = this.info().progress;
    if (!id || !this.full() || c.elements?.progress === false || !robotWorking(this.st())) return nothing;
    const v = Number(this.stateOf(id)?.state);
    if (!Number.isFinite(v)) return nothing;
    return renderProgressBar({ label: this.t("robot.progress"), text: `${Math.max(0, Math.min(100, Math.round(v)))} %`, pct: v });
  }

  /** Název výběru: Režim úklidu / Voda / Mop, jinak název entity. */
  private selectLabel(id: string): string {
    const own = listName(this.rc.selects, id);
    if (own) return own;
    const k = selectKind(this.hass, id);
    return k ? this.t(`robot.sel_${k}`) : String(this.stateOf(id)?.attributes?.friendly_name ?? id);
  }

  /** Volba výběru přeložená HA (formatEntityState s hodnotou), jinak bez podtržítek. */
  private optionText(st: HassEntity, o: string): string {
    const fmt = (this.hass as unknown as { formatEntityState?: (s: HassEntity, v?: string) => string } | undefined)?.formatEntityState;
    if (typeof fmt === "function") {
      try {
        const t = fmt(st, o);
        if (t && t !== o) return t;
      } catch {
        /* bez překladu */
      }
    }
    const r = o.replace(/_/g, " ");
    return r.charAt(0).toUpperCase() + r.slice(1);
  }

  /** Výběry zařízení (bod 3): režim úklidu, voda, mop – stejný díl jako sací výkon. */
  private renderSelects(): TemplateResult | typeof nothing {
    const c = this.rc;
    if (!this.full() || c.elements?.selects === false || isMower(c.entity)) return nothing;
    const out = robotSelects(this.hass, c).map((id) => {
      const st = this.stateOf(id);
      const list = Array.isArray(st?.attributes?.options) ? (st!.attributes.options as unknown[]).map(String) : [];
      if (!st || !list.length) return nothing;
      const label = this.selectLabel(id);
      const items: PresetItem[] = list.map((o, i) => ({ name: this.optionText(st, o), valueText: "", value: i }));
      return html`<div class="rb-fan"><span class="rb-label">${label}</span>${renderPresets({
        items,
        activeIndex: list.indexOf(st.state),
        label,
        inline: true,
        disabled: st.state === "unavailable",
        onSelect: (_p, i) => void this.callService(id.split(".")[0] === "input_select" ? "input_select" : "select", "select_option", { entity_id: id, option: list[i] }),
      })}</div>`;
    });
    return html`${out}`;
  }

  /** Tlačítka stanice (bod 4): jen v doku. */
  private renderStation(): TemplateResult | typeof nothing {
    const c = this.rc;
    if (!this.full() || c.elements?.station === false || this.st() !== "docked") return nothing;
    const ids = robotStation(this.hass, c).filter((id) => this.stateOf(id));
    if (!ids.length) return nothing;
    const icon = (id: string) => ({ empty: "mdi:delete-empty-outline", wash: "mdi:water-sync", dry: "mdi:weather-windy" })[stationKind(this.hass, id) ?? "empty"] ?? "mdi:gesture-tap-button";
    const name = (id: string) => {
      const own = listName(c.station, id);
      if (own) return own;
      const k = stationKind(this.hass, id);
      return Array.isArray(c.station) || !k ? String(this.stateOf(id)?.attributes?.friendly_name ?? id) : this.t(`robot.st_${k}`);
    };
    const items: PresetItem[] = ids.map((id, i) => ({ name: name(id), valueText: "", value: i, icon: this.stateOf(id)?.attributes?.icon as string | undefined ?? icon(id), plain: true }));
    return html`<div class="rb-rooms rb-station">${renderPresets({
      items,
      activeIndex: -1,
      label: this.t("robot.station"),
      inline: true,
      onSelect: (_p, i) => {
        const id = ids[i];
        const d = id.split(".")[0];
        void this.callService(d === "script" ? "script" : d === "input_button" ? "input_button" : "button", d === "script" ? "turn_on" : "press", { entity_id: id });
      },
    })}</div>`;
  }

  /** Uložené úklidy (bod 7): ťuknutí nastaví výkon a výběry a spustí místnosti (bez místností celý byt). */
  private renderPrograms(): TemplateResult | typeof nothing {
    const c = this.rc;
    const list = Array.isArray(c.programs) ? c.programs.filter((p) => p && typeof p === "object") : [];
    if (!list.length || !this.full() || c.elements?.programs === false) return nothing;
    const off = !this.stateOf(c.entity) || this.st() === "unavailable";
    const items: PresetItem[] = list.map((p, i) => ({ name: p.name || `${this.t("robot.program")} ${i + 1}`, valueText: "", value: i, icon: p.icon, plain: true }));
    return html`<div class="rb-rooms rb-progs">${renderPresets({
      items,
      activeIndex: -1,
      label: this.t("robot.programs"),
      inline: true,
      disabled: off,
      onSelect: (_p, i) => void this.runProgram(list[i]),
    })}</div>`;
  }

  async runProgram(p: RobotProgram): Promise<void> {
    const c = this.rc;
    if (!c.entity) return;
    const name = p.name || this.cardTitle();
    if (!(await this.confirmGate(c.confirm?.turn_on === true || typeof c.confirm?.turn_on === "string" ? this.t("robot.confirm_program", { name }) : undefined, true, { name }))) return;
    const rooms = this.rooms();
    const idx = programRooms(p, rooms, (r, i) => this.roomName(r, i));
    const picked = idx.map((i) => rooms[i]);
    // Program má místnosti, ale žádná se nenašla (přejmenovaná, nenačtená): neuklízet místo nich celý byt.
    if (p.rooms?.length && !picked.length) return;
    const call = picked.length ? roomsPlan(c.entity, picked.filter((r) => !r.tap_action), this.attrs(), Math.max(1, Math.round(p.repeat ?? c.rooms_repeat ?? 1)), c.rooms_service) : undefined;
    // Plán nic nespustí (místnosti bez segmentů a bez vlastní akce): výkon ani volby neměnit.
    if (picked.length && !call && !picked.some((r) => r.tap_action)) return;
    // Nastavení výkonu a voleb až teď: program bez nalezených místností nesmí nic změnit.
    if (p.fan_speed) await this.callService("vacuum", "set_fan_speed", { entity_id: c.entity, fan_speed: p.fan_speed });
    for (const [id, option] of Object.entries(p.options ?? {}))
      if (option) await this.callService(id.startsWith("input_select.") ? "input_select" : "select", "select_option", { entity_id: id, option });
    for (const r of picked.filter((x) => x.tap_action)) this.runAction(this.roomAction(r), c.entity, this.roomName(r));
    if (call) await this.callService(call.domain, call.service, call.data);
    else if (!picked.length) {
      const [d, s] = robotService(c.entity, "start");
      await this.callService(d, s, { entity_id: c.entity });
    }
  }

  /**
   * Podoba Velký obrázek (koment 582): místo ikony s názvem velká ikona robota (pohybuje se, když pracuje) nebo
   * fotka (image), pod ní stav; název jen na přání (texts.name: true). Ťuknutí a podržení jako na ikoně.
   */
  protected headerReplace(): unknown {
    const c = this.rc;
    if (!isPicture(c)) return undefined;
    const status = this.mainStatus();
    const on = status === "on";
    const title = this.cardTitle();
    const g = this.gestures("icon", c.entity, title, () => this.openMoreInfo());
    const icon = this.headerIcon(c.icon || "mdi:robot-vacuum");
    // Mapa místo ikony (bod 5): obrázek mapy, jinak fotka nebo ikona.
    const mapId = c.picture === "map" ? robotMap(this.hass, c) : undefined;
    const mapSt = mapId ? this.stateOf(mapId) : undefined;
    const mapUrl = mapSt && mapSt.state !== "unavailable" ? snapshotUrl(mapSt) : "";
    return renderPicture({
      title,
      icon,
      on,
      image: mapUrl || c.image,
      contain: !!mapUrl,
      size: c.picture_size,
      showTitle: c.texts?.name === true,
      state: this.textShown("state") || status === "unavailable" || status === "missing" ? this.stateText(status === "missing" ? "unavailable" : status) : undefined,
      classic: this.tokenValue("icon-style") === "classic",
      still: this.tokenValue("icon-visible") === "off",
      tap: g.tap,
      hold: g.hold,
    });
  }

  /** Mapa nad tlačítky, místnosti a sací výkon pod nimi, díly na konci. */
  private tab: RobotTab = "clean";
  private plan = new EmbeddedPicture(() => this.requestUpdate());

  private tabList(): RobotTab[] {
    const t = this.rc.tabs;
    // Záložka Mapa jen tehdy, když je co ukázat.
    const hasMap = !!this.rc.picture_card || !!robotMap(this.hass, this.rc);
    const list = Array.isArray(t) ? [...new Set(t.filter((x) => ROBOT_TABS.includes(x) && (x !== "map" || hasMap)))] : [];
    return this.full() && list.length > 1 ? list : [];
  }

  private activeTab(): RobotTab | undefined {
    const list = this.tabList();
    return list.length ? (list.includes(this.tab) ? this.tab : list[0]) : undefined;
  }

  protected bodyHeader(): unknown {
    return renderTabs({
      tabs: this.tabList(),
      active: this.activeTab(),
      name: (id) => this.t(`robot.tab_${id}`),
      label: this.t("robot.tabs"),
      lang: this.hass?.locale?.language ?? this.hass?.language,
      onSelect: (id) => {
        this.tab = id as RobotTab;
        this.requestUpdate();
      },
    });
  }

  protected sectionDefaults(): CardSection[] {
    return ["map", "progress", "values", "modes", "rooms", "covers"];
  }

  protected extraPart(p: CardSection): unknown {
    const tab = this.activeTab();
    if (tab && !TAB_PARTS[tab].includes(p)) return nothing;
    if (p === "map") return this.renderMap();
    if (p === "progress") return this.renderProgress();
    // Se záložkami patří tlačítka stanice k Údržbě.
    if (p === "rooms") return html`${this.renderPrograms()}${this.renderRooms()}${this.renderFan()}${this.renderSelects()}${tab ? nothing : this.renderStation()}`;
    if (p === "covers") return tab ? html`${this.renderStation()}${this.renderWear()}` : this.renderWear();
    return super.extraPart(p);
  }

  getCardSize(): number {
    const c = this.rc;
    return c.layout === "compact" || c.layout === "minimal" ? 1 : 2 + (this.rooms().length ? 1 : 0) + (robotMapShow(c) === "card" && robotMap(this.hass, c) ? 3 : 0);
  }

  static styles = [
    ...ViCoverCard.styles,
    lockStyles,
    css`
      .rb-rooms,
      .rb-fan {
        display: grid;
        gap: ${tv("space-gap-small")};
        margin-top: ${tv("space-section")};
      }
      /* Nadpis zarovnaný s textem uvnitř panelů pod ním (koment 580). */
      .rb-label {
        padding-left: ${tv("space-preset-x")};
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
      .rb-map {
        position: relative;
        aspect-ratio: 4 / 3;
        border-radius: ${tv("radius-panel")};
        overflow: hidden;
        background: ${tv("color-control")};
        cursor: pointer;
        display: grid;
        place-items: center;
      }
      .rb-map img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }
      .rb-nomap {
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-small")};
      }
    `,
  ];
}
