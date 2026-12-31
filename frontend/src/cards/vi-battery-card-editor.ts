// Editor karty Baterie: sdílený editor karty Entity bez ručních řádků; v Entitě práh, jen slabé, řazení, hledání,
// vlastní baterie (Blok 2, sdílený seznam entit jako Kamery) a výjimky.
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViEntitiesCardEditor } from "./vi-entities-card-editor";
import type { BatteryCardConfig } from "./vi-battery-card";
import type { SectionId } from "../editor/editor-base";
import { numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityListBlock } from "../editor/entity-list";

export class ViBatteryCardEditor extends ViEntitiesCardEditor {
  @state() private openBat = -1;

  private get bc(): BatteryCardConfig {
    return (this.config ?? {}) as BatteryCardConfig;
  }

  /** Řádky karta skládá sama: sekce Řádky odpadá. */
  protected hasSwitchAll(): boolean {
    return false;
  }

  protected sectionIds(): SectionId[] {
    return super.sectionIds().filter((s) => s !== "rows");
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.bc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    if (id === "entity")
      return html`
        ${numberField({ label: t("battery.ed_low"), value: c.low, min: 1, max: 99, step: 1, placeholder: 20, hint: t("battery.ed_low_hint"), onChange: (v) => this.set("low", v) })}
        ${switchField({ label: t("battery.ed_only_low"), checked: c.only_low === true, hint: t("battery.ed_only_low_hint"), onChange: (v) => this.set("only_low", v || undefined) })}
        ${segmentedField<"level" | "name">({
          label: t("battery.ed_sort"),
          value: c.sort === "name" ? "name" : "level",
          options: [
            { value: "level", label: t("battery.ed_sort_level") },
            { value: "name", label: t("battery.ed_sort_name") },
          ],
          onChange: (v) => this.set("sort", v === "name" ? v : undefined),
        })}
        ${numberField({ label: t("battery.ed_max"), value: c.max_rows, min: 1, max: 100, step: 1, hint: t("battery.ed_max_hint"), placeholder: null, onChange: (v) => this.set("max_rows", v) })}
        ${switchField({ label: t("battery.ed_find"), checked: c.auto_find !== false, hint: t("battery.ed_find_hint"), onChange: (v) => this.set("auto_find", v ? undefined : false) })}
        ${textField({
          label: t("battery.ed_exclude"),
          value: Array.isArray(c.exclude) ? c.exclude.join(", ") : undefined,
          note: t("battery.ed_exclude_ph"),
          hint: t("battery.ed_exclude_hint"),
          onChange: (v) => {
            const list = String(v ?? "").split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
            this.set("exclude", list.length ? list : undefined);
          },
        })}
        ${entityListBlock({
          t,
          hass: this.hass,
          title: t("battery.ed_own"),
          hint: t("battery.ed_own_hint"),
          value: c.entities,
          domains: ["sensor", "binary_sensor"],
          itemLabel: t("battery.ed_battery"),
          addLabel: t("battery.ed_add"),
          removeLabel: t("battery.ed_remove"),
          open: this.openBat,
          onOpen: (i) => (this.openBat = i),
          onChange: (v) => this.set("entities", v),
        })}
      `;
    if (id === "advanced") return this.renderAdvanced(["low", "exclude"]);
    return super.renderSection(id);
  }
}
