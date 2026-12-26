// Editor karty Zavlažování: v Entitě ovladač (zóny a ovládání se najdou samy) a zóny (sdílený seznam entit, u zóny
// vlhkost půdy a zbývající čas), délka zálivky, pauza kvůli dešti, předpověď a další zalévání; v Rozložení podoba.
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { irrigationFind, type IrrigationCardConfig } from "./vi-irrigation-card";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, segmentedField, switchField } from "../editor/fields";
import { entityListBlock } from "../editor/entity-list";
import { entityName } from "../core/entity-filter";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViIrrigationCardEditor extends ViModeCardEditor {
  protected presetsLayoutDefault(): "rows" | "inline" {
    return "inline";
  }

  @state() private openZone = -1;

  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["rain", "fault", "custom"];
  }

  private get ic(): IrrigationCardConfig {
    return (this.config ?? {}) as IrrigationCardConfig;
  }

  protected get cfg(): ModeCardConfig {
    const c = this.ic;
    return { ...c, slider_entity: c.duration_entity ?? (c.auto_find === false ? undefined : irrigationFind(this.hass, c.entity).duration) } as ModeCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.ic.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return [...super.extraParts(), "zones"];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "zones" ? this.t("irrigation.stop_all") : undefined;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.ic;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const f = c.auto_find === false ? undefined : irrigationFind(this.hass, c.entity);
    const pick = (label: string, key: string, found: string | undefined, domains: string[], hint?: string) => {
      const value = (c as Record<string, unknown>)[key] as string | undefined;
      return html`${entityField({ hass: this.hass, label, value, domains, onChange: (v) => this.set(key, v || undefined) })}${!value && found ? html`<span class="hint">${t("vent.ed_found", { name: entityName(this.hass?.states?.[found], found) })}</span>` : hint ? html`<span class="hint">${hint}</span>` : nothing}`;
    };
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("irrigation.ed_entity"), value: c.entity, domains: ["valve", "switch", "sensor", "binary_sensor"], onChange: (v) => this.set("entity", v) })}
          <span class="hint">${t("irrigation.ed_entity_hint")}</span>
          ${switchField({ label: t("vent.ed_find"), checked: c.auto_find !== false, hint: t("vent.ed_find_hint"), onChange: (v) => this.set("auto_find", v ? undefined : false) })}
          ${entityListBlock({
            t,
            hass: this.hass,
            title: t("irrigation.ed_zones"),
            hint: f?.zones.length ? t("irrigation.ed_zones_found", { n: String(f.zones.length) }) : t("irrigation.ed_zones_hint"),
            value: c.zones,
            domains: ["valve", "switch", "input_boolean"],
            itemLabel: t("irrigation.ed_zone"),
            addLabel: t("irrigation.ed_add_zone"),
            removeLabel: t("calendar.ed_remove"),
            open: this.openZone,
            onOpen: (i) => (this.openZone = i),
            extra: (x, put) => html`${entityField({ hass: this.hass, label: t("irrigation.ed_moisture"), value: typeof x.moisture_entity === "string" ? x.moisture_entity : undefined, domains: ["sensor"], onChange: (v) => put({ moisture_entity: v || undefined }) })}
            ${entityField({ hass: this.hass, label: t("irrigation.ed_remaining"), value: typeof x.remaining_entity === "string" ? x.remaining_entity : undefined, domains: ["sensor"], onChange: (v) => put({ remaining_entity: v || undefined }) })}`,
            onChange: (v) => this.set("zones", v),
          })}
          <p class="group-title">${t("irrigation.ed_control")}</p>
          ${pick(t("irrigation.duration"), "duration_entity", f?.duration, ["number", "input_number"], t("irrigation.ed_duration_hint"))}
          ${pick(t("irrigation.rain_pause"), "rain_delay_entity", f?.rain_delay, ["switch", "input_boolean", "number", "input_number"])}
          ${pick(t("irrigation.next_short"), "next_run_entity", f?.next_run, ["sensor", "input_datetime"])}
          ${entityField({ hass: this.hass, label: t("irrigation.ed_weather"), value: c.weather_entity, domains: ["weather"], onChange: (v) => this.set("weather_entity", v || undefined) })}
          <span class="hint">${t("irrigation.ed_weather_hint")}</span>
        `;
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
          <span class="hint">${t("irrigation.ed_layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => ["layout", "order", "elements", "width"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "zones", "duration_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
