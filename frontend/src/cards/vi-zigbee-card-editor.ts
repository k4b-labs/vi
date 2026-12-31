// Editor karty Topologie Zigbee: zdroj, zařízení, rozložení a celou obrazovku sdílí s Mapou sítě; navíc ostatní spoje
// mřížky, meze slabého spoje a baterie a tlačítko pro načtení mapy.
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViNetworkCardEditor } from "./vi-network-card-editor";
import { BATTERY_LOW, type ZigbeeCardConfig } from "./vi-zigbee-card";
import type { CardSection } from "./vi-mode-card";
import type { NetDeviceConfig, NetNode } from "../core/net-map";
import { WEAK_LQI, ZIGBEE, autoZigbee, type ZigbeeAuto, type ZigbeeMap } from "../core/zigbee-map";
import { ZIGBEE_KINDS, zigbeeIcon } from "../core/zigbee-kind";
import type { SectionId } from "../editor/editor-base";
import { clearButton, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";

/** Výchozí čas automatického načítání: v noci síť nikomu nechybí. */
const AUTO_TIME = "03:00";

export class ViZigbeeCardEditor extends ViNetworkCardEditor {
  protected get nc(): ZigbeeCardConfig {
    return { ...((this.config ?? {}) as ZigbeeCardConfig), traffic: false, replay: { show: false } };
  }

  protected source() {
    const all = ZIGBEE.entities(this.hass);
    const entity = this.nc.entity ? all.find((x) => x === this.nc.entity) : all[0];
    return entity ? { source: ZIGBEE, entity } : undefined;
  }

  protected kinds(): Record<string, string> {
    return ZIGBEE_KINDS;
  }

  protected iconOf(kind: string | undefined): string {
    return zigbeeIcon(kind);
  }

  protected kindName(k: string): string {
    return this.t(k === "coordinator" ? "zig.coordinator" : `zig.k_${k}`);
  }

  protected groups(nodes: NetNode[]): [string, NetNode[]][] {
    return [
      ["zig.ed_g_main", nodes.filter((n) => n.role === "gateway").map((n) => ({ ...n, name: n.name || this.t("zig.coordinator") }))],
      ["zig.f_routers", nodes.filter((n) => n.role === "ap")],
      ["zig.f_ends", nodes.filter((n) => n.role === "client")],
    ];
  }

  protected watchField(n: NetNode, d: NetDeviceConfig | undefined, put: (p: Partial<NetDeviceConfig>) => void): TemplateResult | typeof nothing {
    return n.role === "gateway" ? nothing : switchField({ label: this.t("zig.ed_mute"), checked: d?.mute === true, hint: this.t("zig.ed_mute_hint"), onChange: (v) => put({ mute: v || undefined }) });
  }

  /** Koordinátor je kořen mapy. */
  protected canHide(n?: NetNode): boolean {
    return n?.role !== "gateway";
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "map" ? this.t("zig.title") : super.orderName(p);
  }

  protected renderControls(): TemplateResult {
    return html``;
  }

  protected renderSource(): TemplateResult {
    const own = (this.config ?? {}) as ZigbeeCardConfig;
    const ids = ZIGBEE.entities(this.hass);
    const found = this.source()?.entity;
    const name = (x: string) => String(this.hass?.states?.[x]?.attributes?.friendly_name ?? x);
    return html`${ids.length > 1 || (own.entity && !ids.includes(own.entity))
        ? selectField({ label: this.t("net.ed_source"), value: own.entity || found, options: [...new Set([...ids, ...(own.entity ? [own.entity] : [])])].map((x) => ({ value: x, label: name(x) })), onChange: (v) => this.set("entity", v && v !== ids[0] ? v : undefined) })
        : nothing}
      <span class="hint">${this.t(found ? "zig.ed_source_ok" : "zig.none")}</span>`;
  }

  /** Právě uložené automatické načítání; do té doby, než ho potvrdí data sítě. */
  @state() private autoOwn?: { auto?: ZigbeeAuto };
  @state() private autoFailed = false;
  @state() private autoSaved = false;

  /** Automatické načítání mapy: platí pro celou síť a spouští ho HA, proto je uložené v integraci.
   *  Volba se opíše i do nastavení karty, jinak HA nerozsvítí Uložit (koment O401). */
  private auto(): TemplateResult | typeof nothing {
    const entity = this.source()?.entity;
    if (!entity || !this.hass?.callWS || this.hass.user?.is_admin !== true) return nothing;
    const now = this.autoOwn ? this.autoOwn.auto : (this.map as ZigbeeMap | undefined)?.auto;
    const save = (auto?: ZigbeeAuto) => {
      const old = this.autoOwn;
      const was = this.nc.auto_load;
      const plan = auto && { day: auto.day, time: auto.time };
      this.autoOwn = { auto };
      this.autoFailed = this.autoSaved = false;
      const mine = this.autoOwn;
      this.set("auto_load", plan ?? false);
      autoZigbee(this.hass!, entity, plan).then(
        () => {
          if (this.autoOwn === mine) this.autoSaved = true;
        },
        () => {
          if (this.autoOwn !== mine) return;
          this.autoOwn = old;
          this.autoFailed = true;
          this.set("auto_load", was);
        },
      );
    };
    // 1. 1. 2024 bylo pondělí.
    const day = (d: number) => new Date(2024, 0, 1 + d).toLocaleDateString(this.hass?.language, { weekday: "long" });
    return html`${selectField({
        label: this.t("zig.ed_auto"),
        value: now ? String(now.day) : "off",
        options: [{ value: "off", label: this.t("zig.auto_off") }, { value: "-1", label: this.t("zig.auto_daily") }, ...[0, 1, 2, 3, 4, 5, 6].map((d) => ({ value: String(d), label: day(d) }))],
        onChange: (v) => save(!v || v === "off" ? undefined : { day: Number(v), time: now?.time ?? AUTO_TIME }),
      })}
      ${now
        ? html`<div class="field">
            <label class="label" for="zig-auto-time">${this.t("zig.ed_auto_time")}</label>
            <div class="input-row"><input id="zig-auto-time" type="time" .value=${now.time} @change=${(e: Event) => {
              const v = (e.target as HTMLInputElement).value.slice(0, 5);
              if (v) save({ day: now.day, time: v });
            }} />${clearButton(now.time === AUTO_TIME ? undefined : now.time, () => save({ day: now.day, time: AUTO_TIME }))}</div>
          </div>`
        : nothing}
      <span class="hint">${this.t(this.autoFailed ? "zig.auto_failed" : "zig.ed_auto_hint")}</span>
      ${this.autoSaved ? html`<span class="hint" role="status">✓ ${this.t("panel2.saved")}</span>` : nothing}`;
  }

  private limits(): TemplateResult {
    const c = this.nc;
    const field = (key: "weak_lqi" | "battery_low", label: string, def: number, max: number, hint: string) =>
      numberField({ label: this.t(label), value: c[key], min: 1, max, step: 1, placeholder: String(def), hint: this.t(hint), onChange: (v) => this.set(key, v === def ? undefined : v) });
    return html`${field("weak_lqi", "zig.ed_weak", WEAK_LQI, 255, "zig.ed_weak_hint")}${field("battery_low", "zig.ed_battery", BATTERY_LOW, 100, "zig.ed_battery_hint")}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.nc;
    const t = (k: string) => this.t(k);
    const full = c.layout !== "compact" && c.layout !== "minimal";
    const flag = (key: string, label: string, on: boolean, hint?: string) => switchField({ label: t(label), checked: on, hint: hint && t(hint), onChange: (v) => this.set(key, v ? undefined : false) });
    switch (id) {
      case "entity":
        return html`${this.renderSource()}${this.renderDevices()}`;
      case "content": {
        const shown = (k: "name" | "state") => c.texts?.[k] !== false;
        return html`
          <div class="text-item">
            ${flag("texts.name", "editor.text_name", shown("name"))}
            ${shown("name") ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: t("zig.title"), onChange: (v) => this.set("name", v) }) : nothing}
          </div>
          <div class="text-item">
            ${flag("texts.state", "editor.text_state", shown("state"))}
            ${shown("state") ? textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }) : nothing}
          </div>
          ${c.layout === "minimal" ? nothing : html`${this.auto()}${this.limits()}`}`;
      }
      case "parts":
        return html`
          ${c.layout === "minimal" ? nothing : flag("pictures", "net.ed_pictures", c.pictures !== false, "net.ed_pictures_hint")}
          ${full
            ? html`${segmentedField<"selected" | "all" | "none">({ label: t("zig.ed_mesh"), value: c.mesh === "all" || c.mesh === "none" ? c.mesh : "selected", options: [{ value: "selected", label: t("zig.mesh_selected") }, { value: "all", label: t("zig.mesh_all") }, { value: "none", label: t("zig.mesh_none") }], onChange: (v) => this.set("mesh", v === "selected" ? undefined : v) })}
                <span class="hint">${t("zig.ed_mesh_hint")}</span>
                ${flag("filters", "zig.ed_filters", c.filters !== false, "zig.ed_filters_hint")}
                ${c.filters !== false
                  ? segmentedField<"dim" | "hide">({ label: t("net.ed_filter_mode"), value: c.filter_mode === "hide" ? "hide" : "dim", options: [{ value: "dim", label: t("net.ed_dim") }, { value: "hide", label: t("net.ed_hide") }], onChange: (v) => this.set("filter_mode", v === "hide" ? v : undefined) })
                  : nothing}
                ${flag("search", "net.ed_search", c.search !== false)}
                ${flag("scan_button", "zig.ed_scan", c.scan_button !== false, "zig.ed_scan_hint")}`
            : nothing}
          ${this.renderOrder()}`;
      case "layout":
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true,
            label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" ? c.layout : "normal",
            options: [{ value: "normal", label: t("editor.layout_normal") }, { value: "compact", label: t("editor.layout_compact") }, { value: "minimal", label: t("editor.layout_minimal") }],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          ${full
            ? html`${segmentedField<"tree" | "fan">({ ess: true, label: t("net.ed_view"), value: c.view === "fan" ? "fan" : "tree", options: [{ value: "tree", label: t("net.ed_tree") }, { value: "fan", label: t("net.ed_fan") }], onChange: (v) => this.set("view", v === "fan" ? v : undefined) })}
                <span class="hint">${t("net.ed_view_hint")}</span>
                ${c.view === "fan" ? nothing : flag("wrap", "net.ed_wrap", c.wrap !== false, "net.ed_wrap_hint")}
                ${numberField({ label: t("net.ed_height"), value: c.map_height, min: 150, max: 2000, step: 10, placeholder: "Auto", hint: t("net.ed_height_hint"), onChange: (v) => this.set("map_height", v) })}
                ${this.renderFull()}`
            : nothing}
          <button type="button" class="secondary" @click=${() => ["layout", "order", "width", "view", "wrap", "map_height", "auto_fullscreen", "elements.fullscreen"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>`;
      case "advanced":
        return this.renderAdvanced(["entity", "devices"]);
      default:
        return super.renderSection(id);
    }
  }
}
