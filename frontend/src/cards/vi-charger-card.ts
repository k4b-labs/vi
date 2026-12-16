// Karta Nabíječka (vi-charger-card, „Vi final“ fáze 2.6, průzkum docs/vyzkum/nabijecka.md): domácí nabíječka auta.
// Stav (odpojeno, připojeno, nabíjí, chyba), výkon a energie relace, start / stop (vypínač), proud posuvníkem,
// režimy jako předvolby, baterie auta s limitem nabití (proužek z karty Auto). Čidla zařízení se najdou sama
// (jako Ventilátor a Rekuperace). Zjednodušená: záhlaví a proud; minimalistická: název a výkon.
import { css, html, nothing } from "lit";
import { ViModeCard, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, textPx, withWidth, type EntityStatus } from "../core/card-base";
import { stateText as entityStateText, type ActionItem, type ResolvedItem } from "../core/entity-actions";
import type { ValueItem } from "../core/value-items";
import { deviceSiblings, renderProgressBar } from "../parts/device-info";
import { confirmText } from "../parts/confirm";
import type { StatusChip } from "../parts/status-chips";

export const CHARGER_CARD_TYPE = "vi-charger-card";
export const CHARGER_CARD_EDITOR = "vi-charger-card-editor";

export interface ChargerCardConfig extends ModeCardConfig {
  auto_find?: boolean;
  status_entity?: string;
  /** Spínač nabíjení (start / stop), když hlavní entita není spínač. */
  switch_entity?: string;
  power_entity?: string;
  /** Energie nabitá v této relaci. */
  energy_entity?: string;
  /** Proud nabíjení (number v A). */
  current_entity?: string;
  /** Režim nabíjení (select). */
  mode_entity?: string;
  /** Baterie auta v % a limit nabití (sensor / number v %). */
  car_battery_entity?: string;
  car_limit_entity?: string;
}

export interface ChargerFound {
  status?: string;
  switch?: string;
  power?: string;
  energy?: string;
  current?: string;
  mode?: string;
}

const RE = {
  switch: /charg|nabij|nabíj|start|enable|aktiv/i,
  current: /current|amp|proud|max_charging/i,
  mode: /mode|rezim|režim/i,
  status: /status|state|stav|charger|charging|plug/i,
  session: /session|added|charged|relace|last/i,
};

/** Čidla nabíječky téhož zařízení. */
export function chargerFind(hass: HomeAssistant | undefined, entity: string | undefined): ChargerFound {
  const out: ChargerFound = {};
  let total: string | undefined;
  for (const id of deviceSiblings(hass, entity)) {
    const st = hass?.states?.[id];
    if (!st) continue;
    const dom = id.split(".")[0];
    const dc = String(st.attributes?.device_class ?? "");
    const text = `${hass?.entities?.[id]?.translation_key ?? ""} ${id.slice(id.indexOf(".") + 1)}`;
    if (dom === "switch" && RE.switch.test(text)) out.switch ??= id;
    else if (dom === "number" && (st.attributes?.unit_of_measurement === "A" || RE.current.test(text))) out.current ??= id;
    else if (dom === "select" && RE.mode.test(text)) out.mode ??= id;
    else if (dom === "sensor") {
      if (dc === "power") out.power ??= id;
      else if (dc === "energy") {
        if (RE.session.test(text)) out.energy ??= id;
        else total ??= id;
      } else if (dc === "enum" || (RE.status.test(text) && !dc && isNaN(Number(st.state)))) out.status ??= id;
    }
  }
  out.energy ??= total;
  return out;
}

