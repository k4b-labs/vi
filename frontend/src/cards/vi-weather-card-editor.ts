// Editor karty Počasí (8. 12. 2026): bloky z editoru karty Režim. Entity (počasí, vlastní teploměr,
// radar), Obsah (texty, počet hodin a dní, hodiny a dny pod sebou nebo přepínač), Chování, Předvolby a
// hodnoty (přepínače, Další hodnoty s údaji počasí), Vzhled, Rozložení, Pokročilé.
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { DEFAULT_DAYS, DEFAULT_HOURS, weatherMinWidth, weatherTextSpecs, weatherValue, type WeatherCardConfig } from "./vi-weather-card";
import type { CardPart, CardSection } from "./vi-mode-card";
import type { StatusKind } from "../parts/status-chips";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import type { TokenGroup } from "../tokens/tokens";
import type { TextSpec } from "../core/text-styles";
import type { ValueItem } from "../core/value-items";
import { entityField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import { defaultWeatherValues } from "../core/weather";

export class ViWeatherCardEditor extends ViModeCardEditor {
  protected presetsLayoutDefault(): "rows" | "inline" {
    return "inline";
  }

  private get wc(): WeatherCardConfig {
    return (this.config ?? {}) as WeatherCardConfig;
  }

  private small(): boolean {
    return this.wc.layout === "compact" || this.wc.layout === "minimal";
  }

  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected hasPresetsWidth(): boolean {
    return true;
  }

  protected minWidth(): CardWidth {
    return weatherMinWidth(this.wc);
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons"];
  }

  protected textSpecs(): TextSpec[] {
    return weatherTextSpecs(this.wc);
  }

  private attrs(): Record<string, unknown> | undefined {
    return this.hass?.states?.[this.wc.entity ?? ""]?.attributes as Record<string, unknown> | undefined;
  }

  /** Bez vlastního seznamu ukáže tytéž údaje jako karta; první úprava je zapíše. */
  protected valueItems(): ValueItem[] {
    return Array.isArray(this.wc.values) ? super.valueItems() : defaultWeatherValues(this.attrs());
  }

  protected valueRow(v: ValueItem): { name: string; icon?: string; text: string; sub: string } {
    return super.valueRow(weatherValue(v, this.attrs(), (k) => this.t(k), this.hass?.locale?.language ?? this.hass?.language ?? "en"));
  }

  protected gestureParts(parts: { id: CardPart; def: string }[]): { id: CardPart; def: string }[] {
    return parts.filter((p) => p.id !== "power" && (p.id !== "more" || this.wc.elements?.more_button === true));
  }

  protected sectionExtra(id: SectionId): TemplateResult | typeof nothing {
    if (id === "appearance") {
      const c = this.wc;
      return html`${switchField({ label: this.t("weather.ed_animated"), checked: c.animated_icon === true, hint: this.t("weather.ed_animated_hint"), onChange: (v) => this.set("animated_icon", v || undefined) })}
        ${textField({ label: this.t("weather.ed_icon_folder"), value: c.icon_folder, placeholder: "/local/pocasi", hint: this.t("weather.ed_icon_folder_hint"), onChange: (v) => this.set("icon_folder", v || undefined) })}`;
    }
    // Čáry a šířka hodnot jsou u přepínače Další hodnoty (koment 608), na konci sekce zůstane jen zbytek.
    return id === "parts" ? nothing : super.sectionExtra(id);
  }

  protected extraGestureParts(): { id: CardPart; def: string }[] {
    const c = this.wc;
    const info = this.t("editor.tap_default_info");
    return [
      ...(c.layout !== "minimal" && c.elements?.temp !== false ? [{ id: "value" as const, def: info }] : []),
      ...(!this.small() && c.radar_entity && c.elements?.map !== false ? [{ id: "image" as const, def: info }] : []),
    ];
  }

  protected extraParts(): CardSection[] {
    const c = this.wc;
    const on = (k: "hourly" | "daily" | "map") => c.elements?.[k] !== false;
    return [
      ...(this.valueItems().length && c.elements?.values !== false ? (["values"] as CardSection[]) : []),
      ...(c.layout !== "minimal" && c.minutes_entity ? (["minutes"] as CardSection[]) : []),
      ...(!this.small() && on("hourly") ? (["hourly"] as CardSection[]) : []),
      ...(c.layout !== "minimal" && on("daily") && !(c.forecast_view === "switch" && on("hourly") && !this.small()) ? (["daily"] as CardSection[]) : []),
      ...(!this.small() && c.radar_entity && on("map") ? (["map"] as CardSection[]) : []),
      ...(Array.isArray(c.presets) && c.presets.length ? (["presets"] as CardSection[]) : []),
    ];
  }

  protected orderName(p: CardSection): string | undefined {
    if (p === "hourly") return this.t(this.wc.forecast_view === "switch" ? "weather.forecast" : "weather.hourly");
    if (p === "daily") return this.t("weather.daily");
    if (p === "map") return this.t("weather.radar");
    if (p === "minutes") return this.t("weather.minutes");
    if (p === "presets") return this.t("photo.presets");
    return super.orderName(p);
  }

  protected ownValues(): boolean {
    return this.valueItems().length > 0;
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width"]) this.set(k, undefined);
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.wc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const small = this.small();
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("weather.ed_entity"), value: c.entity, domains: ["weather"], onChange: (v) => this.set("entity", v) })}
          ${entityField({ hass: this.hass, label: t("weather.ed_temperature"), value: c.temperature_entity, domains: ["sensor", "input_number", "number"], onChange: (v) => this.set("temperature_entity", v || undefined) })}
          <span class="hint">${t("weather.ed_temperature_hint")}</span>
          ${entityField({ hass: this.hass, label: t("weather.ed_radar"), value: c.radar_entity, domains: ["camera", "image"], onChange: (v) => this.set("radar_entity", v || undefined) })}
          <span class="hint">${t("weather.ed_radar_hint")}</span>
          ${entityField({ hass: this.hass, label: t("weather.ed_minutes"), value: c.minutes_entity, domains: ["weather", "sensor"], onChange: (v) => this.set("minutes_entity", v || undefined) })}
          <span class="hint">${t("weather.ed_minutes_hint")}</span>
          ${c.minutes_entity?.startsWith("weather.") && (this.hass as { entities?: Record<string, { platform?: string } | undefined> } | undefined)?.entities?.[c.minutes_entity]?.platform !== "openweathermap" ? html`<span class="hint warn">${t("weather.ed_minutes_none")}</span>` : nothing}
        `;
      case "content": {
        const st = this.hass?.states?.[c.entity ?? ""];
        const shown = (k: "name" | "state" | "subtitle") => c.texts?.[k] !== false;
        const toggle = (k: "name" | "state" | "subtitle", label: string, field: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: shown(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${shown(k) ? field : nothing}
        </div>`;
        const count = (key: "hours" | "days", label: string, def: number, max: number) =>
          numberField({ label: t(label), value: c[key], placeholder: String(def), min: 1, max, step: 1, onChange: (v) => this.set(key, v === undefined || v === def ? undefined : v) });
        const hourly = c.elements?.hourly !== false;
        const daily = c.elements?.daily !== false;
        const style = (key: "hours_style" | "days_style", label: string, def: "rows" | "columns") =>
          segmentedField<"rows" | "columns" | "graph">({
            label: t(label),
            value: c[key] ?? def,
            options: [
              { value: "rows", label: t("weather.days_rows") },
              { value: "columns", label: t("weather.days_columns") },
              { value: "graph", label: t("weather.style_graph") },
            ],
            onChange: (v) => this.set(key, v === def ? undefined : v),
          });
        const carousel = (key: "hours_carousel" | "days_carousel") =>
          switchField({ label: t("weather.ed_carousel"), checked: c[key] !== false, hint: t("weather.ed_carousel_hint"), onChange: (v) => this.set(key, v ? undefined : false) });
        return html`
          ${switchField({ label: t("weather.ed_clock"), checked: c.header_clock === true, onChange: (v) => this.set("header_clock", v || undefined) })}
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", t("editor.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("weather.ed_state_hint"), onChange: (v) => this.set("state_text", v) }))}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
          ${small
            ? nothing
            : html`<p class="group-title">${t("weather.forecast")}</p>
                ${segmentedField<"both" | "switch" | "hourly" | "daily">({
                  label: t("weather.ed_view"),
                  value: !hourly ? "daily" : !daily ? "hourly" : c.forecast_view === "switch" ? "switch" : "both",
                  options: [
                    { value: "both", label: t("weather.view_both") },
                    { value: "switch", label: t("weather.view_switch") },
                    { value: "hourly", label: t("weather.view_hourly") },
                    { value: "daily", label: t("weather.view_daily") },
                  ],
                  onChange: (v) => {
                    this.set("forecast_view", v === "switch" ? v : undefined);
                    this.set("elements.hourly", v === "daily" ? false : undefined);
                    this.set("elements.daily", v === "hourly" ? false : undefined);
                    if (v !== "switch") this.set("forecast_cycle", undefined);
                  },
                })}
                ${c.forecast_view === "switch" && hourly && daily
                  ? segmentedField<"hourly" | "daily">({
                      label: t("weather.ed_first"),
                      value: c.forecast_first === "daily" ? "daily" : "hourly",
                      options: (["hourly", "daily"] as const).map((v) => ({ value: v, label: t(`weather.tab_${v}`) })),
                      onChange: (v) => this.set("forecast_first", v === "daily" ? v : undefined),
                    })
                  : nothing}
                ${c.forecast_view === "switch" && hourly && daily
                  ? numberField({ label: t("weather.ed_cycle"), hint: t("weather.ed_cycle_hint"), value: c.forecast_cycle, placeholder: t("weather.cycle_off"), min: 0, max: 3600, step: 5, onChange: (v) => this.set("forecast_cycle", v && v >= 5 ? v : undefined) })
                  : nothing}
                ${hourly
                  ? html`${count("hours", "weather.ed_hours", DEFAULT_HOURS, 48)}
                      ${style("hours_style", "weather.ed_hours_style", "columns")}
                      ${c.hours_style === "rows" || c.hours_style === "graph" ? nothing : carousel("hours_carousel")}
                      ${segmentedField<"rain" | "wind">({
                        label: t("weather.ed_hour_detail"),
                        value: c.hour_detail === "wind" ? "wind" : "rain",
                        options: [
                          { value: "rain", label: t("weather.detail_rain") },
                          { value: "wind", label: t("weather.detail_wind") },
                        ],
                        onChange: (v) => this.set("hour_detail", v === "rain" ? undefined : v),
                      })}`
                  : nothing}
                ${daily
                  ? html`${count("days", "weather.ed_days", DEFAULT_DAYS, 16)}
                      <span class="hint">${t("weather.ed_days_hint")}</span>
                      ${switchField({ label: t("weather.ed_skip_today"), checked: c.skip_today === true, onChange: (v) => this.set("skip_today", v || undefined) })}
                      ${style("days_style", "weather.ed_days_style", "rows")}
                      ${c.days_style === "columns" ? carousel("days_carousel") : nothing}`
                  : nothing}
                ${c.elements?.rain === false
                  ? nothing
                  : segmentedField<"auto" | "amount" | "chance">({
                      label: t("weather.ed_rain_value"),
                      value: c.rain_value ?? "auto",
                      options: [
                        { value: "auto", label: t("weather.rain_auto") },
                        { value: "amount", label: t("weather.rain_amount") },
                        { value: "chance", label: t("weather.rain_chance") },
                      ],
                      onChange: (v) => this.set("rain_value", v === "auto" ? undefined : v),
                    })}`}
          ${numberField({ label: t("weather.ed_decimals"), value: c.decimals, placeholder: "0", min: 0, max: 2, step: 1, onChange: (v) => this.set("decimals", v || undefined) })}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const element = (k: string, label: string, hint?: string) => switchField({ label: t(label), checked: el(k) !== false, hint: hint ? t(hint) : undefined, onChange: (v) => this.set(`elements.${k}`, v ? undefined : false) });
        return html`
          ${c.layout === "minimal" ? nothing : element("temp", "weather.text_temp")}
          ${element("rain_note", "weather.el_rain_note", "weather.el_rain_note_hint")}
          ${c.layout === "compact" ? element("daily", "weather.daily") : nothing}
          ${small ? nothing : element("rain", "weather.el_rain")}
          ${!small && el("hourly") !== false ? element("hour_tap", "weather.el_hour_tap", "weather.el_hour_tap_hint") : nothing}
          ${small ? nothing : switchField({ label: t("weather.el_sun"), checked: el("sun") === true, onChange: (v) => this.set("elements.sun", v ? true : undefined) })}
          ${!small && c.radar_entity ? element("map", "weather.radar") : nothing}
          ${c.layout !== "minimal" && this.valueItems().length ? element("values", "editor.values_title") : nothing}
          ${c.layout !== "minimal" && this.valueItems().length && el("values") !== false ? this.valuesLayoutFields() : nothing}
          ${switchField({ label: t("photo.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${small ? nothing : this.renderOrder()}
        `;
      }
      case "layout": {
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: small ? (c.layout as "compact" | "minimal") : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "temperature_entity", "radar_entity", "minutes_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
