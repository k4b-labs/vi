// Editor karty Energie: editor Topení s energetickými částmi (FVE, střídač, síť, baterie, dům, spotřebič).
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViHeatingCardEditor } from "./vi-heating-card-editor";
import type { SectionId } from "../editor/editor-base";
import { segmentedField } from "../editor/fields";
import { actionField } from "../editor/action-field";
import { ENERGY_TEXT_SPECS } from "./vi-heating-card";
import type { TextSpec } from "../core/text-styles";
import type { PartType } from "../parts/heat-schema";
import type { StatusKind } from "../parts/status-chips";

export class ViEnergyCardEditor extends ViHeatingCardEditor {
  protected ductHintKey(): string {
    return "heat.img_duct_hint";
  }

  @state() private gesturePart: "name" | "graph" = "name";

  /** Chování (návrh 14, bod 4): ťuknutí a podržení na název a graf; zařízení a pilulky mají své u sebe. */
  protected sectionIds(): SectionId[] {
    return ["schema", "content", "behavior", "appearance", "layout", "advanced"];
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    if (id !== "behavior") return super.renderSection(id);
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const part = this.gesturePart;
    const cfg = ((this.config as { actions?: Record<string, { tap_action?: never; hold_action?: never }> } | undefined)?.actions ?? {})[part];
    return html`<div class="group-title">${t("editor.gestures")}</div>
      ${segmentedField<"name" | "graph">({ label: t("editor.gesture_part"), value: part, options: [{ value: "name", label: t("editor.part_name") }, { value: "graph", label: t("heat.cpart_graph") }], onChange: (v) => (this.gesturePart = v) })}
      ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: cfg?.tap_action, defaultLabel: part === "graph" ? t("heat.tap_energy_page") : t("tap.none"), onChange: (v) => this.set(`actions.${part}.tap_action`, v) })}
      ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: cfg?.hold_action, defaultLabel: t("tap.none"), onChange: (v) => this.set(`actions.${part}.hold_action`, v) })}
      <span class="hint">${t("heat.ed_gesture_devices_hint")}</span>`;
  }

  /** Energie teče, nic se nepotrubí: texty o potrubí mají u Energie vlastní znění (komentář 204). */
  protected t(key: string, vars?: Record<string, string>): string {
    const e = `${key}_energy`;
    const v = super.t(e, vars);
    return v && v !== e ? v : super.t(key, vars);
  }

  /** Písmo: k textům Topení i hodnota dlaždice, štítky a popisky grafu (návrh 14, bod 5). */
  protected textSpecs(): TextSpec[] {
    const ids = new Set(super.textSpecs().map((s) => s.id));
    return ENERGY_TEXT_SPECS.filter((s) => ids.has(s.id) || ["part_value", "tags", "graph"].includes(s.id));
  }

  protected imageAllowed(): boolean {
    return true;
  }

  /** Stavové štítky Energie: tarif, nabíjení, přetoky, výpadek sítě, porucha (komentář 262). */
  protected statusKinds(): StatusKind[] {
    return ["autarky", "tariff", "charging", "export", "outage", "fault", "custom"];
  }

  protected partTypes(): PartType[] {
    return ["pv", "inverter", "grid", "battery", "home", "load", "label"];
  }
}
