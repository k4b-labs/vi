// Editor karty Senzor: bloky z editoru karty Režim, které senzor má (24. 11. 2026, návrh
// https://claude.ai/artifact/CQ8bK4pNBaXhNNzwQKhjA7). Entity: senzor a až 3 další (více senzorů).
// Obsah: název, hodnota (desetinná místa, jednotka), trend, kdy se změnil, podtitul. Chování: jen
// ťuknutí a podržení (senzor nic nezapíná). Předvolby a hodnoty: Další hodnoty (i minimum, maximum,
// průměr) a nový blok Barvy podle hodnoty. Nová sekce Graf. Vzhled bez Posuvníků a Přepínačů.
import { graphFields } from "../editor/graph-fields";
import type { StatusKind } from "../parts/status-chips";
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { SENSOR_DOMAINS, SENSOR_TEXT_SPECS, sensorExtras, type SensorCardConfig, type SensorItem } from "./vi-sensor-card";
import { blockPart, cardBlocks, partOrder, type CardPart } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, switchField, textField, tokenField } from "../editor/fields";
import { actionField } from "../editor/action-field";
import { entityArea, entityName } from "../core/entity-filter";
import type { Threshold } from "../core/thresholds";
import { thresholdsField } from "../editor/thresholds-field";
import { rangeFields } from "../editor/range-fields";
import type { TextSpec } from "../core/text-styles";
import type { TokenGroup } from "../tokens/tokens";

const MAX_EXTRA = 3;
import { batteryLowField, deviceBatteryBlock } from "../editor/device-blocks";

export class ViSensorCardEditor extends ViModeCardEditor {
  protected ownPresetsBlock(): boolean {
    return false;
  }

  /** Senzor: porucha a vlastní (koment 388). */
  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  @state() private gesturePart: CardPart = "icon";

