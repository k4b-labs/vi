// Editor karty Osoba: v Entitě osoby (sdílený seznam entit, u každé čidlo baterie telefonu, jinak se najde u zdroje
// polohy), baterie a od kdy; v Rozložení podoba.
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { PersonCardConfig } from "./vi-person-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, switchField } from "../editor/fields";
import { entityListBlock } from "../editor/entity-list";
import type { TokenGroup } from "../tokens/tokens";

export class ViPersonCardEditor extends ViModeCardEditor {
  @state() private openP = -1;

  private get pc(): PersonCardConfig {
    return (this.config ?? {}) as PersonCardConfig;
  }

  protected minWidth(): CardWidth {
    return "third";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return ["members"];
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.pc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "entity":
        return html`
          ${entityListBlock({
            t,
            hass: this.hass,
            title: t("person.ed_people"),
            hint: t("person.ed_people_hint"),
            value: c.entities ?? (c.entity ? [c.entity] : undefined),
            domains: ["person", "device_tracker"],
            itemLabel: t("person.ed_person"),
            addLabel: t("person.ed_add"),
            removeLabel: t("calendar.ed_remove"),
            open: this.openP,
            onOpen: (i) => (this.openP = i),
            extra: (x, put) => html`${entityField({ hass: this.hass, label: t("person.phone_battery"), value: typeof x.battery_entity === "string" ? x.battery_entity : undefined, domains: ["sensor"], onChange: (v) => put({ battery_entity: v || undefined }) })}
              ${entityField({ hass: this.hass, label: t("person.ed_place"), value: typeof x.place_entity === "string" ? x.place_entity : undefined, domains: ["sensor"], onChange: (v) => put({ place_entity: v || undefined }) })}
              <span class="hint">${t("person.ed_place_hint")}</span>`,
            onChange: (v) => this.set("entities", v),
          })}
          ${switchField({ label: t("person.phone_battery"), checked: c.show_battery !== false, onChange: (v) => this.set("show_battery", v ? undefined : false) })}
          ${c.show_battery !== false ? numberField({ label: t("person.ed_low"), value: c.low, min: 1, max: 99, step: 1, placeholder: 20, onChange: (v) => this.set("low", v) }) : ""}
          ${switchField({ label: t("person.ed_since"), checked: c.show_since !== false, onChange: (v) => this.set("show_since", v ? undefined : false) })}
        `;
      case "parts":
        return undefined;
      case "layout":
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
          <span class="hint">${t("person.ed_layout_hint")}</span>
          ${c.layout === "compact" || c.layout === "minimal"
            ? ""
            : html`${segmentedField<"tiles" | "large">({
                bas: true,
                label: t("person.ed_look"),
                value: c.look === "large" ? "large" : "tiles",
                options: [
                  { value: "tiles", label: t("person.look_tiles") },
                  { value: "large", label: t("person.look_large") },
                ],
                onChange: (v) => this.set("look", v === "large" ? v : undefined),
              })}
              ${segmentedField<"auto" | "custom">({
                bas: true,
                label: t("person.ed_rows"),
                value: c.people_rows === undefined ? "auto" : "custom",
                options: [
                  { value: "auto", label: t("editor.buttons_width_auto") },
                  { value: "custom", label: t("editor.width_custom") },
                ],
                onChange: (v) => this.keepSwitch("people_rows", v === "custom", () => "2"),
              })}
              ${c.people_rows === undefined ? "" : html`<div class="lv-bas">${this.rowsField(c.people_rows, (v) => this.set("people_rows", v ?? "2"))}</div>`}`}
        `;
      case "advanced":
        return this.renderAdvanced(["entities"]);
      default:
        return super.renderSection(id);
    }
  }
}
