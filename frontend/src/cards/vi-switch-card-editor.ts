// Editor karty Přepínač: bloky z editoru karty Režim (vzor), které přepínač má (24. 11. 2026,
// návrh https://claude.ai/artifact/JXPoZYwMHj8XoH2g9oHCZ8). Entity: přepínač a nepovinný příkon. Obsah:
// texty s přepínači, co ukázat ve stavu, kdy se změnil stav. Chování, Předvolby a hodnoty (s blokem
// Další hodnoty), Vzhled (bez Posuvníků) a Pokročilé ze vzoru; Rozložení bez kruhového posuvníku.
import { pictureSizeField } from "../editor/device-blocks";
import type { StatusKind } from "../parts/status-chips";
import { modeEntityField } from "../editor/mode-entity-field";
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { SWITCH_DOMAINS, switchMinWidth, type SwitchCardConfig } from "./vi-switch-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import type { TokenGroup } from "../tokens/tokens";

export class ViSwitchCardEditor extends ViModeCardEditor {
  protected hasConfirmHours(): boolean {
    return true;
  }

  /** Přepínač (bojler, čerpadlo): tarif, porucha a vlastní (koment 388). */
  protected statusKinds(): StatusKind[] {
    return ["tariff", "fault", "custom"];
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  /** Mini graf příkonu (návrh 30, bod 6). */
  protected miniGraphEntity(): string | undefined {
    return (this.config as SwitchCardConfig | undefined)?.power_entity;
  }

  /** Předvolby Za sebou (návrh 30, bod 7). */
  protected hasPresetsLayout(): boolean {
    return true;
  }

  protected minWidth(): CardWidth {
    return switchMinWidth(this.config as SwitchCardConfig | undefined);
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "switches"];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width"]) this.set(k, undefined);
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = (this.config ?? {}) as SwitchCardConfig;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("switch.ed_entity"), value: c.entity, domains: SWITCH_DOMAINS, onChange: (v) => this.set("entity", v) })}
          ${entityField({ hass: this.hass, label: t("switch.ed_power"), value: c.power_entity, domains: ["sensor"], onChange: (v) => this.set("power_entity", v || undefined) })}
          <span class="hint">${t("switch.ed_power_hint")}</span>
          ${modeEntityField({ hass: this.hass, t, entity: c.mode_entity, value: c, onChange: (p) => Object.entries(p).forEach(([k, v]) => this.set(k, v)) })}
        `;
      case "content": {
        const shown = (k: "name" | "state" | "subtitle") => c.texts?.[k] !== false;
        const toggle = (k: "name" | "state" | "subtitle", label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: shown(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${shown(k) && field ? field : nothing}
        </div>`;
        return html`
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle(
            "state",
            t("editor.text_state"),
            html`${c.power_entity
                ? segmentedField<"power" | "state" | "both">({
                    label: t("switch.ed_state_show"),
                    value: c.state_show ?? "power",
                    options: [
                      { value: "state", label: t("switch.show_state") },
                      { value: "power", label: t("switch.show_power") },
                      { value: "both", label: t("switch.show_both") },
                    ],
                    onChange: (v) => this.set("state_show", v === "power" ? undefined : v),
                  })
                : nothing}
              ${textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) })}
              ${switchField({ label: t("switch.ed_changed"), checked: c.texts?.changed === true, hint: t("switch.ed_changed_hint"), onChange: (v) => this.set("texts.changed", v || undefined) })}`,
          )}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t("switch.el_switch"), checked: el("power_button") !== false, onChange: (v) => this.set("elements.power_button", v ? undefined : false) })}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${this.miniGraphField(t("switch.el_graph"))}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${this.renderOrder()}
        `;
      }
      case "layout": {
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "picture" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" || c.layout === "picture" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "picture", label: t("editor.layout_picture") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("switch.ed_layout_hint")}</span>
          ${c.layout === "picture" ? switchField({ label: t("editor.picture_name"), checked: (c.texts as { name?: unknown } | undefined)?.name === true, hint: t("editor.picture_hint"), onChange: (v) => this.set("texts.name", v ? true : undefined) }) : nothing}
          ${c.layout === "picture" ? pictureSizeField({ t, value: (c as { picture_size?: unknown }).picture_size, onChange: (v) => this.set("picture_size", v) }) : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "power_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
