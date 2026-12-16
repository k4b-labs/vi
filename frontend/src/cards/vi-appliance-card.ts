// Karta Spotřebič (vi-appliance-card, „Vi final“ fáze 2.3, průzkum docs/vyzkum/spotrebic.md): pračka, sušička, myčka.
// Stav programu, program, zbývá a hotovo v, průběh, dveře; bez integrace stav podle příkonu zásuvky.
// Čidla téhož zařízení se najdou sama (jako Ventilátor a Rekuperace), proužek průběhu z Robota, odpočet z karty Entity,
// tlačítka zařízení (start, pauza, stop) jako předvolby (jako Robot). Zjednodušená: záhlaví a proužek.
import { css, html, nothing, type PropertyValues } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HassEntity, HomeAssistant } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import { stateText as entityStateText, type ActionItem, type ResolvedItem } from "../core/entity-actions";
import type { ValueItem } from "../core/value-items";
import { deviceSiblings, renderProgressBar } from "../parts/device-info";
import type { StatusChip } from "../parts/status-chips";
import { tv } from "../tokens/tokens";

export const APPLIANCE_CARD_TYPE = "vi-appliance-card";
export const APPLIANCE_CARD_EDITOR = "vi-appliance-card-editor";
export type ApplianceKind = "washer" | "dryer" | "dishwasher" | "other";

export interface ApplianceCardConfig extends ModeCardConfig {
  /** Druh spotřebiče (ikona a texty); bez volby podle názvu entity. */
  kind?: ApplianceKind;
  /** Najít čidla u téhož zařízení (výchozí ano). */
  auto_find?: boolean;
  status_entity?: string;
  program_entity?: string;
  /** Zbývající čas (minuty, „H:MM:SS“) nebo čas konce (timestamp). */
  remaining_entity?: string;
  progress_entity?: string;
  door_entity?: string;
  power_entity?: string;
  /** Příkon, nad kterým spotřebič běží (W, výchozí 5). */
  power_threshold?: number;
  /** Tlačítka zařízení (start, pauza, stop) jako předvolby (výchozí ano). */
  device_buttons?: boolean;
}

export interface ApplianceFound {
  status?: string;
  program?: string;
  remaining?: string;
  progress?: string;
  door?: string;
  power?: string;
  buttons: string[];
}

const RE = {
  status: /operation_state|operating_state|machine_state|job_state|run_state|status|phase|stav|cycle_state|current_course_state/i,
  program: /program|course|cycle(?!_state)/i,
  remaining: /remaining|time_left|left_time|finish|end_time|completion|zbyv|zbýv|konec|remain/i,
  progress: /progress|prubeh|průběh/i,
  door: /door|dvere|dveře|lid/i,
  button: /start|pause|resume|stop|cancel/i,
};

/** Druh spotřebiče podle názvu entity a zařízení. */
export function applianceKind(text: string): ApplianceKind {
  if (/dish|myčk|mycka|myck|geschirr|spül/i.test(text)) return "dishwasher";
  if (/dryer|sušič|susic|trockner/i.test(text)) return "dryer";
  if (/wash|prač|prack|wasch|laundry/i.test(text)) return "washer";
  return "other";
}

/** Čidla téhož zařízení: stav, program, zbývá, průběh, dveře, příkon, tlačítka. */
export function applianceFind(hass: HomeAssistant | undefined, entity: string | undefined): ApplianceFound {
  const out: ApplianceFound = { buttons: [] };
  for (const id of deviceSiblings(hass, entity)) {
    const st = hass?.states?.[id];
    if (!st) continue;
    const dom = id.split(".")[0];
    const dc = String(st.attributes?.device_class ?? "");
    const text = `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)}`;
    if (dom === "button") {
      if (RE.button.test(text)) out.buttons.push(id);
    } else if (dom === "binary_sensor") {
      if (dc === "door" || RE.door.test(text)) out.door ??= id;
    } else if (dom === "select") {
      if (RE.program.test(text)) out.program ??= id;
    } else if (dom === "sensor") {
      if (dc === "power") out.power ??= id;
      else if (RE.progress.test(text) && st.attributes?.unit_of_measurement === "%") out.progress ??= id;
      else if (dc === "timestamp" || dc === "duration" || RE.remaining.test(text)) out.remaining ??= id;
      else if (RE.program.test(text)) out.program ??= id;
      else if (dc === "enum" || RE.status.test(text)) out.status ??= id;
    }
  }
  return out;
}

