// Karta Scény a skripty (vi-scenes-card, 1. 12. 2026, průzkum docs/vyzkum/sceny.md): mřížka dlaždic,
// které spouští scény, skripty, tlačítka a automatizace (jiná entita se přepne). Aktivní scéna je
// zvýrazněná: dokud se její světla nezmění (výchozí, návrh 26), naposledy spuštěná z karty (čas scény
// v HA), nebo podle pomocníka input_select / select, který karta při spuštění sama přepne. Běžící skript
// pulzuje a ťuknutí ho zastaví; po spuštění krátce ✓. Bez seznamu scén udělá dlaždice z možností
// pomocníka. Podoby: dlaždice, čipy (zjednodušená), jen ikony.
// Návrh 26: ↶ Vrátit (snímek světel před spuštěním), posuvník jasu aktivní scény, ťuknutí na aktivní
// scénu vypne její světla, okno s poli skriptu, skupiny po místnostech, čipy v posuvném řádku.
import { fmtDecimals } from "../core/format-number";
import { LIGHT_MS } from "../parts/live";
import { snapshotStates } from "../core/undo-snap";
import { UndoController, type UndoEntry, type UndoStates } from "../parts/undo";
import { css, html, nothing, type TemplateResult } from "lit";
import { ViModeCard, type ModeCardConfig } from "./vi-mode-card";
import type { HassEntity, HomeAssistant } from "../core/types";
import { autoColumns, entityStatus, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { HaAction } from "../core/actions";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { confirmText, renderConfirm, type ConfirmConfig } from "../parts/confirm";
import { entityName } from "../core/entity-filter";
import { relTime } from "../core/value-items";
import type { TextSpec } from "../core/text-styles";
import { renderTile } from "../parts/header";
import { press } from "../parts/press";
import { fitTextOn } from "../tokens/readable";
import { tv } from "../tokens/tokens";
import { tileStyles } from "../parts/tiles";
import { RunFeedback, runIcon, scriptRunning } from "../parts/run-feedback";
import { WheelController } from "../parts/wheel";
import { FieldsController, fieldKind, fieldOptions, renderFieldsDialog, scriptFields, type ScriptField } from "../parts/fields-dialog";
import { renderStepper } from "../parts/stepper";
import { renderPowerSwitch } from "../parts/switch";
import { renderSlider } from "../parts/slider";
import { switchLook } from "../tokens/control-looks";

export const SCENES_CARD_TYPE = "vi-scenes-card";
export const SCENES_CARD_EDITOR = "vi-scenes-card-editor";

export interface SceneItem {
  entity?: string;
  name?: string;
  icon?: string;
  /** Barva dlaždice (ikona a zvýraznění, když je aktivní). */
  color?: string;
  /** Možnost pomocníka (active_entity), kterou dlaždice znamená; výchozí je název. */
  option?: string;
  /** Proměnné skriptu, u scény např. transition. */
  data?: Record<string, unknown>;
  /** Zeptat se na pole skriptu: bez = když skript pole má a dlaždice nemá data, true = vždy, false = nikdy. */
  ask_fields?: boolean;
  /** Vlastní skupina (group_by: custom). */
  group?: string;
  tap_action?: HaAction;
  hold_action?: HaAction;
  confirm?: ConfirmConfig;
  animation_rules?: AnimRule[];
  animation_rules_off?: boolean;
}

export type ActiveMode = "until_change" | "last" | "entity" | "none";

export interface ScenesCardConfig extends ModeCardConfig {
  scenes?: (string | SceneItem)[];
  /** Co je aktivní: dokud se světla nezmění (výchozí), naposledy spuštěná, podle pomocníka, nic. */
  active?: ActiveMode;
  /** Pomocník input_select / select s aktivní scénou. */
  active_entity?: string;
  /** Naposledy spuštěná je aktivní jen tolik minut (0 = stále). */
  active_minutes?: number;
  /** Ťuknutí na aktivní scénu: spustit znovu (výchozí), vypnout její světla, nebo se zeptat
   *  (vrátit světla do stavu před scénou / vypnout je; koment O70). */
  active_tap?: "restart" | "off" | "ask";
  /** ↶ Vrátit: kolik sekund po spuštění scény jde vrátit předchozí stav světel (0 = ne). */
  undo?: number;
  /** ✓ po spuštění (výchozí zapnuto). */
  feedback?: boolean;
  /** Přechod scény v sekundách. */
  transition?: number;
  /** Ťuknutí na běžící skript: zastavit (výchozí), nebo spustit znovu. */
  running_tap?: "stop" | "restart";
  /** Počet sloupců dlaždic (bez = podle šířky). */
  columns?: number;
  /** Skupiny: podle oblasti entity, nebo vlastní (group u dlaždice). */
  group_by?: "area" | "custom";
  /** Uspořádání: mřížka (výchozí), nebo kolotoč (návrh 28) – pro dlaždice, čipy i ikony. */
  arrange?: "grid" | "wheel";
  /** Dřív čipy v jednom posuvném řádku; dnes se zobrazí jako kolotoč (návrh 28, k3). */
  chips_scroll?: boolean;
  /** item_state: stav pod názvem dlaždice (Aktivní, Běží, Zapnuto, čas spuštění); last = dřívější „Naposledy spuštěno“. */
  texts?: ModeCardConfig["texts"] & { item_name?: boolean; item_state?: boolean; last?: boolean; group?: boolean };
  elements?: ModeCardConfig["elements"] & { header?: boolean; brightness?: boolean };
}

/** Domény, které se spouští (ne přepínají). */
export const RUN_DOMAINS = ["scene", "script", "button", "input_button", "automation"];
const SELECT_DOMAINS = ["input_select", "select"];

export const SCENES_TEXT_SPECS: TextSpec[] = [
  { id: "name", label: "editor.text_name", selector: ".title", sizeToken: "font-size-title", weightToken: "font-weight-title" },
  { id: "state", label: "editor.text_state", selector: ".status .state", sizeToken: "font-size-status", weightToken: "font-weight-label" },
  { id: "item_name", label: "scenes.text_item_name", selector: ".sn", sizeToken: "font-size-small", weightToken: "font-weight-label" },
  { id: "item_last", label: "scenes.text_item_state", selector: ".ss", sizeToken: "font-size-small", weightToken: "font-weight-label" },
  { id: "group", label: "scenes.text_group", selector: ".sgt", sizeToken: "font-size-small", weightToken: "font-weight-label" },
];

/** Dlaždice z konfigurace (text = entita); bez seznamu z možností pomocníka. */
export function sceneItems(c: Pick<ScenesCardConfig, "scenes" | "active_entity"> | undefined, hass?: HomeAssistant): SceneItem[] {
  const list = (Array.isArray(c?.scenes) ? c!.scenes : [])
    .map((r) => (typeof r === "string" ? { entity: r } : r))
    .filter((r): r is SceneItem => !!r && typeof r === "object");
  if (list.length || !c?.active_entity) return list;
  const opts = hass?.states?.[c.active_entity]?.attributes?.options;
  return Array.isArray(opts) ? opts.map((o) => ({ option: String(o), name: String(o) })) : [];
}

/** Čas posledního spuštění (scéna = stav, skript a automatizace = last_triggered, tlačítko = stav). */
export function lastRun(st: HassEntity | undefined): number {
  if (!st) return NaN;
  const d = st.entity_id.split(".")[0];
  const raw = d === "script" || d === "automation" ? st.attributes?.last_triggered : st.state;
  return typeof raw === "string" ? Date.parse(raw) : NaN;
}

/** Entity scény (atribut entity_id scén z HA; scény z jiných integrací ho mít nemusí). */
export function sceneMembers(st: HassEntity | undefined): string[] {
  const e = st?.attributes?.entity_id;
  return Array.isArray(e) ? e.filter((x): x is string => typeof x === "string") : [];
}

/** Některá entita scény se změnila po čase t (stav i atributy, last_updated). */
export function changedAfter(hass: HomeAssistant | undefined, members: string[], t: number): boolean {
  return members.some((id) => {
    const u = Date.parse(hass?.states?.[id]?.last_updated ?? "");
    return Number.isFinite(u) && u > t;
  });
}

export interface ActiveOptions {
  now?: number;
  /** Jen tyto dlaždice (skupina). */
  only?: number[];
  /** Vlastní změny karty (posuvník jasu): scéna → čas, od kterého se změny počítají. */
  own?: Map<string, number>;
  /** Vrácené scény (↶): „entita@čas“ se nezvýrazní. */
  undone?: Set<string>;
}

/** Ochranná doba po spuštění scény: změny světel během přechodu (+ 5 s) dělá scéna sama. */
export function sceneGrace(c: ScenesCardConfig, it: SceneItem | undefined): number {
  const tr = Number(it?.data?.transition ?? c.transition ?? 0);
  return Math.max(5, (Number.isFinite(tr) ? tr : 0) + 5) * 1000;
}

/** Indexy aktivních dlaždic. Režim „dokud se světla nezmění“: každá scéna zvlášť, takže scény s různými
 *  světly můžou být aktivní zároveň (komentář 341). Scénu ukončí změna jejího světla (po ochranné době),
 *  novější scéna se společným světlem, vrácení (↶) i zhasnutí z karty. Ostatní režimy: jen poslední. */
export function activeSet(c: ScenesCardConfig, items: SceneItem[], hass: HomeAssistant | undefined, o: ActiveOptions = {}): number[] {
  const now = o.now ?? Date.now();
  const mode: ActiveMode = c.active ?? (c.active_entity ? "entity" : "until_change");
  if (mode === "none") return [];
  const allowed = (i: number) => !o.only || o.only.includes(i);
  if (mode === "entity") {
    const cur = c.active_entity ? hass?.states?.[c.active_entity]?.state : undefined;
    if (!cur) return [];
    const i = items.findIndex((it, k) => allowed(k) && (it.option ?? it.name ?? (it.entity ? entityName(hass?.states?.[it.entity], it.entity) : "")) === cur);
    return i < 0 ? [] : [i];
  }
  const mins = Number(c.active_minutes ?? 0);
  const runs = items
    .map((it, i) => ({ i, id: it.entity ?? "", t: it.entity?.startsWith("scene.") ? lastRun(hass?.states?.[it.entity]) : NaN }))
    .filter((r) => Number.isFinite(r.t))
    .sort((a, b) => b.t - a.t);
  const live = (r: { id: string; t: number }) => !o.undone?.has(`${r.id}@${r.t}`) && !(mins > 0 && now - r.t > mins * 60_000);
  if (mode === "last") {
    const r = runs.find((x) => allowed(x.i));
    return r && live(r) ? [r.i] : [];
  }
  const out: number[] = [];
  runs.forEach((r, k) => {
    if (!allowed(r.i) || !live(r)) return;
    const members = sceneMembers(hass?.states?.[r.id]);
    if (!members.length) {
      // Scéna bez seznamu světel (jiná integrace): jen poslední spuštěná.
      if (r === runs.find((x) => allowed(x.i))) out.push(r.i);
      return;
    }
    // Novější scéna (kdekoli na kartě) se společným světlem ji ukončí hned, i během ochranné doby.
    if (runs.slice(0, k).some((n) => n.t > r.t && sceneMembers(hass?.states?.[n.id]).some((m) => members.includes(m)))) return;
    const from = Math.max(r.t, o.own?.get(r.id) ?? -Infinity) + sceneGrace(c, items[r.i]);
    if (changedAfter(hass, members, from)) return;
    out.push(r.i);
  });
  return out;
}

/** Poslední aktivní dlaždice, nebo -1. */
export function activeIndex(c: ScenesCardConfig, items: SceneItem[], hass: HomeAssistant | undefined, o: ActiveOptions = {}): number {
  const set = activeSet(c, items, hass, o);
  if (!set.length) return -1;
  return set.reduce((a, b) => (lastRun(hass?.states?.[items[b].entity ?? ""]) > lastRun(hass?.states?.[items[a].entity ?? ""]) ? b : a));
}

export function areaOf(hass: HomeAssistant | undefined, id: string | undefined): string {
  if (!id) return "";
  const e = hass?.entities?.[id];
  const a = e?.area_id || (e?.device_id ? hass?.devices?.[e.device_id]?.area_id : undefined);
  return (a && hass?.areas?.[a]?.name) || "";
}

/** Skupiny dlaždic v pořadí prvního výskytu; bez skupiny na konci („Ostatní“). Bez group_by jedna skupina. */
export function sceneGroups(c: ScenesCardConfig, items: SceneItem[], hass: HomeAssistant | undefined): { name: string; idx: number[] }[] {
  if (!c.group_by) return [{ name: "", idx: items.map((_, i) => i) }];
  const map = new Map<string, number[]>();
  items.forEach((it, i) => {
    const g = (c.group_by === "custom" ? (it.group ?? "").trim() : areaOf(hass, it.entity)) || "";
    if (!map.has(g)) map.set(g, []);
    map.get(g)!.push(i);
  });
  const out = [...map.entries()].filter(([n]) => n).map(([name, idx]) => ({ name, idx }));
  if (map.has("")) out.push({ name: "", idx: map.get("")! });
  return out;
}

export { snapshotStates } from "../core/undo-snap";

/** Stav světel před spuštěním scény (active_tap: ask), v prohlížeči pro každou scénu. */
const BEFORE_KEY = "vi-scene-before:";
export function saveBefore(scene: string, states: UndoStates | undefined): void {
  try {
    if (states && Object.keys(states).length) localStorage.setItem(BEFORE_KEY + scene, JSON.stringify(states));
    else localStorage.removeItem(BEFORE_KEY + scene);
  } catch {
    /* bez úložiště jen bez návratu */
  }
}
export function loadBefore(scene: string): UndoStates | undefined {
  try {
    const raw = localStorage.getItem(BEFORE_KEY + scene);
    const v = raw ? (JSON.parse(raw) as UndoStates) : undefined;
    return v && typeof v === "object" && Object.keys(v).length ? v : undefined;
  } catch {
    return undefined;
  }
}

/** Co vrátit u záznamu (sdílený díl parts/undo.ts). */
export { undoTargets } from "../parts/undo";

/** Průměrný jas (%) zapnutých světel scény, nebo undefined. */
export function sceneBrightness(hass: HomeAssistant | undefined, members: string[]): { avg: number; lights: { id: string; pct: number }[] } | undefined {
  const lights = members
    .filter((id) => id.startsWith("light."))
    .map((id) => hass?.states?.[id])
    .filter((st): st is HassEntity => !!st && st.state === "on" && typeof st.attributes?.brightness === "number")
    .map((st) => ({ id: st.entity_id, pct: Math.max(1, Math.round(((st.attributes.brightness as number) / 255) * 100)) }));
  if (!lights.length) return undefined;
  return { avg: Math.round(lights.reduce((s, l) => s + l.pct, 0) / lights.length), lights };
}

/** Nový jas světel při změně průměru: poměr mezi světly zůstane (1–100 %). */
export function scaleBrightness(lights: { id: string; pct: number }[], from: number, to: number): { id: string; pct: number }[] {
  const k = from > 0 ? to / from : 1;
  return lights.map((l) => ({ id: l.id, pct: Math.min(100, Math.max(1, Math.round(l.pct * k))) }));
}

export class ViScenesCard extends ViModeCard {
  /** Krátká odezva po spuštění (index dlaždice → ok / chyba). */
  private runFb = new RunFeedback(this);
  /** Kolotoč (návrh 28, sdílený díl parts/wheel.ts). */
  private wheel = new WheelController(this);
  /** Okno s poli skriptu. */
  private fieldsDlg = new FieldsController(this);
  /** ↶ Vrátit: snímky před spuštěním scén (sdílený díl parts/undo.ts). */
  private scUndo = new UndoController(this, () => ({
    id: "sc-undo",
    t: (k, v) => this.t(k, v),
    pickLabel: this.t("scenes.undo_pick"),
    countText: (n) => this.t("scenes.undo_count", { n: String(n) }),
    aria: (e) => this.t("scenes.undo_name", { name: e.label }),
    apply: (states, done) => this.applySceneUndo(states, done),
  }));
  private undone = new Set<string>();
  /** Změny jasu posuvníkem karty (scéna → čas), aby scéna zůstala aktivní. */
  private ownChange = new Map<string, number>();
  /** Náhled jasu během tažení (skupina → %). */
  private brightPreview = new Map<number, number>();
  /** Odeslaný jas (skupina → hodnota a čas): drží se, dokud světla nepotvrdí, aby posuvník neposkakoval (komentář 339). */
  private brightSent = new Map<number, { v: number; t: number; ids: string[] }>();
  private brightTimer?: number;
  /** Jas světel na začátku tažení (průběžné posílání nesmí měnit poměry). */
  private brightBase?: { lights: Parameters<typeof scaleBrightness>[0]; avg: number };
  /** Skupiny, kde byl posuvník jasu naposledy vidět (drží místo během přepnutí scény). */
  private brightShown = new Set<number>();
  private graceTimer?: number;

  static getConfigElement(): HTMLElement {
    return document.createElement(SCENES_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const pick = ids.filter((id) => id.startsWith("scene.")).slice(0, 4);
    return { scenes: pick.length ? pick : ids.filter((id) => id.startsWith("script.")).slice(0, 4) };
  }

  setConfig(config: ScenesCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as ScenesCardConfig;
    super.setConfig({ ...c, dial_entity: undefined, slider_entity: undefined } as ScenesCardConfig);
  }

  /** Karta nepotřebuje entitu záhlaví. */
  protected validateConfig(): string {
    return "";
  }

  /** Posuvný řádek čipů: prolnutí u okraje, za kterým jsou další čipy (komentář 355). */
  /** Kolotoč (návrh 28). */
  private get wheelOn(): boolean {
    return this.sc.arrange === "wheel" || (this.sc.layout === "compact" && this.sc.chips_scroll === true);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.brightTimer);
    clearTimeout(this.graceTimer);
  }

  private get sc(): ScenesCardConfig {
    return (this.config ?? {}) as ScenesCardConfig;
  }

  private items(): SceneItem[] {
    return sceneItems(this.sc, this.hass);
  }

  getCardSize(): number {
    return Math.max(1, Math.ceil(this.items().length / 3) * 2);
  }

  getGridOptions() {
    const c = this.sc;
    const items = this.items();
    const n = Math.max(1, items.length);
    let need: number;
    if (c.layout === "minimal") need = Math.min(n, 6) * 52 + 36;
    else if (this.wheelOn) need = c.layout === "compact" ? 240 : 280;
    else if (c.layout === "compact") need = Math.max(140, ...items.map((it) => 70 + textPx(this.nameOf(it), 14))) + 40;
    else {
      const cols = c.columns && c.columns > 0 ? c.columns : Math.min(n, 4);
      const tile = Math.max(84, ...items.map((it) => Math.min(130, textPx(this.nameOf(it), 13) / 1.6 + 24)));
      need = cols * tile + (cols - 1) * 8 + 36;
    }
    return withWidth(c.width, { columns: autoColumns(need, "quarter"), min_columns: c.layout === "minimal" ? 2 : 3, rows: "auto" }, "quarter");
  }

  protected textSpecs(): TextSpec[] {
    return SCENES_TEXT_SPECS;
  }

  protected watchedEntities() {
    const c = this.sc;
    const items = Array.isArray(c.scenes) ? c.scenes.map((r) => (typeof r === "string" ? { entity: r } : (r ?? {}))) : [];
    // Entity scén: jejich změna ukončí aktivní scénu (návrh 26, s1) a mění posuvník jasu.
    const members = items.flatMap((r: SceneItem) => (r.entity?.startsWith("scene.") ? sceneMembers(this.hass?.states?.[r.entity]) : []));
    return [...super.watchedEntities(), c.active_entity, ...members, ...items.flatMap((r: SceneItem) => [r.entity, ...(r.animation_rules ?? []).map((a) => a?.entity)])];
  }

  private nameOf(it: SceneItem): string {
    if (it.name) return it.name;
    if (it.entity) return entityName(this.hass?.states?.[it.entity], it.entity);
    return it.option ?? "";
  }

  private running(it: SceneItem): boolean {
    return scriptRunning(this.hass, it.entity);
  }

  /** Zapnutá (přepínatelná entita) nebo běžící skript. */
  private itemOn(it: SceneItem): boolean {
    if (!it.entity) return false;
    const d = it.entity.split(".")[0];
    if (d === "script") return this.running(it);
    return !RUN_DOMAINS.includes(d) && entityStatus(this.hass, it.entity) === "on";
  }

  /** Stav karty: zapnuto (záře karty) jen když svítí přepínatelná entita; aktivní scéna kartu
   *  nerozsvítí (komentář 323), je vidět jen na dlaždici. */
  protected mainStatus(): EntityStatus {
    if (this.sc.entity) return super.mainStatus();
    // Běžící skript kartu nerozsvítí (komentář 340): záře by padla i na sousední ikony; běh ukazuje pulzující ikona.
    return this.items().some((it) => !it.entity?.startsWith("script.") && this.itemOn(it)) ? "on" : "off";
  }

  /** Nedostupná je jen chybějící entita nebo stav unavailable; scéna, která ještě neběžela, má stav unknown (komentář 326). */
  private unavailableItem(it: SceneItem): boolean {
    if (!it.entity) return false;
    const st = this.hass?.states?.[it.entity];
    return !st || st.state === "unavailable";
  }

  private activeOf(items: SceneItem[], only?: number[]): number {
    return activeIndex(this.sc, items, this.hass, { only, own: this.ownChange, undone: this.undone });
  }

  private activeAll(items: SceneItem[], only?: number[]): number[] {
    return activeSet(this.sc, items, this.hass, { only, own: this.ownChange, undone: this.undone });
  }

  protected stateText(s: EntityStatus): string {
    if (this.sc.entity) return super.stateText(s);
    const items = this.items();
    const run = items.find((it) => this.running(it));
    if (run) return this.t("scenes.running_name", { name: this.nameOf(run) });
    const act = sceneGroups(this.sc, items, this.hass)
      .flatMap((g) => this.activeAll(items, g.idx))
      .map((a) => this.nameOf(items[a]));
    return act.length ? act.join(" · ") : this.t("scenes.none_active");
  }

  protected cardTitle(): string {
    return this.sc.name || (this.sc.entity ? super.cardTitle() : "");
  }

  private setFlash(i: number, v: "ok" | "err"): void {
    if (this.sc.feedback === false) return;
    this.runFb.set(i, v);
  }

  /** Uloží snímek světel scény pro ↶ Vrátit (návrh 26, s2). */
  private pushUndo(i: number, scene: string, members: string[]): void {
    const it = this.items()[i];
    this.scUndo.push({ key: `${scene}@${Date.now()}`, label: it ? this.nameOf(it) : scene, text: "", states: snapshotStates(this.hass, members), data: { i, scene } }, Number(this.sc.undo ?? 0), false);
  }

  /** ↶ Vrátí světla scény, jak byla před spuštěním (bez těch, které potom nastavila novější scéna). */
  private async applySceneUndo(states: UndoStates, done: UndoEntry[]): Promise<void> {
    const d = done[0]?.data as { i: number; scene: string } | undefined;
    if (!d) return;
    const t = lastRun(this.hass?.states?.[d.scene]);
    if (Number.isFinite(t)) this.undone.add(`${d.scene}@${t}`);
    let ok = true;
    if (Object.keys(states).length) ok = await this.callService("scene", "apply", { entities: states });
    this.setFlash(d.i, ok ? "ok" : "err");
    this.requestUpdate();
  }

  /** Spustí dlaždici: scéna, skript (běžící zastaví), tlačítko, automatizace, jinak přepne; pak přepne pomocníka. */
  async runItem(it: SceneItem, i: number, active = false): Promise<void> {
    const name = this.nameOf(it);
    const c = this.sc;
    const id = it.entity;
    const d = id?.split(".")[0] ?? "";
    const st = id ? this.hass?.states?.[id] : undefined;
    const data = it.data && typeof it.data === "object" ? it.data : {};
    const members = d === "scene" ? sceneMembers(st) : [];
    // Ťuknutí na aktivní scénu může vypnout její světla (návrh 26, s4), nebo se zeptat (koment O70).
    let turnOff = d === "scene" && active && c.active_tap === "off" && members.length > 0;
    if (d === "scene" && id && active && c.active_tap === "ask" && members.length > 0) {
      const before = loadBefore(id);
      const choices = before ? [this.t("scenes.ask_restore"), this.t("scenes.ask_off")] : [this.t("scenes.ask_off")];
      const pick = await this.confirm.askChoice(this.t("scenes.ask_text", { name }), choices);
      if (pick === undefined) return;
      if (before && pick === 0) {
        const t = lastRun(st);
        if (Number.isFinite(t)) this.undone.add(`${id}@${t}`);
        const ok = await this.callService("scene", "apply", { entities: before });
        if (ok) saveBefore(id, undefined);
        this.setFlash(i, ok ? "ok" : "err");
        this.requestUpdate();
        return;
      }
      turnOff = true;
    }
    // Skript s poli: okno s poli místo potvrzení (návrh 26, s6).
    const fields: ScriptField[] = d === "script" && !this.running(it) && it.ask_fields !== false ? scriptFields(this.hass, id) : [];
    const askFields = fields.length > 0 && (it.ask_fields === true || !Object.keys(data).length);
    let vars: Record<string, unknown> = data;
    if (askFields) {
      const v = await this.fieldsDlg.askFields(name, fields, data);
      if (!v) return;
      vars = { ...data, ...v };
    } else {
      const key = turnOff ? "turn_off" : "change";
      const text = confirmText(it.confirm, key, { turn_on: this.t("confirm.turn_on"), turn_off: this.t("confirm.turn_off"), change: this.t("confirm.change") }, { name, state: "" });
      if ((text || this.inConfirmHours(!turnOff)) && !(await this.confirmGate(text, !turnOff, { name }))) return;
    }
    let ok = true;
    if (id) {
      if (!st || st.state === "unavailable") return;
      if (d === "scene") {
        this.pushUndo(i, id, members);
        // Stav světel před spuštěním pro „Vrátit předchozí stav“ (přežije obnovení stránky).
        if (!turnOff && c.active_tap === "ask") saveBefore(id, snapshotStates(this.hass, members));
        if (turnOff) {
          if (c.active_tap === "ask") saveBefore(id, undefined);
          ok = await this.callService("homeassistant", "turn_off", { entity_id: members });
          // Zhasnutá scéna už není aktivní, ani během ochranné doby (komentář 343); další ťuknutí ji spustí.
          const t = lastRun(st);
          if (ok && Number.isFinite(t)) this.undone.add(`${id}@${t}`);
          this.setFlash(i, ok ? "ok" : "err");
          this.requestUpdate();
          return;
        }
        const tr = data.transition ?? c.transition;
        ok = await this.callService("scene", "turn_on", { entity_id: id, ...(tr !== undefined && tr !== "" ? { transition: Number(tr) } : {}) });
      } else if (d === "script") {
        const v = Object.keys(vars).length ? { variables: vars } : {};
        if (this.running(it)) {
          // Běžící skript: zastavit, nebo zastavit a spustit znovu (skript v režimu single by jinak hlásil „Already running“).
          ok = await this.callService("script", "turn_off", { entity_id: id });
          if (ok && c.running_tap === "restart") ok = await this.callService("script", "turn_on", { entity_id: id, ...v });
        } else ok = await this.callService("script", "turn_on", { entity_id: id, ...v });
      } else if (d === "button" || d === "input_button") ok = await this.callService(d, "press", { entity_id: id });
      else if (d === "automation") ok = await this.callService("automation", "trigger", { entity_id: id });
      else ok = await this.callService("homeassistant", "toggle", { entity_id: id });
    }
    const helper = c.active_entity;
    if (ok && helper && SELECT_DOMAINS.includes(helper.split(".")[0])) {
      const opt = it.option ?? name;
      const opts = this.hass?.states?.[helper]?.attributes?.options;
      if (!Array.isArray(opts) || opts.includes(opt)) ok = await this.callService(helper.split(".")[0], "select_option", { entity_id: helper, option: opt });
    }
    this.setFlash(i, ok ? "ok" : "err");
  }

  private renderItem(it: SceneItem, i: number, active: number[], mode: "tiles" | "chips" | "icons", w?: { key: string; j: number; n: number }): TemplateResult {
    const st = it.entity ? this.hass?.states?.[it.entity] : undefined;
    const unavailable = this.unavailableItem(it);
    const running = this.running(it);
    const sel = active.includes(i);
    const on = this.itemOn(it);
    const name = this.nameOf(it);
    const fl = this.runFb.get(i);
    const baseIcon = it.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") || (it.entity?.startsWith("script.") ? "mdi:script-text-outline" : "mdi:palette-outline");
    const icon = runIcon(baseIcon, undefined, running, this.sc.running_tap !== "restart");
    const ra = it.animation_rules_off ? undefined : ruleStyle(pickRule(it.animation_rules, this.hass, it.entity));
    const run = it.tap_action ? () => this.runAction(it.tap_action!, it.entity, name) : () => void this.runItem(it, i, sel);
    // Kolotoč: boční položka se nejdřív otočí doprostřed (a podle volby spustí); po tažení se ťuknutí nepočítá.
    const tap = w
      ? () => {
          // Boční scéna se otočí doprostřed a hned spustí (komenty 359–361); „Jen otočit“ čeká na další ťuknutí.
          if (this.wheel.tap(w.key, w.j, w.n, this.sc.side_tap === "rotate")) run();
        }
      : run;
    const hold0 = it.hold_action ? () => this.runAction(it.hold_action!, it.entity, name) : it.entity ? () => this.moreInfoOf(it.entity) : undefined;
    // Kolotoč: podržení se během otáčení nepočítá (pojistka ke zrušení podržení v parts/wheel.ts).
    // Podržení ukončí rozjeté tažení, jinak by po zavření okna podrobností kolotoč jel za myší (komentář 367).
    const hold = hold0 && w ? () => void (!this.wheel.suppressed() && (this.wheel.release(), hold0())) : hold0;
    const p = press(tap, hold);
    const tint = it.color ? fitTextOn(it.color, this) : undefined;
    const style = `${tint ? `--_state:${tint};--_tint:${it.color};` : ""}${ra?.style ?? ""}`;
    const label = `${name}${running ? `: ${this.t("scenes.running")}` : sel || on ? `: ${this.t("scenes.active")}` : unavailable ? `: ${this.t("card.unavailable")}` : ""}`;
    const showName = this.sc.texts?.item_name !== false;
    const last = !unavailable && mode === "tiles" ? this.itemStateText(it, st, sel, on, running) : "";
    const cls = `${mode === "tiles" ? "stile" : mode === "chips" ? "schip" : "sicon"} ${sel ? "sel" : ""} ${on ? "on" : ""} ${running ? "run" : ""} ${fl ? `fl-${fl}` : ""} ${unavailable ? "unavailable" : ""} ${ra?.cls ?? ""} ${tint ? "tinted" : ""}`;
    return html`<button
      type="button"
      role="listitem"
      data-s=${i}
      class=${cls}
      style=${style}
      aria-label=${label}
      aria-pressed=${sel || on ? "true" : "false"}
      title=${mode === "icons" ? name : nothing}
      ?disabled=${unavailable}
      @pointerdown=${p.down}
      @pointermove=${p.move}
      @pointerup=${p.up}
      @pointercancel=${p.up}
      @click=${p.click}
      @contextmenu=${p.contextmenu}
      @keydown=${p.keydown}
    >
      <span class="rfw ${fl ? "rf-on" : ""}"><vi-icon class="sic" .icon=${icon} .on=${on}></vi-icon><vi-icon class="sic rf-alt" .icon=${fl === "err" ? "mdi:alert-circle-outline" : "mdi:check"} still></vi-icon></span>
      ${mode !== "icons" && showName ? html`<span class="sn">${name}</span>` : nothing}
      ${last ? html`<span class="ss">${last}</span>` : nothing}
    </button>`;
  }

  /** Kolotoč skupiny (návrh 28): panel jako u mřížky, uvnitř otáčející se položky (sdílený díl parts/wheel.ts). */
  private renderWheel(items: SceneItem[], idx: number[], act: number[], active: number, mode: "tiles" | "chips" | "icons", k: number, gname: string, head: boolean): TemplateResult {
    const key = String(k);
    // Domovská položka: aktivní scéna, jinak naposledy spuštěná; na ni se kolotoč po otočení bez ťuknutí vrátí.
    let home = idx.indexOf(active);
    if (home < 0) {
      let best = -Infinity;
      idx.forEach((i, j) => {
        const t = lastRun(this.hass?.states?.[items[i].entity ?? ""]);
        if (Number.isFinite(t) && t > best) [best, home] = [t, j];
      });
    }
    this.wheel.ensure(key, Math.max(0, home));
    this.wheel.home(key, home);
    const h = this.wheel.handlers(key);
    return html`<div class="sgrid g-${mode} wheel ${head ? "" : "nohead"}">
      <div
        class="vwheel"
        data-wkey=${key}
        data-wfill=${mode === "icons" ? "width" : nothing}
        role="list"
        aria-label=${gname || this.t("scenes.wheel_label")}
        @pointerdown=${h.pointerdown}
        @pointermove=${h.pointermove}
        @pointerup=${h.pointerup}
        @pointercancel=${h.pointerup}
        @wheel=${h.wheel}
        @keydown=${h.keydown}
      >
        ${idx.map((i, j) => this.renderItem(items[i], i, act, mode, { key, j, n: idx.length }))}
      </div>
    </div>`;
  }

  /** Text pod názvem dlaždice (návrh 28, k4): Běží, Aktivní, Zapnuto / Vypnuto, jinak čas posledního spuštění.
   *  Dřívější texts.last ukazuje jen čas. */
  private itemStateText(it: SceneItem, st: HassEntity | undefined, sel: boolean, on: boolean, running: boolean): string {
    const tx = this.sc.texts;
    const when = () => relTime(Number.isFinite(lastRun(st)) ? new Date(lastRun(st)).toISOString() : undefined, this.hass);
    if (tx?.item_state === true) {
      if (running) return this.t("scenes.running");
      if (sel) return this.t("scenes.state_active");
      const d = it.entity?.split(".")[0] ?? "";
      if (it.entity && !RUN_DOMAINS.includes(d) && d !== "script") return on ? this.t("card.on") : this.t("card.off");
      return when();
    }
    if (tx?.last === true) return running ? this.t("scenes.running") : when();
    return "";
  }

  /** Posuvník jasu aktivní scény skupiny (návrh 26, s3): mění všechna zapnutá světla scény, poměr zůstane. */
  private renderBrightness(items: SceneItem[], active: number, g: number): TemplateResult | typeof nothing {
    const hide = (): typeof nothing => (this.brightShown.delete(g), nothing);
    if (this.sc.elements?.brightness !== true || active < 0) return hide();
    const scene = items[active].entity;
    if (!scene?.startsWith("scene.")) return hide();
    const b = sceneBrightness(this.hass, sceneMembers(this.hass?.states?.[scene]));
    if (!b) {
      // Během ochranné doby po spuštění se světla teprve zapínají: posuvník zůstane (vypnutý), karta neposkočí.
      const t = lastRun(this.hass?.states?.[scene]);
      const lights = sceneMembers(this.hass?.states?.[scene]).some((id) => id.startsWith("light."));
      const left = t + sceneGrace(this.sc, items[active]) - Date.now();
      if (!lights || !this.brightShown.has(g) || !(left > 0)) return hide();
      clearTimeout(this.graceTimer);
      this.graceTimer = window.setTimeout(() => this.requestUpdate(), left + 50);
    }
    this.brightShown.add(g);
    const sent = this.brightSent.get(g);
    const settled = !sent || !b || Date.now() - sent.t > 3000 || sent.ids.every((id) => Date.parse(this.hass?.states?.[id]?.last_updated ?? "") > sent.t - 500);
    if (settled && sent) this.brightSent.delete(g);
    const value = this.brightPreview.get(g) ?? (!settled && sent ? sent.v : (b?.avg ?? 0));
    return html`<div class="sbright">${renderSlider({
      min: 1,
      max: 100,
      step: 1,
      value,
      label: this.t("scenes.brightness_of", { name: this.nameOf(items[active]) }),
      valueText: `${value} %`,
      ticks: [],
      active: !!b,
      disabled: !b,
      look: this.sliderLookFor("slider"),
      vars: this.sliderVars("slider"),
      size: this.sizeOf(this.sc.sizes?.slider, "size-slider"),
      onInput: (v) => {
        this.brightPreview.set(g, v);
        this.requestUpdate();
      },
      live: LIGHT_MS,
      onCommit: (v, live) => {
        const base = this.brightBase ?? b;
        this.brightBase = live ? base : undefined;
        if (!base) return;
        this.brightPreview.delete(g);
        const now = Date.now();
        this.ownChange.set(scene, now);
        const target = scaleBrightness(base.lights, base.avg, v);
        this.brightSent.set(g, { v, t: now, ids: target.map((l) => l.id) });
        clearTimeout(this.brightTimer);
        this.brightTimer = window.setTimeout(() => this.requestUpdate(), 3100);
        for (const l of target) void this.callService("light", "turn_on", { entity_id: l.id, brightness_pct: l.pct });
        this.requestUpdate();
      },
    })}</div>`;
  }

  /** Jedno pole v okně skriptu: číslo − / +, ano/ne přepínač, výběr segmentem (do 4 možností) nebo seznamem, text. */
  private renderField = (f: ScriptField, v: unknown): TemplateResult => {
    const set = (x: unknown) => this.fieldsDlg.setValue(f.key, x, this);
    const name = f.name || f.key;
    const kind = fieldKind(f);
    if (kind === "number") {
      const n = (f.selector?.number ?? {}) as { min?: number; max?: number; step?: number | string; unit_of_measurement?: string };
      const step = typeof n.step === "number" && n.step > 0 ? n.step : 1;
      const num = Number(v);
      const cur = Number.isFinite(num) ? num : (n.min ?? 0);
      const clamp = (x: number) => Math.min(n.max ?? Infinity, Math.max(n.min ?? -Infinity, Math.round(x / step) * step));
      const dec = String(step).split(".")[1]?.length ?? 0;
      return renderStepper({
        small: true,
        value: `${fmtDecimals(cur, this.hass?.locale?.language ?? this.hass?.language, dec)}${n.unit_of_measurement ? ` ${n.unit_of_measurement}` : ""}`,
        minusLabel: `${name} −`,
        plusLabel: `${name} +`,
        onMinus: () => set(clamp(cur - step)),
        onPlus: () => set(clamp(cur + step)),
      });
    }
    if (kind === "boolean")
      return renderPowerSwitch({
        look: switchLook((t) => this.tokenValue(t)),
        on: v === true,
        label: name,
        texts: { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") },
        onTap: () => set(v !== true),
      });
    if (kind === "select") {
      const opts = fieldOptions(f);
      if (opts.length && opts.length <= 4 && opts.reduce((s, o) => s + o.label.length, 0) <= 28)
        return this.segment(
          opts.map((o) => ({ label: o.label, active: String(v) === o.value, pick: () => set(o.value) })),
          name,
        );
      return html`<select aria-label=${name} @change=${(e: Event) => set((e.target as HTMLSelectElement).value)}>
        ${f.required ? nothing : html`<option value="" ?selected=${v === "" || v === undefined}>–</option>`}
        ${opts.map((o) => html`<option value=${o.value} ?selected=${String(v) === o.value}>${o.label}</option>`)}
      </select>`;
    }
    return html`<input type="text" aria-label=${name} .value=${v === undefined || v === null ? "" : String(v)} @input=${(e: Event) => set((e.target as HTMLInputElement).value)} />`;
  };

  protected renderCard(): TemplateResult {
    const c = this.sc;
    const items = this.items();
    const mode = c.layout === "minimal" ? "icons" : c.layout === "compact" ? "chips" : "tiles";
    const status = this.mainStatus();
    const on = status === "on";
    const title = this.cardTitle();
    const headerShown = c.elements?.header !== false && mode !== "icons" && (c.elements?.header === true || !!title || !!c.entity);
    const iconG = this.gestures("icon", c.entity, title, () => (c.entity ? this.openMoreInfo() : undefined));
    const nameG = this.gestures("name", c.entity, title, () => (c.entity ? this.openMoreInfo() : undefined));
    const tp = press(nameG.tap, nameG.hold);
    const st = this.stateOf(c.entity);
    const icon = (status === "off" && c.icon_off) || c.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") || "mdi:palette-outline";
    const showIcon = this.tokenValue("icon-visible") !== "off";
    const head = headerShown
      ? html`<div class="head" part="head">
          <div class="info">
            ${showIcon
              ? renderTile(
                  { icon, tileOn: on, iconOn: on, tileRanim: this.iconRanim(), classicIcons: this.tokenValue("icon-style") === "classic", image: c.image, title, stateText: "", buttons: [], infoLabel: this.t("card.more") },
                  iconG.tap,
                  iconG.hold,
                )
              : nothing}
            <div class="titles" role="button" tabindex="0" @pointerdown=${tp.down} @pointermove=${tp.move} @pointerup=${tp.up} @pointercancel=${tp.up} @click=${tp.click} @contextmenu=${tp.contextmenu} @keydown=${tp.keydown}>
              ${this.textShown("name") && title ? html`<div class="title" part="title">${title}</div>` : nothing}
              ${this.textShown("state")
                ? html`<div class="status" part="status"><span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${this.stateText(status)}</span></span>${this.textShown("subtitle") && c.subtitle ? html`<span class="sub">${c.subtitle}</span>` : nothing}</div>`
                : nothing}
            </div>
          </div>
        </div>`
      : nothing;
    const cols = mode === "tiles" && c.columns && c.columns > 0 ? `grid-template-columns:repeat(${Math.min(8, Math.round(c.columns))},minmax(0,1fr))` : "";
    const groups = sceneGroups(c, items, this.hass);
    const named = groups.length > 1 || !!groups[0]?.name;
    const showGroup = c.texts?.group !== false;
    const wheel = this.wheelOn;
    // Šířka tlačítek scén (koment O81): Auto = řadu si rozdělí rovným dílem, Pevná = stejné sloupce, Za sebou = podle textu.
    const chipW = c.buttons?.width ?? "auto";
    const body = groups.map((g, k) => {
      const act = this.activeAll(items, g.idx);
      const active = this.activeOf(items, g.idx);
      const gname = g.name || (named ? this.t("scenes.group_other") : "");
      return html`${gname && showGroup ? html`<div class="sgt ${k === 0 && !headerShown ? "first" : ""}" role="heading" aria-level="3">${gname}</div>` : nothing}
        ${wheel ? this.renderWheel(items, g.idx, act, active, mode, k, gname, headerShown || (gname && showGroup) || k > 0) : html`<div class="sgrid g-${mode} ${mode === "chips" ? `bw-${chipW}` : ""} ${headerShown || (gname && showGroup) || k > 0 ? "" : "nohead"}" role="list" aria-label=${gname || nothing} style=${cols}>
          ${g.idx.map((i) => this.renderItem(items[i], i, act, mode))}
        </div>`}
        ${mode === "icons" ? nothing : this.renderBrightness(items, active, k)}`;
    });
    return html`<div class="card scenes ${on ? "on" : "off"} m-${mode} ${named ? "grouped" : ""} ${this.hlClass()}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
      ${head}
      ${mode === "icons" ? nothing : html`${this.renderValueRow()}${this.blockRows()}`}
      ${items.length ? body : html`<div class="err" role="status">${this.t("scenes.empty")}</div>`}
      ${this.scUndo.render()}
      ${this.serviceError ? html`<div class="err" part="error" role="alert">${this.serviceError}</div>` : nothing}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
      ${renderFieldsDialog(this.fieldsDlg, { cancel: this.t("confirm.cancel"), ok: this.t("scenes.tap_run") }, this.renderField)}
    </div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      ${tileStyles}
      /* Skupiny po místnostech (návrh 26, s7): nadpis nad panelem skupiny. */
      .sgt {
        margin: ${tv("space-gap")} ${tv("space-panel")} 0;
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text-muted")};
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      .sgt.first {
        margin-top: 0;
      }
      .sgt + .sgrid {
        margin-top: ${tv("space-status-top")};
      }
      /* Kolotoč (návrh 28): položky v jedné buňce mřížky, rozmístí je parts/wheel.ts. Výška = nejvyšší položka,
         takže je řada vycentrovaná na výšku (komentář 356). Tažení vodorovně, svislý posun stránky zůstane. */
      .sgrid.wheel {
        display: block;
      }
      .vwheel {
        display: grid;
        grid-template-columns: 100%;
        justify-items: center;
        align-items: center;
        column-gap: ${tv("space-panel-gap")};
        overflow: hidden;
        touch-action: pan-y;
        user-select: none;
        perspective: calc(${tv("size-touch")} * 14);
        /* Prolnutí u okrajů: soused vykukující zpoza okraje není ostře uříznutý (Chrome 119 jen s -webkit-). */
        -webkit-mask-image: linear-gradient(90deg, transparent, #000 ${tv("space-panel")}, #000 calc(100% - ${tv("space-panel")}), transparent);
        mask-image: linear-gradient(90deg, transparent, #000 ${tv("space-panel")}, #000 calc(100% - ${tv("space-panel")}), transparent);
        cursor: grab;
      }
      .vwheel.drag {
        cursor: grabbing;
      }
      .vwheel > * {
        grid-area: 1 / 1;
        will-change: transform, opacity;
      }
      /* Komenty 359–361: kolotoč vyplní panel – prostřední dlaždice podle šířky karty, sousedé u okrajů. */
      .vwheel > .stile {
        width: clamp(calc(${tv("size-touch")} * 2), 36%, calc(${tv("size-touch")} * 3.5));
      }
      .g-chips.bw-auto > .schip {
        flex: 1 1 0;
        min-width: max-content;
        justify-content: center;
      }
      .g-chips.bw-fixed {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(calc(${tv("size-touch")} * 3), 1fr));
      }
      .g-chips.bw-fixed > .schip {
        justify-content: center;
        min-width: 0;
      }
      .g-chips.bw-fixed > .schip .sn {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .vwheel > .schip {
        max-width: min(calc(${tv("size-touch")} * 4), 46%);
      }
      .vwheel > .schip .sn {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* Posuvník jasu aktivní scény (s3) a ↶ Vrátit (s2, vzhled nabídky efektů Světla). */
      .sbright {
        margin-top: ${tv("space-section")};
      }
      /* Běžící skript: ikona pulzuje (bez pohybu při omezeném pohybu). */
      .run .sic {
        animation: vi-scene-run 1.6s ease-in-out infinite;
      }
      @keyframes vi-scene-run {
        50% {
          opacity: 0.45;
        }
      }
      .fl-ok .sic {
        animation: vi-scene-ok 0.35s ease-out;
      }
      @keyframes vi-scene-ok {
        from {
          transform: scale(0.6);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .run .sic,
        .fl-ok .sic {
          animation: none;
        }
      }
    `,
  ];
}
