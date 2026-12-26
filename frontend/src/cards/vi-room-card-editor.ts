// Editor karty Místnost: v Entitě oblast (výběr z oblastí HA), teplota a vlhkost (najdou se samy), přepínače na kartě
// (sdílený seznam entit, jinak světla a spínače oblasti) a výjimky; v Rozložení podoba, štítky a prvky.
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { areaEntities, areaId, roomFind, type RoomCardConfig } from "./vi-room-card";
import type { CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { entityListBlock } from "../editor/entity-list";
import { entityName } from "../core/entity-filter";
import type { StatusKind } from "../parts/status-chips";
import type { TokenGroup } from "../tokens/tokens";

export class ViRoomCardEditor extends ViModeCardEditor {
  @state() private openCtl = -1;

  protected hasStatusChips(): boolean {
    return true;
  }

  protected statusKinds(): StatusKind[] {
    return ["custom"];
  }

  private get rc(): RoomCardConfig {
    return (this.config ?? {}) as RoomCardConfig;
  }

  protected minWidth(): CardWidth {
    return this.rc.layout === "minimal" ? "third" : "half";
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons", "controls"];
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected extraParts(): CardSection[] {
    return ["values", "presets"];
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.rc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const f = roomFind(this.hass, areaEntities(this.hass, c.area, c.exclude ?? []));
    const found = (v: string | undefined, x: string | undefined) => (!v && x ? html`<span class="hint">${t("vent.ed_found", { name: entityName(this.hass?.states?.[x], x) })}</span>` : nothing);
    switch (id) {
      case "entity": {
        const areas = Object.entries(this.hass?.areas ?? {}).map(([k, a]) => ({ value: k, label: a.name }));
        return html`
          ${selectField({ label: t("room.ed_area"), value: areaId(this.hass, c.area) ?? c.area, options: areas, onChange: (v) => this.set("area", v || undefined) })}
          <span class="hint">${t("room.ed_area_hint")}</span>
          ${entityField({ hass: this.hass, label: t("room.temperature"), value: c.temperature_entity, domains: ["sensor", "climate"], onChange: (v) => this.set("temperature_entity", v || undefined) })}
          ${found(c.temperature_entity, f.temperature)}
          ${entityField({ hass: this.hass, label: t("room.humidity"), value: c.humidity_entity, domains: ["sensor"], onChange: (v) => this.set("humidity_entity", v || undefined) })}
          ${found(c.humidity_entity, f.humidity)}
          ${entityListBlock({
            t,
            hass: this.hass,
            title: t("room.ed_controls"),
            hint: t("room.ed_controls_hint", { n: String(f.controls.length) }),
            value: c.controls,
            domains: ["light", "switch", "fan", "input_boolean", "cover", "media_player", "scene", "script"],
            itemLabel: t("room.ed_control"),
            addLabel: t("room.ed_add_control"),
            removeLabel: t("calendar.ed_remove"),
            open: this.openCtl,
            onOpen: (i) => (this.openCtl = i),
            onChange: (v) => this.set("controls", v?.map((x) => (typeof x === "string" ? x : x.entity))),
          })}
          ${textField({
            label: t("battery.ed_exclude"),
            value: Array.isArray(c.exclude) ? c.exclude.join(", ") : undefined,
            placeholder: t("room.ed_exclude_ph"),
            hint: t("room.ed_exclude_hint"),
            onChange: (v) => {
              const list = String(v ?? "").split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
              this.set("exclude", list.length ? list : undefined);
            },
          })}
        `;
      }
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const chip = (k: "presence" | "windows" | "doors" | "lights" | "media", label: string) => switchField({ label, checked: c.chips?.[k] !== false, onChange: (v) => this.set(`chips.${k}`, v ? undefined : false) });
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t("mode.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) })}
          <p class="group-title">${t("room.ed_chips")}</p>
          ${chip("presence", t("room.occupied"))} ${chip("windows", t("room.ed_chip_windows"))} ${chip("doors", t("room.ed_chip_doors"))}
          ${chip("lights", t("room.ed_chip_lights"))} ${chip("media", t("room.playing"))}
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
          <span class="hint">${t("room.ed_layout_hint")}</span>
          <button type="button" class="secondary" @click=${() => ["layout", "order", "elements", "width", "chips"].forEach((k) => this.set(k, undefined))}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["area", "controls", "exclude"]);
      default:
        return super.renderSection(id);
    }
  }
}