/** Zbývající sekundy z čidla: čas konce (timestamp), délka v min / h / s, nebo „H:MM:SS“. */
export function remainingSec(st: HassEntity | undefined, now = Date.now()): number | undefined {
  if (!st || ["unknown", "unavailable", ""].includes(st.state)) return undefined;
  const dc = st.attributes?.device_class;
  const s = String(st.state);
  if (dc === "timestamp" || /^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const t = Date.parse(s);
    return Number.isFinite(t) ? Math.max(0, Math.round((t - now) / 1000)) : undefined;
  }
  const hms = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (hms) return hms[3] !== undefined ? Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]) : Number(hms[1]) * 3600 + Number(hms[2]) * 60;
  const n = Number(s);
  if (!Number.isFinite(n)) return undefined;
  const u = String(st.attributes?.unit_of_measurement ?? "min").toLowerCase();
  return Math.max(0, Math.round(u === "h" ? n * 3600 : u === "s" ? n : u === "d" ? n * 86400 : n * 60));
}

/** Klíč stavu programu (pro texty a „běží“); undefined = neznámý stav. */
export function phaseKey(state: string | undefined): string | undefined {
  const s = String(state ?? "").toLowerCase();
  if (!s) return undefined;
  if (/finish|complete|^end|done|hotovo|cycle_?end/.test(s)) return "done";
  if (/pause/.test(s)) return "paused";
  if (/delay|scheduled|wait/.test(s)) return "delayed";
  if (/rins/.test(s)) return "rinsing";
  if (/spin|ždím/.test(s)) return "spinning";
  if (/dry/.test(s)) return "drying";
  if (/wash|prewash|soak/.test(s)) return "washing";
  if (/error|fault|alarm|chyb/.test(s)) return "error";
  if (/^(off|none|unavailable)$/.test(s)) return "off";
  // Zápory a klid dřív než běh: Home Connect „OperationState.Inactive“, „not_running“.
  if (/ready|idle|inactive|standby|stop|power_?off|not_?run|^0$/.test(s)) return "ready";
  if (/run|active|in_?progress|cleaning|heat|main|cool/.test(s)) return "running";
  return undefined;
}

const RUNNING = new Set(["running", "washing", "rinsing", "spinning", "drying", "delayed"]);

export class ViApplianceCard extends ViModeCard {
  private tick?: number;

