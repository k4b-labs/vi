// Editor karty Kalendář a svoz odpadu: sdílené bloky editoru; v Entitě kalendáře (sdílený seznam entit s barvou)
// a svoz odpadu (čidla nebo kalendář svozu, text pro výběr událostí); v Obsahu dny dopředu a počet událostí;
// v Rozložení podoba (normální, zjednodušená, minimalistická, jen svoz), týdenní pás a přidání události.
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import type { CalendarCardConfig } from "./vi-calendar-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { colorField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityListBlock } from "../editor/entity-list";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViCalendarCardEditor extends ViModeCardEditor {
  @state() private openCal = -1;
  @state() private openWaste = -1;

  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["custom"];
  }

  private get kc(): CalendarCardConfig {
    return (this.config ?? {}) as CalendarCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.kc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    const c = this.kc;
    return [...(c.waste?.length ? (["waste"] as CardSection[]) : []), ...(c.week !== false ? (["schedule"] as CardSection[]) : []), "more"];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "waste" ? this.t("calendar.waste") : p === "schedule" ? this.t("calendar.week") : p === "more" ? this.t("calendar.agenda") : undefined;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.kc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "entity":
        return html`
          ${entityListBlock({
            t,
            hass: this.hass,
            title: t("calendar.ed_calendars"),
            hint: t("calendar.ed_calendars_hint"),
            value: c.entities,
            domains: ["calendar"],
            itemLabel: t("calendar.ed_calendar"),
            addLabel: t("calendar.ed_add_calendar"),
            removeLabel: t("calendar.ed_remove"),
            open: this.openCal,
            onOpen: (i) => (this.openCal = i),
            extra: (x, put) => colorField({ label: t("calendar.ed_color"), value: typeof x.color === "string" ? x.color : undefined, inherited: t("calendar.ed_color_auto"), clearLabel: t("editor.use_default"), onChange: (v) => put({ color: v }) }),
            onChange: (v) => this.set("entities", v),
          })}
          ${entityListBlock({
            t,
            hass: this.hass,
            title: t("calendar.waste"),
            hint: t("calendar.ed_waste_hint"),
            value: c.waste,
            domains: ["sensor", "calendar", "input_datetime", "input_number"],
            itemLabel: t("calendar.ed_waste_item"),
            addLabel: t("calendar.ed_add_waste"),
            removeLabel: t("calendar.ed_remove"),
            open: this.openWaste,
            onOpen: (i) => (this.openWaste = i),
            extra: (x, put) => html`${String(x.entity).startsWith("calendar.") ? textField({ label: t("calendar.ed_match"), value: typeof x.match === "string" ? x.match : undefined, placeholder: t("calendar.ed_match_ph"), hint: t("calendar.ed_match_hint"), onChange: (v) => put({ match: v || undefined }) }) : nothing}
            ${colorField({ label: t("calendar.ed_color"), value: typeof x.color === "string" ? x.color : undefined, inherited: t("calendar.ed_color_auto"), clearLabel: t("editor.use_default"), onChange: (v) => put({ color: v }) })}`,
            onChange: (v) => this.set("waste", v),
          })}
        `;
      case "content": {
        const shown = (k: "name" | "state") => c.texts?.[k] !== false;
        return html`
          <div class="text-item">
            ${switchField({ label: t("editor.text_name"), checked: shown("name"), onChange: (v) => this.set("texts.name", v ? undefined : false) })}
            ${shown("name") ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: t("calendar.title"), onChange: (v) => this.set("name", v) }) : nothing}
          </div>
          <div class="text-item">
            ${switchField({ label: t("editor.text_state"), checked: shown("state"), onChange: (v) => this.set("texts.state", v ? undefined : false) })}
            ${shown("state") ? textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }) : nothing}
          </div>
          ${numberField({ label: t("calendar.ed_days"), value: c.days, min: 1, max: 31, step: 1, placeholder: 7, onChange: (v) => this.set("days", v) })}
          ${numberField({ label: t("calendar.ed_max"), value: c.max_events, min: 1, max: 50, step: 1, placeholder: 8, hint: t("calendar.ed_max_hint"), onChange: (v) => this.set("max_events", v) })}
        `;
      }
      case "layout":
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal" | "waste">({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" || c.layout === "waste" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
              { value: "waste", label: t("calendar.ed_layout_waste") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("calendar.ed_layout_hint")}</span>
          ${this.renderOrder()}
          <p class="group-title">${t("editor.elements")}</p>
          ${switchField({ label: t("calendar.week"), checked: c.week !== false, onChange: (v) => this.set("week", v ? undefined : false) })}
          ${switchField({ label: t("calendar.add"), checked: c.add !== false, hint: t("calendar.ed_add_hint"), onChange: (v) => this.set("add", v ? undefined : false) })}
          <button type="button" class="secondary" @click=${() => ["layout", "order", "width", "week", "add"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>
        `;
      case "advanced":
        return this.renderAdvanced(["entities", "waste", "days"]);
      default:
        return super.renderSection(id);
    }
  }
}
