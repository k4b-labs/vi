// Editor karty Scény a skripty (1. 12. 2026): bloky z editoru Entity. Sekce Scény = seznam s ⠿
// (Blok 3, rozbalení pod řádkem); nastavení dlaždice je u ní (entita, název, ikona, barva, možnost
// pomocníka, proměnné / přechod, ťuknutí, podržení, potvrzení, animace podle stavu).
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { SCENES_TEXT_SPECS, sceneItems, type ActiveMode, type SceneItem, type ScenesCardConfig } from "./vi-scenes-card";
import { scriptFields } from "../parts/fields-dialog";
import type { CardPart } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import { SECTIONS, type SectionId } from "../editor/editor-base";
import { colorField, entityField, iconField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { actionField } from "../editor/action-field";
import { confirmField, confirmHoursField } from "../editor/confirm-field";
import { sideTapField } from "../editor/side-tap-field";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { entityName } from "../core/entity-filter";
import type { TextSpec } from "../core/text-styles";
import type { TokenGroup } from "../tokens/tokens";

/** „jas: 50, barva: red“ → { jas: 50, barva: "red" } (čísla a true/false převede). */
export function parseVars(s: string): Record<string, unknown> | undefined {
  const out: Record<string, unknown> = {};
  for (const part of s.split(/[,\n]/)) {
    const m = part.match(/^\s*([\w.-]+)\s*[:=]\s*(.*?)\s*$/);
    if (!m) continue;
    const v = m[2];
    out[m[1]] = v === "true" ? true : v === "false" ? false : v !== "" && Number.isFinite(Number(v)) ? Number(v) : v;
  }
  return Object.keys(out).length ? out : undefined;
}

export function formatVars(d: Record<string, unknown> | undefined): string {
  return d && typeof d === "object" ? Object.entries(d).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(", ") : "";
}

export class ViScenesCardEditor extends ViModeCardEditor {
  protected blocksOrdered(): boolean {
    return false;
  }

  protected ownPresetsBlock(): boolean {
    return false;
  }

  @state() private openItem?: number;
  @state() private gesturePart: CardPart = "name";

  private get sc(): ScenesCardConfig {
    return (this.config ?? {}) as ScenesCardConfig;
  }

  protected minWidth(): CardWidth {
    return "quarter";
  }

  protected sectionIds(): SectionId[] {
    const i = SECTIONS.indexOf("behavior") + 1;
    // Předvolby a hodnoty za Scénami: jen Další hodnoty pod záhlavím (návrh 31, bod 7).
    return [...SECTIONS.slice(0, i).filter((s) => s !== "values"), "scenes", "values", ...SECTIONS.slice(i).filter((s) => s !== "values")];
  }

  protected hasPresetBlock(): boolean {
    return false;
  }

  protected textSpecs(): TextSpec[] {
    return SCENES_TEXT_SPECS;
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons"];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "columns", "elements", "width", "group_by", "chips_scroll", "arrange"]) this.set(k, undefined);
  }

  private rawItems(): SceneItem[] {
    return (Array.isArray(this.sc.scenes) ? this.sc.scenes : []).map((r) => (typeof r === "string" ? { entity: r } : (r ?? {})));
  }

  private setItems(list: SceneItem[]): void {
    this.set("scenes", list.map((r) => (Object.keys(r).length === 1 && r.entity ? r.entity : r)));
  }

  private putItem(i: number, patch: Partial<SceneItem>): void {
    this.setItems(this.rawItems().map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  private itemLabel(r: SceneItem): { name: string; icon?: string; text: string; sub: string } {
    const st = r.entity ? this.hass?.states?.[r.entity] : undefined;
    const kind = r.entity ? this.t(`scenes.kind_${["scene", "script", "button", "input_button", "automation"].includes(r.entity.split(".")[0]) ? r.entity.split(".")[0] : "toggle"}`) : r.option ? this.t("scenes.kind_option") : this.t("editor.item_no_entity");
    return {
      name: r.name || (r.entity ? entityName(st, r.entity) : r.option || this.t("scenes.item_new")),
      icon: r.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : r.entity?.startsWith("script.") ? "mdi:script-text-outline" : "mdi:palette-outline"),
      text: "",
      sub: kind,
    };
  }

  private renderItems(): TemplateResult {
    const items = this.rawItems();
    const t = (k: string) => this.t(k);
    const ro = this.openItem !== undefined && items[this.openItem] ? this.openItem : -1;
    const fromHelper = !items.length && sceneItems(this.sc, this.hass).length > 0;
    return html`
      ${items.length
        ? html`<vi-action-list
            .items=${items.map((r) => this.itemLabel(r))}
            .open=${ro}
            .labels=${{ move: t("editor.item_move"), remove: t("scenes.item_remove"), open: t("editor.item_open") }}
            @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
              const next = [...items];
              const [moved] = next.splice(e.detail.from, 1);
              next.splice(e.detail.to, 0, moved);
              if (this.openItem === e.detail.from) this.openItem = e.detail.to;
              this.setItems(next);
            }}
            @item-open=${(e: CustomEvent<{ index: number }>) => (this.openItem = this.openItem === e.detail.index ? undefined : e.detail.index)}
            @item-remove=${(e: CustomEvent<{ index: number }>) => {
              this.openItem = undefined;
              this.setItems(items.filter((_, j) => j !== e.detail.index));
            }}
            >${ro >= 0 ? html`<div slot="open">${this.renderItemEditor(ro, items[ro])}</div>` : nothing}</vi-action-list
          >`
        : html`<p class="hint">${fromHelper ? t("scenes.from_helper") : t("scenes.empty")}</p>`}
      <div class="add-row">
        <button
          type="button"
          class="add"
          @click=${() => {
            this.setItems([...items, { entity: "" }]);
            this.openItem = items.length;
          }}
        >
          + ${t("scenes.add")}
        </button>
      </div>
    `;
  }

  private renderItemEditor(i: number, r: SceneItem): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const set = (patch: Partial<SceneItem>) => this.putItem(i, patch);
    const st = r.entity ? this.hass?.states?.[r.entity] : undefined;
    const d = r.entity?.split(".")[0] ?? "";
    const helper = this.sc.active_entity ? this.hass?.states?.[this.sc.active_entity] : undefined;
    const opts = Array.isArray(helper?.attributes?.options) ? (helper!.attributes.options as unknown[]).map(String) : [];
    const name = r.name || (r.entity ? entityName(st, r.entity) : "");
    return html`<div class="submenu">
      ${entityField({ hass: this.hass, label: t("scenes.item_entity"), value: r.entity, onChange: (v) => set({ entity: v || undefined }) })}
      ${textField({ label: t("editor.item_name"), value: r.name, placeholder: name, onChange: (v) => set({ name: v || undefined }) })}
      ${iconField({ hass: this.hass, label: t("editor.icon"), value: r.icon, placeholder: typeof st?.attributes?.icon === "string" ? st.attributes.icon : "", onChange: (v) => set({ icon: v || undefined }) })}
      ${colorField({ label: t("scenes.item_color"), value: r.color, inherited: "#ffb74d", preview: "var(--vi-state-color)", clearLabel: t("editor.use_default"), hint: t("scenes.item_color_hint"), onChange: (v) => set({ color: v || undefined }) })}
      ${helper && opts.length
        ? selectField({ label: t("scenes.item_option"), value: r.option ?? (opts.includes(name) ? name : ""), options: [{ value: "", label: t("scenes.option_none") }, ...opts.map((o) => ({ value: o, label: o }))], onChange: (v) => set({ option: v || undefined }) })
        : nothing}
      ${d === "scene"
        ? numberField({ label: t("scenes.transition"), value: typeof r.data?.transition === "number" ? r.data.transition : undefined, min: 0, max: 300, step: 0.5, placeholder: null, onChange: (v) => set({ data: v === undefined ? undefined : { ...(r.data ?? {}), transition: v } }) })
        : nothing}
      ${d === "script"
        ? textField({ label: t("scenes.variables"), value: formatVars(r.data), example: "jas: 50, barva: red", onChange: (v) => set({ data: parseVars(v) }) })
        : nothing}
      ${d === "script" ? html`<span class="hint">${t("scenes.variables_hint")}</span>` : nothing}
      ${d === "script"
        ? html`${segmentedField<"auto" | "always" | "never">({
              label: t("scenes.ask_fields"),
              value: r.ask_fields === true ? "always" : r.ask_fields === false ? "never" : "auto",
              options: [
                { value: "auto", label: t("scenes.ask_auto") },
                { value: "always", label: t("scenes.ask_always") },
                { value: "never", label: t("scenes.ask_never") },
              ],
              onChange: (v) => set({ ask_fields: v === "always" ? true : v === "never" ? false : undefined }),
            })}
            <span class="hint">${t(scriptFields(this.hass, r.entity).length ? "scenes.ask_fields_hint" : "scenes.ask_fields_none")}</span>`
        : nothing}
      ${this.sc.group_by === "custom" ? textField({ label: t("scenes.item_group"), value: r.group, note: t("scenes.group_placeholder"), onChange: (v) => set({ group: v || undefined }) }) : nothing}
      <details class="subsec">
        <summary><span>${t("editor.gestures")}</span></summary>
        ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: r.tap_action, defaultLabel: t("scenes.tap_run"), onChange: (v) => set({ tap_action: v }) })}
        ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: r.hold_action, defaultLabel: t("tap.more-info"), onChange: (v) => set({ hold_action: v }) })}
        ${confirmField({
          t,
          id: `scene|${r.entity}`,
          value: r.confirm,
          keys: ["change"],
          defaults: { turn_on: t("confirm.turn_on"), turn_off: t("confirm.turn_off"), change: t("confirm.change") },
          hint: t("editor.confirm_vars"),
          onChange: (v) => set({ confirm: v }),
        })}
      </details>
      <details class="subsec">
        <summary><span>${t("looks.rules_title")}</span>${Array.isArray(r.animation_rules) && r.animation_rules.length ? html`<span class="badge custom">${r.animation_rules.length}</span>` : nothing}</summary>
        ${segmentedField<"on" | "off">({
          label: "",
          value: r.animation_rules_off ? "off" : "on",
          options: [
            { value: "on", label: t("editor.aura_on") },
            { value: "off", label: t("editor.aura_off") },
          ],
          onChange: (v) => set({ animation_rules_off: v === "off" ? true : undefined }),
        })}
        ${r.animation_rules_off ? nothing : renderAnimRules({ hass: this.hass, t, rules: r.animation_rules, entityHint: t("looks.rules_item_entity"), fallbackEntity: r.entity, onChange: (x) => set({ animation_rules: x }) })}
      </details>
    </div>`;
  }

  private renderBehavior(): TemplateResult {
    const c = this.sc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const def: ActiveMode = c.active_entity ? "entity" : "until_change";
    const mode: ActiveMode = c.active ?? def;
    const parts: CardPart[] = ["icon", "name"];
    const part = parts.includes(this.gesturePart) ? this.gesturePart : "name";
    const cfg = c.actions?.[part];
    return html`
      ${confirmHoursField({ t, value: c.confirm_hours, onChange: (v) => this.set("confirm_hours", v) })}
      ${this.allowedField()}
      ${selectField({
        label: t("scenes.active_mode"),
        value: mode,
        options: [
          { value: "until_change", label: t("scenes.active_until_change") },
          { value: "last", label: t("scenes.active_last") },
          { value: "entity", label: t("scenes.active_entity") },
          { value: "none", label: t("scenes.active_none") },
        ],
        onChange: (v) => this.set("active", v === def ? undefined : v),
      })}
      ${mode === "last" || mode === "until_change"
        ? numberField({ label: t("scenes.active_minutes"), value: c.active_minutes, min: 0, max: 1440, step: 5, placeholder: 0, onChange: (v) => this.set("active_minutes", v || undefined) })
        : nothing}
      <span class="hint">${t(`scenes.active_${mode}_hint`)}</span>
      ${mode === "none"
        ? nothing
        : segmentedField<"restart" | "off" | "ask">({
            label: t("scenes.active_tap"),
            value: c.active_tap === "off" || c.active_tap === "ask" ? c.active_tap : "restart",
            options: [
              { value: "restart", label: t("scenes.active_tap_restart") },
              { value: "off", label: t("scenes.active_tap_off") },
              { value: "ask", label: t("scenes.active_tap_ask") },
            ],
            onChange: (v) => this.set("active_tap", v === "off" || v === "ask" ? v : undefined),
          })}
      ${segmentedField<string>({
        label: t("scenes.undo_field"),
        value: String(c.undo ?? 0),
        options: ["0", "15", "30", "60"].map((v) => ({ value: v, label: v === "0" ? t("scenes.undo_off") : v === "60" ? t("scenes.undo_min") : t("scenes.undo_sec", { n: v }) })),
        onChange: (v) => this.set("undo", v === "0" ? undefined : Number(v)),
      })}
      <span class="hint">${t("scenes.undo_hint")}</span>
      ${c.arrange === "wheel" || (c.layout === "compact" && c.chips_scroll === true)
        ? sideTapField({ t, value: c.side_tap, label: t("scenes.side_tap"), hint: t("scenes.side_tap_hint"), onChange: (v) => this.set("side_tap", v) })
        : nothing}
      ${switchField({ label: t("scenes.feedback"), checked: c.feedback !== false, hint: t("scenes.feedback_hint"), onChange: (v) => this.set("feedback", v ? undefined : false) })}
      ${segmentedField<"stop" | "restart">({
        label: t("scenes.running_tap"),
        value: c.running_tap === "restart" ? "restart" : "stop",
        options: [
          { value: "stop", label: t("scenes.running_stop") },
          { value: "restart", label: t("scenes.running_restart") },
        ],
        onChange: (v) => this.set("running_tap", v === "stop" ? undefined : v),
      })}
      ${numberField({ label: t("scenes.transition_all"), value: c.transition, min: 0, max: 300, step: 0.5, placeholder: null, onChange: (v) => this.set("transition", v) })}
      <details class="subsec">
        <summary><span>${t("scenes.header_gestures")}</span></summary>
        ${segmentedField<CardPart>({
          label: t("editor.gesture_part"),
          value: part,
          options: parts.map((p) => ({ value: p, label: t(`editor.part_${p}`) })),
          onChange: (v) => (this.gesturePart = v),
        })}
        ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: cfg?.tap_action, defaultLabel: c.entity ? t("tap.more-info") : t("tap.none"), onChange: (v) => this.set(`actions.${part}.tap_action`, v) })}
        ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: cfg?.hold_action, defaultLabel: t("tap.none"), onChange: (v) => this.set(`actions.${part}.hold_action`, v) })}
      </details>
      <span class="hint">${t("scenes.behavior_hint")}</span>
    `;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.sc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "entity":
        return html`${entityField({ hass: this.hass, label: t("scenes.ed_helper"), value: c.active_entity, domains: ["input_select", "select"], onChange: (v) => this.set("active_entity", v || undefined) })}
          <span class="hint">${t("scenes.ed_helper_hint")}</span>`;
      case "content": {
        const on = (k: "name" | "state" | "subtitle") => c.texts?.[k] !== false;
        return html`
          <div class="text-item">
            ${switchField({ label: t("editor.text_name"), checked: on("name"), onChange: (v) => this.set("texts.name", v ? undefined : false) })}
            ${on("name") ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, note: t("scenes.title_placeholder"), onChange: (v) => this.set("name", v) }) : nothing}
          </div>
          <div class="text-item">
            ${switchField({ label: t("scenes.text_active"), checked: on("state"), hint: t("scenes.text_active_hint"), onChange: (v) => this.set("texts.state", v ? undefined : false) })}
          </div>
          <div class="text-item">
            ${switchField({ label: t("editor.text_subtitle"), checked: on("subtitle"), onChange: (v) => this.set("texts.subtitle", v ? undefined : false) })}
            ${on("subtitle") ? textField({ label: t("editor.text_custom"), value: c.subtitle, onChange: (v) => this.set("subtitle", v) }) : nothing}
          </div>
          ${switchField({ label: t("scenes.text_item_name"), checked: c.texts?.item_name !== false, onChange: (v) => this.set("texts.item_name", v ? undefined : false) })}
          ${c.layout === "compact" || c.layout === "minimal"
            ? nothing
            : switchField({
                label: t("scenes.text_item_state"),
                checked: c.texts?.item_state === true || c.texts?.last === true,
                hint: t("scenes.text_item_state_hint"),
                onChange: (v) => {
                  this.set("texts.last", undefined);
                  this.set("texts.item_state", v ? true : undefined);
                },
              })}
          ${c.group_by ? switchField({ label: t("scenes.text_group"), checked: c.texts?.group !== false, onChange: (v) => this.set("texts.group", v ? undefined : false) }) : nothing}
        `;
      }
      case "behavior":
        return this.renderBehavior();
      case "scenes":
        return this.renderItems();
      case "values":
        return this.blocksBlock();
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        if (c.layout === "minimal") return undefined;
        return html`
                ${switchField({ label: t("scenes.el_header"), checked: c.elements?.header === true || (c.elements?.header !== false && !!c.name), hint: t("scenes.el_header_hint"), onChange: (v) => this.set("elements.header", v) })}
                ${switchField({ label: t("scenes.el_brightness"), checked: c.elements?.brightness === true, hint: t("scenes.el_brightness_hint"), onChange: (v) => this.set("elements.brightness", v ? true : undefined) })}
                ${this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: c.elements?.values !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
        `;
      }
      case "layout": {
        const mode = c.layout === "compact" || c.layout === "minimal" ? c.layout : "normal";
        const wheel = c.arrange === "wheel" || (mode === "compact" && c.chips_scroll === true);
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: mode,
            options: [
              { value: "normal", label: t("scenes.layout_tiles") },
              { value: "compact", label: t("scenes.layout_chips") },
              { value: "minimal", label: t("scenes.layout_icons") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          ${mode === "normal" && !wheel
            ? segmentedField<string>({
                label: t("scenes.columns"),
                value: c.columns ? String(c.columns) : "auto",
                options: ["auto", "2", "3", "4", "5", "6"].map((v) => ({ value: v, label: v === "auto" ? t("scenes.columns_auto") : v })),
                onChange: (v) => this.set("columns", v === "auto" ? undefined : Number(v)),
              })
            : nothing}
          ${mode === "compact" && !wheel
            ? html`${segmentedField<"auto" | "fixed" | "inline">({
                  label: t("editor.buttons_width"),
                  value: c.buttons?.width ?? "auto",
                  options: [
                    { value: "auto", label: t("editor.buttons_width_auto") },
                    { value: "fixed", label: t("editor.buttons_width_fixed") },
                    { value: "inline", label: t("editor.buttons_width_inline") },
                  ],
                  onChange: (v) => this.set("buttons.width", v === "auto" ? undefined : v),
                })}<span class="hint">${t("editor.presets_width_hint")}</span>`
            : nothing}
          ${segmentedField<"grid" | "wheel">({
            label: t("scenes.arrange"),
            value: wheel ? "wheel" : "grid",
            options: [
              { value: "grid", label: t("scenes.arrange_grid") },
              { value: "wheel", label: t("scenes.arrange_wheel") },
            ],
            onChange: (v) => {
              this.set("chips_scroll", undefined);
              this.set("arrange", v === "wheel" ? v : undefined);
            },
          })}
          ${wheel ? html`<span class="hint">${t("scenes.arrange_wheel_hint")}</span>` : nothing}
          ${segmentedField<"none" | "area" | "custom">({
            label: t("scenes.group_by"),
            value: c.group_by ?? "none",
            options: [
              { value: "none", label: t("scenes.group_none") },
              { value: "area", label: t("scenes.group_area") },
              { value: "custom", label: t("scenes.group_custom") },
            ],
            onChange: (v) => this.set("group_by", v === "none" ? undefined : v),
          })}
          ${c.group_by ? html`<span class="hint">${t(c.group_by === "area" ? "scenes.group_area_hint" : "scenes.group_custom_hint")}</span>` : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["scenes", "active_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
