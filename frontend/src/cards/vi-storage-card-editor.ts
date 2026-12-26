// Editor karty Domácí baterie: sdílené bloky editoru (jako Nabíječka); v Entitě čidla baterie (najdou se sama,
// „Nalezeno: …“), ovládání (režim, cíl, rezerva, nabít ze sítě, vybíjet), články a kapacita; v Rozložení podoba a prvky.
import { html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { storageFind, type StorageCardConfig, type StorageFound } from "./vi-storage-card";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, numberOrEntityField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import { switchBlock } from "../editor/row-drag";
import { selectField } from "../editor/fields";
import { graphFields } from "../editor/graph-fields";
import { deviceSiblings } from "../parts/device-info";
import { STEP_DOMAINS, chargeReady, guessCharge, type ChargeStep, type ManualChargeConfig } from "../parts/manual-charge";
import type { ValueItem } from "../core/value-items";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViStorageCardEditor extends ViModeCardEditor {
  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["charging", "fault", "tariff", "outage", "custom"];
  }

  private get sc(): StorageCardConfig {
    return (this.config ?? {}) as StorageCardConfig;
  }

  private find(): StorageFound {
    const c = this.sc;
    return c.auto_find === false ? { cells: [] } : storageFind(this.hass, c.entity);
  }

  /** Bloky vzoru vidí cílové SoC jako posuvník. */
  protected get cfg(): ModeCardConfig {
    const c = this.sc;
    return { ...c, slider_entity: c.target_entity ?? (chargeReady(c.manual_charge) ? undefined : this.find().target) } as ModeCardConfig;
  }

  // ---------- předvolby, hodnoty a bloky (komenty O202–O204) ----------

  protected lastFullAvailable(): boolean {
    return true;
  }

  protected hasPresetsWidth(): boolean {
    return true;
  }

  protected presetsLayoutDefault(): "rows" | "inline" {
    return "inline";
  }

  /** Seznam ukazuje přesně to, co je na kartě: i hodnoty, které karta našla sama. */
  protected valueItems(): ValueItem[] {
    if (this.sc.values_auto === false) return super.valueItems();
    const el = this.probeCard() as { editorValues?(): ValueItem[] } | undefined;
    return el?.editorValues?.() ?? super.valueItems();
  }

  /** První úprava zapíše celý seznam; dál se nic nedoplňuje samo. */
  protected setValues(list: ValueItem[]): void {
    if (this.sc.values_auto !== false) this.set("values_auto", false);
    super.setValues(list);
  }

  protected valuesBlock(): TemplateResult {
    return html`${super.valuesBlock()}
      ${this.sc.values_auto === false
        ? html`<button
            type="button"
            class="secondary"
            @click=${() => {
              this.set("values", undefined);
              this.set("values_auto", undefined);
            }}
          >
            ${this.t("storage.ed_values_auto")}
          </button>`
        : nothing}`;
  }

  protected autoChipFields(): TemplateResult {
    const c = this.sc;
    const chip = (k: "balancing" | "cells", label: string, hint?: string) => switchField({ label: this.t(label), hint, checked: c.chips?.[k] !== false, onChange: (v) => this.set(`chips.${k}`, v ? undefined : false) });
    const has = !!(c.balancing_entity ?? this.find().balancing);
    return html`${has ? chip("balancing", "storage.balancing", this.t("storage.ed_chip_balancing_hint")) : nothing}${c.layout === "compact" ? chip("cells", "storage.cells_unbalanced") : nothing}`;
  }

  // ---------- ruční nabíjení (komenty O209 a O210) ----------

  private chargeGuess(): ManualChargeConfig {
    const c = this.sc;
    const f = this.find();
    // Výběr bez zařízení (šablona, pomocník): hledá se mezi všemi výběry.
    const near = deviceSiblings(this.hass, c.mode_entity ?? f.mode ?? c.entity);
    const ids = near.length > 1 ? near : Object.keys(this.hass?.states ?? {}).filter((id) => /^(input_)?select\./.test(id));
    return guessCharge(this.hass, c.mode_entity ?? f.mode, ids, c.force_charge_entity ?? f.force_charge);
  }

  private stepsField(key: "start" | "stop", label: string): TemplateResult {
    const steps: ChargeStep[] = this.sc.manual_charge?.[key] ?? [];
    const save = (l: ChargeStep[]) => this.set(`manual_charge.${key}`, l);
    return html`<p class="group-title">${label}</p>
      ${steps.map((s, i) => {
        const put = (patch: ChargeStep) => save(steps.map((x, j) => (j === i ? { ...x, ...patch } : x)));
        const id = s.entity ?? "";
        const raw = this.hass?.states?.[id]?.attributes?.options;
        const opts = Array.isArray(raw) ? raw.map(String) : [];
        if (s.value && opts.length && !opts.includes(s.value)) opts.push(s.value);
        return html`${entityField({ hass: this.hass, label: `${i + 1}.`, value: s.entity, domains: STEP_DOMAINS, onChange: (v) => (v ? put({ entity: v, value: /^(switch|input_boolean)\./.test(v) ? (key === "start" ? "on" : "off") : undefined }) : save(steps.filter((_, j) => j !== i))) })}
          ${/^(input_)?select\./.test(id)
            ? selectField({ label: this.t("storage.mc_option"), value: s.value ?? "", options: [{ value: "", label: "—" }, ...opts.map((o) => ({ value: o, label: o }))], onChange: (v) => put({ value: v || undefined }) })
            : /^(switch|input_boolean)\./.test(id)
              ? segmentedField<"on" | "off">({ label: this.t("storage.mc_option"), value: s.value === "off" ? "off" : "on", options: [{ value: "on", label: this.t("action.turn_on") }, { value: "off", label: this.t("action.turn_off") }], onChange: (v) => put({ value: v }) })
              : nothing}`;
      })}
      ${steps.length < 6 ? entityField({ hass: this.hass, label: this.t("storage.mc_step_add"), value: "", domains: STEP_DOMAINS, onChange: (v) => v && save([...steps, { entity: v, ...(/^(switch|input_boolean)\./.test(v) ? { value: key === "start" ? "on" : "off" } : {}) }]) }) : nothing}`;
  }

  private manualBlock(): TemplateResult {
    const m = this.sc.manual_charge;
    return switchBlock({
      label: this.t("storage.manual_charge"),
      checked: !!m,
      onChange: (v) => {
        const g = this.chargeGuess();
        this.keepSwitch("manual_charge", v, () => ({ start: g.start ?? [], stop: g.stop ?? [] }));
      },
      body: () => html`<span class="hint">${this.t("storage.mc_hint")}</span>
        ${this.stepsField("start", this.t("storage.mc_start"))}
        ${this.stepsField("stop", this.t("storage.mc_stop"))}
        ${numberField({ label: this.t("storage.mc_delay"), value: m?.delay, placeholder: "5", min: 0, max: 60, step: 1, onChange: (v) => this.set("manual_charge.delay", v) })}
        ${numberField({ label: this.t("storage.mc_target"), value: m?.target, placeholder: "100", min: 10, max: 100, step: 5, hint: this.t("storage.mc_target_hint"), onChange: (v) => this.set("manual_charge.target", v) })}
        ${numberField({ label: this.t("storage.mc_hold"), value: m?.hold, placeholder: "60", min: 0, max: 720, step: 15, hint: this.t("storage.mc_hold_hint"), onChange: (v) => this.set("manual_charge.hold", v) })}`,
    });
  }

  protected minWidth(): CardWidth {
    return this.sc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected miniGraphEntity(): string | undefined {
    return this.sc.entity;
  }

  protected extraParts(): CardSection[] {
    const c = this.sc;
    const cells = (c.cells?.length ?? 0) > 0 || this.find().cells.length > 0;
    return [
      "charge",
      ...(c.manual_charge ? (["manual"] as CardSection[]) : []),
      ...super.extraParts().filter((p) => p !== "graph"),
      ...(c.mini_graph?.show !== false ? (["graph"] as CardSection[]) : []),
      ...(cells && c.elements?.cells !== false ? (["cells"] as CardSection[]) : []),
    ];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "manual" ? `${this.t("storage.manual_charge")} · ${this.t("storage.target")}` : p === "charge" ? this.t("storage.soc") : p === "cells" ? this.t("storage.ed_cells") : undefined;
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width", "mini_graph", "graph_source"]) this.set(k, undefined);
  }

  private sensor(label: string, key: string, found: string | undefined, domains: string[]): TemplateResult {
    const value = (this.sc as Record<string, unknown>)[key] as string | undefined;
    return html`${entityField({ hass: this.hass, label, value, domains, onChange: (v) => this.set(key, v || undefined) })}${!value && found ? html`<span class="hint">${this.t("vent.ed_found", { name: entityName(this.hass?.states?.[found], found) })}</span>` : nothing}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.sc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const f = this.find();
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("storage.ed_entity"), value: c.entity, domains: ["sensor", "input_number"], onChange: (v) => this.set("entity", v) })}
          <span class="hint">${t("storage.ed_entity_hint")}</span>
          ${switchField({ label: t("vent.ed_find"), checked: c.auto_find !== false, hint: t("vent.ed_find_hint"), onChange: (v) => this.set("auto_find", v ? undefined : false) })}
          <p class="group-title">${t("storage.ed_sensors")}</p>
          ${this.sensor(t("storage.power"), "power_entity", f.power, ["sensor"])}
          ${switchField({ label: t("storage.ed_invert"), checked: c.invert_power === true, hint: t("storage.ed_invert_hint"), onChange: (v) => this.set("invert_power", v || undefined) })}
          ${this.sensor(t("storage.charged_today"), "charge_today_entity", f.charge_today, ["sensor"])}
          ${this.sensor(t("storage.discharged_today"), "discharge_today_entity", f.discharge_today, ["sensor"])}
          ${this.sensor(t("storage.temperature"), "temperature_entity", f.temperature, ["sensor"])}
          ${this.sensor(t("storage.soh"), "soh_entity", f.soh, ["sensor"])}
          ${this.sensor(t("storage.cycles"), "cycles_entity", f.cycles, ["sensor"])}
          ${numberOrEntityField({ hass: this.hass, label: t("storage.ed_capacity"), value: c.capacity, placeholder: f.capacity ? entityName(this.hass?.states?.[f.capacity], f.capacity) : "10", hint: t("storage.ed_capacity_hint"), onChange: (v) => this.set("capacity", v) })}
          <p class="group-title">${t("storage.ed_control")}</p>
          ${this.sensor(t("storage.ed_mode"), "mode_entity", f.mode, ["select", "input_select"])}
          ${this.sensor(t("storage.target"), "target_entity", f.target, ["number", "input_number"])}
          ${this.sensor(t("storage.reserve"), "reserve_entity", f.reserve, ["number", "input_number", "sensor"])}
          ${this.sensor(t("storage.force_charge"), "force_charge_entity", f.force_charge, ["switch", "button", "input_boolean", "input_button", "script"])}
          ${this.sensor(t("storage.discharge"), "discharge_entity", f.discharge, ["switch", "button", "input_boolean", "input_button", "script"])}
          <span class="hint">${t("storage.ed_control_hint")}</span>
          ${this.manualBlock()}
          <p class="group-title">${t("storage.ed_cells")}</p>
          ${this.sensor(t("storage.balancing"), "balancing_entity", f.balancing, ["binary_sensor", "switch", "input_boolean"])}
          ${textField({ label: t("storage.ed_cell_list"), value: (c.cells ?? []).join(", "), placeholder: f.cells.length ? t("storage.ed_cells_found", { n: String(f.cells.length) }) : "sensor.cell_1, sensor.cell_2…", hint: t("storage.ed_cells_hint"), onChange: (v) => this.set("cells", v ? v.split(/[\s,;]+/).filter((x) => x.includes(".")) : undefined) })}
          ${numberField({ label: t("storage.ed_cell_warn"), value: c.cell_warn, placeholder: "50", min: 5, max: 500, step: 5, onChange: (v) => this.set("cell_warn", v) })}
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
          ${this.cfg.slider_entity && (c.elements as Record<string, boolean> | undefined)?.slider !== false
            ? html`${switchField({ label: t("editor.text_slider_name"), checked: c.texts?.slider_name !== false, onChange: (v) => this.set("texts.slider_name", v ? undefined : false) })}
                ${c.texts?.slider_name !== false ? textField({ label: t("editor.text_custom"), value: c.slider_name, placeholder: t("storage.target"), onChange: (v) => this.set("slider_name", v || undefined) }) : nothing}
                ${switchField({ label: t("editor.text_slider_value"), checked: c.texts?.slider_value !== false, onChange: (v) => this.set("texts.slider_value", v ? undefined : false) })}
                ${switchField({ label: t("editor.text_slider_preset"), checked: c.texts?.slider_preset !== false, onChange: (v) => this.set("texts.slider_preset", v ? undefined : false) })}`
            : nothing}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const graphOn = c.mini_graph?.show !== false;
        return html`
          ${switchField({ label: t("storage.ed_graph"), checked: graphOn, onChange: (v) => this.set("mini_graph.show", v ? undefined : false) })}
          ${graphOn
            ? segmentedField<"soc" | "power">({
                label: t("storage.ed_graph_source"),
                value: c.graph_source === "power" ? "power" : "soc",
                options: [
                  { value: "soc", label: t("storage.soc") },
                  { value: "power", label: t("storage.power") },
                ],
                onChange: (v) => this.set("graph_source", v === "soc" ? undefined : v),
              })
            : nothing}
          ${graphOn
            ? html`<details class="subsec">
                <summary><span>${t("storage.ed_graph_look")}</span></summary>
                ${graphFields({
                  t,
                  hass: this.hass,
                  g: c.mini_graph ?? {},
                  set: (k, v) => this.set(`mini_graph.${k}`, v),
                  unit: c.graph_source === "power" ? "W" : "%",
                  single: { value: c.mini_graph?.color, onChange: (v) => this.set("mini_graph.color", v) },
                })}
              </details>`
            : nothing}
          ${switchField({ label: t("storage.ed_cells"), checked: el("cells") !== false, onChange: (v) => this.set("elements.cells", v ? undefined : false) })}
          ${switchField({ label: t("editor.el_slider"), checked: el("slider") !== false, onChange: (v) => this.set("elements.slider", v ? undefined : false) })}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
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
          <span class="hint">${t("storage.ed_layout_hint")}</span>
          ${this.renderOrder()}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "power_entity", "target_entity", "mode_entity"]);
      default:
        return super.renderSection(id);
    }
  }
}
