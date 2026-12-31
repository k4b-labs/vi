// Editor karty Bazén (3. 12. 2026): postavený na editoru karty Režim. Entity: hlavní vypínač (libovolná entita),
// teplota vody, požadovaná teplota, výkon ohřevu, Měření vody a Zařízení (Blok 2: řádky ⠿, u každého entita
// a její nastavení hned pod ní, u zařízení druhá entita stavu s texty). Chování: potvrzení hlavního vypínače,
// potvrzení v čase od–do (návrh 36), ťuknutí
// a podržení. Předvolby a hodnoty jako Režim (předvolby teploty, Další hodnoty = další teploty). Rozložení:
// podoba, pořadí částí, prvky karty (teplota vody, měření, zařízení, mini graf).
import { html, nothing, type TemplateResult } from "lit";
import { confirmHoursField } from "../editor/confirm-field";
import { modeEntityField } from "../editor/mode-entity-field";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { confirmHours, deviceKind, modeEntity, poolDevices, poolSensors, sensorSpec, type PoolCardConfig, type PoolDevice, type PoolDeviceKind, type PoolSensor } from "./vi-pool-card";
import type { CardSection } from "./vi-mode-card";
import type { SectionId } from "../editor/editor-base";
import type { StatusKind } from "../parts/status-chips";
import { POOL_RANGE_KINDS, guessKind, type RangeKind } from "../parts/range-bar";
import { listRow, moveItem } from "../editor/row-drag";
import { entityField, iconField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { entityName } from "../core/entity-filter";
import { POOL_SCHEMA_EDITOR, poolBuiltinPhoto, poolFromSchema, poolSchema, poolSchemaConfig, poolSchemaParts, type PoolSchema } from "./vi-pool-schema";

type SchemaEditorEl = HTMLElement & { hass?: unknown; schemaTop?: unknown; setConfig(c: unknown): void };

const KINDS: PoolDeviceKind[] = ["pump", "heater", "light", "mode", "other"];
import { consumablesListBlock, consumablesLowField, consumablesShowField, serviceListBlock, careBlock } from "../editor/device-blocks";
import type { ServiceConfig } from "../parts/service";
import type { CareConfig } from "../parts/care";

export class ViPoolCardEditor extends ViModeCardEditor {
  private openService = -1;

  private get pc(): PoolCardConfig {
    return (this.config ?? {}) as PoolCardConfig;
  }

  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  /** Štítek „běží déle než N h“ (návrh 36, místo pevného dlouhého běhu filtrace). */
  protected statusForHours(): boolean {
    return true;
  }

  protected miniGraphEntity(): string | undefined {
    return this.pc.water_entity;
  }

  protected extraParts(): CardSection[] {
    const c = this.pc;
    const el = c.elements ?? {};
    return [
      ...(c.water_entity && el.water !== false ? (["water"] as CardSection[]) : []),
      ...(this.valueItems().length && el.values !== false ? (["values"] as CardSection[]) : []),
      ...(poolSensors(c).length && el.chem !== false ? (["chem"] as CardSection[]) : []),
      ...(poolDevices(c).length && el.devices !== false ? (["devices"] as CardSection[]) : []),
      ...(c.water_entity && c.mini_graph?.show === true ? (["graph"] as CardSection[]) : []),
    ];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "water" ? this.t("pool.water") : p === "chem" ? this.t("pool.chem") : p === "devices" ? this.t("pool.devices") : p === "slider" ? this.t("pool.target") : super.orderName(p);
  }

  private fname(id: string): string {
    return entityName(this.hass?.states?.[id], id);
  }

  // ---------- Měření vody (Blok 2) ----------

  private openSensor = -1;

  private setSensors(list: PoolSensor[] | undefined): void {
    this.set("sensors", list?.length ? list.map((s) => (Object.keys(s).length === 1 ? s.entity : s)) : undefined);
  }

  private sensorsBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const raw: PoolSensor[] = Array.isArray(this.pc.sensors) ? this.pc.sensors.map((x) => (typeof x === "string" ? { entity: x } : ({ entity: "", ...(x as object) } as PoolSensor))) : [];
    const put = (i: number, patch: Partial<PoolSensor>) =>
      this.setSensors(raw.map((x, j) => (j === i ? (Object.fromEntries(Object.entries({ ...x, ...patch }).filter(([, v]) => v !== undefined)) as unknown as PoolSensor) : x)));
    return html`<p class="group-title">${t("pool.chem")}</p>
      <span class="hint">${t("pool.ed_chem_hint")}</span>
      ${raw.map((s, i) => {
        const attrs = this.hass?.states?.[s.entity]?.attributes;
        const auto = guessKind(s.entity, attrs);
        const spec = sensorSpec(s, attrs);
        return listRow({
          drag: { label: t("editor.item_move"), index: i, count: raw.length, move: (a, b) => this.setSensors(moveItem(raw, a, b)) },
          name: s.name || (s.kind || auto ? t(`pool.kind_${s.kind ?? auto}`) : s.entity ? this.fname(s.entity) : `${t("pool.ed_sensor")} ${i + 1}`),
          sub: spec ? `${spec.ideal[0]}–${spec.ideal[1]}${spec.unit ? ` ${spec.unit}` : ""}` : "",
          open: this.openSensor === i,
          onToggle: (o) => (this.openSensor = o ? i : this.openSensor === i ? -1 : this.openSensor),
          remove: { label: t("pool.ed_remove"), onRemove: () => this.setSensors(raw.filter((_, j) => j !== i)) },
          body: html`${entityField({ hass: this.hass, label: t("pool.ed_sensor"), value: s.entity, domains: ["sensor", "input_number", "number"], onChange: (v) => put(i, { entity: v }) })}
            ${selectField({
              label: t("pool.ed_kind"),
              value: s.kind ?? "",
              options: [{ value: "", label: auto ? t(`pool.kind_${auto}`) : t("pool.ed_auto") }, ...POOL_RANGE_KINDS.map((k) => ({ value: k, label: t(`pool.kind_${k}`) }))],
              onChange: (v) => put(i, { kind: (v || undefined) as RangeKind | undefined }),
            })}
            ${textField({ label: t("editor.text_custom"), value: s.name, placeholder: s.kind || auto ? t(`pool.kind_${s.kind ?? auto}`) : this.fname(s.entity), onChange: (v) => put(i, { name: v || undefined }) })}
            <div class="pair">
              ${numberField({ label: t("pool.ed_ideal_from"), value: s.ideal?.[0], placeholder: spec?.ideal[0], step: 0.1, onChange: (v) => put(i, { ideal: v === undefined ? undefined : [v, s.ideal?.[1] ?? spec?.ideal[1] ?? v] }) })}
              ${numberField({ label: t("pool.ed_ideal_to"), value: s.ideal?.[1], placeholder: spec?.ideal[1], step: 0.1, onChange: (v) => put(i, { ideal: v === undefined ? undefined : [s.ideal?.[0] ?? spec?.ideal[0] ?? v, v] }) })}
            </div>
            <div class="pair">
              ${numberField({ label: t("pool.ed_min"), value: s.min, placeholder: spec?.min, step: 0.1, onChange: (v) => put(i, { min: v }) })}
              ${numberField({ label: t("pool.ed_max"), value: s.max, placeholder: spec?.max, step: 0.1, onChange: (v) => put(i, { max: v }) })}
            </div>
            ${iconField({ hass: this.hass, label: t("editor.icon"), value: s.icon, placeholder: spec?.icon, onChange: (v) => put(i, { icon: v || undefined }) })}`,
        });
      })}
      <button type="button" class="add" @click=${() => ((this.openSensor = raw.length), this.setSensors([...raw, { entity: "" }]))}>+ ${t("pool.ed_sensor_add")}</button>`;
  }

  // ---------- Zařízení (Blok 2) ----------

  private openDevice = -1;

  private setDevices(list: PoolDevice[] | undefined): void {
    this.set("devices", list?.length ? list.map((d) => (Object.keys(d).length === 1 ? d.entity : d)) : undefined);
  }

  private devicesBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const raw: PoolDevice[] = Array.isArray(this.pc.devices) ? this.pc.devices.map((x) => (typeof x === "string" ? { entity: x } : ({ entity: "", ...(x as object) } as PoolDevice))) : [];
    const put = (i: number, patch: Partial<PoolDevice>) =>
      this.setDevices(raw.map((x, j) => (j === i ? (Object.fromEntries(Object.entries({ ...x, ...patch }).filter(([, v]) => v !== undefined)) as unknown as PoolDevice) : x)));
    return html`<p class="group-title">${t("pool.devices")}</p>
      <span class="hint">${t("pool.ed_devices_hint")}</span>
      ${raw.map((d, i) => {
        const auto = d.entity ? deviceKind({ ...d, kind: undefined }) : "other";
        return listRow({
          drag: { label: t("editor.item_move"), index: i, count: raw.length, move: (a, b) => this.setDevices(moveItem(raw, a, b)) },
          name: d.name || (d.entity ? this.fname(d.entity) : `${t("pool.ed_device")} ${i + 1}`),
          sub: modeEntity(d) ? t("pool.ed_has_mode") : "",
          icon: d.icon,
          open: this.openDevice === i,
          onToggle: (o) => (this.openDevice = o ? i : this.openDevice === i ? -1 : this.openDevice),
          remove: { label: t("pool.ed_remove"), onRemove: () => this.setDevices(raw.filter((_, j) => j !== i)) },
          body: html`${entityField({ hass: this.hass, label: t("pool.ed_device"), value: d.entity, domains: ["switch", "input_boolean", "light", "fan", "climate", "water_heater", "binary_sensor"], onChange: (v) => put(i, { entity: v }) })}
            ${textField({ label: t("editor.text_custom"), value: d.name, placeholder: d.entity ? this.fname(d.entity) : "", onChange: (v) => put(i, { name: v || undefined }) })}
            ${modeEntityField({ hass: this.hass, t, entity: modeEntity(d), value: d, onChange: (p) => put(i, "mode_entity" in p ? { ...p, manual: undefined } : p) })}
            ${selectField({
              label: t("pool.ed_kind"),
              value: d.kind ?? "",
              options: [{ value: "", label: t(`pool.dev_${auto}`) }, ...KINDS.map((k) => ({ value: k, label: t(`pool.dev_${k}`) }))],
              onChange: (v) => put(i, { kind: (v || undefined) as PoolDeviceKind | undefined }),
            })}
            <span class="hint">${t("pool.ed_kind_hint")}</span>
            ${iconField({ hass: this.hass, label: t("editor.icon"), value: d.icon, onChange: (v) => put(i, { icon: v || undefined }) })}
            ${switchField({ label: t("pool.ed_dev_confirm"), checked: d.confirm !== false, onChange: (v) => put(i, { confirm: v ? undefined : false }) })}`,
        });
      })}
      <button type="button" class="add" @click=${() => ((this.openDevice = raw.length), this.setDevices([...raw, { entity: "" }]))}>+ ${t("pool.ed_device_add")}</button>`;
  }

  // ---------- Schéma (návrh 36): Žádné = editor Bazénu, Potrubí / Obrázek = editor Topení se schématem ----------

  private schemaEd?: SchemaEditorEl;
  private schemaEdCfg?: unknown;

  private schemaField(): TemplateResult {
    const t = (k: string) => this.t(k);
    return html`${segmentedField<PoolSchema>({
      label: t("pool.ed_schema"),
      value: poolSchema(this.pc),
      options: (["none", "pipes", "image"] as const).map((v) => ({ value: v, label: t(`pool.schema_${v}`) })),
      onChange: (v) => {
        // Části schématu z nastavení karty (teplota vody, čerpadlo, ohřev), ať se nic nezadává dvakrát.
        const has = Array.isArray((this.pc as { parts?: unknown[] }).parts) && (this.pc as { parts?: unknown[] }).parts!.length > 0;
        if (v !== "none" && !has) this.set("parts", poolSchemaParts(this.pc));
        this.set("schema", v === "none" ? undefined : v);
      },
    })}<span class="hint">${t("pool.ed_schema_hint")}</span>${poolSchema(this.pc) === "image" ? this.photoField() : nothing}`;
  }

  /** Vestavěná fotka (návrh 36, bod 2) nebo vlastní (cesta v editoru schématu Obrázek). */
  private photoField(): TemplateResult {
    const t = (k: string) => this.t(k);
    const own = !poolBuiltinPhoto(this.pc as { photo?: unknown });
    return html`${segmentedField<"builtin" | "own">({
      label: t("pool.ed_photo"),
      value: own ? "own" : "builtin",
      options: [{ value: "builtin", label: t("pool.photo_builtin") }, { value: "own", label: t("pool.photo_own") }],
      onChange: (v) => this.set("photo", v === "own" ? "own" : undefined),
    })}<span class="hint">${t("pool.ed_photo_hint")}</span>
      ${switchField({ label: t("pool.ed_photo_bg"), checked: (this.pc as { image_background?: boolean }).image_background === true, hint: t("pool.ed_photo_bg_hint"), onChange: (v) => this.set("image_background", v || undefined) })}`;
  }

  private onSchemaEdit = (e: Event): void => {
    e.stopPropagation();
    const cfg = (e as CustomEvent<{ config: Record<string, unknown> }>).detail?.config;
    if (!cfg || !this.config) return;
    const next = poolFromSchema(cfg, this.config.type) as unknown as PoolCardConfig;
    this.config = next;
    this.schemaEdCfg = next;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: next }, bubbles: true, composed: true }));
  };

  render() {
    const c = this.pc;
    if (!this.config || poolSchema(c) === "none" || c.layout === "compact") return super.render();
    if (!this.schemaEd) {
      this.schemaEd = document.createElement(POOL_SCHEMA_EDITOR) as SchemaEditorEl;
      this.schemaEd.addEventListener("config-changed", this.onSchemaEdit);
    }
    if (this.schemaEdCfg !== this.config) {
      this.schemaEdCfg = this.config;
      this.schemaEd.setConfig(poolSchemaConfig(c));
    }
    this.schemaEd.hass = this.hass;
    // Volba schématu jen jednou: nahoře v sekci Schéma editoru schématu (komenty 482, 484).
    this.schemaEd.schemaTop = this.schemaField();
    return html`${this.schemaEd}`;
  }

  /** Sekce Schéma vždy první, nad Entitami (komenty 482, 484). */
  protected sectionIds(): SectionId[] {
    return ["schema", ...super.sectionIds().filter((id) => id !== "schema")];
  }

  private openWear = -1;

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.pc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    switch (id) {
      case "schema":
        return this.schemaField();
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("pool.ed_water"), value: c.water_entity, domains: ["sensor", "input_number", "number"], onChange: (v) => this.set("water_entity", v || undefined) })}
          ${entityField({ hass: this.hass, label: t("pool.ed_main"), value: c.entity, domains: ["input_boolean", "switch", "automation", "script", "fan", "climate"], onChange: (v) => this.set("entity", v || undefined) })}
          <span class="hint">${t("pool.ed_main_hint")}</span>
          ${entityField({ hass: this.hass, label: t("pool.ed_target"), value: c.slider_entity, domains: ["input_number", "number"], onChange: (v) => this.set("slider_entity", v || undefined) })}
          ${entityField({ hass: this.hass, label: t("pool.ed_heat_power"), value: c.heat_power_entity, domains: ["sensor"], onChange: (v) => this.set("heat_power_entity", v || undefined) })}
          <span class="hint">${t("pool.ed_heat_power_hint")}</span>
          ${this.sensorsBlock()} ${this.devicesBlock()}
          ${consumablesListBlock({ t, hass: this.hass, value: c.consumables, open: this.openWear, hint: t("editor.wear_hint"), onOpen: (i) => { this.openWear = i; this.requestUpdate(); }, onChange: (v) => this.set("consumables", v) })}
          ${serviceListBlock({ t, hass: this.hass, config: c as ServiceConfig, open: this.openService, onOpen: (i) => { this.openService = i; this.requestUpdate(); }, set: (p, v) => this.set(p, v) })}
          ${careBlock(t, this.hass, c as CareConfig, (p, v) => this.set(p, v))}
        `;
      case "content":
        return html`${super.renderSection(id) ?? nothing}
          ${c.water_entity ? textField({ label: t("pool.ed_water_name"), value: c.water_name, placeholder: t("pool.water"), onChange: (v) => this.set("water_name", v || undefined) }) : nothing}`;
      case "behavior": {
        // Potvrzení v čase (návrh 36, sdílené pole): dřívější quiet_hours se při první úpravě převede na confirm_hours.
        const h = confirmHours(c);
        return html`${super.renderSection(id) ?? nothing}
          ${confirmHoursField({
            t,
            value: h ? { from: h.from, to: h.to, text: c.confirm_hours?.text, chip: h.legacy ? true : c.confirm_hours?.chip } : undefined,
            chipLabel: t("pool.ed_hours_chip"),
            textPlaceholder: h ? this.t(h.legacy ? "pool.confirm_night" : "pool.confirm_hours", { from: h.from ?? "", to: h.to ?? "" }) : undefined,
            onChange: (v) => {
              if (c.quiet_hours) this.set("quiet_hours", undefined);
              this.set("confirm_hours", v);
            },
          })}
          ${c.long_run_hours !== undefined ? numberField({ label: t("pool.ed_long_run"), value: c.long_run_hours, min: 1, max: 24, step: 1, hint: t("pool.ed_long_run_hint"), placeholder: null, onChange: (v) => this.set("long_run_hours", v) }) : nothing}
          ${(c.consumables ?? []).length ? consumablesLowField(t, c, (p, v) => this.set(p, v)) : nothing}`;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        const small = c.layout === "compact" || c.layout === "minimal";
        return html`
          ${(c.consumables ?? []).length && !small ? consumablesShowField(t, c, (p, v) => this.set(p, v)) : nothing}
          ${c.entity ? switchField({ label: t("pool.ed_el_power"), checked: el("power_button") !== false, onChange: (v) => this.set("elements.power_button", v ? undefined : false) }) : nothing}
          ${c.water_entity ? switchField({ label: t("pool.water"), checked: el("water") !== false, onChange: (v) => this.set("elements.water", v ? undefined : false) }) : nothing}
          ${poolSensors(c).length ? switchField({ label: t("pool.chem"), checked: el("chem") !== false, onChange: (v) => this.set("elements.chem", v ? undefined : false) }) : nothing}
          ${poolDevices(c).length ? switchField({ label: t("pool.devices"), checked: el("devices") !== false, onChange: (v) => this.set("elements.devices", v ? undefined : false) }) : nothing}
          ${poolDevices(c).length && el("devices") !== false ? segmentedField<"full" | "content">({ label: t("pool.ed_devices_width"), value: c.devices_width === "content" ? "content" : "full", options: [{ value: "full", label: t("pool.ed_devices_full") }, { value: "content", label: t("pool.ed_devices_content") }], onChange: (v) => this.set("devices_width", v === "content" ? v : undefined) }) : nothing}
          ${poolDevices(c).length && el("devices") !== false ? switchField({ label: t("pool.ed_devices_panel"), checked: c.devices_panel !== false, onChange: (v) => this.set("devices_panel", v ? undefined : false) }) : nothing}
          ${c.slider_entity ? switchField({ label: t("pool.target"), checked: el("slider") !== false, onChange: (v) => this.set("elements.slider", v ? undefined : false) }) : nothing}
          ${c.slider_entity && el("slider") !== false ? switchField({ label: t("pool.ed_gradient"), checked: c.target_gradient !== false, onChange: (v) => this.set("target_gradient", v ? undefined : false) }) : nothing}
          ${this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => {
              if (v && c.presets === false) this.set("presets", undefined);
              this.set("elements.presets", v ? undefined : false);
            } })}
          ${this.miniGraphField(t("pool.ed_graph"))}
          ${small ? nothing : this.renderOrder()}
        `;
      }
      case "layout": {
        const small = c.layout === "compact" || c.layout === "minimal";
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: small ? (c.layout as "compact" | "minimal") : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          <span class="hint">${t("pool.layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["entity", "slider_entity", "water_entity"]);
    }
    return super.renderSection(id);
  }
}