/** Stav nabíječky ze stavu čidla (různé značky) nebo z výkonu. */
export function chargerPhase(state: string | undefined, powerW?: number): "charging" | "connected" | "disconnected" | "error" | undefined {
  const s = String(state ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (/error|fault|chyb/.test(s)) return "error";
  // „unavailable“ obsahuje „available“: o kabelu nic neříká, rozhodne příkon.
  if (s === "unavailable" || s === "unknown") return powerW !== undefined && Number.isFinite(powerW) && powerW > 50 ? "charging" : undefined;
  if (s === "ready_to_charge") return "disconnected";
  if (/not_?charging|suspend|wait|pause|paused|ready|complete|finished|connected|plugged|occupied|scheduled|preparing/.test(s) && !/disconnect|unplug/.test(s)) return "connected";
  if (/charging|nabij|nabíj/.test(s) || s === "on") return "charging";
  if (/disconnect|unplug|available|idle|free|off|odpoj/.test(s)) return "disconnected";
  if (powerW !== undefined && Number.isFinite(powerW)) return powerW > 50 ? "charging" : undefined;
  return undefined;
}

export class ViChargerCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(CHARGER_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    return { entity: ids.find((id) => /^(switch|sensor)\..*(wallbox|charger|nabijec|evse|easee|go_e|goe)/i.test(id)) ?? "" };
  }

  setConfig(config: ChargerCardConfig): void {
    const c = (config && typeof config === "object" ? config : {}) as ChargerCardConfig;
    // Proud nabíjení je posuvník (vlastní, jinak nalezený – dopočítá se po prvním hass v cfgFor).
    super.setConfig({ ...c, slider_entity: c.current_entity ?? c.slider_entity, presets_layout: c.presets_layout ?? "inline" } as ChargerCardConfig);
  }

  private get cc(): ChargerCardConfig {
    return (this.config ?? {}) as ChargerCardConfig;
  }

  private found(): ChargerFound {
    return this.cc.auto_find === false ? {} : chargerFind(this.hass, this.cc.entity);
  }

  private pick(k: keyof ChargerFound): string | undefined {
    const c = this.cc;
    const own = { status: c.status_entity, switch: c.switch_entity, power: c.power_entity, energy: c.energy_entity, current: c.current_entity, mode: c.mode_entity }[k];
    return own || this.found()[k];
  }

  /** Nalezený proud jako posuvník (setConfig ho ještě nezná). */
  protected willUpdate(ch: Map<PropertyKey, unknown>): void {
    const cur = this.pick("current");
    if (cur && this.config && this.config.slider_entity !== cur && !this.cc.slider_entity) this.config = { ...this.config, slider_entity: cur };
    super.willUpdate?.(ch as never);
  }

  private switchId(): string | undefined {
    const e = this.cc.entity;
    return e && /^(switch|input_boolean)\./.test(e) ? e : this.pick("switch");
  }

  private powerW(): number | undefined {
    const st = this.stateOf(this.pick("power"));
    const n = Number(st?.state);
    if (!Number.isFinite(n)) return undefined;
    return String(st?.attributes?.unit_of_measurement ?? "W").toLowerCase() === "kw" ? n * 1000 : n;
  }

  phase(): ReturnType<typeof chargerPhase> {
    const sid = this.pick("status") || (this.cc.entity?.startsWith("sensor.") ? this.cc.entity : undefined);
    const p = chargerPhase(this.stateOf(sid)?.state, this.powerW());
    if (p) return p;
    const sw = this.switchId();
    return sw ? (this.stateOf(sw)?.state === "on" ? "charging" : "connected") : undefined;
  }

  protected mainStatus(): EntityStatus {
    const s = super.mainStatus();
    if (s === "unavailable" || s === "missing" || s === "none") return s;
    return this.phase() === "charging" ? "on" : "off";
  }

  getCardSize(): number {
    return this.cc.layout === "compact" || this.cc.layout === "minimal" ? 1 : 4;
  }

  getGridOptions() {
    const c = this.cc;
    const name = this.cardTitle();
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(160, textPx(name, 15) + 40), "third"), min_columns: 4, rows: "auto" }, "third");
    return withWidth(c.width, { columns: autoColumns(320, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected watchedEntities() {
    const c = this.cc;
    return [...super.watchedEntities(), ...Object.values(this.found()), c.status_entity, c.switch_entity, c.power_entity, c.energy_entity, c.current_entity, c.mode_entity, c.car_battery_entity, c.car_limit_entity];
  }

  /** Vypínač jen se spínačem nabíjení. */
  protected shown(key: keyof NonNullable<ModeCardConfig["elements"]>): boolean {
    if (key === "power_button" && !this.switchId()) return false;
    return super.shown(key);
  }

  /** Vypínač = spustit / zastavit nabíjení (spínač nabíječky). */
  protected async togglePower(): Promise<void> {
    const sw = this.switchId();
    if (!sw) return;
    const on = this.stateOf(sw)?.state === "on";
    const name = this.cardTitle();
    const text = confirmText(this.cc.confirm, on ? "turn_off" : "turn_on", { turn_on: this.t("confirm.turn_on", { name }), turn_off: this.t("confirm.turn_off", { name }) }, { name });
    if (!(await this.confirmGate(text, !on, { name }))) return;
    await this.callService(sw.split(".")[0], on ? "turn_off" : "turn_on", { entity_id: sw });
  }

  protected headerIcon(icon: string): string {
    const c = this.cc;
    if (c.icon || typeof this.stateOf(c.entity)?.attributes?.icon === "string") return icon;
    return this.phase() === "disconnected" ? "mdi:ev-plug-type2" : "mdi:ev-station";
  }

  protected tileAnim(main: ResolvedItem | undefined): ResolvedItem["animation"] | undefined {
    return main ? main.animation : "pulse";
  }

  protected sectionDefaults(): CardSection[] {
    return ["values", "charge", "slider", "presets"];
  }

  protected sliderNameDefault(): string {
    return this.t("charger.current");
  }

  /** Režimy nabíjení (select) jako předvolby. */
  protected defaultPresets(): ActionItem[] {
    const id = this.pick("mode");
    const opts = this.stateOf(id)?.attributes?.options;
    if (!id || !Array.isArray(opts)) return [];
    return (opts as string[]).slice(0, 6).map((o) => {
      const k = `charger.mode_${o.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
      const n = this.t(k);
      return { entity: id, action: "select_option", option: o, name: n !== k ? n : o.charAt(0).toUpperCase() + o.slice(1).replace(/_/g, " ") } as ActionItem;
    });
  }

  /** Další hodnoty: výkon a energie relace. */
  protected rowValues(): ValueItem[] {
    const own = super.rowValues();
    const auto: ValueItem[] = [];
    const pw = this.pick("power");
    const en = this.pick("energy");
    if (pw) auto.push({ entity: pw, name: this.t("charger.power"), icon: "mdi:flash" });
    if (en) auto.push({ entity: en, name: this.t("charger.energy"), icon: "mdi:battery-charging" });
    return [...auto.filter((v) => !own.some((o) => o.entity === v.entity)), ...own];
  }

  /** Baterie auta s limitem nabití (proužek ze karty Auto). */
  protected extraPart(p: CardSection): unknown {
    if (p !== "charge") return super.extraPart(p);
    const c = this.cc;
    if (c.layout === "compact" || c.layout === "minimal" || !c.car_battery_entity) return nothing;
    const soc = Number(this.stateOf(c.car_battery_entity)?.state);
    if (!Number.isFinite(soc)) return nothing;
    const lim = Number(this.stateOf(c.car_limit_entity)?.state);
    const text = Number.isFinite(lim) ? this.t("charger.soc_limit", { n: String(Math.round(soc)), l: String(Math.round(lim)) }) : `${Math.round(soc)} %`;
    return html`<div class="chg-car" role="button" tabindex="0" aria-label=${`${this.t("charger.car")}: ${text}`} @click=${() => this.moreInfoOf(c.car_battery_entity)} @keydown=${(e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      this.moreInfoOf(c.car_battery_entity);
    }}>${renderProgressBar({ label: this.t("charger.car"), text, pct: soc, marker: Number.isFinite(lim) ? lim : undefined, low: soc <= 15 })}</div>`;
  }

  protected minimalValue(): string | undefined {
    const pw = this.pick("power");
    return pw && this.phase() === "charging" ? entityStateText(this.stateOf(pw), this.hass) : undefined;
  }

  protected minimalOffText(): string {
    return this.t(`charger.ph_${this.phase() ?? "unknown"}`);
  }

  /** „Nabíjí · 7,4 kW · 16 A“, „Připojeno“, „Odpojeno“. */
  protected stateText(s: EntityStatus): string {
    if (s === "unavailable" || s === "missing") return this.t("card.unavailable");
    const ph = this.phase();
    const parts = [this.t(`charger.ph_${ph ?? "unknown"}`)];
    if (ph === "charging") {
      const pw = this.pick("power");
      if (pw && this.cc.layout === "compact") parts.push(entityStateText(this.stateOf(pw), this.hass));
    }
    const mode = this.stateOf(this.pick("mode"))?.state;
    if (mode && !["unknown", "unavailable"].includes(mode) && this.cc.layout === "compact") parts.push(mode.replace(/_/g, " "));
    const text = parts.filter(Boolean).join(" · ");
    const own = this.cc.state_text;
    return own ? own.replace(/\{state\}/g, text) : text;
  }

  protected extraChips(): StatusChip[] {
    const out = [...super.extraChips()];
    const ph = this.phase();
    const e = this.cc.entity ?? "";
    if (ph === "error") out.push({ kind: "custom", entity: this.pick("status") ?? e, name: this.t("charger.ph_error"), icon: "mdi:alert-circle", color: "var(--vi-status-crit, #ff6b6b)", show: "always" });
    return out;
  }

  static styles = [
    ...ViModeCard.styles,
    css`
      :host {
        display: block;
      }
      .chg-car {
        cursor: pointer;
      }
    `,
  ];
}
