// Editor karty Entity: bloky z editoru karty Režim (24. 11. 2026, návrh
// https://claude.ai/artifact/HZ9f1WYZTP9SjH74qFLcDF). Nová sekce Řádky (jako Předvolby a hodnoty):
// seznam s přetahováním, řádek / nadpis / oddělovač; u řádku entita, název, druhý řádek, ovládání,
// skrytí podle stavu, Další hodnoty v řádku, ťuknutí, podržení, potvrzení a písmo. Ikony a animace
// řádků jsou ve Vzhledu (jako u předvoleb).
import { TOKEN_DEFAULTS } from "../tokens/tokens";
import { attributeOptions } from "../editor/attributes";
import { graphHoursField } from "../editor/graph-fields";
import { modeEntityField } from "../editor/mode-entity-field";
import { sideTapField } from "../editor/side-tap-field";
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { DATETIME_DOMAINS, rowControl, type EntitiesCardConfig, type RowItem } from "./vi-entities-card";
import type { CardPart } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import { SECTIONS, type SectionId } from "../editor/editor-base";
import { colorField, entityField, iconField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { actionField } from "../editor/action-field";
import { confirmField, confirmHoursField } from "../editor/confirm-field";
import { kindsFor } from "../core/value-source";
import { renderTextStyle } from "../editor/font-settings";
import { renderAnimRules } from "../editor/anim-rules-editor";
import { entityName } from "../core/entity-filter";
import type { TextSpec, TextStyle } from "../core/text-styles";
import type { ValueItem } from "../core/value-items";
import type { TokenGroup } from "../tokens/tokens";
import { ENTITIES_TEXT_SPECS } from "./vi-entities-card";
import type { StatusKind } from "../parts/status-chips";
import { thresholdsField } from "../editor/thresholds-field";

export class ViEntitiesCardEditor extends ViModeCardEditor {
  protected blocksOrdered(): boolean {
    return false;
  }

  protected ownPresetsBlock(): boolean {
    return false;
  }

  /** Přepínač všeho na kartě (Baterie ho nemá: karta si ho vypne sama). */
  protected hasSwitchAll(): boolean {
    return true;
  }

  @state() private openRow?: number;
  @state() private gesturePart: CardPart = "name";

  private get ec(): EntitiesCardConfig {
    return (this.config ?? {}) as EntitiesCardConfig;
  }

  protected minWidth(): CardWidth {
    return "third";
  }

  protected sectionIds(): SectionId[] {
    // Řádky za Předvolbami a hodnotami jako vlastní sekce ostatních karet (návrh 13, bod 1).
    const i = SECTIONS.indexOf("values") + 1;
    return [...SECTIONS.slice(0, i), "rows", ...SECTIONS.slice(i)];
  }

  protected hasPresetBlock(): boolean {
    return false;
  }

  /** Stavové štítky pod záhlavím (návrh 31, bod 3): porucha a vlastní (otevřené okno…). */
  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  protected switchRulesLabel(): string {
    return this.t("entities.switch_all");
  }

  protected textSpecs(): TextSpec[] {
    return ENTITIES_TEXT_SPECS;
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls", "switches"];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "columns", "elements", "width", "chip_border", "chips_arrange"]) this.set(k, undefined);
  }

  /** Surový seznam řádků (zachová indexy i u textových položek). */
  private rawRows(): RowItem[] {
    return (Array.isArray(this.ec.rows) ? this.ec.rows : []).map((r) => (typeof r === "string" ? { entity: r } : (r ?? {})));
  }

  private setRows(list: RowItem[]): void {
    // Řádek jen s entitou se zapíše krátce (jako ve vestavěné kartě Entities).
    this.set("rows", list.map((r) => (Object.keys(r).length === 1 && r.entity ? r.entity : r)));
  }

  private putRow(i: number, patch: Partial<RowItem>): void {
    this.setRows(this.rawRows().map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  private rowLabel(r: RowItem): { name: string; icon?: string; text: string; sub: string } {
    const type = r.type ?? "entity";
    if (type === "section") return { name: r.title || this.t("entities.section"), text: "§", sub: this.t("entities.section") };
    if (type === "divider") return { name: this.t("entities.divider"), text: "—", sub: "" };
    const st = r.entity ? this.hass?.states?.[r.entity] : undefined;
    return {
      name: r.name || (r.entity ? entityName(st, r.entity) : this.t("entities.row_new")),
      icon: r.icon || (typeof st?.attributes?.icon === "string" ? st.attributes.icon : undefined),
      text: "",
      sub: r.entity ? `${this.t(`entities.ctrl_${rowControl(r, this.hass)}`)} · ${r.entity}` : this.t("editor.item_no_entity"),
    };
  }

  private rowSummary(r: RowItem, badge?: TemplateResult | typeof nothing): TemplateResult {
    const li = this.rowLabel(r);
    return html`<summary>
      <span class="pr-title">${li.icon ? html`<vi-icon class="pr-icon" .icon=${li.icon} still></vi-icon>` : html`<span class="pr-text">${li.text}</span>`}<span><b>${li.name}</b><small>${li.sub}</small></span></span>
      ${badge ?? nothing}
    </summary>`;
  }

  /** Sekce Řádky: seznam s přetahováním a přidání řádku, nadpisu a oddělovače. */
  private renderRows(): TemplateResult {
    const rows = this.rawRows();
    const t = (k: string) => this.t(k);
    // Blok 3 (návrh 23): řádek se rozbalí pod sebou v seznamu.
    const ro = this.openRow !== undefined && rows[this.openRow] ? this.openRow : -1;
    const add = (r: RowItem, open = true) => {
      this.setRows([...rows, r]);
      if (open) this.openRow = rows.length;
    };
    return html`
      ${rows.length
        ? html`<vi-action-list
            .items=${rows.map((r) => this.rowLabel(r))}
            .open=${ro}
            .labels=${{ move: t("editor.item_move"), remove: t("entities.row_remove"), open: t("editor.item_open") }}
            @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
              const next = [...rows];
              const [moved] = next.splice(e.detail.from, 1);
              next.splice(e.detail.to, 0, moved);
              if (this.openRow === e.detail.from) this.openRow = e.detail.to;
              this.setRows(next);
            }}
            @item-open=${(e: CustomEvent<{ index: number }>) => (this.openRow = this.openRow === e.detail.index ? undefined : e.detail.index)}
            @item-remove=${(e: CustomEvent<{ index: number }>) => {
              this.openRow = undefined;
              this.setRows(rows.filter((_, j) => j !== e.detail.index));
            }}
            >${ro >= 0 ? html`<div slot="open">${this.renderRowEditor(ro, rows[ro])}</div>` : nothing}</vi-action-list
          >`
        : html`<p class="hint">${t("entities.empty")}</p>`}
      <div class="add-row">
        <button type="button" class="add" @click=${() => add({ entity: "" })}>+ ${t("entities.add_row")}</button>
        <button type="button" class="add" @click=${() => add({ type: "section", title: "" })}>+ ${t("entities.add_section")}</button>
        <button type="button" class="add" @click=${() => add({ type: "divider" }, false)}>+ ${t("entities.add_divider")}</button>
      </div>
      <span class="hint">${t("entities.rows_hint")}</span>
    `;
  }

  private renderRowEditor(i: number, r: RowItem): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const set = (patch: Partial<RowItem>) => this.putRow(i, patch);
    const type = r.type ?? "entity";
    const head = html`<div class="submenu-head">
      <button type="button" class="back" @click=${() => (this.openRow = undefined)}>‹ ${t("editor.back")}</button>
      <span class="submenu-title">${this.rowLabel(r).name}</span>
    </div>`;
    if (type === "section") return html`<div class="submenu">${head}${textField({ label: t("entities.section_title"), value: r.title, onChange: (v) => set({ title: v || undefined }) })}</div>`;
    if (type === "divider") return html`<div class="submenu">${head}<p class="hint">${t("entities.divider_hint")}</p></div>`;
    const st = r.entity ? this.hass?.states?.[r.entity] : undefined;
    const attrs = attributeOptions(this.hass, r.entity, r.secondary_attribute);
    const vals: ValueItem[] = Array.isArray(r.values) ? r.values : [];
    const putVal = (k: number, patch: Partial<ValueItem>) => set({ values: vals.map((x, j) => (j === k ? { ...x, ...patch } : x)) });
    const setF = (k: "name" | "secondary" | "value", v: TextStyle | undefined) => set({ fonts: { ...(r.fonts ?? {}), [k]: v } });
    return html`<div class="submenu">
      ${head}
      ${entityField({
        hass: this.hass,
        label: t("entities.row_entity"),
        value: r.entity,
        // Nový řádek zámku: předvyplněné potvrzení odemknutí (návrh 35, bod 4; jako karta Zámek).
        onChange: (v) => set(v?.startsWith("lock.") && !r.confirm && !(r.entity ?? "").startsWith("lock.") ? { entity: v, confirm: { turn_on: true } } : { entity: v }),
      })}
      ${switchField({ label: t("editor.item_show_name"), checked: r.show_name !== false, onChange: (v) => set({ show_name: v ? undefined : false }) })}
      ${r.show_name === false ? nothing : textField({ label: t("editor.item_name"), value: r.name, placeholder: r.entity ? entityName(st, r.entity) : "", onChange: (v) => set({ name: v || undefined }) })}
      ${segmentedField<string>({
        label: t("entities.secondary"),
        value: r.secondary ?? "auto",
        options: [
          { value: "auto", label: t("entities.sec_auto") },
          { value: "state", label: t("entities.sec_state") },
          { value: "changed", label: t("entities.sec_changed") },
          { value: "attribute", label: t("entities.sec_attribute") },
          { value: "entity", label: t("entities.sec_entity") },
          { value: "none", label: t("entities.sec_none") },
        ],
        onChange: (v) => set({ secondary: v === "auto" ? undefined : (v as RowItem["secondary"]) }),
      })}
      ${r.secondary === "attribute"
        ? selectField({ label: t("entities.sec_attribute"), value: r.secondary_attribute, options: attrs, onChange: (v) => set({ secondary_attribute: v || undefined }) })
        : nothing}
      ${r.secondary === "entity" ? entityField({ hass: this.hass, label: t("entities.sec_entity"), value: r.secondary_entity, onChange: (v) => set({ secondary_entity: v || undefined }) }) : nothing}
      ${r.mode_entity || rowControl(r, this.hass) === "toggle"
        ? html`<details class="subsec">
            <summary><span>${t("mode_entity.ed_title")}</span></summary>
            ${modeEntityField({ hass: this.hass, t, entity: r.mode_entity, value: r, onChange: (p) => set(p) })}
          </details>`
        : nothing}
      ${segmentedField<string>({
        label: t("entities.control"),
        value: r.control ?? "auto",
        options: [
          { value: "auto", label: `${t("entities.ctrl_auto")} (${t(`entities.ctrl_${rowControl({ ...r, control: "auto" }, this.hass)}`)})` },
          { value: "toggle", label: t("entities.ctrl_toggle") },
          { value: "slider", label: t("entities.ctrl_slider") },
          { value: "value", label: t("entities.ctrl_value") },
          { value: "run", label: t("entities.ctrl_run") },
          // Časovač a datum / čas (návrh 34, body 8 a 9): jen u entit, kde dávají smysl.
          ...((r.entity ?? "").startsWith("timer.") ? [{ value: "timer", label: t("entities.ctrl_timer") }] : []),
          ...(DATETIME_DOMAINS.includes((r.entity ?? "").split(".")[0]) ? [{ value: "datetime", label: t("entities.ctrl_datetime") }] : []),
          // Zámek a ústředna jen u své entity (jinak by nešly ovládat).
          ...((r.entity ?? "").startsWith("alarm_control_panel.") ? [{ value: "alarm", label: t("entities.ctrl_alarm") }] : []),
          { value: "none", label: t("entities.ctrl_none") },
        ],
        onChange: (v) => set({ control: v === "auto" ? undefined : (v as RowItem["control"]) }),
      })}
      ${(r.entity ?? "").startsWith("cover.") && r.control !== "none" && r.control !== "toggle" && r.control !== "run"
        ? segmentedField<string>({
            label: t("entities.cover_control"),
            value: r.cover_control ?? "slider",
            options: [
              { value: "slider", label: t("entities.ctrl_slider") },
              { value: "arrows", label: t("cover.control_arrows") },
            ],
            onChange: (v) => set({ cover_control: v === "slider" ? undefined : (v as RowItem["cover_control"]) }),
          })
        : nothing}
      ${rowControl(r, this.hass) === "slider" && !(r.entity ?? "").startsWith("cover.") && !(r.entity ?? "").startsWith("light.")
        ? segmentedField<string>({ label: t("editor.slider_color"), value: r.slider_color ?? "accent", options: [{ value: "accent", label: t("editor.slider_color_accent") }, { value: "value", label: t("editor.slider_color_value") }], onChange: (v) => set({ slider_color: v === "accent" ? undefined : "value" }) })
        : nothing}
      ${(r.entity ?? "").startsWith("light.") && kindsFor(this.hass, r.entity).includes("hue")
        ? switchField({ label: t("entities.color_wheel"), checked: r.color_wheel === true, hint: t("entities.color_wheel_hint"), onChange: (v) => set({ color_wheel: v ? true : undefined }) })
        : nothing}
      ${segmentedField<string>({
        label: t("entities.hide_if"),
        value: r.hide_if ?? "never",
        options: [
          { value: "never", label: t("entities.hide_never") },
          { value: "unavailable", label: t("entities.hide_unavailable") },
          { value: "off", label: t("entities.hide_off") },
        ],
        onChange: (v) => set({ hide_if: v === "never" ? undefined : (v as RowItem["hide_if"]) }),
      })}
      ${rowControl(r, this.hass) === "value" && st && Number.isFinite(Number(st.state))
        ? html`${switchField({ label: t("entities.row_graph"), checked: r.graph === true, hint: t("entities.row_graph_hint"), onChange: (v) => set({ graph: v || undefined }) })}
            ${r.graph
              ? graphHoursField({ t, value: r.graph_hours, hours: [1, 6, 24], onChange: (h) => set({ graph_hours: h }) })
              : nothing}
            <details class="subsec" ?open=${Array.isArray(r.thresholds) && r.thresholds.length > 0}>
              <summary><span>${t("sensor.th_title")}</span>${Array.isArray(r.thresholds) && r.thresholds.length ? html`<small>${r.thresholds.length}</small>` : nothing}</summary>
              <span class="hint">${t("entities.row_th_hint")}</span>
              ${thresholdsField({ t, list: Array.isArray(r.thresholds) ? r.thresholds : [], onChange: (v) => set({ thresholds: v }) })}
            </details>`
        : nothing}
      <p class="group-title">${t("entities.row_values")}</p>
      <div class="rules">
        ${vals.map(
          (v, k) => html`<div class="rule">
            <div class="rule-head">
              <b>${t("editor.value_new")} ${k + 1}</b>
              <button type="button" class="rule-btn" aria-label=${t("editor.value_remove")} @click=${() => set({ values: vals.filter((_, j) => j !== k) })}>×</button>
            </div>
            ${entityField({ hass: this.hass, label: t("editor.value_entity"), value: v.entity, onChange: (x) => putVal(k, { entity: x || undefined }) })}
            ${textField({ label: t("entities.value_attribute"), value: v.attribute, placeholder: "last_changed", onChange: (x) => putVal(k, { attribute: x || undefined }) })}
            ${textField({ label: t("editor.item_name"), value: v.name, onChange: (x) => putVal(k, { name: x || undefined }) })}
          </div>`,
        )}
        ${vals.length < 3 ? html`<button type="button" class="add" @click=${() => set({ values: [...vals, {}] })}>+ ${t("editor.value_add")}</button>` : nothing}
      </div>
      <p class="group-title">${t("editor.gestures")}</p>
      ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: r.tap_action, defaultLabel: t("tap.more-info"), onChange: (v) => set({ tap_action: v }) })}
      ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: r.hold_action, defaultLabel: t("tap.none"), onChange: (v) => set({ hold_action: v }) })}
      ${confirmField({
        t,
        id: `row|${r.entity}`,
        value: r.confirm,
        keys: rowControl(r, this.hass) === "run" ? ["change"] : ["turn_on", "turn_off"],
        // Zámek: odemknutí = turn_on, zamknutí = turn_off (jako karta Zámek).
        ...(rowControl(r, this.hass) === "lock" ? { label: t("lock.ed_confirm") } : rowControl(r, this.hass) === "alarm" ? { label: t("alarm.ed_confirm") } : {}),
        defaults:
          rowControl(r, this.hass) === "lock"
            ? { turn_on: t("lock.confirm_unlock"), turn_off: t("lock.confirm_lock"), change: t("confirm.change") }
            : rowControl(r, this.hass) === "alarm"
              ? { turn_on: t("alarm.confirm_arm"), turn_off: t("alarm.confirm_disarm"), change: t("confirm.change") }
              : { turn_on: t("confirm.turn_on"), turn_off: t("confirm.turn_off"), change: t("confirm.change") },
        hint: t("editor.confirm_vars"),
        onChange: (v) => set({ confirm: v }),
      })}
      ${numberField({ label: t("heat.ed_row_icon"), value: r.icon_size, min: 12, max: 64, step: 2, placeholder: parseInt(TOKEN_DEFAULTS["size-button-icon"], 10), onChange: (v) => set({ icon_size: v }) })}
      ${renderTextStyle({ t, label: t("entities.text_row_name"), value: r.fonts?.name, sizeToken: "font-size-body", weightToken: "font-weight-label", onChange: (v) => setF("name", v) })}
      ${renderTextStyle({ t, label: t("entities.text_row_secondary"), value: r.fonts?.secondary, sizeToken: "font-size-small", weightToken: "font-weight-label", onChange: (v) => setF("secondary", v) })}
      ${renderTextStyle({ t, label: t("entities.text_row_value"), value: r.fonts?.value, sizeToken: "font-size-body", weightToken: "font-weight-number", onChange: (v) => setF("value", v) })}
      <span class="hint">${t("entities.row_where")}</span>
    </div>`;
  }

  /** Vzhled → Ikony → Ikony řádků. */
  protected extraIcons(): TemplateResult | typeof nothing {
    const rows = this.rawRows();
    const items = rows.map((r, i) => [r, i] as const).filter(([r]) => (r.type ?? "entity") === "entity" && r.entity);
    if (!items.length) return nothing;
    return html`<details class="subsec">
      <summary><span>${this.t("entities.icons_rows")}</span></summary>
      ${items.map(([r, i]) => {
        const st = this.hass?.states?.[r.entity!];
        return html`<details class="subsec preset-row">
          ${this.rowSummary(r)}
          ${switchField({ label: this.t("editor.icon_none"), checked: r.hide_icon === true, onChange: (v) => this.putRow(i, { hide_icon: v || undefined }) })}
          ${r.hide_icon
            ? nothing
            : html`${iconField({ hass: this.hass, label: this.t("editor.icon"), value: r.icon, placeholder: typeof st?.attributes?.icon === "string" ? st.attributes.icon : "", onChange: (v) => this.putRow(i, { icon: v || undefined }) })}
                ${iconField({ hass: this.hass, label: this.t("editor.icon_off"), value: r.icon_off, onChange: (v) => this.putRow(i, { icon_off: v || undefined }) })}`}
        </details>`;
      })}
    </details>`;
  }

  /** Vzhled → Efekty → Animace podle stavu: každý řádek. */
  protected extraAnimations(): TemplateResult | typeof nothing {
    const rows = this.rawRows();
    const items = rows.map((r, i) => [r, i] as const).filter(([r]) => (r.type ?? "entity") === "entity" && r.entity);
    if (!items.length) return nothing;
    const tt = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`<p class="group-title">${this.t("entities.section_rows")}</p>
      ${items.map(([r, i]) => {
        const n = Array.isArray(r.animation_rules) ? r.animation_rules.length : 0;
        return html`<details class="subsec preset-row">
          ${this.rowSummary(r, n ? html`<span class="badge custom">${n}</span>` : nothing)}
          ${segmentedField<"on" | "off">({
            label: "",
            value: r.animation_rules_off ? "off" : "on",
            options: [
              { value: "on", label: this.t("editor.aura_on") },
              { value: "off", label: this.t("editor.aura_off") },
            ],
            onChange: (v) => this.putRow(i, { animation_rules_off: v === "off" ? true : undefined }),
          })}
          ${r.animation_rules_off
            ? nothing
            : renderAnimRules({ hass: this.hass, t: tt, rules: r.animation_rules, entityHint: this.t("looks.rules_item_entity"), fallbackEntity: r.entity, onChange: (x) => this.putRow(i, { animation_rules: x }) })}
        </details>`;
      })}`;
  }

  private renderBehavior(): TemplateResult {
    const c = this.ec;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const parts: CardPart[] = this.hasSwitchAll() ? ["icon", "name", "power"] : ["icon", "name"];
    const part = parts.includes(this.gesturePart) ? this.gesturePart : "name";
    const cfg = c.actions?.[part];
    return html`
      ${switchField({ label: t("editor.run_feedback"), checked: c.run_feedback === true, hint: t("editor.run_feedback_hint"), onChange: (v) => this.set("run_feedback", v ? true : undefined) })}
      ${this.rawRows().some((r) => (r.entity ?? "").startsWith("light."))
        ? numberField({ label: t("entities.transition"), value: c.transition, min: 0, max: 60, step: 0.5, hint: t("light.ed_transition_hint"), placeholder: null, onChange: (v) => this.set("transition", v) })
        : nothing}
      ${this.hasSwitchAll() ? confirmField({
        t,
        id: `all|${c.name ?? ""}`,
        value: c.confirm,
        keys: ["turn_on", "turn_off"],
        defaults: { turn_on: t("confirm.turn_on"), turn_off: t("confirm.turn_off"), change: t("confirm.change") },
        hint: t("editor.confirm_vars"),
        label: t("entities.confirm_all"),
        onChange: (v) => this.set("confirm", v),
      }) : nothing}
      ${confirmHoursField({ t, value: c.confirm_hours, onChange: (v) => this.set("confirm_hours", v) })}
      <div class="group-title">${t("editor.gestures")}</div>
      ${segmentedField<CardPart>({
        label: t("editor.gesture_part"),
        value: part,
        options: parts.map((p) => ({ value: p, label: p === "power" ? t("entities.switch_all") : t(`editor.part_${p}`) })),
        onChange: (v) => (this.gesturePart = v),
      })}
      ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: cfg?.tap_action, defaultLabel: part === "power" ? t("tap.toggle") : c.entity ? t("tap.more-info") : t("tap.none"), onChange: (v) => this.set(`actions.${part}.tap_action`, v) })}
      ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: cfg?.hold_action, defaultLabel: t("tap.none"), onChange: (v) => this.set(`actions.${part}.hold_action`, v) })}
      <span class="hint">${t("entities.behavior_hint")}</span>
    `;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.ec;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "entity":
        return html`${entityField({ hass: this.hass, label: t("entities.ed_header_entity"), value: c.entity, onChange: (v) => this.set("entity", v || undefined) })}
          <span class="hint">${t("entities.ed_header_entity_hint")}</span>`;
      case "content": {
        const on = (k: "name" | "state" | "subtitle") => c.texts?.[k] !== false;
        return html`
          <div class="text-item">
            ${switchField({ label: t("editor.text_name"), checked: on("name"), onChange: (v) => this.set("texts.name", v ? undefined : false) })}
            ${on("name") ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, example: t("entities.title_placeholder"), onChange: (v) => this.set("name", v) }) : nothing}
          </div>
          <div class="text-item">
            ${switchField({ label: t("entities.text_count"), checked: on("state"), hint: t("entities.text_count_hint"), onChange: (v) => this.set("texts.state", v ? undefined : false) })}
          </div>
          <div class="text-item">
            ${switchField({ label: t("editor.text_subtitle"), checked: on("subtitle"), onChange: (v) => this.set("texts.subtitle", v ? undefined : false) })}
            ${on("subtitle") ? textField({ label: t("editor.text_custom"), value: c.subtitle, onChange: (v) => this.set("subtitle", v) }) : nothing}
          </div>
        `;
      }
      case "behavior":
        return this.renderBehavior();
      case "rows":
        return this.renderRows();
      case "values":
        return this.blocksBlock();
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t("entities.el_header"), checked: el("header") !== false, onChange: (v) => this.set("elements.header", v ? undefined : false) })}
          ${this.hasSwitchAll() ? switchField({ label: t("entities.switch_all"), checked: el("power_button") !== false, onChange: (v) => this.set("elements.power_button", v ? undefined : false) }) : nothing}
          ${this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
        `;
      }
      case "layout": {
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "chips">({
            ess: true, label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "chips" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "chips", label: t("entities.layout_chips") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("entities.layout_hint")}</span>
          ${c.layout === "chips"
            ? segmentedField<"rows" | "wheel">({
                label: t("entities.chips_arrange"),
                value: c.chips_arrange === "wheel" ? "wheel" : "rows",
                options: [
                  { value: "rows", label: t("entities.chips_rows") },
                  { value: "wheel", label: t("entities.chips_wheel") },
                ],
                onChange: (v) => this.set("chips_arrange", v === "wheel" ? v : undefined),
              })
            : nothing}
          ${c.layout === "chips" && c.chips_arrange === "wheel" ? sideTapField({ t, value: c.side_tap, onChange: (v) => this.set("side_tap", v) }) : nothing}
          ${c.layout === "chips"
            ? html`${segmentedField<"white" | "state" | "custom">({
                label: t("entities.chip_border"),
                value: !c.chip_border ? "white" : c.chip_border === "state" ? "state" : "custom",
                options: [
                  { value: "white", label: t("entities.chip_border_white") },
                  { value: "state", label: t("entities.chip_border_state") },
                  { value: "custom", label: t("entities.chip_border_custom") },
                ],
                onChange: (v) => this.set("chip_border", v === "white" ? undefined : v === "state" ? "state" : "#ffb43a"),
              })}
              ${c.chip_border && c.chip_border !== "state"
                ? colorField({ label: t("entities.chip_border_color"), value: c.chip_border, inherited: "#ffffff", clearLabel: t("editor.use_default"), onChange: (v) => this.set("chip_border", v || undefined) })
                : nothing}`
            : nothing}
          ${c.layout === "chips"
            ? nothing
            : segmentedField<"1" | "2">({
                label: t("entities.columns"),
                value: c.columns === 2 ? "2" : "1",
                options: [
                  { value: "1", label: "1" },
                  { value: "2", label: "2" },
                ],
                onChange: (v) => this.set("columns", v === "2" ? 2 : undefined),
              })}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["rows", "entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
