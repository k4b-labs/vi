// Editor karty Ventilátor: bloky z editoru karty Režim (jako Rekuperace). Entity: ventilátor nebo zvlhčovač; čidla
// zařízení (vlhkost, teplota, PM2.5, filtr, voda) se najdou samy, v editoru jdou přepsat („Nalezeno: …“).
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { FAN_DOMAINS, fanFind, type FanCardConfig, type FanFound } from "./vi-fan-card";
import type { ModeCardConfig, CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import type { ActionItem } from "../core/entity-actions";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViFanCardEditor extends ViModeCardEditor {
  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["fault", "tariff", "custom"];
  }

  private get fc(): FanCardConfig {
    return (this.config ?? {}) as FanCardConfig;
  }

  private isHum(): boolean {
    return (this.fc.entity ?? "").startsWith("humidifier.");
  }

  /** Bloky vzoru vidí rychlost jako posuvník, cílovou vlhkost jako kruhový ovladač. */
  protected get cfg(): ModeCardConfig {
    const c = this.fc;
    const hum = this.isHum();
    return { ...c, dial_entity: hum ? c.entity : undefined, slider_entity: hum ? undefined : c.entity } as ModeCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.fc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return [...super.extraParts(), "wear"];
  }

  protected defaultPresetItems(): ActionItem[] {
    const st = this.fc.entity ? this.hass?.states?.[this.fc.entity] : undefined;
    const list = this.isHum() ? st?.attributes?.available_modes : st?.attributes?.preset_modes;
    if (!Array.isArray(list)) return [];
    return (list as string[]).filter((p) => p !== "none").map((p) => ({ entity: this.fc.entity, action: "select_option", option: p, name: p }) as ActionItem);
  }

  protected hasMinimalHeight(): boolean {
    return true;
  }

  protected resetLayout(): void {
    for (const k of ["layout", "minimal", "minimal_size", "order", "captions", "elements", "width"]) this.set(k, undefined);
  }

  private sensor(label: string, value: string | undefined, found: string | undefined, domains: string[], onChange: (v: string | undefined) => void): TemplateResult {
    return html`${entityField({ hass: this.hass, label, value, domains, onChange: (v) => onChange(v || undefined) })}${!value && found ? html`<span class="hint">${this.t("vent.ed_found", { name: entityName(this.hass?.states?.[found], found) })}</span>` : nothing}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.fc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const f: FanFound = c.auto_find === false ? {} : fanFind(this.hass, c.entity);
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("fan.ed_entity"), value: c.entity, domains: FAN_DOMAINS, onChange: (v) => this.set("entity", v) })}
          <span class="hint">${t("fan.ed_entity_hint")}</span>
          ${switchField({ label: t("vent.ed_find"), checked: c.auto_find !== false, hint: t("vent.ed_find_hint"), onChange: (v) => this.set("auto_find", v ? undefined : false) })}
          <p class="group-title">${t("fan.ed_sensors")}</p>
          ${this.sensor(t("fan.humidity"), c.humidity_entity, f.humidity, ["sensor"], (v) => this.set("humidity_entity", v))}
          ${this.sensor(t("fan.temperature"), c.temperature_entity, f.temperature, ["sensor"], (v) => this.set("temperature_entity", v))}
          ${this.sensor(t("fan.pm25"), c.pm25_entity, f.pm25, ["sensor"], (v) => this.set("pm25_entity", v))}
          ${this.sensor(t("fan.water"), c.water_entity, f.water, ["sensor", "binary_sensor"], (v) => this.set("water_entity", v))}
          <p class="group-title">${t("fan.filter")}</p>
          ${this.sensor(t("vent.ed_filter"), c.filter_entity, f.filter, ["sensor", "binary_sensor"], (v) => this.set("filter_entity", v))}
          ${numberField({ label: t("vent.ed_filter_days"), value: c.filter_days, min: 7, max: 1000, step: 1, placeholder: 180, hint: t("vent.ed_filter_days_hint"), onChange: (v) => this.set("filter_days", v) })}
          ${entityField({ hass: this.hass, label: t("vent.ed_filter_reset"), value: c.filter_reset, domains: ["button", "input_button", "script"], onChange: (v) => this.set("filter_reset", v || undefined) })}
        `;
      case "content": {
        const shown = (k: "name" | "state" | "subtitle") => c.texts?.[k] !== false;
        const toggle = (k: "name" | "state" | "subtitle", label: string, field: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: shown(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${shown(k) ? field : nothing}
        </div>`;
        return html`
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", t("editor.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }))}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const hum = this.isHum();
        const a = st?.attributes ?? {};
        return html`
          ${hum
            ? switchField({ label: t("fan.ed_dial"), checked: el("dial") !== false, onChange: (v) => this.set("elements.dial", v ? undefined : false) })
            : switchField({ label: t("editor.el_slider"), checked: el("slider") !== false, onChange: (v) => this.set("elements.slider", v ? undefined : false) })}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${!hum && typeof a.oscillating === "boolean" ? switchField({ label: t("fan.oscillate"), checked: c.oscillate !== false, onChange: (v) => this.set("oscillate", v ? undefined : false) }) : nothing}
          ${!hum && typeof a.direction === "string" ? switchField({ label: t("fan.reverse"), checked: c.direction !== false, onChange: (v) => this.set("direction", v ? undefined : false) }) : nothing}
          ${switchField({ label: t("fan.ed_scales"), checked: c.scales !== false, hint: t("fan.ed_scales_hint"), onChange: (v) => this.set("scales", v ? undefined : false) })}
          ${!hum ? switchField({ label: t("fan.ed_spin"), checked: c.spin_speed !== false, onChange: (v) => this.set("spin_speed", v ? undefined : false) }) : nothing}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${this.renderOrder()}
        `;
      }
      case "layout": {
        const hum = this.isHum();
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t(hum ? "fan.ed_layout_hint_hum" : "fan.ed_layout_hint")}</span>
          ${c.layout === "minimal" ? html`${this.minimalHeightField()}${this.minimalSwitchField()}` : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "filter_entity", "water_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
