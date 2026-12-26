// Editor karty Hodiny a hlavička: sdílené bloky editoru; v Entitě počasí, v Obsahu pozdrav, datum, sekundy,
// 12 / 24 h a časové pásmo, ostatní sekce ze sdíleného editoru (hodnoty, předvolby, štítky, vzhled, rozložení).
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { ClockCardConfig } from "./vi-clock-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { DateStyle, HourFormat } from "../core/clock";
import type { SectionId } from "../editor/editor-base";
import { entityField, segmentedField, switchField, textField } from "../editor/fields";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViClockCardEditor extends ViModeCardEditor {
  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["custom"];
  }

  private get cc(): ClockCardConfig {
    return (this.config ?? {}) as ClockCardConfig;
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
    return ["clock", "values", "presets"];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "clock" ? this.t("clock.ed_clock") : super.orderName(p);
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("clock.ed_weather"), value: c.weather_entity, domains: ["weather"], onChange: (v) => this.set("weather_entity", v || undefined) })}
          <span class="hint">${t("clock.ed_weather_hint")}</span>
        `;
      case "content":
        return html`
          ${switchField({ label: t("clock.ed_greeting"), checked: c.greeting !== false, onChange: (v) => this.set("greeting", v ? undefined : false) })}
          ${c.greeting !== false ? switchField({ label: t("clock.ed_greeting_name"), checked: c.greeting_name !== false, onChange: (v) => this.set("greeting_name", v ? undefined : false) }) : nothing}
          ${textField({ ess: true, label: t("clock.ed_name"), value: c.name, placeholder: t("clock.hi_morning"), hint: t("clock.ed_name_hint"), onChange: (v) => this.set("name", v || undefined) })}
          ${segmentedField<DateStyle>({
            label: t("clock.ed_date"),
            value: c.date ?? "long",
            options: [
              { value: "long", label: t("clock.date_long") },
              { value: "short", label: t("clock.date_short") },
              { value: "none", label: t("clock.date_none") },
            ],
            onChange: (v) => this.set("date", v === "long" ? undefined : v),
          })}
          ${segmentedField<HourFormat>({
            label: t("clock.ed_hours"),
            value: c.hour_format ?? "auto",
            options: [
              { value: "auto", label: t("clock.hours_auto") },
              { value: "24", label: "24 h" },
              { value: "12", label: "12 h" },
            ],
            onChange: (v) => this.set("hour_format", v === "auto" ? undefined : v),
          })}
          ${switchField({ label: t("clock.ed_seconds"), checked: c.seconds === true, onChange: (v) => this.set("seconds", v || undefined) })}
          ${textField({ label: t("clock.ed_tz"), value: c.time_zone, placeholder: "Europe/Prague", hint: t("clock.ed_tz_hint"), onChange: (v) => this.set("time_zone", v || undefined) })}
        `;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t("clock.ed_clock"), checked: el("clock") !== false, onChange: (v) => this.set("elements.clock", v ? undefined : false) })}
          ${c.weather_entity ? switchField({ label: t("clock.ed_temp"), checked: el("weather") !== false, onChange: (v) => this.set("elements.weather", v ? undefined : false) }) : nothing}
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
          <span class="hint">${t("clock.ed_layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => ["layout", "order", "elements", "width"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["weather_entity", "date", "seconds", "time_zone"]);
      default:
        return super.renderSection(id);
    }
  }
}
