// Editor karty Termostat: bloky z editoru karty Režim (24. 11. 2026, návrh
// https://claude.ai/artifact/AWGtZp46PK7MM5DEo1z7ba). Entity: termostat a vlastní čidlo. Obsah:
// název, stav (činnost a teplota), „nyní“ pod cílem, podtitul. Chování, Předvolby a hodnoty
// (předvolby termostatu automaticky), nové sekce Ovladač (značka, druhý oblouk) a Režimy, Graf,
// Vzhled (Posuvníky + druhý oblouk se stejnými volbami jako hlavní), Rozložení a Pokročilé.
import { graphFields } from "../editor/graph-fields";
import { windowField } from "../editor/window-field";
import { deviceBatteryBlock } from "../editor/device-blocks";
import type { DeviceChipsConfig } from "../parts/device-info";
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { thermoFind, MODE_ICONS, THERMOSTAT_DOMAINS, humanMode, type ThermostatCardConfig } from "./vi-thermostat-card";
import { orderList } from "../editor/order-list";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { inheritedValue } from "../editor/appearance";
import { entityField, numberField, segmentedField, switchField, textField, tokenField } from "../editor/fields";
import { switchBlock } from "../editor/row-drag";
import { entityArea, entityName } from "../core/entity-filter";
import type { ActionItem } from "../core/entity-actions";
import type { TokenGroup } from "../tokens/tokens";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { consumablesListBlock, consumablesLowField, consumablesShowField, pictureSizeField } from "../editor/device-blocks";


export class ViThermostatCardEditor extends ViModeCardEditor {
  protected hasStatusChips(): boolean {
    return true;
  }

  protected modeGroupsSection(): SectionId | undefined {
    return "modes";
  }

  /** Překlad, nebo náhradní text, když klíč chybí. */
  private tOr(key: string, fallback: string): string {
    const v = this.t(key);
    return v === key ? fallback : v;
  }

  protected hasButtonRows(): boolean {
    return true;
  }

  protected buttonsWidthDefault(): "auto" | "fixed" {
    return "auto";
  }

  private modeName(m: string): string {
    return this.hass?.localize?.(`component.climate.entity_component._.state.${m}`) || this.tOr(`thermo.mode_${m}`, humanMode(m, (k, f) => this.tOr(k, f)));
  }

  private get tc(): ThermostatCardConfig {
    return (this.config ?? {}) as ThermostatCardConfig;
  }

