// Karta Entity (vi-entities-card, 24. 11. 2026, průzkum docs/vyzkum/entity.md, návrh
// https://claude.ai/artifact/HZ9f1WYZTP9SjH74qFLcDF): seznam řádků entit v jedné kartě. Řádek má
// ikonu, název, druhý řádek (stav, kdy se změnil, atribut, jiná entita), Další hodnoty a vpravo
// ovládání podle druhu entity (přepínač, posuvník, hodnota, Spustit). Druhý řádek nikdy neschová
// přepínač. Nadpisy a oddělovače, skrytí podle stavu, přepínač všeho v záhlaví (i řádky s posuvníkem).
// Podoby: normální, zjednodušená (bez druhého řádku) a čipy. Na široké kartě dva sloupce.
import { changedAt } from "../core/last-change";
import { liveMs } from "../parts/live";
import { graphHours, graphStyles, renderSpark, sparkValue } from "../parts/mini-graph";
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { RunFeedback, runIcon, scriptRunning } from "../parts/run-feedback";
import { ViModeCard, type ModeCardConfig } from "./vi-mode-card";
import type { HassEntity, HomeAssistant } from "../core/types";
import { autoColumns, entityStatus, textPx, withWidth, type EntityStatus } from "../core/card-base";
import type { HaAction } from "../core/actions";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { confirmText, renderConfirm, sensitiveConfirm, coverMembersDeep } from "../parts/confirm";
import { modeEntityStyles, modeIsOn, modeServiceDomain, modeWord, renderModePill, type ModeEntityOptions } from "../parts/mode-entity";
import type { ConfirmConfig } from "../parts/confirm";
import { stateText } from "../core/entity-actions";
import { entityName } from "../core/entity-filter";
import { relTime, valueOf, type ValueItem } from "../core/value-items";
import type { TextSpec, TextStyle } from "../core/text-styles";
import { readValue, valueService, kindsFor } from "../core/value-source";
import { renderTile } from "../parts/header";
import { temperatureGradient, renderSlider } from "../parts/slider";
import { renderModes } from "../parts/modes";
import { coverIcon } from "../core/cover-icon";
import { press } from "../parts/press";
import { switchClasses, switchFace, switchWide } from "../parts/switch";
import { switchLook } from "../tokens/control-looks";
import { cssVar, TOKEN_DEFAULTS, tv } from "../tokens/tokens";
import { fitTextOn } from "../tokens/readable";
import { HistoryLoader } from "../core/history";
import { cleanThresholds, thresholdFor, type Threshold } from "../core/thresholds";
import { WheelController } from "../parts/wheel";
import { lightHs, renderColorWheel, wheelButton } from "../parts/color-wheel";
import { LOCK_BUTTONS, LockRunner, lockActive, lockCmdIcon, lockIcon, lockStyles, type LockCmd } from "../parts/lock-control";
import { AlarmRunner, alarmActive, alarmIcon, alarmModeIcon, alarmModes, type AlarmMode } from "../parts/alarm-control";

export const ENTITIES_CARD_TYPE = "vi-entities-card";
export const ENTITIES_CARD_EDITOR = "vi-entities-card-editor";

export type RowControl = "auto" | "toggle" | "slider" | "value" | "run" | "none" | "timer" | "datetime" | "lock" | "alarm";

/** Domény s datem nebo časem, které jde v řádku upravit (návrh 34, bod 9). */
export const DATETIME_DOMAINS = ["input_datetime", "date", "time", "datetime"];

/** Zbývající čas časovače v sekundách (aktivní: do finishes_at, pozastavený: remaining). */
export function timerLeft(st: { state: string; attributes?: Record<string, unknown> } | undefined, now = Date.now()): number | undefined {
  if (!st) return undefined;
  const hms = (v: unknown) => {
    const m = /^(\d+):(\d{2}):(\d{2})/.exec(String(v ?? ""));
    return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : undefined;
  };
  if (st.state === "active") {
    const end = Date.parse(String(st.attributes?.finishes_at ?? ""));
    if (Number.isFinite(end)) return Math.max(0, Math.round((end - now) / 1000));
    return hms(st.attributes?.remaining);
  }
  if (st.state === "paused") return hms(st.attributes?.remaining);
  return hms(st.attributes?.duration);
}

