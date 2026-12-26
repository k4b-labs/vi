// Editor karty Spotřebič: sdílené bloky editoru; v Entitě druh spotřebiče a čidla zařízení (najdou se sama,
// „Nalezeno: …“ jako u Ventilátoru a Rekuperace), příkon a práh pro spotřebič v zásuvce.
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { applianceFind, type ApplianceCardConfig, type ApplianceFound, type ApplianceKind } from "./vi-appliance-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViApplianceCardEditor extends ViModeCardEditor {
  protected presetsLayoutDefault(): "rows" | "inline" {
    return "inline";
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["fault", "tariff", "custom"];
  }

  private get ac(): ApplianceCardConfig {
    return (this.config ?? {}) as ApplianceCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.ac.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return [...super.extraParts(), "progress"];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width"]) this.set(k, undefined);
  }

  protected sensor(label: string, value: string | undefined, found: string | undefined, domains: string[], onChange: (v: string | undefined) => void): TemplateResult {
    return html`${entityField({ hass: this.hass, label, value, domains, onChange: (v) => onChange(v || undefined) })}${!value && found ? html`<span class="hint">${this.t("vent.ed_found", { name: entityName(this.hass?.states?.[found], found) })}</span>` : nothing}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.ac;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const f: ApplianceFound = c.auto_find === false ? { buttons: [] } : applianceFind(this.hass, c.entity);
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("appliance.ed_entity"), value: c.entity, domains: ["sensor", "select", "input_select", "switch", "binary_sensor", "input_boolean"], onChange: (v) => this.set("entity", v) })}
          <span class="hint">${t("appliance.ed_entity_hint")}</span>
          ${segmentedField<ApplianceKind | "auto">({
            label: t("appliance.ed_kind"),
            value: c.kind ?? "auto",
            options: [
              { value: "auto", label: t("appliance.kind_auto") },
              { value: "washer", label: t("appliance.kind_washer") },
              { value: "dryer", label: t("appliance.kind_dryer") },
              { value: "dishwasher", label: t("appliance.kind_dishwasher") },
              { value: "other", label: t("appliance.kind_other") },
            ],
            onChange: (v) => this.set("kind", v === "auto" ? undefined : v),
          })}
          ${switchField({ label: t("vent.ed_find"), checked: c.auto_find !== false, hint: t("vent.ed_find_hint"), onChange: (v) => this.set("auto_find", v ? undefined : false) })}
          <p class="group-title">${t("appliance.ed_sensors")}</p>
          ${this.sensor(t("appliance.ed_status"), c.status_entity, f.status, ["sensor", "select"], (v) => this.set("status_entity", v))}
          ${this.sensor(t("appliance.ed_program"), c.program_entity, f.program, ["sensor", "select"], (v) => this.set("program_entity", v))}
          ${this.sensor(t("appliance.ed_remaining"), c.remaining_entity, f.remaining, ["sensor"], (v) => this.set("remaining_entity", v))}
          ${this.sensor(t("appliance.progress"), c.progress_entity, f.progress, ["sensor"], (v) => this.set("progress_entity", v))}
          ${this.sensor(t("appliance.ed_door"), c.door_entity, f.door, ["binary_sensor"], (v) => this.set("door_entity", v))}
          <p class="group-title">${t("appliance.ed_plug")}</p>
          ${this.sensor(t("appliance.power"), c.power_entity, f.power, ["sensor"], (v) => this.set("power_entity", v))}
          ${numberField({ label: t("appliance.ed_threshold"), value: c.power_threshold, min: 0, max: 3000, step: 1, placeholder: 5, hint: t("appliance.ed_threshold_hint"), onChange: (v) => this.set("power_threshold", v) })}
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
      case "values":
        return html`
          ${switchField({ label: t("appliance.ed_buttons"), checked: c.device_buttons !== false, hint: t("appliance.ed_buttons_hint"), onChange: (v) => this.set("device_buttons", v ? undefined : false) })}
          ${super.renderSection(id)}
        `;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t("appliance.ed_progress"), checked: el("progress") !== false, onChange: (v) => this.set("elements.progress", v ? undefined : false) })}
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
          <span class="hint">${t("appliance.ed_layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "status_entity", "remaining_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
