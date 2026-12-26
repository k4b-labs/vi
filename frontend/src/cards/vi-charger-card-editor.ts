// Editor karty Nabíječka: sdílené bloky editoru; v Entitě čidla nabíječky (najdou se sama, „Nalezeno: …“ jako
// u Ventilátoru) a auto (baterie a limit nabití); v Rozložení podoba a prvky.
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { chargerFind, type ChargerCardConfig, type ChargerFound } from "./vi-charger-card";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViChargerCardEditor extends ViModeCardEditor {
  protected presetsLayoutDefault(): "rows" | "inline" {
    return "inline";
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["charging", "fault", "tariff", "custom"];
  }

  private get cc(): ChargerCardConfig {
    return (this.config ?? {}) as ChargerCardConfig;
  }

  /** Bloky vzoru vidí proud jako posuvník. */
  protected get cfg(): ModeCardConfig {
    const c = this.cc;
    const f = c.auto_find === false ? {} : chargerFind(this.hass, c.entity);
    return { ...c, slider_entity: c.current_entity ?? f.current } as ModeCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.cc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return [...super.extraParts(), "charge"];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width"]) this.set(k, undefined);
  }

  private sensor(label: string, value: string | undefined, found: string | undefined, domains: string[], onChange: (v: string | undefined) => void): TemplateResult {
    return html`${entityField({ hass: this.hass, label, value, domains, onChange: (v) => onChange(v || undefined) })}${!value && found ? html`<span class="hint">${this.t("vent.ed_found", { name: entityName(this.hass?.states?.[found], found) })}</span>` : nothing}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const f: ChargerFound = c.auto_find === false ? {} : chargerFind(this.hass, c.entity);
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("charger.ed_entity"), value: c.entity, domains: ["switch", "sensor", "input_boolean"], onChange: (v) => this.set("entity", v) })}
          <span class="hint">${t("charger.ed_entity_hint")}</span>
          ${switchField({ label: t("vent.ed_find"), checked: c.auto_find !== false, hint: t("vent.ed_find_hint"), onChange: (v) => this.set("auto_find", v ? undefined : false) })}
          <p class="group-title">${t("charger.ed_sensors")}</p>
          ${this.sensor(t("charger.ed_status"), c.status_entity, f.status, ["sensor"], (v) => this.set("status_entity", v))}
          ${this.sensor(t("charger.ed_switch"), c.switch_entity, f.switch, ["switch", "input_boolean"], (v) => this.set("switch_entity", v))}
          ${this.sensor(t("charger.power"), c.power_entity, f.power, ["sensor"], (v) => this.set("power_entity", v))}
          ${this.sensor(t("charger.energy"), c.energy_entity, f.energy, ["sensor"], (v) => this.set("energy_entity", v))}
          ${this.sensor(t("charger.current"), c.current_entity, f.current, ["number", "input_number"], (v) => this.set("current_entity", v))}
          ${this.sensor(t("charger.ed_mode"), c.mode_entity, f.mode, ["select", "input_select"], (v) => this.set("mode_entity", v))}
          <p class="group-title">${t("charger.car")}</p>
          ${entityField({ hass: this.hass, label: t("charger.ed_car_battery"), value: c.car_battery_entity, domains: ["sensor"], onChange: (v) => this.set("car_battery_entity", v || undefined) })}
          ${entityField({ hass: this.hass, label: t("charger.ed_car_limit"), value: c.car_limit_entity, domains: ["number", "sensor", "input_number"], onChange: (v) => this.set("car_limit_entity", v || undefined) })}
          <span class="hint">${t("charger.ed_car_hint")}</span>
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
        return html`
          ${switchField({ label: t("editor.el_slider"), checked: el("slider") !== false, onChange: (v) => this.set("elements.slider", v ? undefined : false) })}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${this.renderOrder()}
        `;
      }
      case "layout": {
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
          <span class="hint">${t("charger.ed_layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "status_entity", "current_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
