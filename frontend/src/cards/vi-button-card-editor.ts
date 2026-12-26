// Editor karty One button: bloky z editoru karty Režim (vzor), které tlačítko má (24. 11. 2026):
// Entity, Obsah (Ikona, Název a Stav s přepínači), Chování (potvrzení, ťuknutí a podržení), Vzhled
// (bez posuvníků, přepínačů a předvoleb; nový blok Obrys karty podle ikony; animace podle stavu karty
// i ikony v Efektech), Rozložení a Pokročilé. Sekce Předvolby a hodnoty se nezobrazí.
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { BUTTON_TEXT_SPECS, buttonShows, buttonWide, type ButtonCardConfig } from "./vi-button-card";
import type { CardWidth } from "../core/card-base";
import { SECTIONS, type SectionId } from "../editor/editor-base";
import { entityField, segmentedField, selectField, switchField, textField, tokenField } from "../editor/fields";
import { alarmModes } from "../parts/alarm-control";
import { actionField } from "../editor/action-field";
import { confirmField, confirmHoursField } from "../editor/confirm-field";
import { inheritedValue } from "../editor/appearance";
import { entityName } from "../core/entity-filter";
import type { TextSpec } from "../core/text-styles";
import type { TokenGroup, TokenName } from "../tokens/tokens";

export class ViButtonCardEditor extends ViModeCardEditor {
  protected hasBlocks(): boolean {
    return false;
  }

  /** Tlačítko unese i čtvrtinu šířky. */
  protected minWidth(): CardWidth {
    return "quarter";
  }

  protected sectionIds(): SectionId[] {
    return [...SECTIONS];
  }

  /** Další hodnoty pod stavem: nejvýš dvě (návrh 30, bod 11). */
  protected maxValues(): number {
    return 2;
  }

  protected hasPresetBlock(): boolean {
    return false;
  }

  /** Pravidla switch_rules u tlačítka rozsvítí celou kartu. */
  protected switchRulesLabel(): string {
    return this.t("editor.anim_card");
  }

  protected textSpecs(): TextSpec[] {
    return BUTTON_TEXT_SPECS;
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons"];
  }

  protected hiddenTokens(): TokenName[] {
    return ["color-panel", "radius-panel", "radius-preset", "radius-button-from", "radius-button", "space-button-gap"];
  }

  /** Tvar karty → Obrys karty: podle ikony (výchozí), výchozí zaoblení karty, nebo vlastní. */
  protected shapeExtra(): TemplateResult {
    const style = (this.cfg.style ?? {}) as Record<string, string>;
    const put = (name: TokenName, v: string | undefined) => {
      const next = { ...style };
      if (v === undefined) delete next[name];
      else next[name] = v;
      this.set("style", next);
    };
    const from = style["radius-button-from"] ?? inheritedValue("radius-button-from");
    const mode = from === "card" || from === "custom" ? from : "icon";
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`<div class="group">
      ${segmentedField<"icon" | "card" | "custom">({
        label: this.t("button.outline"),
        value: mode,
        options: [
          { value: "icon", label: this.t("button.outline_icon") },
          { value: "card", label: this.t("button.outline_card") },
          { value: "custom", label: this.t("button.outline_custom") },
        ],
        onChange: (v) => put("radius-button-from", v === "icon" ? undefined : v),
      })}
      ${mode !== "card"
        ? tokenField({ name: "space-button-gap", label: this.t("button.outline_gap"), value: style["space-button-gap"], inherited: inheritedValue("space-button-gap"), t, onChange: (v) => put("space-button-gap", v) })
        : nothing}
      ${mode === "custom"
        ? tokenField({ name: "radius-button", label: this.t("button.outline_radius"), value: style["radius-button"], inherited: inheritedValue("radius-button"), t, onChange: (v) => put("radius-button", v) })
        : nothing}
      <span class="hint">${this.t(`button.outline_${mode}_hint`)}</span>
    </div>`;
  }

