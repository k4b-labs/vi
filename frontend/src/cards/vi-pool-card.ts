// Karta Bazén (vi-pool-card, 3. 12. 2026; průzkum docs/vyzkum/bazen.md, vzor bazén). Postavená na kartě
// Režim (dědí, nic se nekopíruje): hlavní vypínač = libovolná entita (třeba automatizace bazénu), posuvník =
// požadovaná teplota (input_number, barevná dráha studená → teplá), Další hodnoty = další teploty (vzduch, přítok),
// mini graf = teplota vody (volitelně se sloupci výkonu ohřevu). Navíc: teplota vody na stupnici s ideální zónou
// kolem požadované teploty, měření vody (pH, ORP, chlor…) na stupnicích s doporučeným rozsahem (sdílený díl
// parts/range-bar.ts) a zařízení jako dlaždice (sdílený díl parts/tiles.ts ze Scén): filtrace, spirály, režimy.
// Návrh 36 (obecné bloky místo nastavení jednoho bazénu): druhá entita stavu u zařízení (mode_entity s vlastními
// texty; dřívější „manual“ = totéž s texty Ruční / Automatika), potvrzení v čase od–do (confirm_hours; dřívější
// quiet_hours), štítek „běží déle než N h“ přes sdílené štítky (for_hours; dřívější long_run_hours) a animace
// ikon ze samotných ikon Vi a sdílených Animací podle stavu (žádné pevné točení celé ikony).
import { css, html, nothing, type TemplateResult } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig, type Num } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import type { EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import { stateText as entityStateText } from "../core/entity-actions";
import type { HaAction } from "../core/actions";
import { pickRule, ruleStyle, type AnimRule } from "../core/anim-rules";
import { entityName } from "../core/entity-filter";
import { HistoryLoader } from "../core/history";
import type { StatusChip } from "../parts/status-chips";
import { temperatureGradient, type SliderOptions } from "../parts/slider";
import { press } from "../parts/press";
import { tileStyles } from "../parts/tiles";
import { chartRange, chartStyles, renderChart, tok } from "../parts/chart";
import { graphHours } from "../parts/mini-graph";
import { RANGE_KINDS, guessKind, rangeLevel, rangeStyles, renderRangeBar, type RangeKind, type RangeSpec } from "../parts/range-bar";
import { stateText, tv } from "../tokens/tokens";
import { inHours, keepRange, type ConfirmHours } from "../parts/confirm";
import { modeEntityStyles, renderModeDot } from "../parts/mode-entity";
import { POOL_SCHEMA_TYPE, poolSchema, poolSchemaConfig } from "./vi-pool-schema";
import { serviceChips, serviceList, type ServiceConfig } from "../parts/service";
import { careOn, type CareConfig } from "../parts/care";
import type { PropertyValues } from "lit";

export const POOL_CARD_TYPE = "vi-pool-card";
export const POOL_CARD_EDITOR = "vi-pool-card-editor";

/** Měření vody na stupnici (pH, ORP, chlor…); rozsahy z druhu veličiny, jde je přepsat. */
export interface PoolSensor {
  entity: string;
  name?: string;
  kind?: RangeKind;
  icon?: string;
  min?: number;
  max?: number;
  ideal?: [number, number];
  warn?: [number, number];
  tap_action?: HaAction;
  hold_action?: HaAction;
}

export type PoolDeviceKind = "pump" | "heater" | "light" | "mode" | "other";

/** Zařízení bazénu (dlaždice): filtrace, ohřev, světlo, režim (input_boolean)… */
export interface PoolDevice {
  entity: string;
  name?: string;
  icon?: string;
  kind?: PoolDeviceKind;
  /** Druhá entita stavu (třeba ruční režim): ťuknutí ji přepne, dlaždice ukáže její text a tečku stavu zařízení. */
  mode_entity?: string;
  /** Texty druhé entity (zapnuto / vypnuto); výchozí Ruční / Automatika. */
  mode_on_text?: string;
  mode_off_text?: string;
  /** Dřívější název mode_entity (dál funguje). */
  manual?: string;
  /** Potvrzení ťuknutí (výchozí ano); text jde přepsat. */
  confirm?: boolean | { turn_on?: boolean | string; turn_off?: boolean | string };
  tap_action?: HaAction;
  hold_action?: HaAction;
  animation_rules?: AnimRule[];
  animation_rules_off?: boolean;
}

export interface PoolCardConfig extends ModeCardConfig {
  /** Schéma (návrh 36): none = karta Bazén (výchozí), pipes = potrubí jako Topení, image = fotka jako Energie. */
  schema?: "none" | "pipes" | "image";
  /** Teplota vody (velká hodnota a stupnice). */
  water_entity?: string;
  water_name?: string;
  /** Stupnice teploty vody: od, do a šířka ideální zóny kolem požadované teploty (± tolerance). */
  water_range?: { min?: number; max?: number; tolerance?: number };
  sensors?: PoolSensor[];
  devices?: PoolDevice[];
  /** Potvrzení v čase od–do: zapnutí zařízení se v tu dobu potvrdí vždy, s textem upozornění; volitelně štítek u běžícího čerpadla. */
  confirm_hours?: ConfirmHours & { text?: string; chip?: boolean };
  /** Dřívější noční klid (= confirm_hours s textem „noční klid“ a štítkem; dál funguje). */
  quiet_hours?: { from?: string; to?: string };
  /** Dřívější „běží N h v kuse“ u filtrace (dál funguje; nově štítek s for_hours). */
  long_run_hours?: number;
  /** Koment 533: dlaždice zařízení na celou šířku (výchozí) nebo podle obsahu, vystředěné. */
  devices_width?: "full" | "content";
  /** Koment 586: panel pod dlaždicemi zařízení (false = bez pozadí a obrysu, dlaždice leží přímo na kartě). */
  devices_panel?: boolean;
  /** Výkon ohřevu: sloupce v mini grafu pod teplotou vody. */
  heat_power_entity?: string;
  /** Barevná dráha posuvníku požadované teploty (výchozí ano). */
  target_gradient?: boolean;
  elements?: ModeCardConfig["elements"] & { water?: boolean; chem?: boolean; devices?: boolean };
}

/** Druh zařízení podle entity (čerpadlo, ohřev, světlo, režim). */
export function deviceKind(d: Pick<PoolDevice, "entity" | "kind" | "name">): PoolDeviceKind {
  if (d.kind) return d.kind;
  const s = `${d.entity} ${d.name ?? ""}`.toLowerCase();
  if (d.entity.startsWith("light.") || /svetl|světl|light|led/.test(s)) return "light";
  if (/filtr|pump|čerp|cerp|filter/.test(s)) return "pump";
  if (/ohrev|ohřev|vyhriv|vyhřív|spiral|spirál|heat|tc_|tepel/.test(s)) return "heater";
  if (d.entity.startsWith("input_boolean.")) return "mode";
  return "other";
}

const KIND_ICON: Record<PoolDeviceKind, string> = {
  pump: "mdi:pump",
  heater: "mdi:heating-coil",
  light: "mdi:lightbulb-outline",
  mode: "mdi:water-sync",
  other: "mdi:power-plug-outline",
};

/** Zařízení z konfigurace (bez prázdných a bez opakování). */
export function poolDevices(c: Pick<PoolCardConfig, "devices"> | undefined): PoolDevice[] {
  const out: PoolDevice[] = [];
  for (const x of Array.isArray(c?.devices) ? c!.devices : []) {
    const d = typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined;
    if (!d || !d.entity || out.some((o) => o.entity === d.entity)) continue;
    out.push(d);
  }
  return out;
}

export function poolSensors(c: Pick<PoolCardConfig, "sensors"> | undefined): PoolSensor[] {
  const out: PoolSensor[] = [];
  for (const x of Array.isArray(c?.sensors) ? c!.sensors : []) {
    const s = typeof x === "string" ? { entity: x } : x && typeof x === "object" && typeof x.entity === "string" ? x : undefined;
    if (s?.entity && !out.some((o) => o.entity === s.entity)) out.push(s);
  }
  return out;
}

/** Je čas v nočním klidu (od–do, i přes půlnoc)? Sdílené inHours (parts/confirm.ts). */
export function inQuietHours(q: PoolCardConfig["quiet_hours"], now = new Date()): boolean {
  return inHours(q, now);
}

/** Druhá entita stavu zařízení (mode_entity, dříve manual). */
export function modeEntity(d: PoolDevice): string | undefined {
  return d.mode_entity || d.manual || undefined;
}

/** Potvrzení v čase: nové confirm_hours, jinak dřívější quiet_hours (text noční klid, se štítkem). */
export function confirmHours(c: PoolCardConfig): (ConfirmHours & { text?: string; chip?: boolean; legacy?: boolean }) | undefined {
  if (c.confirm_hours?.from && c.confirm_hours?.to) return c.confirm_hours;
  if (c.quiet_hours?.from && c.quiet_hours?.to) return { ...c.quiet_hours, chip: true, legacy: true };
  return undefined;
}
/** Rozsah stupnice měření: druh veličiny, přepsaný vlastními mezemi. */
export function sensorSpec(s: PoolSensor, attrs: Record<string, unknown> | undefined): RangeSpec | undefined {
  const kind = s.kind ?? guessKind(s.entity, attrs);
  const base = kind ? RANGE_KINDS[kind] : undefined;
  const ideal = s.ideal ?? base?.ideal;
  if (!ideal) return undefined;
  const min = s.min ?? base?.min ?? ideal[0] - (ideal[1] - ideal[0]);
  const max = s.max ?? base?.max ?? ideal[1] + (ideal[1] - ideal[0]);
  return { ...(base ?? {}), min, max, ideal, warn: s.warn ?? base?.warn };
}

const ON = ["on", "open", "heat", "heating", "auto", "cool"];

type SchemaEl = HTMLElement & { hass?: HomeAssistant; setConfig(c: unknown): void; getGridOptions?(): unknown; getCardSize?(): number };

export class ViPoolCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(POOL_CARD_EDITOR);
  }

  /** Nová karta: teplota vody, měření a zařízení podle názvů entit (pool / bazén). */
  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const st = hass?.states ?? {};
    const ids = Object.keys(st);
    const pool = (id: string) => /pool|bazen|bazén/.test(`${id} ${String(st[id]?.attributes?.friendly_name ?? "")}`.toLowerCase());
    const water = ids.find((id) => id.startsWith("sensor.") && pool(id) && st[id]?.attributes?.device_class === "temperature");
    const sensors = ids.filter((id) => id.startsWith("sensor.") && pool(id) && ["ph", "orp", "chlorine"].includes(String(guessKind(id, st[id]?.attributes))));
    const devices = ids.filter((id) => /^(switch|light)\./.test(id) && pool(id)).slice(0, 4);
    return { water_entity: water ?? "", ...(sensors.length ? { sensors } : {}), ...(devices.length ? { devices } : {}) };
  }

  private get pc(): PoolCardConfig {
    return (this.config ?? {}) as PoolCardConfig;
  }

  // ---------- schéma (návrh 36): karta Bazén vykreslí místo sebe schéma Topení / Energie ----------

  private schemaEl?: SchemaEl;
  private schemaCfg?: unknown;

  /** Schéma Potrubí nebo Obrázek; Zjednodušená podoba zůstává karta Bazén (bez fotky). */
  protected schemaOn(): boolean {
    return poolSchema(this.pc) !== "none" && this.pc.layout !== "compact";
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    // Schéma si samo hlídá své entity: nový hass mu jen předat.
    if (!this.repaintAsked && this.schemaOn() && this.schemaEl && changed.has("hass") && changed.size === 1) {
      this.schemaEl.hass = this.hass;
      return false;
    }
    return super.shouldUpdate(changed);
  }

  render() {
    if (!this.config || !this.schemaOn()) return super.render();
    try {
      if (!this.schemaEl) this.schemaEl = document.createElement(POOL_SCHEMA_TYPE) as SchemaEl;
      if (this.schemaCfg !== this.config) {
        this.schemaCfg = this.config;
        this.schemaEl.setConfig(poolSchemaConfig(this.pc));
      }
      this.schemaEl.hass = this.hass;
      return html`${this.schemaEl}`;
    } catch (err) {
      console.error("Vi:", err);
      return super.render();
    }
  }

  getGridOptions() {
    return (this.schemaOn() && this.schemaEl?.getGridOptions ? this.schemaEl.getGridOptions() : super.getGridOptions()) as ReturnType<ViModeCard["getGridOptions"]>;
  }

  private hist = new HistoryLoader(() => this.requestUpdate());

  protected watchedEntities() {
    const c = this.pc;
    const dev = poolDevices(c).flatMap((d) => [d.entity, modeEntity(d), ...(Array.isArray(d.animation_rules) ? d.animation_rules.map((r) => r?.entity) : [])]);
    return [...super.watchedEntities(), c.water_entity, c.heat_power_entity, ...poolSensors(c).map((s) => s.entity), ...dev, ...serviceList(c as ServiceConfig).map((x) => x.entity)];
  }

  /** Bez automatizace (hlavní entity) se karta řídí teplotou vody; vypínač pak není. */
  protected mainStatus(): EntityStatus {
    const c = this.pc;
    if (c.entity) return super.mainStatus();
    const w = c.water_entity || poolDevices(c)[0]?.entity || poolSensors(c)[0]?.entity;
    if (!w) return "none";
    const s = this.statusOf(w);
    return s === "off" ? "on" : s;
  }

  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "power_button" && !this.pc.entity) return false;
    return super.shown(key);
  }

  /** Výchozí název je vždy Bazén, i s hlavní entitou (koment 486). */
  protected cardTitle(): string {
    return this.pc.name || this.t("pool.title");
  }

  /** Ikona bazénu (vlastní ikona nebo ikona entity má přednost). */
  protected headerIcon(icon: string): string {
    const c = this.pc;
    if (c.icon || typeof this.stateOf(c.entity)?.attributes?.icon === "string") return icon;
    return "mdi:pool";
  }

  // ---------- Teplota vody ----------

  private waterValue(): number | undefined {
    const st = this.stateOf(this.pc.water_entity);
    const n = st ? Number(st.state) : NaN;
    return st && st.state !== "" && Number.isFinite(n) ? n : undefined;
  }

  private waterText(): string {
    const st = this.stateOf(this.pc.water_entity);
    if (!st || ["unavailable", "unknown"].includes(st.state)) return "—";
    return entityStateText(st, this.hass, 1);
  }

  /** Požadovaná teplota (posuvník; během tažení náhled). */
  private target(): number | undefined {
    const n = this.num(this.pc.slider_entity, "slider");
    const v = this.sliderPreview ?? n?.value;
    return typeof v === "number" && Number.isFinite(v) ? v : undefined;
  }

  private waterSpec(): RangeSpec {
    const c = this.pc;
    const base = RANGE_KINDS.temperature;
    const tol = Number.isFinite(c.water_range?.tolerance) ? Math.max(0.1, Number(c.water_range!.tolerance)) : 1;
    const t = this.target();
    const ideal: [number, number] = t !== undefined ? [t - tol, t + tol] : base.ideal;
    const lo = Number.isFinite(c.water_range?.min) ? Number(c.water_range!.min) : Math.min(base.min, ideal[0] - 2);
    const hi = Number.isFinite(c.water_range?.max) ? Number(c.water_range!.max) : Math.max(base.max, ideal[1] + 2);
    return { ...base, min: lo, max: hi, ideal, warn: [ideal[0] - 3 * tol, ideal[1] + 2 * tol] };
  }

  private renderWater(): TemplateResult | typeof nothing {
    const c = this.pc;
    if (!c.water_entity || c.elements?.water === false) return nothing;
    const t = this.target();
    const unit = String(this.stateOf(c.water_entity)?.attributes?.unit_of_measurement ?? "°C");
    const lang = this.hass?.locale?.language ?? this.hass?.language;
    const p = press(() => this.moreInfoOf(c.water_entity));
    return html`<div class="pl-water">
      ${renderRangeBar({
        name: c.water_name || this.t("pool.water"),
        value: this.waterValue(),
        text: this.waterText(),
        spec: this.waterSpec(),
        icon: "mdi:pool-thermometer",
        target: t,
        note: t !== undefined ? this.t("pool.target_note", { value: `${t.toLocaleString(lang)} ${unit}` }) : undefined,
        big: true,
        handlers: { down: p.down, move: p.move, up: p.up, click: p.click, keydown: p.keydown },
      })}
    </div>`;
  }

  // ---------- Měření vody ----------

  private renderChem(): TemplateResult | typeof nothing {
    const c = this.pc;
    const list = poolSensors(c);
    if (!list.length || c.elements?.chem === false) return nothing;
    const bars = list.map((s) => {
      const st = this.stateOf(s.entity);
      const spec = sensorSpec(s, st?.attributes);
      const n = st ? Number(st.state) : NaN;
      const known = !!st && st.state !== "" && Number.isFinite(n);
      const kind = s.kind ?? guessKind(s.entity, st?.attributes);
      const name = s.name || (kind ? this.t(`pool.kind_${kind}`) : entityName(st, s.entity));
      const text = !st || !known ? "—" : entityStateText(st, this.hass, spec?.decimals);
      const tap = s.tap_action ? () => this.runAction(s.tap_action!, s.entity, name) : () => this.moreInfoOf(s.entity);
      const hold = s.hold_action ? () => this.runAction(s.hold_action!, s.entity, name) : undefined;
      const p = press(tap, hold);
      const handlers = { down: p.down, move: p.move, up: p.up, click: p.click, keydown: p.keydown };
      if (!spec) return renderRangeBar({ name, value: undefined, text, spec: { min: 0, max: 1, ideal: [0, 1] }, icon: s.icon, handlers });
      return renderRangeBar({ name, value: known ? n : undefined, text, spec, icon: s.icon ?? spec.icon, handlers });
    });
    return html`<div class="pl-chem" role="list" aria-label=${this.t("pool.chem")}>${bars}</div>`;
  }

  // ---------- Zařízení ----------

  /** Bazén potvrzuje čas od–do sám u zařízení (hlavní vypínač beze změny). */
  protected confirmHoursCfg(): undefined {
    return undefined;
  }

  private quiet(): boolean {
    return inHours(confirmHours(this.pc));
  }

  /** Text upozornění v čase potvrzení. */
  private hoursText(): string {
    const h = confirmHours(this.pc);
    const vars = { from: h?.from ?? "", to: h?.to ?? "" };
    if (h?.text?.trim()) return h.text.replace(/\{(from|to)\}/g, (_, k: "from" | "to") => vars[k]);
    return this.t(h?.legacy ? "pool.confirm_night" : "pool.confirm_hours", vars);
  }

  private devName(d: PoolDevice): string {
    return d.name || entityName(this.stateOf(d.entity), d.entity);
  }

  private devOn(d: PoolDevice): boolean {
    return ON.includes(String(this.stateOf(d.entity)?.state));
  }

  private manualOn(d: PoolDevice): boolean {
    const m = modeEntity(d);
    return !!m && ON.includes(String(this.stateOf(m)?.state));
  }

  /** Stav dlaždice: text druhé entity (výchozí Ruční / Automatika), jinak Zapnuto / Vypnuto. */
  private devState(d: PoolDevice): string {
    const st = this.stateOf(d.entity);
    if (!st || st.state === "unavailable") return this.t("card.unavailable");
    if (modeEntity(d)) return this.manualOn(d) ? d.mode_on_text || this.t("pool.manual") : d.mode_off_text || this.t("pool.auto");
    return this.t(this.devOn(d) ? "pool.on" : "pool.off");
  }

  private async devTap(d: PoolDevice): Promise<void> {
    const name = this.devName(d);
    if (d.tap_action) return this.runAction(d.tap_action, d.entity, name);
    const mode = modeEntity(d);
    const target = mode || d.entity;
    const turnOn = mode ? !this.manualOn(d) : !this.devOn(d);
    const conf = d.confirm;
    const own = conf && typeof conf === "object" ? conf[turnOn ? "turn_on" : "turn_off"] : undefined;
    // V čase potvrzení se zapnutí potvrdí vždy (i u zařízení bez potvrzení), s upozorněním.
    const hours = turnOn && this.quiet();
    const ask = hours || (conf === false ? false : own === undefined ? true : own !== false);
    if (ask) {
      const legacy = !!d.manual && !d.mode_entity;
      const what = mode
        ? legacy || !(d.mode_on_text || d.mode_off_text)
          ? this.t(turnOn ? "pool.confirm_manual_on" : "pool.confirm_manual_off", { name })
          : this.t("pool.confirm_mode", { name, state: (turnOn ? d.mode_on_text : d.mode_off_text) || this.t(turnOn ? "pool.manual" : "pool.auto") })
        : this.t(turnOn ? "pool.confirm_on" : "pool.confirm_off", { name });
      let text = typeof own === "string" && own.trim() ? own.replace(/\{name\}/g, name) : what;
      if (hours) text = `${this.hoursText()} ${text}`;
      if (!(await this.confirm.ask(text))) return;
    }
    const dom = target.split(".")[0];
    await this.callService(["input_boolean", "switch", "light", "fan", "automation"].includes(dom) ? dom : "homeassistant", turnOn ? "turn_on" : "turn_off", { entity_id: target });
  }

  private renderDevice(d: PoolDevice, i: number): TemplateResult {
    const st = this.stateOf(d.entity);
    const unavailable = !st || st.state === "unavailable";
    const on = this.devOn(d);
    const manual = this.manualOn(d);
    const kind = deviceKind(d);
    const name = this.devName(d);
    const icon = d.icon || (typeof st?.attributes?.icon === "string" ? (st.attributes.icon as string) : KIND_ICON[kind]);
    const ra = d.animation_rules_off ? undefined : ruleStyle(pickRule(d.animation_rules, this.hass, d.entity));
    const hold = d.hold_action ? () => this.runAction(d.hold_action!, d.entity, name) : () => this.moreInfoOf(d.entity);
    const p = press(() => void this.devTap(d), hold);
    const stateWord = this.devState(d);
    // Barva stavu: ohřev teplou, režim upozorněním, ostatní stavem zapnuto.
    const color = kind === "heater" ? "var(--vi-color-heat, #ff7a45)" : kind === "mode" ? "var(--vi-status-warn, #ffb43a)" : "var(--vi-status-on, #4fd18b)";
    // Koment 550: zapnuté zařízení = bílá dlaždice (sdílený vzhled vybrané dlaždice, jako Scény a předvolby).
    // Komenty 552–555: jen u zařízení bez režimu Automatika / Ruční (tam stav ukazuje tečka).
    const cls = `stile pl-dev k-${kind} ${on ? (modeEntity(d) ? "on" : "on sel") : ""} ${manual ? "man" : ""} ${unavailable ? "unavailable" : ""} ${ra?.cls ?? ""}`;
    return html`<button
      type="button"
      role="listitem"
      data-d=${i}
      class=${cls}
      style=${`--_state:${color};${ra?.style ?? ""}`}
      aria-label=${`${name}: ${stateWord}${modeEntity(d) ? `, ${this.t(on ? "pool.on" : "pool.off")}` : ""}`}
      aria-pressed=${(modeEntity(d) ? manual : on) ? "true" : "false"}
      ?disabled=${unavailable}
      @pointerdown=${p.down}
      @pointermove=${p.move}
      @pointerup=${p.up}
      @pointercancel=${p.up}
      @click=${p.click}
      @contextmenu=${p.contextmenu}
      @keydown=${p.keydown}
    >
      <vi-icon class="sic pl-ic" .icon=${icon} .on=${on}></vi-icon>
      <span class="sn">${name}</span>
      <span class="ss pl-ss"><span class="pl-sw">${stateWord}</span>${modeEntity(d) ? renderModeDot(on) : nothing}</span>
    </button>`;
  }

  private renderDevices(): TemplateResult | typeof nothing {
    const c = this.pc;
    const list = poolDevices(c);
    if (!list.length || c.elements?.devices === false) return nothing;
    return html`<div class="sgrid g-tiles nohead pl-devs ${c.devices_width === "content" ? "fit" : ""} ${c.devices_panel === false ? "bare" : ""}" role="list" aria-label=${this.t("pool.devices")}>${list.map((d, i) => this.renderDevice(d, i))}</div>`;
  }

  // ---------- Štítky a stav ----------

  private pump(): PoolDevice | undefined {
    return poolDevices(this.pc).find((d) => deviceKind(d) === "pump");
  }

  /** Mimo doporučený rozsah (měření), filtrace v nočním klidu, filtrace běží dlouho. */
  /** Spotřební díly (návrh 40, bod 9). */
  protected wearOn(): boolean {
    return true;
  }

  protected extraChips(): StatusChip[] {
    const c = this.pc;
    const out = [...super.extraChips(), ...serviceChips(this.hass, c as ServiceConfig, (k, v) => this.t(k, v))];
    for (const s of poolSensors(c)) {
      const st = this.stateOf(s.entity);
      const spec = sensorSpec(s, st?.attributes);
      const n = st ? Number(st.state) : NaN;
      if (!spec || !st || st.state === "" || !Number.isFinite(n) || rangeLevel(n, spec) !== "crit") continue;
      const kind = s.kind ?? guessKind(s.entity, st.attributes);
      const name = s.name || (kind ? this.t(`pool.kind_${kind}`) : entityName(st, s.entity));
      out.push({ kind: "custom", entity: s.entity, name: this.t(n < spec.ideal[0] ? "pool.chip_low" : "pool.chip_high", { name }), icon: "mdi:alert-outline", color: "var(--vi-status-crit, #ff6b6b)", show: "always" });
    }
    const pump = this.pump();
    if (pump && this.devOn(pump)) {
      const h = confirmHours(c);
      if (h?.chip && this.quiet())
        out.push({ kind: "custom", entity: pump.entity, name: keepRange(this.t(h.legacy ? "pool.chip_night" : "pool.chip_hours", { name: this.devName(pump), from: h.from ?? "", to: h.to ?? "" })), icon: h.legacy ? "mdi:weather-night" : "mdi:clock-alert-outline", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
      const hrs = Number(c.long_run_hours);
      const since = Date.parse(this.stateOf(pump.entity)?.last_changed ?? "");
      if (hrs > 0 && Number.isFinite(since) && Date.now() - since >= hrs * 3600e3)
        out.push({ kind: "custom", entity: pump.entity, name: this.t("pool.chip_long", { name: this.devName(pump), hours: String(Math.floor((Date.now() - since) / 3600e3)) }), icon: "mdi:timer-alert-outline", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    }
    return out;
  }

  /** Stav v záhlaví: teplota vody · filtrace (Ruční / běží / stojí). */
  protected stateText(s: EntityStatus): string {
    const c = this.pc;
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const parts: string[] = [];
    if (c.water_entity && (c.elements?.water === false || c.layout === "compact" || c.layout === "minimal")) parts.push(this.waterText());
    const pump = this.pump();
    if (pump)
      parts.push(
        this.manualOn(pump) && pump.mode_on_text
          ? `${this.devName(pump)}: ${pump.mode_on_text.toLocaleLowerCase()}`
          : this.t(this.manualOn(pump) ? "pool.pump_manual" : this.devOn(pump) ? "pool.pump_on" : "pool.pump_off", { name: this.devName(pump) }),
      );
    if (c.entity && !this.stateOf(c.entity)) parts.push(this.t("card.unavailable"));
    else if (c.entity && this.stateOf(c.entity)?.state !== "on") parts.push(this.t("pool.main_off", { name: entityName(this.stateOf(c.entity), c.entity) }));
    const text = parts.join(" · ") || (c.entity ? super.stateText(s) : "");
    return c.state_text ? c.state_text.replace(/\{state\}/g, text) : text;
  }

  // ---------- Posuvník, graf, části ----------

  /** Požadovaná teplota: barevná dráha studená → teplá → horká (posuvník: modrá / oranžová / červená). */
  protected sliderExtra(): Partial<SliderOptions> {
    if (this.pc.target_gradient === false) return super.sliderExtra();
    return { ...super.sliderExtra(), gradient: temperatureGradient() };
  }

  protected sliderNameDefault(): string {
    return this.t("pool.target");
  }

  /** Předvolby požadované teploty jen z konfigurace (žádné výchozí). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected defaultPresets(_n: Num | undefined): ActionItem[] {
    return [];
  }

  protected miniGraphSource(): string | undefined {
    return this.pc.water_entity;
  }

  protected miniGraphOn(): boolean {
    const c = this.pc;
    return !!c.water_entity && c.mini_graph?.show === true && c.layout !== "compact" && c.layout !== "minimal";
  }

  /** Mini graf: teplota vody (čára), s výkonem ohřevu jako sloupce na pravé ose. */
  protected renderMiniGraph(): TemplateResult | typeof nothing {
    const c = this.pc;
    if (!this.miniGraphOn()) return nothing;
    if (!c.heat_power_entity) return super.renderMiniGraph();
    const hours = graphHours(c.mini_graph?.hours, [1, 6, 24]);
    const w = c.water_entity!;
    const pw = c.heat_power_entity;
    this.hist.update(this.hass, [{ id: w }, { id: pw }], hours);
    const to = Date.now();
    const from = to - hours * 3600e3;
    const temp = { points: this.hist.points(this.hass, w, hours), kind: "line" as const, color: tok("color-accent-1") };
    const power = { points: this.hist.points(this.hass, pw, hours), kind: "bars" as const, axis: 1 as const, color: `color-mix(in srgb, ${tok("color-heat")} 55%, transparent)` };
    const name = entityName(this.stateOf(pw), pw);
    return html`<div class="pl-graph" part="graph">
      ${renderChart({ id: "plg", series: [power, temp], from, to, ranges: [chartRange([temp], {}), chartRange([power], { fromZero: true })], label: `${this.t("pool.water")}, ${name}` })}
      <div class="pl-legend">
        <span><i style=${`background:${tok("color-accent-1")}`}></i>${c.water_name || this.t("pool.water")} ${this.waterText()}</span>
        <span><i style=${`background:${tok("color-heat")}`}></i>${name} ${entityStateText(this.stateOf(pw), this.hass)}</span>
      </div>
    </div>`;
  }

  protected sectionDefaults(): CardSection[] {
    return ["water", "values", "chem", "slider", "presets", "devices", "graph"];
  }

  protected extraPart(p: CardSection): unknown {
    if (this.pc.layout === "minimal") return super.extraPart(p);
    // Zjednodušená: jen záhlaví (teplota vody a filtrace ve stavu) a posuvník, bez velkých částí.
    if (this.pc.layout === "compact" && ["water", "chem", "devices", "values"].includes(p)) return nothing;
    if (p === "water") return this.renderWater();
    if (p === "chem") return this.renderChem();
    if (p === "devices") return this.renderDevices();
    // Spotřeba a servisní kniha (návrh 45) na konci karty, spolu se spotřebními díly.
    if (p === "wear" && this.pc.layout !== "compact" && careOn(this.pc as CareConfig)) {
      const wear = super.extraPart(p);
      return html`${wear}<vi-care .hass=${this.hass} .config=${this.pc} .owner=${this.pc.water_entity || this.pc.entity || "pool"}></vi-care>`;
    }
    return super.extraPart(p);
  }

  getCardSize(): number {
    if (this.schemaOn() && this.schemaEl?.getCardSize) return this.schemaEl.getCardSize();
    const c = this.pc;
    if (c.layout === "compact" || c.layout === "minimal") return 1;
    return 2 + (c.water_entity ? 1 : 0) + Math.ceil(poolSensors(c).length / 2) + (poolDevices(c).length ? 2 : 0) + (c.mini_graph?.show ? 2 : 0);
  }

  static styles = [
    ...ViModeCard.styles,
    rangeStyles,
    modeEntityStyles,
    chartStyles,
    css`
      ${tileStyles}
      /* Mezera nad každou částí jako u ostatních panelů karty (komenty 439–441). */
      .pl-water,
      .pl-chem {
        margin-top: ${tv("space-gap")};
        padding: ${tv("space-panel")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
      }
      /* Měření: dva sloupce od 380 px, jeden na úzké kartě. */
      .pl-chem {
        display: grid;
        grid-template-columns: 1fr;
        gap: ${tv("space-panel")} calc(${tv("space-panel")} * 1.5);
      }
      @container (min-width: 380px) {
        .pl-chem {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      /* Ruční režim: stav v barvě upozornění, jemně dýchá (jako „Manuál“); omezený pohyb bez dýchání. */
      .pl-dev.man .pl-ss {
        color: ${stateText("status-warn")};
        font-weight: ${tv("font-weight-title")};
        animation: pl-breathe 2s ease-in-out infinite;
      }
      .pl-ss {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
      }
      .pl-sw {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      @keyframes pl-breathe {
        50% {
          opacity: 0.7;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .pl-dev.man .pl-ss {
          animation: none !important;
        }
      }
      .pl-devs.sgrid {
        margin-top: ${tv("space-gap")};
      }
      /* Koment 533: ikona nahoře, název uprostřed, stav dole – tečky a stavy v řádku dlaždic v jedné linii. */
      .pl-dev {
        grid-template-rows: auto minmax(0, 1fr) auto;
        align-content: stretch;
      }
      .pl-dev > .sn {
        align-self: center;
      }
      .pl-sw {
        white-space: nowrap;
      }
      /* Koment 545: Celá šířka – dlaždice se roztáhnou přes celý řádek (auto-fit, bez prázdných sloupců). */
      .pl-devs.g-tiles:not(.fit) {
        grid-template-columns: repeat(auto-fit, minmax(76px, 1fr));
      }
      @container (max-width: 299px) {
        .pl-devs.g-tiles:not(.fit) {
          grid-template-columns: repeat(auto-fit, minmax(64px, 1fr));
        }
      }
      @container (min-width: 560px) {
        .pl-devs.g-tiles:not(.fit) {
          grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
        }
      }
      /* Koment 586: bez panelu – dlaždice bez pozadí a obrysu, zarovnané s obsahem karty. */
      .pl-devs.bare {
        padding: 0;
        background: transparent;
        border-color: transparent;
      }
      .pl-devs.fit {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
      }
      .pl-devs.fit > .stile {
        flex: 0 1 auto;
        min-width: 76px;
        max-width: 100%;
      }
      .pl-graph {
        margin-top: ${tv("space-gap")};
        display: grid;
        gap: ${tv("space-status-top")};
      }
      .pl-graph .chart {
        height: ${tv("graph-height")};
      }
      .pl-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 2px ${tv("space-panel")};
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .pl-legend span {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
      }
      .pl-legend i {
        width: 10px;
        height: 3px;
        border-radius: 2px;
      }
    `,
  ];
}