  static getConfigElement(): HTMLElement {
    return document.createElement(APPLIANCE_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => /^(sensor|select|switch)\./.test(id) && applianceKind(id) !== "other") ?? "" };
  }

  /** Tlačítka zařízení jsou krátká: ve výchozím stavu za sebou. */
  setConfig(config: ApplianceCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as ApplianceCardConfig;
    super.setConfig({ ...c, presets_layout: c.presets_layout ?? "inline" } as ApplianceCardConfig);
  }

  private get ac(): ApplianceCardConfig {
    return (this.config ?? {}) as ApplianceCardConfig;
  }

  protected found(): ApplianceFound {
    return this.ac.auto_find === false ? { buttons: [] } : applianceFind(this.hass, this.ac.entity);
  }

  protected pick(k: Exclude<keyof ApplianceFound, "buttons">): string | undefined {
    const c = this.ac;
    const own = { status: c.status_entity, program: c.program_entity, remaining: c.remaining_entity, progress: c.progress_entity, door: c.door_entity, power: c.power_entity }[k];
    return own || this.found()[k];
  }

  /** Čidlo stavu: vlastní, nalezené, jinak hlavní entita (když je to čidlo). */
  private statusId(): string | undefined {
    const e = this.ac.entity;
    return this.pick("status") || (e && /^(sensor|binary_sensor|select|input_select)\./.test(e) ? e : undefined);
  }

  kind(): ApplianceKind {
    const c = this.ac;
    if (c.kind) return c.kind;
    const st = this.stateOf(c.entity);
    const dev = c.entity ? this.hass?.devices?.[this.hass?.entities?.[c.entity]?.device_id ?? ""]?.name : "";
    return applianceKind(`${c.entity ?? ""} ${String(st?.attributes?.friendly_name ?? "")} ${dev ?? ""} ${c.name ?? ""}`);
  }

  phase(): string | undefined {
    const id = this.statusId();
    const st = this.stateOf(id);
    const p = phaseKey(st?.state);
    const pw = this.pick("power");
    const w = Number(this.stateOf(pw)?.state);
    // Bez čidla stavu (nebo s neznámým stavem) rozhodne příkon zásuvky.
    if ((!st || (p === undefined && id === this.ac.entity && !this.pick("status"))) && pw && Number.isFinite(w)) return w > (this.ac.power_threshold ?? 5) ? "running" : "ready";
    if (p === undefined && st && st.state !== "unknown" && st.state !== "" && id !== this.ac.entity) return "running";
    if (p === undefined && this.ac.entity && /^(switch|input_boolean)\./.test(this.ac.entity)) return this.stateOf(this.ac.entity)?.state === "on" ? "running" : "off";
    return p;
  }

  running(): boolean {
    return RUNNING.has(this.phase() ?? "");
  }

  protected left(): number | undefined {
    if (!this.running()) return undefined;
    return remainingSec(this.stateOf(this.pick("remaining")));
  }

  protected mainStatus(): EntityStatus {
    const s = super.mainStatus();
    if (s === "unavailable" || s === "missing" || s === "none") return s;
    return this.running() ? "on" : "off";
  }

  getCardSize(): number {
    return this.ac.layout === "compact" || this.ac.layout === "minimal" ? 1 : 3;
  }

  getGridOptions() {
    const c = this.ac;
    const name = this.cardTitle();
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(160, textPx(name, 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: autoColumns(52 + textPx(name, 18) + 200, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected watchedEntities() {
    const c = this.ac;
    const f = this.found();
    return [...super.watchedEntities(), f.status, f.program, f.remaining, f.progress, f.door, f.power, ...f.buttons, c.status_entity, c.program_entity, c.remaining_entity, c.progress_entity, c.door_entity, c.power_entity];
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.tick) clearInterval(this.tick);
    this.tick = undefined;
  }

  /** Odpočet každou minutu (čas konce se mění sám, čidlo „zbývá“ se aktualizuje jen občas). */
  protected updated(ch: PropertyValues): void {
    super.updated(ch);
    const run = this.left() !== undefined;
    if (run && !this.tick) this.tick = window.setInterval(() => this.requestUpdate(), 30000);
    if (!run && this.tick) {
      clearInterval(this.tick);
      this.tick = undefined;
    }
  }

  /** Vypínač jen u spotřebiče v zásuvce (switch / input_boolean). */
  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "power_button" && !/^(switch|input_boolean)\./.test(this.ac.entity ?? "")) return false;
    return super.shown(key);
  }

  protected headerIcon(icon: string): string {
    const c = this.ac;
    if (c.icon || typeof this.stateOf(c.entity)?.attributes?.icon === "string") return icon;
    return { washer: "mdi:washing-machine", dryer: "mdi:tumble-dryer", dishwasher: "mdi:dishwasher", other: "mdi:power-plug" }[this.kind()];
  }

  protected tileAnim(main: ResolvedItem | undefined): ResolvedItem["animation"] | undefined {
    return main ? main.animation : "pulse";
  }

  protected sectionDefaults(): CardSection[] {
    return ["progress", "values", "presets"];
  }

  protected phaseText(): string {
    const p = this.phase();
    const k = p ? `appliance.ph_${p === "running" ? `running_${this.kind()}` : p}` : "";
    if (k) {
      const v = this.t(k);
      if (v !== k) return v;
    }
    const st = this.stateOf(this.statusId());
    return st ? entityStateText(st, this.hass) : this.t("card.off");
  }

  protected programText(): string {
    const st = this.stateOf(this.pick("program"));
    if (!st || ["unknown", "unavailable", "none", ""].includes(st.state)) return "";
    return entityStateText(st, this.hass).replace(/_/g, " ");
  }

  protected finishAt(left: number): string {
    const d = new Date(Date.now() + left * 1000);
    return d.toLocaleTimeString(this.hass?.locale?.language ?? this.hass?.language, { hour: "2-digit", minute: "2-digit" });
  }

  private leftText(left: number): string {
    const m = Math.ceil(left / 60);
    return m >= 60 ? this.t("appliance.hm", { h: String(Math.floor(m / 60)), m: String(m % 60) }) : this.t("appliance.min", { n: String(m) });
  }

  protected extraPart(p: CardSection): unknown {
    if (p !== "progress") return super.extraPart(p);
    const c = this.ac;
    if ((c.elements as Record<string, boolean> | undefined)?.progress === false || c.layout === "minimal") return nothing;
    if (!this.running()) return nothing;
    const left = this.left();
    const pid = this.pick("progress");
    const pct = Number(this.stateOf(pid)?.state);
    const has = pid && Number.isFinite(pct);
    if (left === undefined && !has) return nothing;
    const big = left !== undefined ? this.leftText(left) : `${Math.round(pct)} %`;
    const sub = left !== undefined ? this.t("appliance.finish_at", { t: this.finishAt(left) }) : "";
    return html`<div class="ap" part="countdown">
      ${c.layout === "compact" ? nothing : html`<div class="ap-row"><span class="ap-left">${big}</span>${sub ? html`<span class="ap-sub">${sub}</span>` : nothing}</div>`}
      ${has ? renderProgressBar({ label: this.t("appliance.progress"), text: `${Math.round(pct)} %`, pct, bare: true }) : nothing}
    </div>`;
  }

  /** Další hodnoty: příkon, když běží (a není to hlavní entita). */
  protected rowValues(): ValueItem[] {
    const own = super.rowValues();
    const pw = this.pick("power");
    if (!pw || pw === this.ac.entity || !this.running() || own.some((v) => v.entity === pw)) return own;
    return [{ entity: pw, name: this.t("appliance.power"), icon: "mdi:flash" }, ...own];
  }

  /** Tlačítka zařízení (start, pauza, pokračovat, stop). */
  protected defaultPresets(): ActionItem[] {
    if (this.ac.device_buttons === false) return [];
    return this.found().buttons.slice(0, 4).map((id) => {
      const k = /pause/i.test(id) ? "pause" : /resume/i.test(id) ? "resume" : /stop|cancel/i.test(id) ? "stop" : "start";
      const icon = { pause: "mdi:pause", resume: "mdi:play", stop: "mdi:stop", start: "mdi:play" }[k];
      return { entity: id, action: "press", name: this.t(`appliance.btn_${k}`), icon } as ActionItem;
    });
  }

  protected minimalValue(): string | undefined {
    const left = this.left();
    return left !== undefined ? this.leftText(left) : this.running() ? this.phaseText() : undefined;
  }

  protected minimalOffText(): string {
    return this.phase() === "done" ? this.t("appliance.ph_done") : this.t("card.off_short");
  }

  /** Stav: „Pere · Bavlna 40 · zbývá 42 min“, „Hotovo“, „Připraveno“. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const left = this.left();
    const parts = [this.phaseText(), this.programText(), left !== undefined && this.ac.layout === "minimal" ? "" : left !== undefined ? this.t("appliance.left", { t: this.leftText(left) }) : ""];
    const text = parts.filter(Boolean).join(" · ");
    const own = this.ac.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  /** Štítky: Hotovo (vyndat), Dveře otevřené, Chyba. */
  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const e = this.ac.entity ?? "";
    const ph = this.phase();
    if (ph === "done") out.push({ kind: "custom", entity: this.statusId() ?? e, name: this.t(`appliance.done_${this.kind()}`), icon: "mdi:check-circle", color: "var(--vi-status-ok, #3fcf7a)", show: "always" });
    if (ph === "error") out.push({ kind: "custom", entity: this.statusId() ?? e, name: this.t("appliance.ph_error"), icon: "mdi:alert-circle", color: "var(--vi-status-crit, #ff6b6b)", show: "always" });
    const door = this.pick("door");
    if (door && this.stateOf(door)?.state === "on") out.push({ kind: "custom", entity: door, name: this.t("appliance.door_open"), icon: "mdi:door-open", color: "var(--vi-status-warn, #ffb43a)", show: "always" });
    return out;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
      .ap {
        display: grid;
        gap: ${tv("space-gap")};
      }
      .ap-row {
        display: flex;
        align-items: baseline;
        gap: ${tv("space-gap")};
        flex-wrap: wrap;
      }
      .ap-left {
        font-size: calc(${tv("font-size-value")} * 1.3);
        font-weight: ${tv("font-weight-number")};
        font-variant-numeric: tabular-nums;
        line-height: 1.1;
        color: ${tv("color-text")};
      }
      .ap-sub {
        font-size: ${tv("font-size-status")};
        color: ${tv("color-text-muted")};
      }
    `,
  ];
}
