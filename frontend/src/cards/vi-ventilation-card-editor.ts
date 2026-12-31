// Editor karty Rekuperace: bloky z editoru karty Režim. Entity: ventilátor jednotky; čidla (teploty, CO₂, vlhkost,
// filtr, bypass, porucha) se najdou u téhož zařízení, v editoru jdou přepsat („Nalezeno: …“). Obsah: texty, účinnost.
// Chování, Předvolby a hodnoty (předvolby ventilátoru automaticky), Vzhled, Rozložení a Pokročilé ze vzoru.
import { careBlock, serviceListBlock } from "../editor/device-blocks";
import type { ServiceConfig } from "../parts/service";
import type { CareConfig } from "../parts/care";
import { rangeFields } from "../editor/range-fields";
import { css, html, nothing, type TemplateResult } from "lit";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { VENT_DOMAINS, ventFind, ventImagePresets, ventPictureDefaults, VENT_PICTURE_EXTRA, ventSchemaConfigOf, ventSchemaKind, type VentCardConfig, type VentFound } from "./vi-ventilation-card";
import { VENT_HOST_KEYS, VENT_SCHEMA_EDITOR } from "./vi-vent-schema";
import type { ModeCardConfig, CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import type { ActionItem } from "../core/entity-actions";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";
import { EmbeddedPictureEditor } from "../editor/picture-embed";

export class ViVentilationCardEditor extends ViModeCardEditor {
  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["fault", "tariff", "custom"];
  }

  /** Rozbalený termín servisu (sdílený blok z Bazénu). */
  private openService = -1;

  private get vc(): VentCardConfig {
    return (this.config ?? {}) as VentCardConfig;
  }

  /** Bloky vzoru vidí stupeň větrání jako posuvník na ventilátoru. */
  protected get cfg(): ModeCardConfig {
    const c = this.vc;
    return { ...c, dial_entity: undefined, slider_entity: c.entity } as ModeCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.vc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    // Schéma první a rozbalené, ostatní sbalené (koment 672).
    return ["schema", "entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return [...super.extraParts(), ...((this.vc.elements as Record<string, boolean> | undefined)?.picture !== false ? (["picture"] as CardSection[]) : []), "wear"];
  }

  protected defaultPresetItems(): ActionItem[] {
    const st = this.vc.entity ? this.hass?.states?.[this.vc.entity] : undefined;
    const list = st?.attributes?.preset_modes;
    if (!Array.isArray(list)) return [];
    return (list as string[]).filter((p) => p !== "none").map((p) => ({ entity: this.vc.entity, action: "select_option", option: p, name: p }) as ActionItem);
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "picture" ? this.t("vent.schema") : super.orderName(p);
  }

  /** Vložený editor schématu Potrubí (editor Topení, jen sekce Schéma); změny jdou do schema_card. */
  private schemaEd?: HTMLElement & { hass?: unknown; setConfig(c: unknown): void };
  private schemaEdKey = "";

  private ventEd(): unknown {
    const c = this.vc;
    if (!this.schemaEd) {
      const el = document.createElement(VENT_SCHEMA_EDITOR) as NonNullable<ViVentilationCardEditor["schemaEd"]>;
      if (typeof el.setConfig !== "function") return nothing;
      el.addEventListener("config-changed", (ev) => {
        ev.stopPropagation();
        const next = { ...((ev as CustomEvent).detail?.config ?? {}) } as Record<string, unknown>;
        for (const k of VENT_HOST_KEYS) delete next[k];
        // Vlastní prvky schématu zůstanou, karta Rekuperace dodává jen skryté záhlaví.
        const els = { ...((next.elements ?? {}) as Record<string, unknown>) };
        delete els.header;
        if (Object.keys(els).length) next.elements = els;
        else delete next.elements;
        this.schemaEdKey = "";
        this.set("schema_card", Object.keys(next).length ? next : undefined);
      });
      this.schemaEd = el;
    }
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const cfg = ventSchemaConfigOf(c, this.hass, (k) => this.t(k), c.name || entityName(st, c.entity ?? "") || this.t("vent.unit"));
    const key = JSON.stringify(cfg);
    if (key !== this.schemaEdKey) {
      this.schemaEdKey = key;
      this.schemaEd.setConfig(cfg);
    }
    this.schemaEd.hass = this.hass;
    return this.schemaEd;
  }

  private pictureEditor = new EmbeddedPictureEditor((v) => this.set("picture_card", v));

  /** Okno kreslení leží mimo sekce, jinak by se ve sbaleném bloku neukázalo. */
  render() {
    const base = super.render();
    if (!this.config) return base;
    // Celá obrazovka ukáže celé schéma (dům, jednotku, cesty, hodnoty – koment 640, 641); uloží se vše do picture_card.
    const pic = ventSchemaKind(this.vc) === "image" ? { ...ventPictureDefaults(this.vc, this.hass, (k) => this.t(k)), ...(this.vc.picture_card ?? {}) } : this.vc.picture_card;
    return html`${base}${this.pictureEditor.get(pic, this.hass, { flows: true, flowEntity: this.vc.entity, imageOwn: true, noAreas: true, icons: true, extra: VENT_PICTURE_EXTRA, imagePresets: ventImagePresets((k) => this.t(k)) })}`;
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width"]) this.set(k, undefined);
  }

  private fname(id: string): string {
    return entityName(this.hass?.states?.[id], id);
  }

  /** Pole entity s nápovědou „Nalezeno: …“, když je prázdné a čidlo se našlo u zařízení. */
  /** Předvolby a hodnoty → Další hodnoty a pod nimi stupnice CO₂ a vlhkosti (návrh 46 bod 2). */
  protected valuesTail(): TemplateResult {
    const c = this.vc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const f: VentFound = c.auto_find === false ? {} : ventFind(this.hass, c.entity);
    const sc = c.scales ?? "both";
    const zones = (k: "co2" | "humidity") => {
      const id = k === "co2" ? c.co2_entity || f.co2 : c.humidity_entity || f.humidity;
      if (!id || (sc !== "both" && sc !== k)) return nothing;
      const key = k === "co2" ? "co2_range" : "humidity_range";
      return html`<details class="subsec"><summary>${t(`vent.ed_${key}`)}</summary>
        ${rangeFields({ t, hass: this.hass, entity: id, value: c[key], noSwitch: true, attrs: { device_class: k === "co2" ? "carbon_dioxide" : "humidity" }, onChange: (v) => this.set(key, v) })}
      </details>`;
    };
    return html`${segmentedField<string>({ label: t("vent.ed_scales"), value: sc, options: ["none", "co2", "humidity", "both"].map((x) => ({ value: x, label: t(`vent.ed_scales_${x}`) })), onChange: (v) => this.set("scales", v === "both" ? undefined : v) })}
      <span class="hint">${t("vent.ed_scales_hint")}</span>
      ${zones("co2")}${zones("humidity")}`;
  }

  private sensor(label: string, value: string | undefined, found: string | undefined, domains: string[], onChange: (v: string | undefined) => void): TemplateResult {
    return html`${entityField({ hass: this.hass, label, value, domains, onChange: (v) => onChange(v || undefined) })}${!value && found ? html`<span class="hint">${this.t("vent.ed_found", { name: this.fname(found) })}</span>` : nothing}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.vc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const f: VentFound = c.auto_find === false ? {} : ventFind(this.hass, c.entity);
    switch (id) {
      case "entity": {
        const tmp = (role: "outdoor" | "supply" | "extract" | "exhaust") =>
          this.sensor(t(`vent.temp_${role}`), c.temps?.[role], f[role], ["sensor"], (v) => this.set(`temps.${role}`, v));
        return html`
          ${entityField({ hass: this.hass, label: t("vent.ed_entity"), value: c.entity, domains: VENT_DOMAINS, onChange: (v) => this.set("entity", v) })}
          ${switchField({ label: t("vent.ed_find"), checked: c.auto_find !== false, hint: t("vent.ed_find_hint"), onChange: (v) => this.set("auto_find", v ? undefined : false) })}
          <p class="group-title">${t("vent.ed_temps")}</p>
          ${tmp("outdoor")}${tmp("supply")}${tmp("extract")}${tmp("exhaust")}
          ${this.sensor(t("vent.ed_efficiency"), c.efficiency_entity, undefined, ["sensor"], (v) => this.set("efficiency_entity", v))}
          <span class="hint">${t("vent.ed_efficiency_hint")}</span>
          ${this.sensor(t("vent.co2"), c.co2_entity, f.co2, ["sensor"], (v) => this.set("co2_entity", v))}
          ${this.sensor(t("vent.humidity"), c.humidity_entity, f.humidity, ["sensor"], (v) => this.set("humidity_entity", v))}
          <p class="group-title">${t("vent.ed_state")}</p>
          ${this.sensor(t("vent.ed_filter"), c.filter_entity, f.filter, ["sensor", "binary_sensor"], (v) => this.set("filter_entity", v))}
          ${numberField({ label: t("vent.ed_filter_days"), value: c.filter_days, min: 7, max: 1000, step: 1, placeholder: 180, hint: t("vent.ed_filter_days_hint"), onChange: (v) => this.set("filter_days", v) })}
          ${entityField({ hass: this.hass, label: t("vent.ed_filter_reset"), value: c.filter_reset, domains: ["button", "input_button", "input_datetime", "script"], onChange: (v) => this.set("filter_reset", v || undefined) })}
          ${numberField({ label: t("vent.ed_filter_months"), value: c.filter_months, min: 1, max: 36, step: 1, hint: t("vent.ed_filter_months_hint"), placeholder: null, onChange: (v) => this.set("filter_months", v || undefined) })}
          ${this.sensor(t("vent.ed_bypass"), c.bypass_entity, f.bypass, ["binary_sensor"], (v) => this.set("bypass_entity", v))}
          ${this.sensor(t("vent.ed_fault"), c.fault_entity, f.fault, ["binary_sensor"], (v) => this.set("fault_entity", v))}
          ${entityField({ hass: this.hass, label: t("vent.ed_boost"), value: c.boost_entity, domains: ["switch", "input_boolean", "button", "input_button", "script"], onChange: (v) => this.set("boost_entity", v || undefined) })}
          <span class="hint">${t("vent.ed_boost_hint")}</span>
          ${switchField({ label: t("vent.ed_boost_timed"), checked: c.boost_timed !== false, hint: t("vent.ed_boost_timed_hint"), onChange: (v) => this.set("boost_timed", v ? undefined : false) })}
          ${c.boost_timed !== false
            ? html`${numberField({ label: t("vent.ed_boost_minutes"), value: c.boost_minutes, min: 1, max: 480, step: 5, placeholder: 30, onChange: (v) => this.set("boost_minutes", v || undefined) })}
              ${textField({ label: t("vent.ed_boost_durations"), value: c.boost_durations?.join(", "), placeholder: "15, 30, 60", onChange: (v) => this.set("boost_durations", v ? v.split(",").map((x) => Number(x.trim())).filter((x) => x > 0) : undefined) })}
              ${entityField({ hass: this.hass, label: t("vent.ed_boost_remaining"), value: c.boost_remaining_entity, domains: ["sensor", "number", "input_number"], onChange: (v) => this.set("boost_remaining_entity", v || undefined) })}
              <span class="hint">${t("vent.ed_boost_remaining_hint")}</span>`
            : nothing}
          ${serviceListBlock({ t, hass: this.hass, config: c as ServiceConfig, open: this.openService, onOpen: (i) => { this.openService = i; this.requestUpdate(); }, set: (p, v) => this.set(p, v) })}
          ${careBlock(t, this.hass, c as CareConfig, (p, v) => this.set(p, v))}
        `;
      }
      case "content": {
        const shown = (k: "name" | "state" | "subtitle") => c.texts?.[k] !== false;
        const toggle = (k: "name" | "state" | "subtitle", label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: shown(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${shown(k) && field ? field : nothing}
        </div>`;
        return html`
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle(
            "state",
            t("editor.text_state"),
            html`${switchField({ label: t("vent.ed_show_eff"), checked: c.show_efficiency !== false, hint: t("vent.ed_show_eff_hint"), onChange: (v) => this.set("show_efficiency", v ? undefined : false) })}
              ${textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) })}`,
          )}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t("vent.ed_show_temps"), checked: c.show_temps === true || (c.show_temps !== false && (c.elements as Record<string, boolean> | undefined)?.picture === false), onChange: (v) => this.set("show_temps", v ? true : false) })}
          ${switchField({ label: t("editor.el_slider"), checked: el("slider") !== false, onChange: (v) => this.set("elements.slider", v ? undefined : false) })}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
          ${segmentedField<string>({ label: t("vent.ed_graph"), value: c.graph ?? "none", options: ["none", "schema", "details"].map((x) => ({ value: x, label: t(`vent.ed_graph_${x}`) })), onChange: (v) => this.set("graph", v === "none" ? undefined : v) })}
          <span class="hint">${t("vent.ed_graph_hint")}</span>
          ${c.graph && c.graph !== "none" ? segmentedField<string>({ label: t("vent.ed_graph_period"), value: c.graph_period ?? "24h", options: ["24h", "7d"].map((x) => ({ value: x, label: t(`vent.ed_graph_${x}`) })), onChange: (v) => this.set("graph_period", v === "24h" ? undefined : v) }) : nothing}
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
          <span class="hint">${t("vent.ed_layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "schema": {
        const kind = ventSchemaKind(c);
        const kinds = segmentedField<"pipes" | "image" | "none">({
          label: t("vent.ed_schema_kind"),
          value: kind,
          options: (["pipes", "image", "none"] as const).map((v) => ({ value: v, label: t(`vent.schema_${v}`) })),
          onChange: (v) => {
            if ((c.elements as Record<string, unknown> | undefined)?.picture === false) this.set("elements.picture", undefined);
            this.set("schema", v === "pipes" ? undefined : v);
          },
        });
        const house = switchField({ label: t("vent.ed_house"), checked: c.house !== false, hint: t(kind === "pipes" ? "vent.ed_house_pipes_hint" : "vent.ed_house_hint"), onChange: (v) => this.set("house", v ? undefined : false) });
        if (kind === "pipes")
          return html`${kinds}<span class="hint">${t("vent.ed_schema_kind_hint")}</span>
            ${house}
            ${c.house !== false ? textField({ label: t("vent.ed_house_image"), value: c.house_image, placeholder: "/local/", hint: t("vent.ed_house_image_hint"), onChange: (v) => this.set("house_image", v || undefined) }) : nothing}
            ${this.ventEd()}`;
        if (kind === "image")
          return html`${kinds}${house}
            <div class="row-buttons">
              <button type="button" class="secondary" @click=${() => this.pictureEditor.open()}>✎ ${t("vent.ed_draw")}</button>
              ${c.picture_card ? html`<button type="button" class="secondary" @click=${() => this.set("picture_card", undefined)}>× ${t("vent.ed_draw_clear")}</button>` : nothing}
            </div>
            <span class="hint">${t("vent.ed_draw_hint")}</span>`;
        return kinds;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "filter_entity", "bypass_entity"]);
      default:
        return super.renderSection(id);
    }
  }

  static styles = [
    ...(ViModeCardEditor.styles as unknown as unknown[]),
    // Vložený editor schématu se vejde do šířky sekce (jinak by přetékal na úzkém telefonu).
    css`
      vi-vent-schema-editor {
        display: block;
        min-width: 0;
        max-width: 100%;
      }
    `,
  ] as typeof ViModeCardEditor.styles;
}