  /** Přepínač textu v Obsahu: zapíše všechny tři volby (texts) a starší show / show_name smaže. */
  private setShown(key: "icon" | "name" | "state", on: boolean): void {
    const c = (this.config ?? {}) as ButtonCardConfig;
    const now = buttonShows(c);
    const next = { ...now, [key]: on };
    // Aspoň ikona nebo stav (jinak by tlačítko bylo prázdné).
    if (!next.icon && !next.state) next[key === "icon" ? "state" : "icon"] = true;
    this.set("show", undefined);
    this.set("show_name", undefined);
    this.set("texts", { ...(c.texts ?? {}), icon: next.icon ? undefined : false, name: next.name === buttonWide(c) ? undefined : next.name, state: next.state ? true : undefined });
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = (this.config ?? {}) as ButtonCardConfig;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const alarm = !!c.entity?.startsWith("alarm_control_panel.");
    const arms = alarm ? alarmModes(undefined, st?.attributes as Record<string, unknown> | undefined).filter((m) => m !== "disarm") : ([] as string[]);
    switch (id) {
      case "entity":
        return entityField({
          hass: this.hass,
          label: t("button.ed_entity"),
          value: c.entity,
          onChange: (v) => {
            this.set("entity", v);
            // Zámek: předvyplněné potvrzení odemknutí (návrh 35, bod 4; jako karta Zámek).
            if (v?.startsWith("lock.") && !c.confirm && !(c.entity ?? "").startsWith("lock.")) this.set("confirm", { turn_on: true });
          },
        });
      case "content": {
        const shows = buttonShows(c);
        const toggle = (key: "icon" | "name" | "state", label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: shows[key], onChange: (v) => this.setShown(key, v) })}
          ${shows[key] && field ? field : nothing}
        </div>`;
        return html`
          ${toggle("icon", t("editor.text_icon"))}
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", t("editor.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }))}
          ${switchField({ label: t("switch.ed_changed"), checked: c.texts?.changed === true, hint: t("switch.ed_changed_hint"), onChange: (v) => this.set("texts.changed", v || undefined) })}
        `;
      }
      case "behavior":
        return html`
          ${c.entity && ["scene", "script", "button", "input_button", "automation"].includes(c.entity.split(".")[0])
            ? switchField({ label: t("editor.run_feedback"), checked: (c as { run_feedback?: boolean }).run_feedback === true, hint: t("editor.run_feedback_hint"), onChange: (v) => this.set("run_feedback", v ? true : undefined) })
            : nothing}
          ${alarm
            ? html`${selectField({
                label: t("alarm.ed_button_mode"),
                value: c.alarm_mode && arms.includes(c.alarm_mode as string) ? c.alarm_mode : arms.includes("away") ? "away" : (arms[0] ?? "away"),
                options: arms.map((m) => ({ value: m, label: t(`alarm.${m}`) })),
                onChange: (v) => this.set("alarm_mode", v || undefined),
              })}<span class="hint">${t("alarm.ed_button_mode_hint")}</span>`
            : nothing}
          ${confirmField({
            t,
            id: c.entity,
            value: c.confirm,
            keys: ["turn_on", "turn_off"],
            defaults: c.entity?.startsWith("lock.")
              ? { turn_on: t("lock.confirm_unlock"), turn_off: t("lock.confirm_lock"), change: t("confirm.change") }
              : alarm
                ? { turn_on: t("alarm.confirm_arm"), turn_off: t("alarm.confirm_disarm"), change: t("confirm.change") }
                : { turn_on: t("confirm.turn_on"), turn_off: t("confirm.turn_off"), change: t("confirm.change") },
            hint: t("editor.confirm_vars"),
            label: c.entity?.startsWith("lock.") ? t("lock.ed_confirm") : alarm ? t("alarm.ed_confirm") : t("editor.confirm_main"),
            onChange: (v) => this.set("confirm", v),
          })}
          ${confirmHoursField({ t, value: c.confirm_hours, onChange: (v) => this.set("confirm_hours", v) })}
          ${this.allowedField()}
          <div class="group-title">${t("editor.gestures")}</div>
          ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: c.actions?.icon?.tap_action, defaultLabel: t("tap.toggle"), onChange: (v) => this.set("actions.icon.tap_action", v) })}
          ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: c.actions?.icon?.hold_action, defaultLabel: t("tap.more-info"), onChange: (v) => this.set("actions.icon.hold_action", v) })}
          <span class="hint">${t("editor.gesture_hint")}</span>
        `;
      case "values":
        return this.valuesBlock();
      case "parts":
        return undefined;
      case "layout":
        return html`${this.widthField()}<p class="hint">${t("width.hint")}</p>`;
      default:
        return super.renderSection(id);
    }
  }
}