  private get sc(): SensorCardConfig {
    return (this.config ?? {}) as SensorCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.sc.layout === "graph" ? "quarter" : "third";
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "graph", "appearance", "layout", "advanced"];
  }

  protected hasPresetBlock(): boolean {
    return false;
  }

  protected switchRulesLabel(): undefined {
    return undefined;
  }

  protected textSpecs(): TextSpec[] {
    return SENSOR_TEXT_SPECS;
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "graph"];
  }

  protected valueStatsAvailable(): boolean {
    return true;
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width", "multi"]) this.set(k, undefined);
  }

  private setExtras(list: SensorItem[]): void {
    this.set("entities", list.length ? list.map((x) => (Object.keys(x).length === 1 ? x.entity : x)) : undefined);
  }

  private renderEntity(): TemplateResult {
    const c = this.sc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const extras = Array.isArray(c.entities) ? c.entities.map((x) => (typeof x === "string" ? { entity: x } : { ...x, entity: x.entity ?? "" })) : [];
    const put = (i: number, patch: Partial<SensorItem>) => this.setExtras(extras.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    return html`
      ${entityField({ hass: this.hass, label: t("sensor.ed_entity"), value: c.entity, domains: SENSOR_DOMAINS, onChange: (v) => this.set("entity", v) })}
      <p class="group-title">${t("sensor.ed_more")}</p>
      <span class="hint">${t("sensor.ed_more_hint")}</span>
      <div class="rules">
        ${extras.map(
          (x, i) => html`<div class="rule">
            <div class="rule-head">
              <b>${t("sensor.ed_more_item")} ${i + 2}</b>
              <button type="button" class="rule-btn" aria-label=${t("sensor.ed_more_remove")} @click=${() => this.setExtras(extras.filter((_, j) => j !== i))}>×</button>
            </div>
            ${entityField({ hass: this.hass, label: t("sensor.ed_entity_short"), value: x.entity, domains: SENSOR_DOMAINS, onChange: (v) => put(i, { entity: v }) })}
            ${textField({ label: t("editor.item_name"), value: x.name, placeholder: entityName(this.hass?.states?.[x.entity], x.entity), onChange: (v) => put(i, { name: v || undefined }) })}
            ${tokenField({ name: "color-accent-1", label: t("sensor.ed_color"), value: x.color, inherited: "", color: true, t, onChange: (v) => put(i, { color: v }) })}
            ${x.entity.startsWith("binary_sensor.") ? nothing : this.rangeFields(x.entity, x.range, (v) => put(i, { range: v }))}
          </div>`,
        )}
        ${extras.length < MAX_EXTRA ? html`<button type="button" class="add" @click=${() => this.setExtras([...extras, { entity: "" }])}>+ ${t("sensor.ed_more_add")}</button>` : nothing}
      </div>
      ${sensorExtras(c).length
        ? segmentedField<"graph" | "row" | "column" | "grid">({
            label: t("sensor.ed_multi"),
            value: c.multi ?? "row",
            options: [
              { value: "graph", label: t("sensor.multi_graph") },
              { value: "row", label: t("sensor.multi_row") },
              { value: "column", label: t("sensor.multi_column") },
              { value: "grid", label: t("sensor.multi_grid") },
            ],
            onChange: (v) => this.set("multi", v === "row" ? undefined : v),
          })
        : nothing}
    `;
  }

  private renderContent(): TemplateResult {
    const c = this.sc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const binary = !!c.entity?.startsWith("binary_sensor.");
    const on = (k: "name" | "value" | "trend" | "subtitle") => c.texts?.[k] !== false;
    const toggle = (k: "name" | "value" | "trend" | "subtitle", label: string, field?: TemplateResult) => html`<div class="text-item">
      ${switchField({ label, checked: on(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
      ${on(k) && field ? field : nothing}
    </div>`;
    return html`
      ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
      ${binary
        ? nothing
        : html`${toggle(
              "value",
              t("sensor.text_value"),
              html`${textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) })}
                ${numberField({ label: t("editor.value_decimals"), value: c.decimals, min: 0, max: 4, step: 1, placeholder: t("graph.auto"), onChange: (v) => this.set("decimals", v) })}
                ${textField({ label: t("editor.value_unit"), value: c.unit, placeholder: typeof st?.attributes?.unit_of_measurement === "string" ? st.attributes.unit_of_measurement : "", hint: t("editor.value_unit_hint"), onChange: (v) => this.set("unit", v || undefined) })}`,
            )}
            ${toggle("trend", t("sensor.text_trend"))}`}
      <div class="text-item">
        ${switchField({ label: t("switch.ed_changed"), checked: c.texts?.changed ?? binary, hint: t("switch.ed_changed_hint"), onChange: (v) => this.set("texts.changed", v === binary ? undefined : v) })}
      </div>
      ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
    `;
  }

  /** Chování: ťuknutí a podržení u ikony, názvu, hodnoty a grafu (výchozí podrobnosti). */
  private renderBehavior(): TemplateResult {
    const c = this.sc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const parts: CardPart[] = ["icon", "name", "value", "graph"];
    const part = parts.includes(this.gesturePart) ? this.gesturePart : "icon";
    const cfg = c.actions?.[part];
    return html`
      <div class="group-title">${t("editor.gestures")}</div>
      ${segmentedField<CardPart>({
        label: t("editor.gesture_part"),
        value: part,
        options: parts.map((p) => ({ value: p, label: p === "value" ? t("sensor.text_value") : p === "graph" ? t("editor.section_graph") : t(`editor.part_${p}`) })),
        onChange: (v) => (this.gesturePart = v),
      })}
      ${actionField({ t, hass: this.hass, label: t("editor.tap_action"), value: cfg?.tap_action, defaultLabel: t("tap.more-info"), onChange: (v) => this.set(`actions.${part}.tap_action`, v) })}
      ${actionField({ t, hass: this.hass, label: t("editor.hold_action"), value: cfg?.hold_action, defaultLabel: t("tap.none"), onChange: (v) => this.set(`actions.${part}.hold_action`, v) })}
      <span class="hint">${t("editor.gesture_hint")}</span>
    `;
  }

  /** Barvy podle hodnoty: prahy s barvou a animací, co obarvit. */
  /** Stupnice s ideální zónou (návrh 37): sdílený díl editor/range-fields.ts. */
  private rangeFields(entity: string | undefined, value: SensorItem["range"], onChange: (v: SensorItem["range"]) => void): TemplateResult {
    return rangeFields({ t: (k, v) => this.t(k, v), hass: this.hass, entity, value, onChange });
  }

  private renderThresholds(): TemplateResult {
    const c = this.sc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list: Threshold[] = Array.isArray(c.thresholds) ? c.thresholds : [];
    const target = (k: "value" | "icon" | "graph", label: string) =>
      switchField({ label, checked: c.threshold_targets?.[k] !== false, onChange: (v) => this.set(`threshold_targets.${k}`, v ? undefined : false) });
    return html`${c.entity?.startsWith("binary_sensor.")
        ? nothing
        : html`<p class="group-title">${t("sensor.range_title")}</p>
            <span class="hint">${t("sensor.range_hint")}</span>
            ${this.rangeFields(c.entity, c.range, (v) => this.set("range", v))}`}
      <p class="group-title">${t("sensor.th_title")}</p>
      <span class="hint">${t("sensor.th_hint")}</span>
      ${thresholdsField({ t, list, onChange: (v) => this.set("thresholds", v) })}
      ${list.length
        ? html`${target("value", t("sensor.th_target_value"))}${target("icon", t("sensor.th_target_icon"))}${target("graph", t("sensor.th_target_graph"))}`
        : nothing}`;
  }

  private renderGraph(): TemplateResult {
    const c = this.sc;
    const g = c.graph ?? {};
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const binary = !!c.entity?.startsWith("binary_sensor.");
    const show = g.show !== false;
    return html`
      ${switchField({ label: t("sensor.g_show"), checked: show, onChange: (v) => this.set("graph.show", v ? undefined : false) })}
      ${show
        ? graphFields({
            t,
            hass: this.hass,
            g,
            set: (k, v) => this.set(`graph.${k}`, v),
            binary,
            unit: String(this.hass?.states?.[c.entity ?? ""]?.attributes?.unit_of_measurement ?? ""),
            forecast: c.multi !== "graph",
            single: { value: (this.config?.style as Record<string, string> | undefined)?.["graph-color"], onChange: (v) => this.setStyleToken("graph-color", v) },
            forecastHint: html`<span class="hint">${t("sensor.g_forecast_hint")}</span>`,
            extra: segmentedField<"bottom" | "inside">({
              label: t("sensor.g_place"),
              value: g.place ?? "bottom",
              options: [
                { value: "bottom", label: t("sensor.g_bottom") },
                { value: "inside", label: t("sensor.g_inside") },
              ],
              onChange: (v) => this.set("graph.place", v === "bottom" ? undefined : v),
            }),
          })
        : nothing}
    `;
  }

  /** Prvky karty (sbalený blok v Obsahu). */
  private renderParts(): TemplateResult {
    const c = this.sc;
    const t = (k: string) => this.t(k);
    const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
    return html`
      ${switchField({ label: t("editor.section_graph"), checked: el("graph") !== false, onChange: (v) => this.set("elements.graph", v ? undefined : false) })}
      ${this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
      ${this.blockOrder()}
    `;
  }

  /** Pořadí grafu, hodnot a dalších bloků (jen s bloky; jinak stačí volba „Nahoře“ v Rozložení). */
  private blockOrder(): TemplateResult | typeof nothing {
    const c = this.sc;
    const blocks = cardBlocks(c.blocks);
    if (!blocks.length || ["compact", "minimal"].includes(String(c.layout))) return nothing;
    const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
    const all = partOrder(c.order, ["graph", "values", ...blocks.map(blockPart)]).filter((p) =>
      p === "graph" ? el("graph") !== false : p === "values" ? this.valueItems().length > 0 && el("values") !== false : blocks.some((b) => blockPart(b) === p && b.show !== false),
    );
    if (all.length < 2) return nothing;
    const at = (p: string) => blocks.findIndex((b) => blockPart(b) === p);
    return html`<p class="group-title">${this.t("editor.order")}</p>
      <vi-action-list
        fixed
        .items=${all.map((p) => (at(p) >= 0 ? { name: this.blockName(at(p), blocks), sub: this.blockSub(blocks[at(p)]) || undefined } : { name: p === "graph" ? this.t("editor.section_graph") : `${this.t("editor.block_values")} 1` }))}
        .labels=${{ move: this.t("editor.item_move"), remove: "", open: "" }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => {
          const next = [...all];
          const [m] = next.splice(e.detail.from, 1);
          next.splice(e.detail.to, 0, m);
          this.set("order", next);
        }}
      ></vi-action-list>`;
  }

  private renderLayout(): TemplateResult {
    const c = this.sc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return html`
      ${this.widthField()}
      ${segmentedField<"normal" | "compact" | "minimal" | "graph">({
        ess: true, label: t("editor.layout"),
        value: c.layout === "compact" || c.layout === "minimal" || c.layout === "graph" ? c.layout : "normal",
        options: [
          { value: "normal", label: t("editor.layout_normal") },
          { value: "compact", label: t("editor.layout_compact") },
          { value: "minimal", label: t("editor.layout_minimal") },
          { value: "graph", label: t("sensor.layout_graph") },
        ],
        onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
      })}
      <span class="hint">${t("sensor.ed_layout_hint")}</span>
      ${this.valueItems().length && c.graph?.show !== false && !cardBlocks(c.blocks).length
        ? segmentedField<"graph" | "values">({
            label: t("sensor.ed_first"),
            value: Array.isArray(c.order) && c.order[0] === "values" ? "values" : "graph",
            options: [
              { value: "graph", label: t("editor.section_graph") },
              { value: "values", label: t("editor.values_title") },
            ],
            onChange: (v) => this.set("order", v === "values" ? ["values", "graph"] : undefined),
          })
        : nothing}
      <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
    `;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    switch (id) {
      case "entity":
        return html`${this.renderEntity()}${deviceBatteryBlock((k, v) => this.t(k, v), this.hass, this.sc.entity, this.sc, (p, v) => this.set(p, v))}`;
      case "content":
        return this.renderContent();
      case "behavior":
        return html`${this.sc.device_chips !== false ? batteryLowField((k, v) => this.t(k, v), this.sc, (p, v) => this.set(p, v)) : nothing}${this.renderBehavior()}`;
      case "values":
        return html`${this.blocksBlock()}${this.renderThresholds()}`;
      case "graph":
        return this.renderGraph();
      case "parts":
        return this.renderParts();
      case "layout":
        return this.renderLayout();
      case "advanced":
        return this.renderAdvanced(["entity", "entities"]);
      default:
        return super.renderSection(id);
    }
  }
}
