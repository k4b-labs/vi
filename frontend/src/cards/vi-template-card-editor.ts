// Editor Univerzální karty: v Entitě libovolná entita (nepovinná), v Obsahu šablony textů, ikony, barvy a „aktivní“
// (šablony HA, proměnné entity / user), ostatní sekce ze sdíleného editoru (hodnoty, předvolby, ťuknutí, vzhled).
import { html, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { TemplateCardConfig } from "./vi-template-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, segmentedField, switchField, textField } from "../editor/fields";
import { OFF_TIMER_TIMES, parseTimes } from "../parts/off-timer";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViTemplateCardEditor extends ViModeCardEditor {
  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["custom"];
  }

  private get tc(): TemplateCardConfig {
    return (this.config ?? {}) as TemplateCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.tc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return [...(this.tc.off_timer?.end ? (["offtimer"] as CardSection[]) : []), "values", "presets", "slider"];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "offtimer" ? this.tc.off_timer?.name || this.t("audio.guard_timer") : super.orderName(p);
  }

  /** Vypnout za: rozbalovací blok v Entitě (parts/off-timer.ts). */
  private offTimerFields(): TemplateResult {
    const o = this.tc.off_timer ?? {};
    const t = (k: string) => this.t(k);
    return html`<details class="group" ?open=${!!o.end}>
      <summary><span>${t("audio.guard_timer")}</span></summary>
      <span class="hint">${t("template.ed_off_hint")}</span>
      ${entityField({ hass: this.hass, label: t("template.ed_off_end"), value: o.end, domains: ["input_datetime"], onChange: (v) => this.set("off_timer.end", v || undefined) })}
      ${entityField({ hass: this.hass, label: t("template.ed_off_minutes"), value: o.minutes, domains: ["input_number"], onChange: (v) => this.set("off_timer.minutes", v || undefined) })}
      ${textField({ label: t("template.ed_off_name"), value: o.name, placeholder: t("audio.guard_timer"), onChange: (v) => this.set("off_timer.name", v || undefined) })}
      ${textField({ label: t("audio.guard_times"), value: Array.isArray(o.times) ? o.times.join(", ") : undefined, placeholder: OFF_TIMER_TIMES.join(", "), hint: t("audio.guard_times_hint"), onChange: (v) => this.set("off_timer.times", parseTimes(v)) })}
      ${segmentedField({
        label: t("template.ed_off_cancel"),
        value: o.cancel ?? "off",
        options: [
          { value: "off", label: t("template.ed_off_cancel_off") },
          { value: "keep", label: t("template.ed_off_cancel_keep") },
        ],
        onChange: (v) => this.set("off_timer.cancel", v === "keep" ? "keep" : undefined),
      })}
      ${switchField({ label: t("template.ed_off_confirm"), checked: o.confirm !== false, onChange: (v) => this.set("off_timer.confirm", v ? undefined : false) })}
    </details>`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.tc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const tpl = (key: "primary" | "secondary" | "icon" | "icon_color" | "active", label: string, ph: string, multiline = false) =>
      textField({ label, value: c[key], placeholder: ph, multiline, onChange: (v) => this.set(key, v || undefined) });
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("template.ed_entity"), value: c.entity, onChange: (v) => this.set("entity", v || undefined) })}
          <span class="hint">${t("template.ed_entity_hint")}</span>
          ${entityField({ hass: this.hass, label: t("editor.mode_slider_entity"), value: c.slider_entity, domains: ["light", "fan", "cover", "media_player", "number", "input_number", "climate", "valve"], onChange: (v) => this.set("slider_entity", v || undefined) })}
          ${c.entity ? this.offTimerFields() : ""}
        `;
      case "content":
        return html`
          ${tpl("primary", t("template.ed_primary"), "{{ states('sensor.x') }}", true)}
          ${tpl("secondary", t("template.ed_secondary"), "{{ relative_time(states.sensor.x.last_changed) }}", true)}
          ${tpl("icon", t("template.ed_icon"), "mdi:home / {{ 'mdi:door-open' if is_state(entity, 'on') else 'mdi:door' }}")}
          ${tpl("icon_color", t("template.ed_icon_color"), "{{ 'orange' if is_state(entity, 'on') else '' }}")}
          ${tpl("active", t("template.ed_active"), "{{ is_state('binary_sensor.x', 'on') }}")}
          <span class="hint">${t("template.ed_vars")}</span>
        `;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${c.entity ? switchField({ label: t("template.ed_power"), checked: el("power_button") === true, onChange: (v) => this.set("elements.power_button", v || undefined) }) : ""}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false, onChange: (v) => this.set("elements.presets", v ? undefined : false) })}
          ${switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) })}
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
          <button type="button" class="secondary" @click=${() => ["layout", "order", "elements", "width"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["primary", "secondary", "icon", "icon_color", "active"]);
      default:
        return super.renderSection(id);
    }
  }
}