/** Odpočet „4:32“ nebo „1:04:32“. */
export function timerText(sec: number | undefined): string {
  if (sec === undefined) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const z = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${z(m)}:${z(s)}` : `${m}:${z(s)}`;
}

export interface RowItem extends ModeEntityOptions {
  type?: "entity" | "section" | "divider";
  entity?: string;
  /** Nadpis skupiny (type: section). */
  title?: string;
  name?: string;
  show_name?: boolean;
  icon?: string;
  icon_off?: string;
  hide_icon?: boolean;
  secondary?: "state" | "changed" | "attribute" | "entity" | "none";
  secondary_attribute?: string;
  secondary_entity?: string;
  control?: RowControl;
  /** Barva dráhy posuvníku (návrh 37, z Bazénu): value = studená → teplá; výchozí akcent. */
  slider_color?: "accent" | "value";
  /** Roleta (návrh 29, bod 11): posuvník polohy (výchozí), šipky Otevřít / Stop / Zavřít, nebo obojí. */
  cover_control?: "slider" | "arrows";
  hide_if?: "never" | "unavailable" | "off";
  values?: ValueItem[];
  tap_action?: HaAction;
  hold_action?: HaAction;
  confirm?: ConfirmConfig;
  fonts?: { name?: TextStyle; secondary?: TextStyle; value?: TextStyle };
  /** Velikost ikony v tomto řádku (px; 27. 11. 2026). */
  icon_size?: number;
  animation_rules?: AnimRule[];
  animation_rules_off?: boolean;
  /** Mini graf historie mezi názvem a hodnotou (návrh 31, bod 1); období v hodinách (1, 6, 24). */
  graph?: boolean;
  graph_hours?: number;
  /** Barva hodnoty a ikony podle prahů (návrh 31, bod 2; stejné jako u Senzoru). */
  thresholds?: Threshold[];
  /** Barevné světlo: tlačítko 🎨 s barevným kolem v okně (návrh 35, bod 6; ze Světla). */
  color_wheel?: boolean;
}

export interface EntitiesCardConfig extends ModeCardConfig {
  rows?: (string | RowItem)[];
  /** Dva sloupce řádků na široké kartě. */
  columns?: 1 | 2;
  /** Rámeček zapnutého čipu (návrh 24, bod 1): bez = bílý (barva vybrané položky), „state“ = barva stavu, jinak vlastní barva. */
  chip_border?: string;
  /** Odezva spuštění (návrh 26): ✓ po spuštění, běžící skript pulzuje a ťuknutí ho zastaví. Výchozí vypnuto. */
  run_feedback?: boolean;
  texts?: ModeCardConfig["texts"] & { count?: boolean };
  /** Přechod světel v řádcích v sekundách (návrh 31, bod 4). */
  transition?: number;
  /** Čipy: řady (výchozí), nebo kolotoč (návrh 31, bod 5; sdílený díl ze Scén). */
  chips_arrange?: "rows" | "wheel";
  elements?: ModeCardConfig["elements"] & { header?: boolean };
}

/** Domény, které jde zapnout a vypnout (přepínač v řádku i přepínač všeho). */
export const TOGGLE_DOMAINS = ["switch", "light", "input_boolean", "fan", "automation", "siren", "humidifier", "media_player", "remote", "climate", "water_heater"];
const RUN_DOMAINS = ["scene", "script", "button", "input_button"];
const SLIDER_DOMAINS = ["input_number", "number", "cover", "valve"];

export const ENTITIES_TEXT_SPECS: TextSpec[] = [
  { id: "name", label: "editor.text_name", selector: ".title", sizeToken: "font-size-title", weightToken: "font-weight-title" },
  { id: "state", label: "editor.text_state", selector: ".status .state", sizeToken: "font-size-status", weightToken: "font-weight-label" },
  { id: "section", label: "entities.text_section", selector: ".esec", sizeToken: "font-size-small", weightToken: "font-weight-label" },
  { id: "row_name", label: "entities.text_row_name", selector: ".en", sizeToken: "font-size-body", weightToken: "font-weight-label" },
  { id: "row_secondary", label: "entities.text_row_secondary", selector: ".es", sizeToken: "font-size-small", weightToken: "font-weight-label" },
  { id: "row_value", label: "entities.text_row_value", selector: ".ev", sizeToken: "font-size-body", weightToken: "font-weight-number" },
];

/** Řádky z konfigurace (text = entita). */
export function entityRows(c: Pick<EntitiesCardConfig, "rows"> | undefined): RowItem[] {
  return (Array.isArray(c?.rows) ? c!.rows : [])
    .map((r) => (typeof r === "string" ? { entity: r } : r))
    .filter((r): r is RowItem => !!r && typeof r === "object");
}

/** Ovládání řádku: vlastní, jinak podle druhu entity. */
export function rowControl(r: RowItem, hass: HomeAssistant | undefined): Exclude<RowControl, "auto"> {
  if (r.control && r.control !== "auto") return r.control;
  const d = (r.entity ?? "").split(".")[0];
  if (RUN_DOMAINS.includes(d)) return "run";
  // Zámek (návrh 35, bod 4): Zamknout / Odemknout jako na kartě Zámek, s kódem a potvrzením.
  if (d === "lock") return "lock";
  // Ústředna alarmu (návrh 38, bod 7): malé ikony režimů jako na kartě Zabezpečení, s kódem a potvrzením.
  if (d === "alarm_control_panel") return "alarm";
  if (TOGGLE_DOMAINS.includes(d)) return "toggle";
  if (SLIDER_DOMAINS.includes(d) && kindsFor(hass, r.entity).length) return "slider";
  return "value";
}

const isToggleable = (id: string | undefined) => !!id && TOGGLE_DOMAINS.includes(id.split(".")[0]);

export class ViEntitiesCard extends ViModeCard {
  /** Náhled hodnoty posuvníku řádku během tažení. */
  private rowPreview = new Map<string, number>();
  /** Odezva spuštění řádků (index řádku → ✓ / ⚠). */
  private runFb = new RunFeedback(this);
  /** Historie pro mini grafy řádků (podle období). */
  private hist = new Map<number, HistoryLoader>();
  /** Zámky v řádcích (návrh 35, bod 4): potvrzení, kód a služba ze sdíleného dílu karty Zámek. */
  private locker = new LockRunner(this, { t: (k, v) => this.t(k, v), hass: () => this.hass, call: (d, s, x) => this.callService(d, s, x), confirm: this.confirm });
  private alarm = new AlarmRunner(this, { t: (k, v) => this.t(k, v), hass: () => this.hass, call: (d, s, x) => this.callService(d, s, x), confirm: this.confirm });
  /** Kolotoč čipů (návrh 31, bod 5). */
  private wheel = new WheelController(this);
  /** Odpočet časovačů v řádcích (návrh 34, bod 8): překreslení po sekundě, jen když nějaký běží. */
  private timerTick?: number;

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    const running = entityRows(this.ec).some((r) => r.control === "timer" && this.hass?.states?.[r.entity ?? ""]?.state === "active");
    if (running && !this.timerTick) this.timerTick = window.setInterval(() => this.requestUpdate(), 1000);
    if (!running && this.timerTick) {
      clearInterval(this.timerTick);
      this.timerTick = undefined;
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.timerTick) clearInterval(this.timerTick);
    this.timerTick = undefined;
  }

  /** Časovač v řádku (návrh 34, bod 8): odpočet a tlačítka Start / Pauza / Zrušit. */
  private timerControl(id: string, name: string, unavailable: boolean): TemplateResult {
    const st = this.hass?.states?.[id];
    const state = st?.state ?? "idle";
    const keys = (state === "active" ? ["pause", "cancel"] : state === "paused" ? ["start", "cancel"] : ["start"]) as ("start" | "pause" | "cancel")[];
    const icons = { start: "mdi:play", pause: "mdi:pause", cancel: "mdi:stop" };
    return html`<div class="etimer" @click=${(e: Event) => e.stopPropagation()}>
      <span class="ev" role="timer" aria-live="off">${unavailable ? "—" : timerText(timerLeft(st))}</span>
      <div class="earr">
        ${renderModes({
          items: keys.map((k) => ({ id: k, label: `${this.t(`entities.timer_${k}`)} – ${name}`, icon: icons[k], show: "icon" as const })),
          active: undefined,
          label: name,
          width: "inline",
          disabled: unavailable,
          flash: true,
          onSelect: (k) => void this.callService("timer", k, { entity_id: id }),
        })}
      </div>
    </div>`;
  }

  /** Datum a čas v řádku (návrh 34, bod 9): klepnutím na hodnotu se otevře výběr přímo v kartě. */
  private datetimeControl(id: string, name: string, unavailable: boolean): TemplateResult {
    const st = this.hass?.states?.[id];
    const d = id.split(".")[0];
    const a = st?.attributes ?? {};
    const hasDate = d === "date" || d === "datetime" || (d === "input_datetime" && a.has_date !== false);
    const hasTime = d === "time" || d === "datetime" || (d === "input_datetime" && a.has_time !== false);
    const type = hasDate && hasTime ? "datetime-local" : hasDate ? "date" : "time";
    const z = (n: number) => String(n).padStart(2, "0");
    let value = "";
    const raw = String(st?.state ?? "");
    if (d === "datetime") {
      const t = Date.parse(raw);
      if (Number.isFinite(t)) {
        const x = new Date(t);
        value = `${x.getFullYear()}-${z(x.getMonth() + 1)}-${z(x.getDate())}T${z(x.getHours())}:${z(x.getMinutes())}`;
      }
    } else if (raw && raw !== "unknown" && raw !== "unavailable") {
      value = type === "datetime-local" ? raw.replace(" ", "T").slice(0, 16) : type === "time" ? raw.slice(0, 5) : raw.slice(0, 10);
    }
    const commit = (v: string) => {
      if (!v) return;
      if (d === "input_datetime") {
        const data: Record<string, unknown> = { entity_id: id };
        if (type === "datetime-local") data.datetime = `${v.replace("T", " ")}:00`;
        else if (type === "date") data.date = v;
        else data.time = `${v}:00`;
        void this.callService("input_datetime", "set_datetime", data);
      } else if (d === "date") void this.callService("date", "set_value", { entity_id: id, date: v });
      else if (d === "time") void this.callService("time", "set_value", { entity_id: id, time: `${v}:00` });
      else void this.callService("datetime", "set_value", { entity_id: id, datetime: new Date(v).toISOString() });
    };
    return html`<input
      class="edt"
      type=${type}
      aria-label=${name}
      .value=${value}
      ?disabled=${unavailable}
      @click=${(e: Event) => e.stopPropagation()}
      @change=${(e: Event) => commit((e.target as HTMLInputElement).value)}
    />`;
  }

  /** Přechod pro světla v řádcích (návrh 31, bod 4). */
  private lightExtra(id: string): Record<string, unknown> {
    const tr = this.ec.transition;
    return id.startsWith("light.") && typeof tr === "number" && tr >= 0 ? { transition: tr } : {};
  }

  /** Mini graf řádku (sdílený díl Senzoru, bez os). */
  private rowGraph(r: RowItem): TemplateResult | typeof nothing {
    if (!r.graph || !r.entity) return nothing;
    const hours = graphHours(r.graph_hours, [1, 6, 24]);
    let h = this.hist.get(hours);
    if (!h) this.hist.set(hours, (h = new HistoryLoader(() => this.requestUpdate())));
    const ids = entityRows(this.ec)
      .filter((x) => x.graph && x.entity && graphHours(x.graph_hours, [1, 6, 24]) === hours)
      .map((x) => ({ id: x.entity! }));
    h.update(this.hass, ids, hours);
    return renderSpark({ cls: "egraph", tag: "span", id: `eg${r.entity.replace(/\W/g, "")}`, points: h.points(this.hass, r.entity, hours), hours, kind: "line", label: r.name || r.entity, cursor: { c: this.sparkCursor, fmt: sparkValue(this.hass, r.entity), lang: this.hass?.language, small: true } });
  }

  static getConfigElement(): HTMLElement {
    return document.createElement(ENTITIES_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const pick = ids.filter((id) => /^(light|switch|input_boolean|fan)\./.test(id)).slice(0, 1);
    return { name: "", rows: pick.length ? pick : ids.slice(0, 1) };
  }

  /** Vybraná entita záhlaví nahradí ukázkový řádek (koment O257). */
  static stubFor(entity = ""): Record<string, unknown> {
    return { rows: [entity] };
  }

  setConfig(config: EntitiesCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as EntitiesCardConfig;
    super.setConfig({ ...c, dial_entity: undefined, slider_entity: undefined } as EntitiesCardConfig);
  }

  /** Karta bez entity záhlaví je v pořádku (stav podle řádků). */
  protected validateConfig(): string {
    return "";
  }

  private get ec(): EntitiesCardConfig {
    return (this.config ?? {}) as EntitiesCardConfig;
  }

  getCardSize(): number {
    return Math.max(1, entityRows(this.ec).length);
  }

  getGridOptions() {
    const c = this.ec;
    // Auto podle čitelnosti: nejdelší řádek (ikona, název, druhý řádek, ovládání) nebo nejširší čip.
    const rows = entityRows(c).filter((r) => (r.type ?? "entity") === "entity" && r.entity);
    const nameOf = (r: RowItem) => r.name || entityName(this.hass?.states?.[r.entity!], r.entity!);
    let need: number;
    if (c.layout === "chips") need = Math.max(120, ...rows.map((r) => 70 + textPx(nameOf(r), 14))) + 40;
    else {
      const ctrlPx = (r: RowItem) => ({ toggle: 64, slider: 150, run: 90, value: 80, none: 0, timer: 170, datetime: 160, lock: 104, alarm: 150 })[rowControl(r, this.hass)];
      const row = (r: RowItem) => 60 + Math.max(textPx(nameOf(r), 15), c.layout === "compact" ? 0 : 110) + ctrlPx(r) + (r.color_wheel === true ? 48 : 0) + 24;
      need = Math.max(260, ...rows.map(row)) + 2 * 18;
      if (c.columns === 2) need = Math.max(need, 2 * need - 60);
    }
    return withWidth(c.width, { columns: autoColumns(need, "third"), min_columns: c.layout === "chips" ? 3 : 4, rows: "auto" }, "third");
  }

  protected textSpecs(): TextSpec[] {
    return ENTITIES_TEXT_SPECS;
  }

  protected watchedEntities() {
    const rows = entityRows(this.ec);
    return [
      ...super.watchedEntities(),
      ...rows.flatMap((r) => [r.entity, r.secondary_entity, r.mode_entity, ...(r.values ?? []).map((v) => v?.entity), ...(r.animation_rules ?? []).map((a) => a?.entity)]),
    ];
  }

  /** Písmo karty a navíc jednotlivých řádků (rows[i].fonts). */
  protected textEntries() {
    const out = super.textEntries();
    (Array.isArray(this.ec.rows) ? this.ec.rows : []).forEach((r, i) => {
      const f = typeof r === "object" ? r?.fonts : undefined;
      if (!f) return;
      out.push({ selector: `[data-r="${i}"] .en`, style: f.name, svg: false });
      out.push({ selector: `[data-r="${i}"] .es`, style: f.secondary, svg: false });
      out.push({ selector: `[data-r="${i}"] .ev`, style: f.value, svg: false });
    });
    return out;
  }

  /** Viditelné řádky entit s ovládáním zapnout / vypnout. */
  private toggleRows(): RowItem[] {
    return entityRows(this.ec).filter((r) => (r.type ?? "entity") === "entity" && isToggleable(r.entity) && !this.hiddenRow(r));
  }

  /** Řádky, které přepne hlavní vypínač: bez řádků jen pro čtení (Hodnota, Nic). */
  private powerRows(): RowItem[] {
    return this.toggleRows().filter((r) => !["value", "none"].includes(rowControl(r, this.hass)));
  }

  /** Stav karty: entita záhlaví, jinak zapnuto, když svítí aspoň jeden řádek. */
  protected mainStatus(): EntityStatus {
    if (this.ec.entity) return super.mainStatus();
    const rows = this.toggleRows();
    if (!rows.length) return "off";
    return rows.some((r) => entityStatus(this.hass, r.entity) === "on") ? "on" : "off";
  }

  /** Bez řádků: výzva k přidání (Baterie: nic, počet je v záhlaví). */
  protected emptyRows(): unknown {
    return html`<div class="err" role="status">${this.t("entities.empty")}</div>`;
  }

  /** Stav v záhlaví: s entitou záhlaví nebo s přepínatelnými řádky (Baterie: počet slabých vždy). */
  protected hasHeaderState(): boolean {
    return !!this.ec.entity || this.toggleRows().length > 0;
  }

  protected stateText(s: EntityStatus): string {
    const rows = this.toggleRows();
    if (rows.length && !this.ec.entity) {
      const on = rows.filter((r) => entityStatus(this.hass, r.entity) === "on").length;
      return this.t("entities.count", { on: String(on), all: String(rows.length) });
    }
    return super.stateText(s);
  }

  private hiddenRow(r: RowItem): boolean {
    if (!r.hide_if || r.hide_if === "never" || !r.entity) return false;
    const s = entityStatus(this.hass, r.entity);
    return r.hide_if === "unavailable" ? s === "unavailable" || s === "missing" : s === "off" || s === "unavailable" || s === "missing";
  }

  /** Přepínač všeho: když něco svítí, vypne vše, jinak zapne vše. */
  protected async togglePower(): Promise<void> {
    if (this.ec.entity) return super.togglePower();
    const rows = this.powerRows();
    if (!rows.length) return;
    const anyOn = rows.some((r) => entityStatus(this.hass, r.entity) === "on");
    const action = anyOn ? "turn_off" : "turn_on";
    const defs = { turn_on: this.t("confirm.turn_on"), turn_off: this.t("confirm.turn_off") };
    // Dialog ukáže text karty i všech řádků s vlastním potvrzením (žádný se nesmí skrýt za obecným).
    const texts = [
      confirmText(this.ec.confirm, action, defs, { name: this.cardTitle(), state: "" }),
      ...rows.map((r) => confirmText(r.confirm, action, defs, { name: String(r.name || this.hass?.states?.[r.entity!]?.attributes?.friendly_name || r.entity), state: "" })),
    ].filter((x): x is string => !!x);
    const text = texts.length ? [...new Set(texts)].join("\n") : undefined;
    if ((text || this.inConfirmHours(action === "turn_on")) && !(await this.confirmGate(text, action === "turn_on", { name: this.cardTitle() }))) return;
    await Promise.all(rows.map((r) => this.callService(r.entity!.split(".")[0], action, { entity_id: r.entity })));
  }

  protected cardTitle(): string {
    return this.ec.name || (this.ec.entity ? super.cardTitle() : "");
  }

  /** Zapnout / vypnout jeden řádek (s potvrzením řádku). */
  private async toggleRow(r: RowItem, name: string): Promise<void> {
    const id = r.entity!;
    const on = entityStatus(this.hass, id) === "on";
    const action = on ? "turn_off" : "turn_on";
    const text = confirmText(r.confirm, action, { turn_on: this.t("confirm.turn_on"), turn_off: this.t("confirm.turn_off") }, { name, state: "" });
    if ((text || this.inConfirmHours(action === "turn_on")) && !(await this.confirmGate(text, action === "turn_on", { name }))) return;
    const d = id.split(".")[0];
    await this.callService(d === "climate" || d === "water_heater" ? d : d, action, { entity_id: id, ...this.lightExtra(id) });
  }

  /** Druhá entita Ruční / Automatika v řádku (návrh 37, sdílený díl z Bazénu). */
  private rowModePill(r: RowItem, name: string, devOn: boolean): TemplateResult {
    const id = r.mode_entity!;
    const manual = modeIsOn(this.hass, id);
    const text = modeWord(r, manual, (k) => this.t(k));
    const st = this.stateOf(id);
    return renderModePill({
      text,
      devOn,
      manual,
      label: `${name} – ${this.t("mode_entity.label")}: ${text}`,
      disabled: !st || st.state === "unavailable",
      onTap: async () => {
        const next = modeWord(r, !manual, (k) => this.t(k));
        const want = !!r.confirm?.[manual ? "turn_off" : "turn_on"];
        if (!(await this.confirmGate(want ? this.t("mode_entity.confirm", { name, state: next }) : undefined, !manual, { name }))) return;
        await this.callService(modeServiceDomain(id), manual ? "turn_off" : "turn_on", { entity_id: id });
      },
    });
  }

  /** Spustit scénu, skript nebo tlačítko. */
  private async runRow(r: RowItem, name: string, i = -1): Promise<void> {
    const id = r.entity!;
    const d = id.split(".")[0];
    const fb = this.ec.run_feedback === true;
    // Odezva zapnutá: ťuknutí na běžící skript ho zastaví (bez potvrzení, jako u Scén).
    if (fb && scriptRunning(this.hass, id)) {
      const ok = await this.callService("script", "turn_off", { entity_id: id });
      this.runFb.set(i, ok ? "ok" : "err", 2400);
      return;
    }
    const text = confirmText(r.confirm, "change", { turn_on: this.t("confirm.turn_on"), turn_off: this.t("confirm.turn_off"), change: this.t("confirm.change") }, { name, state: "" });
    if ((text || this.inConfirmHours(true)) && !(await this.confirmGate(text, true, { name }))) return;
    let ok: boolean;
    if (d === "button" || d === "input_button") ok = await this.callService(d, "press", { entity_id: id });
    else ok = await this.callService(d, "turn_on", { entity_id: id });
    if (fb) this.runFb.set(i, ok ? "ok" : "err", 2400);
  }

  private secondaryText(r: RowItem, st: HassEntity | undefined, ctrl: string): string {
    const kind = r.secondary ?? (ctrl === "value" || ctrl === "datetime" ? "changed" : ctrl === "run" ? "none" : "state");
    if (!st) return this.t("card.unavailable");
    if (st.state === "unavailable" || st.state === "unknown") return this.t("card.unavailable");
    switch (kind) {
      case "none":
        return "";
      case "changed":
        return relTime(changedAt(st, this.hass), this.hass);
      case "attribute": {
        const a = r.secondary_attribute ? st.attributes?.[r.secondary_attribute] : undefined;
        return a === undefined || a === null ? "" : String(a);
      }
      case "entity":
        return r.secondary_entity ? stateText(this.hass?.states?.[r.secondary_entity], this.hass) : "";
      default: {
        if (ctrl === "alarm") return this.alarm.word(st.entity_id);
        const s = stateText(st, this.hass);
        // Světlo a posuvník: stav a hodnota („Zapnuto · 80 %“).
        const v = ctrl === "slider" || st.entity_id.startsWith("light.") ? readValue(this.hass, st.entity_id) : undefined;
        const base = s === "on" ? this.t("card.on") : s === "off" ? this.t("card.off") : s;
        return v && st.state === "on" && st.entity_id.startsWith("light.") ? `${base} · ${v.value} ${v.unit}` : base;
      }
    }
  }

  /** Barva rámečku zapnutého čipu: výchozí bílá (vybraná položka), barva stavu, nebo vlastní. */
  private chipBorder(): string {
    const b = this.ec.chip_border;
    if (!b) return "";
    if (b === "state") return "--_chipb:color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));";
    const c = fitTextOn(b, this);
    return c ? `--_chipb:${c};` : "";
  }

  private renderSwitch(on: boolean, disabled: boolean, label: string, ranim: string, onTap: () => void): TemplateResult {
    const look = switchLook((n) => this.tokenValue(n));
    const face = switchFace(look, on, { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") });
    return html`<button
      type="button"
      class="rbtn power erbtn ${face ? "bev" : ""} ${switchWide(look) ? "wide" : ""} shape-${look.shape} ${switchClasses(look)} ${on ? "on" : ""} ${ranim}"
      aria-label=${label}
      aria-pressed=${on ? "true" : "false"}
      ?disabled=${disabled}
      @click=${(e: Event) => {
        e.stopPropagation();
        onTap();
      }}
    >
      ${face ?? html`<vi-icon .icon=${"mdi:power"}></vi-icon>`}
    </button>`;
  }

  /** Potvrzení řádku; u vrat, brány a dveří (i ve skupině krytů) platí i výchozí z Nastavení Vi (confirm-sensitive). */
  private rowConfirm(r: RowItem): RowItem["confirm"] {
    const id = r.entity!;
    const all = coverMembersDeep(this.hass?.states, [id]);
    const sensitive = id.startsWith("cover.") && all.some((e) => ["garage", "gate", "door"].includes(String(this.hass?.states?.[e]?.attributes?.device_class ?? "")));
    return sensitiveConfirm(r.confirm, sensitive && this.tokenValue("confirm-sensitive") === "always");
  }

  /** Šipky Otevřít / Stop / Zavřít rolety v řádku (jen ty, které roleta umí; ikony jako na kartě Rolety). */
  private coverArrows(r: RowItem, name: string, unavailable: boolean): TemplateResult {
    const id = r.entity!;
    const st = this.hass?.states?.[id];
    const f = typeof st?.attributes?.supported_features === "number" ? (st.attributes.supported_features as number) : 15;
    const tiltOnly = (f & 4) === 0 && (f & 128) !== 0;
    const can = { open: (f & (1 | 16)) !== 0, stop: (f & (8 | 64)) !== 0, close: (f & (2 | 32)) !== 0 };
    const classic = this.tokenValue("icon-style") === "classic";
    const icon = (k: "open" | "stop" | "close") => (classic ? { open: "mdi:arrow-up", stop: "mdi:stop", close: "mdi:arrow-down" }[k] : `vi:cover-${k}`);
    const items = (["open", "stop", "close"] as const).filter((k) => can[k]).map((k) => ({ id: k, label: `${this.t(`cover.${k}`)} – ${name}`, icon: icon(k), show: "icon" as const }));
    const moving = st?.state === "opening" ? "open" : st?.state === "closing" ? "close" : undefined;
    return html`<div class="earr" @click=${(e: Event) => e.stopPropagation()}>
      ${renderModes({
        items,
        active: moving,
        label: name,
        width: "inline",
        disabled: unavailable,
        flash: true,
        onSelect: async (k) => {
          if (k !== "stop") {
            const key = k === "open" ? "turn_on" : "turn_off";
            const text = confirmText(this.rowConfirm(r), key, { turn_on: this.t("confirm.turn_on"), turn_off: this.t("confirm.turn_off") }, { name, state: "" });
            if ((text || this.inConfirmHours(k === "open")) && !(await this.confirmGate(text, k === "open", { name }))) return;
          }
          const svc = k === "stop" ? (tiltOnly ? "stop_cover_tilt" : "stop_cover") : `${k}_cover${tiltOnly ? "_tilt" : ""}`;
          void this.callService("cover", svc, { entity_id: id });
        },
      })}
    </div>`;
  }

  /** Zamknout / Odemknout v řádku zámku (jako řádek seznamu na kartě Zámek). */
  private lockButtons(r: RowItem, i: number, name: string, unavailable: boolean): TemplateResult {
    const id = r.entity!;
    const st = this.hass?.states?.[id];
    const items = LOCK_BUTTONS.map((k) => ({ id: k, label: `${this.t(`lock.${k}`)} – ${name}`, icon: lockCmdIcon(k), show: "icon" as const, iconOn: k === "unlock" }));
    return html`<div class="earr" @click=${(e: Event) => e.stopPropagation()}>
      ${renderModes({
        items,
        active: lockActive(st?.state),
        label: name,
        width: "inline",
        disabled: unavailable,
        flash: true,
        onSelect: (k) => void this.locker.run([id], k as LockCmd, name, r.confirm, this.renderRoot.querySelector<HTMLElement>(`[data-r="${i}"] .mode[data-flash]`)),
      })}
    </div>`;
  }

  /** Režimy v řádku ústředny (Odjistit, Doma, Pryč – jen ty, které ústředna umí), jen ikony. */
  private alarmButtons(r: RowItem, i: number, name: string, unavailable: boolean): TemplateResult {
    const id = r.entity!;
    const st = this.hass?.states?.[id];
    const attrs = st?.attributes as Record<string, unknown> | undefined;
    const classic = this.tokenValue("icon-style") === "classic";
    // Tři režimy (Odjistit, Doma, Pryč), ať zbude místo na název; jen ty, které ústředna umí.
    const items = alarmModes({ modes: ["disarm", "home", "away"] }, attrs).map((k) => ({ id: k, label: `${this.t(`alarm.${k}`)} – ${name}`, icon: alarmModeIcon(k, classic), show: "icon" as const, ...(k === "disarm" ? { iconOn: false } : {}) }));
    const busy = ["arming", "pending", "disarming"].includes(String(st?.state));
    return html`<div class="earr ${busy ? "lk-busy" : ""}" @click=${(e: Event) => e.stopPropagation()}>
      ${renderModes({
        items,
        active: st?.state === "triggered" ? undefined : alarmActive(st?.state, attrs),
        label: name,
        width: "inline",
        disabled: unavailable,
        flash: true,
        onSelect: (k) => void this.alarm.run(id, k as AlarmMode, { name, confirm: r.confirm, button: this.renderRoot.querySelector<HTMLElement>(`[data-r="${i}"] .mode[data-flash]`) }),
      })}
    </div>`;
  }

  private renderRow(r: RowItem, i: number, chips: boolean, compact: boolean): TemplateResult | typeof nothing {
    const type = r.type ?? "entity";
    if (type === "section") return chips ? nothing : html`<div class="esec" role="heading" aria-level="3" data-r=${i}>${r.title ?? ""}</div>`;
    if (type === "divider") return chips ? nothing : html`<hr class="ediv" />`;
    if (!r.entity || this.hiddenRow(r)) return nothing;
    const st = this.hass?.states?.[r.entity];
    const status = entityStatus(this.hass, r.entity);
    const ctrl = rowControl(r, this.hass);
    // Barvou stavu svítí jen řádky, které jde zapnout (senzor ani scéna „zapnuté“ nejsou).
    const isAlarm = ctrl === "alarm";
    // Ústředna svítí, když je zajištěná (nezajištěno = vypnuto).
    const on = status === "on" && (isToggleable(r.entity) || ctrl === "slider" || ctrl === "lock" || (isAlarm && st?.state !== "disarmed"));
    const unavailable = status === "unavailable" || status === "missing";
    const name = r.name || entityName(st, r.entity);
    const fb = this.ec.run_feedback === true && ctrl === "run";
    const running = fb && scriptRunning(this.hass, r.entity);
    const flash = fb ? this.runFb.get(i) : undefined;
    const isCover = r.entity.startsWith("cover.");
    const isLock = ctrl === "lock";
    // Zaseknutý zámek a poplach: stav červeně (lk-jam).
    const jammed = (isLock && st?.state === "jammed") || (isAlarm && st?.state === "triggered");
    const baseIcon =
      (!on && r.icon_off) ||
      r.icon ||
      (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") ||
      // Zámek podle stavu, Zaseknuto = ikona s vykřičníkem (návrh 35, bod 4).
      (isLock ? lockIcon(st?.state) : "") ||
      (isAlarm ? alarmIcon(st?.state, this.tokenValue("icon-style") === "classic") : "") ||
      // Roleta podle druhu a stavu (návrh 29, bod 12): vrata, markýza, závěs…
      (isCover ? coverIcon(st?.attributes?.device_class as string | undefined, status === "on") : "") ||
      "mdi:checkbox-blank-circle-outline";
    const icon = fb ? runIcon(baseIcon, flash, running) : baseIcon;
    const rf = fb ? `${running ? "rf-run" : ""} ${flash ? `rf-${flash}` : ""}` : "";
    const ra = r.animation_rules_off ? undefined : ruleStyle(pickRule(r.animation_rules, this.hass, r.entity));
    // Prahy (návrh 31, bod 2): barva hodnoty a ikony řádku.
    const thc = (() => {
      const th = cleanThresholds(r.thresholds);
      if (!th.length || !st || st.state === "unavailable" || st.state === "unknown") return "";
      const c = thresholdFor(th, st.state)?.color;
      const fit = c ? fitTextOn(c, this) : undefined;
      return fit ? `--_thc:${fit};` : "";
    })();
    const more = () => this.moreInfoOf(r.entity);
    const tap = r.tap_action
      ? () => this.runAction(r.tap_action!, r.entity, name)
      : chips && ctrl === "toggle"
        ? () => void this.toggleRow(r, name)
        : chips && ctrl === "lock"
          ? () => void this.locker.toggle(r.entity!, name, r.confirm)
          : chips && isAlarm
            ? () => void this.alarm.toggle(r.entity!, { name, confirm: r.confirm })
        : chips && ctrl === "run"
          ? () => void this.runRow(r, name, i)
          : more;
    const hold = r.hold_action ? () => this.runAction(r.hold_action!, r.entity, name) : chips ? more : undefined;
    const p = press(tap, hold);
    const raw = stateText(st, this.hass);
    // Bez překladu HA (ukázka, starší verze): zapnuto / vypnuto z překladů Vi.
    const valueText = unavailable ? this.t("card.unavailable") : isAlarm ? this.alarm.word(r.entity) : raw === "on" ? this.t("card.on") : raw === "off" ? this.t("card.off") : raw || "—";
    if (chips) {
      // Zámek ukazuje stav (Zamčeno / Odemčeno / Zaseknuto), ťuknutí zamkne / odemkne (návrh 35, bod 4).
      const label = ctrl === "value" || ctrl === "lock" || isAlarm ? valueText : name;
      return html`<button
        type="button"
        data-r=${i}
        class="echip ${on ? "on" : ""} ${unavailable ? "unavailable" : ""} ${jammed ? "lk-jam" : ""} ${ra?.cls ?? ""} ${rf} ${thc ? "th" : ""}"
        style=${`${this.chipBorder()}${thc}${ra?.style ?? ""}`}
        aria-label=${`${name}: ${valueText}`}
        @pointerdown=${p.down}
        @pointermove=${p.move}
        @pointerup=${p.up}
        @pointercancel=${p.up}
        @click=${p.click}
        @contextmenu=${p.contextmenu}
        @keydown=${p.keydown}
      >
        ${r.hide_icon ? nothing : html`<vi-icon class="eicon rf-ico" .icon=${icon} .on=${on} still></vi-icon>`}
        <span class="en">${label}</span>
      </button>`;
    }
    const secondary = compact ? "" : this.secondaryText(r, st, ctrl);
    const vals = compact ? [] : (r.values ?? []).filter((v) => v && typeof v === "object").slice(0, 3);
    let control: unknown = nothing;
    if (ctrl === "toggle") control = this.renderSwitch(on, unavailable, name, "", () => void this.toggleRow(r, name));
    else if (ctrl === "lock") control = this.lockButtons(r, i, name, unavailable);
    else if (isAlarm) control = this.alarmButtons(r, i, name, unavailable);
    else if (ctrl === "timer") control = this.timerControl(r.entity, name, unavailable);
    else if (ctrl === "datetime") control = this.datetimeControl(r.entity, name, unavailable);
    else if (ctrl === "run")
      control = html`<button type="button" class="erun ${rf}" ?disabled=${unavailable} @click=${(e: Event) => (e.stopPropagation(), void this.runRow(r, name, i))}>
        ${flash === "ok" ? "✓" : flash === "err" ? "⚠" : running ? this.t("entities.stop") : this.t("entities.run")}
      </button>`;
    else if (ctrl === "value" && !(isCover && r.cover_control && r.cover_control !== "slider")) control = html`<span class="ev">${valueText}</span>`;
    else if (ctrl === "slider") {
      const n = readValue(this.hass, r.entity);
      if (n) {
        const v = this.rowPreview.get(r.entity) ?? n.value;
        control = html`<div class="esl" @click=${(e: Event) => e.stopPropagation()}>
          ${renderSlider({
            min: n.min,
            max: n.max,
            step: n.step,
            value: v,
            label: name,
            hideLabel: true,
            hideValue: true,
            hideValueName: true,
            valueText: `${v}${n.unit ? ` ${n.unit}` : ""}`,
            ticks: [],
            active: on || !isToggleable(r.entity),
            disabled: unavailable,
            look: this.sliderLookFor("slider"),
            gradient: r.slider_color === "value" ? temperatureGradient() : undefined,
            // Posuvník v řádku je tenčí (stejně jako u světel v seznamu).
            size: `var(${cssVar("size-member-slider")}, ${TOKEN_DEFAULTS["size-member-slider"]})`,
            onInput: (x) => {
              this.rowPreview.set(r.entity!, x);
              this.requestUpdate();
            },
            live: liveMs(r.entity),
            onCancel: () => {
              this.rowPreview.delete(r.entity!);
              this.requestUpdate();
            },
            onCommit: async (x) => {
              const send = () => {
                this.rowPreview.delete(r.entity!);
                const [d, s, data] = valueService(this.hass, r.entity!, undefined, x);
                void this.callService(d, s, { ...data, ...(d === "light" && s === "turn_on" ? this.lightExtra(r.entity!) : {}) });
              };
              // Potvrzení řádku jako u přepínače: roleta podle směru z aktuální polohy, ostatní podle zapnutí/vypnutí.
              const dirOf = (): "turn_on" | "turn_off" | undefined => {
                if (isCover) {
                  const now = this.hass?.states?.[r.entity!]?.attributes?.current_position;
                  return typeof now !== "number" ? (x > 0 ? "turn_on" : "turn_off") : x > now ? "turn_on" : x < now ? "turn_off" : undefined;
                }
                if (!isToggleable(r.entity)) return undefined;
                const isOn = entityStatus(this.hass, r.entity!) === "on";
                return x > 0 && !isOn ? "turn_on" : x <= 0 && isOn ? "turn_off" : undefined;
              };
              const dir = dirOf();
              if (dir) {
                const text = confirmText(this.rowConfirm(r), dir, { turn_on: this.t("confirm.turn_on"), turn_off: this.t("confirm.turn_off") }, { name, state: "" });
                if ((text || this.inConfirmHours(dir === "turn_on")) && !(await this.confirmGate(text, dir === "turn_on", { name }))) {
                  this.rowPreview.delete(r.entity!);
                  this.requestUpdate();
                  return;
                }
                // Za čekání v dialogu se roleta mohla rozjet jiným směrem: pak se nic neposílá.
                if (isCover && dirOf() !== dir) {
                  this.rowPreview.delete(r.entity!);
                  this.requestUpdate();
                  return;
                }
              }
              send();
            },
          })}
        </div>`;
      }
    }
    // Šipky u rolety (návrh 29, bod 11): místo posuvníku, nebo vedle něj.
    // Obojí (posuvník i šipky) nedávalo smysl a nevešlo se (koment 386); starší „both“ = šipky.
    if (isCover && (r.cover_control === "arrows" || (r.cover_control as string) === "both")) {
      control = this.coverArrows(r, name, unavailable);
    }
    // Barevné kolo u barevného světla (návrh 35, bod 6): sdílené tlačítko 🎨 karty Světlo.
    const wheel =
      r.color_wheel === true && !compact && r.entity.startsWith("light.") && kindsFor(this.hass, r.entity).includes("hue")
        ? wheelButton({
            label: `${this.t("light.wheel")} – ${name}`,
            dialogLabel: `${this.t("light.color")} – ${name}`,
            mode: "popup",
            floatId: `ew-${i}`,
            content: () => {
              const [h, sat] = lightHs(st);
              return renderColorWheel({ h, s: sat, label: `${this.t("light.color")} – ${name}`, disabled: unavailable, onPick: (hh, ss) => void this.callService("light", "turn_on", { entity_id: r.entity, hs_color: [hh, ss], ...this.lightExtra(r.entity!) }) });
            },
          })
        : nothing;
    return html`<div
      role="listitem"
      data-r=${i}
      class="erow ${on ? "on" : ""} ${unavailable ? "unavailable" : ""} ${jammed ? "lk-jam" : ""} ${ra?.cls ?? ""} ${rf} ${thc ? "th" : ""}"
      style=${`${thc}${ra?.style ?? ""}`}
    >
      <div
        class="emain"
        role="button"
        tabindex="0"
        aria-label=${`${name}: ${valueText}`}
        @pointerdown=${p.down}
        @pointermove=${p.move}
        @pointerup=${p.up}
        @pointercancel=${p.up}
        @click=${p.click}
        @contextmenu=${p.contextmenu}
        @keydown=${p.keydown}
      >
        ${r.hide_icon ? nothing : html`<span class="eic" style=${r.icon_size ? `--vi-icon-size:${Math.min(64, Math.max(12, Number(r.icon_size)))}px;width:auto;height:auto;min-width:${Math.min(64, Math.max(12, Number(r.icon_size))) + 12}px;min-height:${Math.min(64, Math.max(12, Number(r.icon_size))) + 12}px` : ""}><vi-icon class="eicon rf-ico" .icon=${icon} .on=${on}></vi-icon></span>`}
        <span class="etx">
          ${r.show_name === false ? nothing : html`<span class="en">${name}</span>`}
          ${secondary ? html`<span class="es">${ctrl === "slider" && n0(this.hass, r.entity) ? `${secondary}` : secondary}</span>` : nothing}
          ${vals.length
            ? html`<span class="emv">${vals.map((v) => {
                const x = valueOf(v, this.hass, r.entity);
                return html`<span>${v.show_name === false ? nothing : html`${x.name} `}<b>${x.text}</b></span>`;
              })}</span>`
            : nothing}
        </span>
        ${compact ? nothing : this.rowGraph(r)}
      </div>
      ${wheel}${r.mode_entity && !compact ? this.rowModePill(r, name, on) : nothing}${control}
    </div>`;
  }

  /** Čipy jako kolotoč (návrh 31, bod 5): tažením se točí, ťuknutí na boční čip ho otočí doprostřed. */
  private chipWheel(list: unknown[]): TemplateResult {
    const key = "chips";
    this.wheel.ensure(key, 0);
    const h = this.wheel.handlers(key);
    return html`<div
      class="vwheel echwheel"
      data-wkey=${key}
      role="list"
      aria-label=${this.cardTitle() || this.t("scenes.wheel_label")}
      @pointerdown=${h.pointerdown}
      @pointermove=${h.pointermove}
      @pointerup=${h.pointerup}
      @pointercancel=${h.pointerup}
      @wheel=${h.wheel}
      @keydown=${h.keydown}
      @click=${{ capture: true, handleEvent: (e: Event) => {
        // Po tažení se ťuknutí nepočítá; boční čip se nejdřív otočí doprostřed (zachyceno dřív než čip).
        if (this.wheel.suppressed()) return e.stopPropagation();
        const el = (e.target as HTMLElement).closest(".echip");
        const all = [...(e.currentTarget as HTMLElement).querySelectorAll(".echip")];
        const j = el ? all.indexOf(el) : -1;
        if (j >= 0 && this.wheel.center(key, all.length) !== j) {
          // Boční čip se otočí doprostřed a hned spustí jako u Scén; „Jen otočit“ čeká na další ťuknutí (koment 412).
          if (!this.wheel.tap(key, j, all.length, this.config?.side_tap === "rotate")) e.stopPropagation();
        } else this.wheel.settle(key);
      } }}
    >
      ${list.filter((x) => x !== nothing)}
    </div>`;
  }

  protected renderCard(): TemplateResult {
    const c = this.ec;
    const rows = entityRows(c);
    const chips = c.layout === "chips";
    const compact = c.layout === "compact";
    const status = this.mainStatus();
    const on = status === "on";
    const title = this.cardTitle();
    const headerShown = c.elements?.header !== false && !chips && (!!title || this.toggleRows().length > 0 || !!c.entity);
    const powerShown = c.elements?.power_button !== false && (c.entity ? isToggleable(c.entity) : this.powerRows().length > 0);
    // Vypínač ukazuje jen to, co opravdu přepne (řádky jen pro čtení se počítají jen do stavu v záhlaví).
    const powerOn = c.entity ? on : this.powerRows().some((r) => entityStatus(this.hass, r.entity) === "on");
    const iconG = this.gestures("icon", c.entity, title, () => (c.entity ? this.openMoreInfo() : undefined));
    const nameG = this.gestures("name", c.entity, title, () => (c.entity ? this.openMoreInfo() : undefined));
    const powerG = this.gestures("power", c.entity, title, () => void this.togglePower());
    const tp = press(nameG.tap, nameG.hold);
    const st = this.stateOf(c.entity);
    const icon = this.headerIcon((status === "off" && c.icon_off) || c.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : "") || "mdi:format-list-bulleted");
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
              ${this.textShown("state") && this.hasHeaderState()
                ? html`<div class="status" part="status"><span class="stg"><span class="dot" part="dot"></span><span class="state" part="state">${this.stateText(status)}</span></span>${this.textShown("subtitle") && c.subtitle ? html`<span class="sub">${c.subtitle}</span>` : nothing}</div>`
                : nothing}
            </div>
          </div>
          <div class="btns">
            ${powerShown
              ? html`<button
                  type="button"
                  class="rbtn power ${(() => {
                    const l = switchLook((n) => this.tokenValue(n));
                    return `${switchFace(l, powerOn, { on: "", off: "" }) ? "bev" : ""} ${switchWide(l) ? "wide" : ""} shape-${l.shape} ${switchClasses(l)}`;
                  })()} ${powerOn ? "on" : ""} ${c.switch_rules_off ? "" : ruleStyle(pickRule(c.switch_rules, this.hass, c.entity)).cls}"
                  style=${c.switch_rules_off ? "" : ruleStyle(pickRule(c.switch_rules, this.hass, c.entity)).style}
                  aria-label=${this.t("entities.switch_all")}
                  aria-pressed=${powerOn ? "true" : "false"}
                  @click=${() => powerG.tap?.()}
                >
                  ${switchFace(switchLook((n) => this.tokenValue(n)), powerOn, { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") }) ?? html`<vi-icon .icon=${"mdi:power"}></vi-icon>`}
                </button>`
              : nothing}
          </div>
        </div>`
      : nothing;
    const list = rows.map((r, i) => this.renderRow(r, i, chips, compact));
    return html`<div class="card ents ${on ? "on" : "off"} ${compact ? "compact" : ""} ${chips ? "chips" : ""}" part="card" style=${this.cardStyle() + this.selBgStyle()}>
      ${head}
      ${this.statusAt("top")}
      ${chips ? nothing : html`${this.extraPart("values")}${this.blockRows()}`}
      ${rows.length
        ? chips
          ? c.chips_arrange === "wheel"
            ? this.chipWheel(list)
            : html`<div class="echips" role="group">${list}</div>`
          : html`<div class="erows ${c.columns === 2 ? "cols2" : ""} ${headerShown ? "" : "nohead"}" role="list">${list}</div>`
        : this.emptyRows()}
      ${this.serviceError ? html`<div class="err" part="error" role="alert">${this.serviceError}</div>` : nothing}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}${this.locker.render()}${this.alarm.render()}
    </div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    graphStyles,
    lockStyles,
    modeEntityStyles,
    css`
      .erows {
        display: grid;
        gap: ${tv("space-panel-gap")};
        margin-top: ${tv("space-gap")};
        padding: ${tv("space-panel")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
      }
      .erows.nohead {
        margin-top: 0;
      }
      /* Dva sloupce jen na široké kartě (container query, responzivita podle šířky karty). */
      @container (min-width: 560px) {
        .erows.cols2 {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      .erow {
        position: relative;
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        min-height: ${tv("size-touch")};
        padding: ${tv("space-panel-gap")} ${tv("space-panel")} ${tv("space-panel-gap")} ${tv("space-preset-x")};
        border-radius: ${tv("radius-preset")};
        color: ${tv("color-text-muted")};
      }
      .erow.on {
        color: ${tv("color-text")};
      }
      .erow.unavailable {
        /* Světlé palety mají text-dim vyšší: název nedostupné entity zůstane čitelný. */
        opacity: max(0.55, ${tv("text-dim")});
      }
      .erow.unavailable .es {
        color: ${tv("color-text")};
      }
      .emain {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
        min-height: ${tv("size-touch")};
        cursor: pointer;
        border-radius: ${tv("radius-preset")};
      }
      .emain:focus-visible,
      .titles:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      .eic {
        flex: none;
        width: calc(${tv("size-touch")} * 0.7);
        height: calc(${tv("size-touch")} * 0.7);
        display: grid;
        place-items: center;
        border-radius: ${tv("radius-tile-small")};
        background: ${tv("color-tile")};
      }
      .erow.on .eic {
        color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
      }
      .eicon {
        --vi-icon-size: ${tv("size-button-icon")};
      }
      .etx {
        display: grid;
        min-width: 0;
      }
      .en {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .es,
      .emv {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .erow.on .es {
        color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
      }
      .emv {
        display: flex;
        gap: ${tv("space-row")};
      }
      .emv b {
        color: ${tv("color-text")};
      }
      .ev {
        flex: none;
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-number")};
        color: ${tv("color-text")};
        font-variant-numeric: tabular-nums;
      }
      /* Časovač a datum / čas v řádku (návrh 34, body 8 a 9). */
      .etimer {
        flex: none;
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
      }
      .edt {
        flex: none;
        min-height: calc(${tv("size-touch")} * 0.8);
        max-width: 60%;
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        font-variant-numeric: tabular-nums;
        color-scheme: dark;
      }
      .edt:focus-visible {
        outline: ${tv("focus-width")} solid ${tv("color-light")};
        outline-offset: ${tv("focus-offset")};
      }
      .erun {
        flex: none;
        min-height: calc(${tv("size-touch")} * 0.8);
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        cursor: pointer;
      }
      /* Posuvník svisle uprostřed řádku, stejně široký jako šipky rolety (3 tlačítka) a se stejným
         odsazením od pravého okraje (koment 400, komenty 446 a 449). */
      .esl {
        flex: 0 1 calc(${tv("size-touch")} * 3 + ${tv("space-gap-small")} * 2 + ${tv("border-width")} * 2);
        min-width: calc(${tv("size-touch")} * 2.5);
        display: flex;
        align-items: center;
      }
      .esl .slider {
        flex: 1;
        margin-top: 0;
      }
      /* Šipky rolety v řádku (návrh 29, bod 11): malé ikony jako na kartě Rolety. */
      .earr {
        flex: none;
      }
      .earr .modes {
        margin-top: 0;
        flex-wrap: nowrap;
        gap: 0;
        padding: ${tv("space-gap-small")};
      }
      .earr .modes .mode {
        flex: 0 0 ${tv("size-touch")};
        min-width: 0;
        padding: 0;
      }
      /* Úzká karta: posuvník a šipky na vlastní řádek pod názvem přes celou šířku, nic nepřeteče (koment 448). */
      @container (max-width: 299px) {
        .erow:has(> .esl, > .earr) {
          flex-wrap: wrap;
        }
        .erow > .esl,
        .erow > .earr {
          flex: 1 1 100%;
        }
        .erow > .earr .modes {
          width: 100%;
        }
        .erow > .earr .modes .mode {
          flex: 1 1 0;
        }
      }
      /* Přepínač v řádku je o něco menší než v záhlaví. */
      .erbtn {
        --vi-switch-scale: 0.8;
        flex: none;
      }
      .esec {
        padding: ${tv("space-label")} ${tv("space-preset-x")} ${tv("space-panel-gap")};
        font-size: ${tv("font-size-small")};
        font-weight: ${tv("font-weight-label")};
        color: ${tv("color-text-muted")};
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      .ediv {
        width: 100%;
        margin: ${tv("space-panel-gap")} 0;
        border: 0;
        border-top: ${tv("border-width")} solid ${tv("color-border")};
      }
      .card.ents.compact .erow {
        min-height: calc(${tv("size-touch")} * 0.9);
      }
      /* Čipy: malé štítky vedle sebe. */
      /* Kolotoč čipů (návrh 31, bod 5; vzhled kolotoče Scén, parts/wheel.ts). */
      .vwheel {
        display: grid;
        grid-template-columns: 100%;
        justify-items: center;
        align-items: center;
        overflow: hidden;
        touch-action: pan-y;
        user-select: none;
        perspective: calc(${tv("size-touch")} * 14);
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
        max-width: min(calc(${tv("size-touch")} * 4), 46%);
      }
      .vwheel > .echip .en {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      /* Prahy (návrh 31, bod 2): hodnota a ikona barvou prahu. */
      .erow.th .ev,
      .erow.th .eicon,
      .echip.th .eicon {
        color: var(--_thc);
      }
      /* Mini graf v řádku (návrh 31, bod 1). */
      .egraph {
        flex: 1 1 calc(${tv("size-touch")} * 1.5);
        min-width: calc(${tv("size-touch")} * 1.2);
        max-width: calc(${tv("size-touch")} * 3);
        height: calc(${tv("size-touch")} * 0.6);
        margin-left: auto;
      }
      .echips {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
      }
      .echip {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: ${tv("space-panel")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("size-touch")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        cursor: pointer;
      }
      /* Zapnutý čip (návrh 24, bod 1, varianta A): bílý rámeček (barva vybrané položky, jde změnit),
         text normální, ikona v barvě stavu. */
      .echip.on {
        border-color: var(--_chipb, var(--vi-color-selected, ${tv("color-light")}));
        color: ${tv("color-text")};
      }
      .echip.on .eicon {
        color: color-mix(in srgb, var(--_state) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
      }
      .echip .en {
        color: inherit;
      }
    `,
  ];
}

/** Má řádek posuvník s hodnotou (pro druhý řádek). */
function n0(hass: HomeAssistant | undefined, id: string | undefined): boolean {
  return !!readValue(hass, id);
}
