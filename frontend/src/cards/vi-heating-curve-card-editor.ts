// Editor karty Ekvitermní křivka (25. 11. 2026): sekce Ekvitermní křivka (venkovní teplota,
// výpočet ze zařízení, pět mezí s krokem a vlastními akcemi šipek), Obsah (nadpis), Vzhled,
// Rozložení a Pokročilé ze vzoru. Pole sdílí editor karty Topení (curveFields).
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { SectionId } from "../editor/editor-base";
import type { CardWidth } from "../core/card-base";
import { entityField, segmentedField, switchField, textField } from "../editor/fields";
import { actionField } from "../editor/action-field";
import { curveColors, curveFields } from "./vi-heating-card-editor";
import { CURVE_TEXT_SPECS, type CurveCardConfig } from "./vi-heating-curve-card";
import type { TextSpec } from "../core/text-styles";
import type { TokenGroup, TokenName } from "../tokens/tokens";

export class ViHeatingCurveCardEditor extends ViModeCardEditor {
  private get cc(): CurveCardConfig {
    return (this.config ?? {}) as CurveCardConfig;
  }

  protected minWidth(): CardWidth {
    return "half";
  }

  // Vzhled jen s tím, co karta má (připomínky 14–21): bez posuvníků, přepínačů, hlavní ikony,
  // předvoleb a vybrané položky; Písmo jen nadpis, názvy řádků a hodnoty.
  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons"];
  }

  protected hiddenTokens(): TokenName[] {
    return ["color-panel", "color-selected", "color-on-selected", "radius-panel", "radius-preset", "font-size-status", "font-size-dialog"];
  }

  protected textSpecs(): TextSpec[] {
    return CURVE_TEXT_SPECS;
  }

  /** Vzhled → Ikony: ikony v záhlaví (dřív Obsah, návrh 13, bod 5). */
  protected extraIcons(): TemplateResult {
    const t = (k: string) => this.t(k);
    return segmentedField<string>({ label: t("heat.ed_header_icons"), value: String((this.config as { header_icons?: string } | undefined)?.header_icons ?? "color"), options: [{ value: "color", label: t("heat.header_icons_color") }, { value: "plain", label: t("heat.header_icons_plain") }], onChange: (v) => this.set("header_icons", v === "color" ? undefined : v) });
  }

  protected hasMainIcon(): boolean {
    return false;
  }

  protected switchRulesLabel(): undefined {
    return undefined;
  }

  protected hasPresetBlock(): boolean {
    return false;
  }

  /** Vzhled → Barvy: barvy čáry podle teploty vody (připomínka 186). */
  protected highlightField(): TemplateResult {
    return html`${curveColors({ hass: this.hass, t: (k, v) => this.t(k, v) }, this.cc, (patch) => {
      for (const [k, v] of Object.entries(patch)) this.set(k, v);
    })}${super.highlightField()}`;
  }

  protected sectionIds(): SectionId[] {
    return ["curve", "content", "behavior", "appearance", "layout", "advanced"];
  }

  @state() private curvePart: "name" | "value" = "name";

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "behavior": {
        // Ťuknutí a podržení (návrh 13, bod 6): Název a Venkovní teplota.
        const part = this.curvePart;
        const cfg = (c.actions as Record<string, { tap_action?: never; hold_action?: never } | undefined> | undefined)?.[part];
        return html`<div class="group-title">${t("editor.gestures")}</div>
          ${segmentedField<"name" | "value">({ label: t("editor.gesture_part"), value: part, options: [{ value: "name", label: t("editor.part_name") }, { value: "value", label: t("heat.outdoor") }], onChange: (v) => (this.curvePart = v) })}
          ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: cfg?.tap_action, defaultLabel: part === "value" && c.outdoor_entity ? t("tap.more-info") : t("tap.none"), onChange: (v) => this.set(`actions.${part}.tap_action`, v) })}
          ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: cfg?.hold_action, defaultLabel: t("tap.none"), onChange: (v) => this.set(`actions.${part}.hold_action`, v) })}
          <span class="hint">${t("editor.gesture_hint")}</span>`;
      }
      case "curve":
        return curveFields({ hass: this.hass, t }, c, (patch) => {
          for (const [k, v] of Object.entries(patch)) this.set(k, v);
        });
      case "content":
        // Venkovní teplota vpravo nahoře (připomínka 153), volby jako záhlaví karty Topení.
        return html`${switchField({ label: t("editor.item_show_name"), checked: c.show_name !== false && c.title !== "", onChange: (v) => { if (v && c.title === "") this.set("title", undefined); this.set("show_name", v ? undefined : false); } })}
          ${c.show_name === false || c.title === "" ? nothing : textField({ label: t("curve.ed_title"), value: c.title, placeholder: t("curve.title"), onChange: (v) => this.set("title", v || undefined) })}
          <div class="group">
            <p class="group-head">${t("heat.ed_head_outdoor")}</p>
            ${switchField({ label: t("curve.ed_outdoor_header"), checked: c.outdoor_header === true, hint: c.outdoor_entity ? t("curve.ed_outdoor_header_hint") : t("curve.ed_outdoor_need"), onChange: (v) => this.set("outdoor_header", v || undefined) })}
            ${c.outdoor_header
              ? html`${segmentedField<string>({ label: t("heat.ed_outdoor_show"), value: c.outdoor_show ?? "both", options: [{ value: "both", label: t("heat.show_both_icon_value") }, { value: "icon", label: t("heat.show_icon") }, { value: "value", label: t("heat.show_value") }], onChange: (v) => this.set("outdoor_show", v === "both" ? undefined : v) })}
                  ${c.outdoor_show !== "icon"
                    ? html`${switchField({ label: t("heat.ed_outdoor_label"), checked: c.outdoor_label !== false, onChange: (v) => this.set("outdoor_label", v ? undefined : false) })}
                        ${c.outdoor_label !== false ? textField({ label: t("heat.ed_outdoor_label_text"), value: c.outdoor_label || undefined, placeholder: t("heat.outdoor"), onChange: (v) => this.set("outdoor_label", v || undefined) }) : nothing}`
                    : nothing}`
              : nothing}
          </div>
          <div class="group">
            <p class="group-head">${t("curve.ed_measured")}</p>
            ${entityField({ hass: this.hass, label: t("curve.ed_measured_entity"), value: c.measured_entity, domains: ["sensor"], onChange: (v) => this.set("measured_entity", v || undefined) })}
            ${c.measured_entity
              ? segmentedField<string>({
                  label: t("curve.ed_measured_hours"),
                  value: String([24, 72, 168].includes(Number(c.measured_hours)) ? c.measured_hours : 72),
                  options: [{ value: "24", label: t("graph.p_24h") }, { value: "72", label: t("curve.h72") }, { value: "168", label: t("graph.p_7d") }],
                  onChange: (v) => this.set("measured_hours", v === "72" ? undefined : Number(v)),
                })
              : nothing}
            <span class="hint">${c.outdoor_entity ? t("curve.ed_measured_hint") : t("curve.ed_outdoor_need")}</span>
          </div>`;
      case "parts":
        return undefined;
      case "layout":
        return html`${this.widthField()}
          ${segmentedField<"normal" | "compact">({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" ? "compact" : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
            ],
            onChange: (v) => this.set("layout", v === "compact" ? v : undefined),
          })}
          ${c.layout === "compact" ? html`<span class="hint">${t("curve.compact_hint")}</span>` : nothing}`;
      case "advanced":
        return this.renderAdvanced([]);
      default:
        return super.renderSection(id);
    }
  }
}