  /** Bloky vzoru vidí termostat jako kruhový ovladač cílové teploty. */
  protected get cfg(): ModeCardConfig {
    const c = this.tc;
    return { ...c, dial_entity: c.entity, dial_attribute: "temperature", slider_entity: undefined } as ModeCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.tc.layout === "minimal" ? "quarter" : this.tc.layout === "compact" ? "third" : "half";
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "dial", "modes", "graph", "appearance", "layout", "advanced"];
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls", "switches", ...(this.tc.graph?.show ? (["graph"] as TokenGroup[]) : [])];
  }

  protected extraParts(): CardSection[] {
    const c = this.tc;
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const fan = Array.isArray(st?.attributes?.fan_modes) || Array.isArray(st?.attributes?.swing_modes);
    return [...super.extraParts(), ...(c.modes?.show !== false ? (["modes"] as CardSection[]) : []), ...(fan ? (["fan"] as CardSection[]) : []), ...(c.schedule ? (["schedule"] as CardSection[]) : []), ...(c.graph?.show ? (["graph"] as CardSection[]) : [])];
  }

  protected defaultPresetItems(): ActionItem[] {
    const st = this.tc.entity ? this.hass?.states?.[this.tc.entity] : undefined;
    const list = st?.attributes?.preset_modes;
    if (!Array.isArray(list)) return [];
    return (list as string[]).filter((p) => p !== "none").map((p) => ({ entity: this.tc.entity, action: "select_option", option: p, name: this.tOr(`thermo.preset_${p}`, p) }) as ActionItem);
  }

  protected hasSecondArc(): boolean {
    return !!this.tc.second && this.tc.second !== "none";
  }

  /** Vzhled → Posuvníky: značka aktuální teploty. */
  protected controlsExtra(): TemplateResult | typeof nothing {
    const style = (this.tc.style ?? {}) as Record<string, string>;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    if (this.tc.marker === false) return nothing;
    return html`<div class="group">
      ${tokenField({
        name: "dial-marker-color",
        label: t("thermo.marker_color"),
        value: style["dial-marker-color"],
        inherited: inheritedValue("dial-marker-color"),
        color: true,
        t,
        onChange: (v) => {
          const next = { ...style };
          if (v === undefined) delete next["dial-marker-color"];
          else next["dial-marker-color"] = v;
          this.set("style", Object.keys(next).length ? next : undefined);
        },
      })}
    </div>`;
  }

  /** Rozbalená položka seznamů režimů, ventilátoru a výkyvu (komenty 453–458: nastavení u položky). */
  private openItem: Record<string, string | undefined> = {};

  private itemOf(key: string, body?: (m: string) => unknown) {
    return {
      open: this.openItem[key],
      setOpen: (m: string | undefined) => {
        this.openItem = { ...this.openItem, [key]: m };
        this.requestUpdate();
      },
      body,
    };
  }

  /** Animace podle stavu režimu (návrh 32, bod 2) – v rozbaleném řádku režimu (komenty 453–458). */
  private modeRules(m: string): TemplateResult {
    const c = this.tc;
    return html`<p class="group-title">${this.t("looks.rules_title")}</p>
      ${renderAnimRules({
        hass: this.hass,
        t: (key, v) => this.t(key, v),
        rules: c.modes?.rules?.[m],
        key: `thmode-${m}`,
        entityHint: this.t("looks.rules_card_entity"),
        fallbackEntity: c.entity,
        onChange: (r) => {
          const next = { ...(c.modes?.rules ?? {}) };
          if (r && r.length) next[m] = r;
          else delete next[m];
          this.set("modes.rules", Object.keys(next).length ? next : undefined);
        },
      })}`;
  }

  private openWear = -1;

  /** Vlhkost, venkovní teplota a baterie zařízení s nápovědou „Nalezeno: …“ (návrh 45 bod 4). */
  private foundFields(): TemplateResult {
    const c = this.tc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const found = c.auto_find ? thermoFind(this.hass, c.entity) : {};
    const hint = (id: string | undefined, own: string | undefined) => (id && !own ? html`<span class="hint">${t("robot.ed_found", { list: String(this.hass?.states?.[id]?.attributes?.friendly_name ?? id) })}</span>` : nothing);
    return html`${switchField({ label: t("thermo.ed_find"), checked: c.auto_find === true, hint: t("thermo.ed_find_hint"), onChange: (v) => this.set("auto_find", v ? true : undefined) })}
      ${entityField({ hass: this.hass, label: t("thermo.ed_humidity"), value: c.humidity_entity, domains: ["sensor"], onChange: (v) => this.set("humidity_entity", v || undefined) })}
      ${hint(found.humidity, c.humidity_entity)}
      ${entityField({ hass: this.hass, label: t("thermo.ed_outdoor"), value: c.outdoor_entity, domains: ["sensor"], onChange: (v) => this.set("outdoor_entity", v || undefined) })}
      ${hint(found.outdoor, c.outdoor_entity)}
      ${c.auto_find || (c as DeviceChipsConfig).battery_entity ? deviceBatteryBlock(t, this.hass, c.entity, c as DeviceChipsConfig, (p, v) => this.set(p, v)) : nothing}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.tc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("thermo.ed_entity"), value: c.entity, domains: THERMOSTAT_DOMAINS, onChange: (v) => this.set("entity", v) })}
          ${entityField({ hass: this.hass, label: t("thermo.ed_temp"), value: c.temperature_entity, domains: ["sensor"], onChange: (v) => this.set("temperature_entity", v || undefined) })}
          <span class="hint">${t("thermo.ed_temp_hint")}</span>
          ${entityField({ hass: this.hass, label: t("thermo.ed_schedule"), value: c.schedule, domains: ["schedule", "switch"], onChange: (v) => this.set("schedule", v || undefined) })}
          <span class="hint">${t("thermo.ed_schedule_hint")}</span>
          ${windowField({ t, hass: this.hass, value: c.window_entities, onChange: (v) => this.set("window_entities", v) })}
          ${this.foundFields()}
          ${consumablesListBlock({ t, hass: this.hass, value: c.consumables, open: this.openWear, hint: t("editor.wear_hint"), onOpen: (i) => { this.openWear = i; this.requestUpdate(); }, onChange: (v) => this.set("consumables", v) })}
        `;
      case "content": {
        const on = (k: "name" | "state" | "current" | "subtitle") => c.texts?.[k] !== false;
        const hasAction = typeof st?.attributes?.hvac_action === "string";
        const toggle = (k: "name" | "state" | "current" | "subtitle", label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: on(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${on(k) && field ? field : nothing}
        </div>`;
        return html`
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", t("thermo.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }))}
          ${on("state") && hasAction ? switchField({ label: t("thermo.text_last"), checked: c.texts?.last_active === true, hint: t("thermo.text_last_hint"), onChange: (v) => this.set("texts.last_active", v || undefined) }) : nothing}
          ${toggle("current", t("thermo.text_current"))}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
        `;
      }
      case "dial":
        return html`
          ${switchField({ label: t("thermo.marker_show"), checked: c.marker !== false, hint: t("thermo.marker_hint"), onChange: (v) => this.set("marker", v ? undefined : false) })}
          ${segmentedField<"none" | "current" | "entity">({
            label: t("thermo.second"),
            value: c.second ?? "none",
            options: [
              { value: "none", label: t("thermo.second_none") },
              { value: "current", label: t("thermo.second_current") },
              { value: "entity", label: t("thermo.second_entity") },
            ],
            onChange: (v) => this.set("second", v === "none" ? undefined : v),
          })}
          ${c.second === "entity"
            ? html`${entityField({ hass: this.hass, label: t("thermo.second_entity"), value: c.second_entity, onChange: (v) => this.set("second_entity", v || undefined) })}
                ${numberField({ label: t("thermo.second_min"), value: c.second_min, placeholder: 0, onChange: (v) => this.set("second_min", v) })}
                ${numberField({ label: t("thermo.second_max"), value: c.second_max, placeholder: 100, onChange: (v) => this.set("second_max", v) })}`
            : nothing}
          <span class="hint">${t("thermo.second_hint")}</span>
        `;
      case "modes": {
        const all = Array.isArray(st?.attributes?.hvac_modes) ? (st!.attributes.hvac_modes as string[]) : [];
        const fans = Array.isArray(st?.attributes?.fan_modes) ? (st!.attributes.fan_modes as string[]) : [];
        const swings = Array.isArray(st?.attributes?.swing_modes) ? (st!.attributes.swing_modes as string[]) : [];
        const lab = (kind: string, m: string) => this.hass?.localize?.(`component.climate.entity_component._.state_attributes.${kind}.state.${m}`) || humanMode(m, (k, f) => this.tOr(k, f));
        return html`
          ${switchBlock({
            label: t("editor.section_modes"),
            checked: c.modes?.show !== false,
            onChange: (v) => this.set("modes.show", v ? undefined : false),
            body: () => html`${segmentedField<"buttons" | "menu" | "auto">({
                  label: t("thermo.modes_display"),
                  value: c.modes?.display ?? "buttons",
                  options: [
                    { value: "buttons", label: t("thermo.modes_buttons") },
                    { value: "menu", label: t("thermo.modes_menu") },
                    { value: "auto", label: t("thermo.modes_auto") },
                  ],
                  onChange: (v) => this.set("modes.display", v === "buttons" ? undefined : v),
                })}
                ${c.modes?.display === "auto" ? html`<span class="hint">${t("thermo.modes_auto_hint")}</span>` : nothing}
                <p class="group-title">${t("thermo.modes_which")}</p>
                ${all.length
                  ? orderList({ all, list: c.modes?.list, name: (m) => c.modes?.names?.[m] || this.modeName(m), original: (m) => this.modeName(m), icon: (m) => MODE_ICONS[m], names: c.modes?.names, onRename: (v) => this.set("modes.names", v), onSave: (v) => this.set("modes.list", v), item: this.itemOf("modes", (m) => this.modeRules(m)), t: (k) => this.t(k) })
                  : html`<span class="hint">${t("thermo.modes_none")}</span>`}`,
          })}
          ${fans.length
            ? switchBlock({
                label: t("thermo.fan_show"),
                checked: c.modes?.fan !== false,
                onChange: (v) => this.set("modes.fan", v ? undefined : false),
                body: () => orderList({ all: fans, list: c.modes?.fan_list, name: (m) => c.modes?.fan_names?.[m] || lab("fan_mode", m), original: (m) => lab("fan_mode", m), names: c.modes?.fan_names, onRename: (v) => this.set("modes.fan_names", v), onSave: (v) => this.set("modes.fan_list", v), item: this.itemOf("fan"), t: (k) => this.t(k) }),
              })
            : nothing}
          ${swings.length
            ? switchBlock({
                label: t("thermo.swing_show"),
                checked: c.modes?.swing !== false,
                onChange: (v) => this.set("modes.swing", v ? undefined : false),
                body: () => orderList({ all: swings, list: c.modes?.swing_list, name: (m) => c.modes?.swing_names?.[m] || lab("swing_mode", m), original: (m) => lab("swing_mode", m), names: c.modes?.swing_names, onRename: (v) => this.set("modes.swing_names", v), onSave: (v) => this.set("modes.swing_list", v), item: this.itemOf("swing"), t: (k) => this.t(k) }),
              })
            : nothing}
          <span class="hint">${t("thermo.range_hint")}</span>
          ${this.buttonsWidthField()}
        `;
      }
      case "graph": {
        const g = c.graph ?? {};
        return html`
          ${switchBlock({
            label: t("editor.section_graph"),
            checked: g.show === true,
            onChange: (v) => this.set("graph.show", v || undefined),
            body: () => html`<span class="hint">${t("thermo.graph_hint")}</span>
              ${graphFields({
                t,
                hass: this.hass,
                g,
                set: (k, v) => this.set(`graph.${k}`, v),
                unit: "°C",
                forecast: true,
                single: { value: (this.config?.style as Record<string, string> | undefined)?.["graph-color"], onChange: (v) => this.setStyleToken("graph-color", v) },
                forecastHint: html`<span class="hint">${t("thermo.g_forecast_hint")}</span>`,
              })}`,
          })}
        `;
      }
      case "behavior":
        return html`${super.renderSection(id) ?? nothing}${(c.consumables ?? []).length ? consumablesLowField(t, c, (p, v) => this.set(p, v)) : nothing}`;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${(c.consumables ?? []).length && c.layout !== "compact" && c.layout !== "minimal" ? consumablesShowField(t, c, (p, v) => this.set(p, v)) : nothing}
          ${switchField({ label: t("editor.el_power"), checked: el("power_button") !== false, onChange: (v) => this.set("elements.power_button", v ? undefined : false) })}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${switchField({ label: t("editor.el_dial"), checked: el("dial") !== false, onChange: (v) => this.set("elements.dial", v ? undefined : false) })}
          ${switchField({ label: t("thermo.el_stepper"), checked: el("stepper") !== false, onChange: (v) => this.set("elements.stepper", v ? undefined : false) })}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => {
            if (v && c.presets === false) this.set("presets", undefined);
            this.set("elements.presets", v ? undefined : false);
          } })}
          ${switchField({ label: t("editor.section_modes"), checked: el("modes") !== false, onChange: (v) => this.set("elements.modes", v ? undefined : false) })}
          ${this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${c.layout === "compact" || c.layout === "minimal" ? nothing : this.renderOrder()}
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
          <span class="hint">${t("thermo.layout_hint")}</span>
          ${c.layout === "picture" ? switchField({ label: t("editor.picture_name"), checked: (c.texts as { name?: unknown } | undefined)?.name === true, hint: t("editor.picture_hint"), onChange: (v) => this.set("texts.name", v ? true : undefined) }) : nothing}
          ${c.layout === "picture" ? pictureSizeField({ t, value: (c as { picture_size?: unknown }).picture_size, onChange: (v) => this.set("picture_size", v) }) : nothing}
          ${c.layout === "compact" || c.layout === "minimal" ? nothing : this.dialTypeField()}
          ${c.layout === "compact" ? switchField({ label: t("thermo.compact_slider"), checked: c.compact_slider === true, hint: t("thermo.compact_slider_hint"), onChange: (v) => this.set("compact_slider", v || undefined) }) : nothing}
          ${c.layout === "compact" && c.compact_slider === true ? segmentedField<string>({ label: t("editor.slider_color"), value: c.slider_color ?? "accent", options: [{ value: "accent", label: t("editor.slider_color_accent") }, { value: "value", label: t("editor.slider_color_value") }], onChange: (v) => this.set("slider_color", v === "accent" ? undefined : v) }) : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "temperature_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
