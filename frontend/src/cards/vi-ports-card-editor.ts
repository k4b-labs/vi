// Editor karty Port Manager: zdroj, zařízení a ovládání sdílí s Mapou sítě; navíc výběr switche, barvy portů a tabulka.
import { html, nothing, type TemplateResult } from "lit";
import { ViNetworkCardEditor } from "./vi-network-card-editor";
import { PORT_COLUMNS, portColumns, type PortColumn, type PortsCardConfig } from "./vi-ports-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import { netTree } from "../core/net-map";
import { portDevices } from "../core/net-ports";
import type { SectionId } from "../editor/editor-base";
import { segmentedField, selectField, switchField, textField } from "../editor/fields";
import { switchBlock } from "../editor/row-drag";

export class ViPortsCardEditor extends ViNetworkCardEditor {
  private get pc(): PortsCardConfig {
    return (this.config ?? {}) as PortsCardConfig;
  }

  protected canHide(): boolean {
    return false;
  }

  protected minWidth(): CardWidth {
    return this.pc.layout === "minimal" ? "third" : "half";
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "map" ? this.t("net.ports") : super.orderName(p);
  }

  protected controlParts(): ReturnType<ViNetworkCardEditor["controlParts"]> {
    return [["restart", "ports.ed_c_restart"], ["poe", "ports.ed_c_poe", "ports.ed_c_poe_hint"], ["port", "ports.ed_c_port", "ports.ed_c_port_hint"], ["block", "net.ed_c_block", "net.ed_c_block_hint"]];
  }

  private flag(key: string, label: string, on: boolean, hint?: string): TemplateResult {
    return switchField({ label: this.t(label), checked: on, hint: hint && this.t(hint), onChange: (v) => this.set(key, v ? undefined : false) });
  }

  private renderTableBlock(): TemplateResult {
    const c = this.pc.table;
    const on = portColumns(c?.columns);
    return switchBlock({
      label: this.t("ports.ed_table"),
      checked: c?.show !== false,
      onChange: (v) => this.set("table.show", v ? undefined : false),
      body: () => html`
        ${segmentedField<"used" | "all">({ label: this.t("ports.ed_rows"), value: c?.ports === "all" ? "all" : "used", options: [{ value: "used", label: this.t("ports.f_used") }, { value: "all", label: this.t("net.all") }], onChange: (v) => this.set("table.ports", v === "all" ? v : undefined) })}
        <span class="hint">${this.t("ports.ed_columns_hint")}</span>
        ${PORT_COLUMNS.map((k) =>
          switchField({
            label: this.t(`ports.c_${k}`),
            checked: on.includes(k),
            onChange: (v) => {
              const next: PortColumn[] = PORT_COLUMNS.filter((x) => (x === k ? v : on.includes(x)));
              this.set("table.columns", next.join() === portColumns(undefined).join() ? undefined : next);
            },
          }),
        )}`,
    });
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.pc;
    const t = (k: string) => this.t(k);
    const full = c.layout !== "compact" && c.layout !== "minimal";
    const small = c.layout === "minimal";
    switch (id) {
      case "entity": {
        const l = this.map ? portDevices(netTree(this.map, c.devices ?? [])) : [];
        const own = String(c.device ?? "").toLowerCase();
        const opts = l.map((n) => ({ value: n.id, label: n.name }));
        if (own && !l.some((n) => n.id === own)) opts.push({ value: own, label: own });
        return html`${this.renderSource()}
          ${opts.length ? selectField({ label: t("ports.device"), value: own || opts[0].value, options: opts, onChange: (v) => this.set("device", v && v !== l[0]?.id ? v : undefined) }) : nothing}
          ${full && l.length > 1 ? this.flag("device_buttons", "ports.ed_device_btn", c.device_buttons !== false, "ports.ed_device_btn_hint") : nothing}
          ${this.renderDevices()}`;
      }
      case "content": {
        const shown = (k: "name" | "state") => c.texts?.[k] !== false;
        return html`
          <div class="text-item">
            ${this.flag("texts.name", "editor.text_name", shown("name"))}
            ${shown("name") ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: t("ports.ed_name_auto"), onChange: (v) => this.set("name", v) }) : nothing}
          </div>
          <div class="text-item">
            ${this.flag("texts.state", "editor.text_state", shown("state"))}
            ${shown("state") ? textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }) : nothing}
          </div>
          ${small ? nothing : this.renderTraffic(false, t("ports.ed_traffic_hint"))}
          ${full ? this.renderReplay() : nothing}`;
      }
      case "parts":
        return html`
          ${small
            ? nothing
            : html`${segmentedField<"speed" | "vlan">({ label: t("ports.ed_colors"), value: c.port_colors === "vlan" ? "vlan" : "speed", options: [{ value: "speed", label: t("ports.ed_colors_speed") }, { value: "vlan", label: t("ports.ed_colors_vlan") }], onChange: (v) => this.set("port_colors", v === "vlan" ? v : undefined) })}`}
          ${this.flag("warnings", "ports.ed_warnings", c.warnings !== false, "ports.ed_warnings_hint")}
          ${full
            ? html`${this.flag("port_devices", "ports.ed_faces", c.port_devices !== false, "ports.ed_faces_hint")}
                ${this.flag("pictures", "net.ed_pictures", c.pictures !== false, "net.ed_pictures_hint")}
                ${this.flag("filters", "ports.ed_filters", c.filters !== false, "ports.ed_filters_hint")}
                ${this.renderTableBlock()}`
            : nothing}
          ${this.renderOrder()}`;
      case "layout":
        return html`
          ${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true,
            label: t("editor.layout"),
            value: c.layout === "compact" || c.layout === "minimal" ? c.layout : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          ${full ? this.renderFull() : nothing}
          <button type="button" class="secondary" @click=${() => ["layout", "order", "width", "auto_fullscreen", "elements.fullscreen"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>`;
      default:
        return super.renderSection(id);
    }
  }
}
