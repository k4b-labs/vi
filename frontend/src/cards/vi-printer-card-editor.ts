// Editor karty 3D tiskárna: z editoru Spotřebiče (texty, tlačítka, rozložení, vzhled); v Entitě čidla tisku, teploty,
// vrstvy a obrázek (najdou se sama, „Nalezeno: …“), co se ukáže jako obrázek.
import { html, nothing, type TemplateResult } from "lit";
import { ViApplianceCardEditor } from "./vi-appliance-card-editor";
import { printerFind, type PrinterCardConfig, type PrinterFound, type PrinterView } from "./vi-printer-card";
import type { SectionId } from "../editor/editor-base";
import { entityField, segmentedField, switchField } from "../editor/fields";
import type { StatusKind } from "../parts/status-chips";

export class ViPrinterCardEditor extends ViApplianceCardEditor {
  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  private get pc(): PrinterCardConfig {
    return (this.config ?? {}) as PrinterCardConfig;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.pc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    if (id === "advanced") return this.renderAdvanced(["entity", "status_entity", "view"]);
    if (id === "layout")
      return html`${super.renderSection(id)}${(c.view ?? "auto") !== "none" ? switchField({ label: t("printer.ed_image"), checked: c.elements?.image !== false, onChange: (v) => this.set("elements.image", v ? undefined : false) }) : nothing}`;
    if (id !== "entity") return super.renderSection(id);
    const f: PrinterFound = c.auto_find === false ? { buttons: [] } : printerFind(this.hass, c.entity);
    // Hlavní entita může být sama čidlem stavu: „Nalezeno“ jen u jiné entity.
    const found = (x: string | undefined) => (x === c.entity ? undefined : x);
    const one = (key: keyof PrinterCardConfig & string, label: string, hit: string | undefined, domains = ["sensor"]) => this.sensor(label, c[key] as string | undefined, found(hit), domains, (v) => this.set(key, v));
    return html`
      ${entityField({ hass: this.hass, label: t("printer.ed_entity"), value: c.entity, domains: ["sensor", "switch", "binary_sensor", "input_select"], onChange: (v) => this.set("entity", v) })}
      <span class="hint">${t("printer.ed_entity_hint")}</span>
      ${segmentedField<PrinterView>({
        label: t("printer.ed_view"),
        value: c.view ?? "auto",
        options: [
          { value: "auto", label: t("printer.view_auto") },
          { value: "model", label: t("printer.model") },
          { value: "camera", label: t("printer.camera") },
          { value: "none", label: t("printer.view_none") },
        ],
        onChange: (v) => this.set("view", v === "auto" ? undefined : v),
      })}
      ${switchField({ label: t("vent.ed_find"), checked: c.auto_find !== false, onChange: (v) => this.set("auto_find", v ? undefined : false) })}
      <p class="group-title">${t("printer.ed_print")}</p>
      ${one("status_entity", t("printer.ed_status"), f.status)}
      ${one("program_entity", t("printer.ed_job"), f.program)}
      ${one("remaining_entity", t("appliance.ed_remaining"), f.remaining)}
      ${one("progress_entity", t("appliance.progress"), f.progress)}
      ${one("layer_entity", t("printer.layer"), f.layer)}
      ${one("total_layers_entity", t("printer.ed_layers"), f.layers)}
      <p class="group-title">${t("printer.ed_temps")}</p>
      ${one("nozzle_entity", t("printer.nozzle"), f.nozzle)}
      ${one("bed_entity", t("printer.bed"), f.bed)}
      ${one("chamber_entity", t("printer.chamber"), f.chamber)}
      <p class="group-title">${t("printer.ed_pictures")}</p>
      ${one("image_entity", t("printer.model"), f.image, ["image", "camera"])}
      ${one("camera_entity", t("printer.camera"), f.camera, ["camera"])}
      <p class="group-title">${t("printer.ed_more")}</p>
      ${one("door_entity", t("appliance.ed_door"), f.door, ["binary_sensor"])}
      ${one("power_entity", t("appliance.power"), f.power)}
    `;
  }
}
