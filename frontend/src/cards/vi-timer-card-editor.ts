// Editor karty Časovač: sdílené bloky editoru (Vzhled, Chování, Pokročilé…), v Předvolbách a hodnotách délky
// časovače, +N min a Zrušit; v Rozložení podoba a prvky. Délky se zapisují jako u časovače vypnutí TV (Média).
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { TIMER_DURATIONS, timerDurations, type TimerCardConfig } from "./vi-timer-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import type { ActionItem } from "../core/entity-actions";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViTimerCardEditor extends ViModeCardEditor {
  protected presetsLayoutDefault(): "rows" | "inline" {
    return "inline";
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["custom"];
  }

  private get tc(): TimerCardConfig {
    return (this.config ?? {}) as TimerCardConfig;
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
    return [...super.extraParts(), "progress"];
  }

  protected defaultPresetItems(): ActionItem[] {
    const e = this.tc.entity;
    return e ? timerDurations(this.tc).map((m) => ({ entity: e, action: "start", value: m, name: `${m} min` }) as ActionItem) : [];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width"]) this.set(k, undefined);
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.tc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("timer.ed_entity"), value: c.entity, domains: ["timer"], onChange: (v) => this.set("entity", v) })}
          <span class="hint">${t("timer.ed_entity_hint")}</span>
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
          ${textField({
            label: t("timer.ed_durations"),
            value: Array.isArray(c.durations) ? c.durations.join(", ") : undefined,
            placeholder: TIMER_DURATIONS.join(", "),
            hint: t("timer.ed_durations_hint"),
            onChange: (v) => {
              const list = String(v ?? "").split(/[,;\s]+/).map(Number).filter((x) => Number.isFinite(x) && x > 0);
              this.set("durations", list.length ? timerDurations({ durations: list }) : undefined);
            },
          })}
          ${numberField({ label: t("timer.ed_add"), value: c.add_minutes, min: 0, max: 60, step: 1, placeholder: 1, hint: t("timer.ed_add_hint"), onChange: (v) => this.set("add_minutes", v) })}
          ${switchField({ label: t("timer.cancel"), checked: c.cancel !== false, onChange: (v) => this.set("cancel", v ? undefined : false) })}
          ${numberField({ label: t("timer.ed_done"), value: c.done_seconds, min: 0, max: 3600, step: 10, placeholder: 120, hint: t("timer.ed_done_hint"), onChange: (v) => this.set("done_seconds", v) })}
          ${super.renderSection(id)}
        `;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t("timer.ed_progress"), checked: el("progress") !== false, onChange: (v) => this.set("elements.progress", v ? undefined : false) })}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${switchField({ label: t("timer.ed_power"), checked: el("power_button") !== false, onChange: (v) => this.set("elements.power_button", v ? undefined : false) })}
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
          <span class="hint">${t("timer.ed_layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
