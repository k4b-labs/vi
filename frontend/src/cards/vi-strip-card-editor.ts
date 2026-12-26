// Editor karty LED pásek: vychází z editoru Světla. V Entitě pásek, hlavní světlo, segmenty (⠿, název a jejich entity)
// a entity zařízení (najdou se samy, „Nalezeno: …“); v Prvcích karty náhled, segmenty, barvy, efekt a předvolby pásku.
import { html, nothing, type TemplateResult } from "lit";
import { ViLightCardEditor } from "./vi-light-card-editor";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import { STRIP_CARD_TYPE, stripSetup, type StripCardConfig, type StripPart, type StripSetup } from "./vi-strip-card";
import type { StripSegment } from "../core/strip";
import { entityName } from "../core/entity-filter";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { listRow, moveItem, switchBlock } from "../editor/row-drag";

const NUM = ["number", "input_number"];
const SEL = ["select", "input_select"];
const SW = ["switch", "input_boolean"];

export class ViStripCardEditor extends ViLightCardEditor {
  private probe?: HTMLElement & { hass?: unknown; setConfig(c: unknown): void; editorConfig(): ModeCardConfig };

  private get stc(): StripCardConfig {
    return (this.config ?? {}) as StripCardConfig;
  }

  private setup(): StripSetup {
    return stripSetup(this.hass, this.stc);
  }

  /** Bloky vzoru vidí kartu tak, jak ji pásek opravdu kreslí (ovladač, posuvník a předvolby nalezeného světla). */
  protected get cfg(): ModeCardConfig {
    try {
      this.probe ??= document.createElement(STRIP_CARD_TYPE) as never;
      this.probe!.hass = this.hass;
      this.probe!.setConfig(this.config);
      const c = this.probe!.editorConfig();
      return { ...c, ...this.stc, dial_entity: c.dial_entity, dial_attribute: c.dial_attribute, slider_entity: c.slider_entity, slider_attribute: c.slider_attribute, dial_type: c.dial_type, presets: this.stc.presets ?? c.presets, presets_layout: c.presets_layout, values: this.stc.values ?? c.values, icon: c.icon };
    } catch {
      return super.cfg;
    }
  }

  protected presetsLayoutDefault(): "rows" | "inline" {
    return "inline";
  }

  protected sectionIds(): SectionId[] {
    return super.sectionIds().filter((id) => id !== "members");
  }

  /** Barva z kola: světlo segmentu, hlavní světlo pásku barvu neumí. */
  protected presetLight(): string | undefined {
    return this.setup().segments[0]?.entity ?? this.stc.entity;
  }

  private on(p: StripPart): boolean {
    return (this.stc.elements as Record<string, boolean | undefined> | undefined)?.[p] !== false;
  }

  private has(p: StripPart): boolean {
    const s = this.setup();
    const effects = (this.hass?.states?.[this.presetLight() ?? ""]?.attributes?.effect_list as unknown[] | undefined) ?? [];
    switch (p) {
      case "segs":
        return s.segments.length > 1;
      case "colors":
        return s.segments.length > 1 || !!s.speed || !!s.palette;
      case "effects":
        return effects.length > 0;
      case "fx":
        return !!(s.speed || s.intensity || s.palette) || s.segments.some((x) => x.speed_entity || x.intensity_entity || x.palette_entity);
      case "saved":
        return !!(s.preset || s.playlist);
      default:
        return true;
    }
  }

  private partName(p: StripPart): string {
    return this.t(p === "effects" ? "light.part_effects" : `strip.part_${p}`);
  }

  protected extraParts(): CardSection[] {
    const compact = this.stc.layout === "compact";
    const own = (compact ? ["strip"] : ["strip", "segs", "colors", "effects", "fx", "saved"]) as StripPart[];
    const base = super.extraParts().filter((p) => p !== "effects" && p !== "members");
    return [...own.filter((p) => this.on(p) && this.has(p)), ...base];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "strip" || p === "segs" || p === "colors" || p === "fx" || p === "saved" ? this.partName(p) : super.orderName(p);
  }

  protected resetLayout(): void {
    super.resetLayout();
    for (const k of ["strip_look", "strip_size", "strip_motion", "effect_style"]) this.set(k, undefined);
  }

  /** Prvky karty: části pásku; volby náhledu a efektů hned pod svým přepínačem. */
  protected layoutExtra(): unknown {
    const c = this.stc;
    const compact = c.layout === "compact";
    const put = (p: StripPart) => (v: boolean) => this.set(`elements.${p}`, v ? undefined : false);
    const plain = (p: StripPart) => (this.has(p) ? switchField({ label: this.partName(p), checked: this.on(p), hint: this.t(`strip.part_${p}_hint`), onChange: put(p) }) : nothing);
    return html`${switchBlock({
        label: this.partName("strip"),
        checked: this.on("strip"),
        onChange: put("strip"),
        body: () => html`<span class="hint">${this.t("strip.part_strip_hint")}</span>
          ${segmentedField<"leds" | "smooth">({
            label: this.t("strip.ed_look"),
            value: c.strip_look === "smooth" ? "smooth" : "leds",
            options: [
              { value: "leds", label: this.t("strip.look_leds") },
              { value: "smooth", label: this.t("strip.look_smooth") },
            ],
            onChange: (v) => this.set("strip_look", v === "leds" ? undefined : v),
          })}
          ${numberField({ label: this.t("strip.ed_size"), value: c.strip_size, placeholder: "22", min: 6, max: 80, step: 1, onChange: (v) => this.set("strip_size", v) })}
          ${switchField({ label: this.t("strip.ed_motion"), checked: c.strip_motion !== false, onChange: (v) => this.set("strip_motion", v ? undefined : false) })}`,
      })}
      ${compact
        ? nothing
        : html`${plain("segs")}${plain("colors")}
          ${this.has("effects")
            ? switchBlock({
                label: this.partName("effects"),
                checked: this.on("effects"),
                onChange: put("effects"),
                body: () =>
                  segmentedField<"menu" | "chips" | "list">({
                    label: this.t("light.ed_effect_style"),
                    value: c.effect_style ?? "menu",
                    options: [
                      { value: "menu", label: this.t("light.es_menu") },
                      { value: "chips", label: this.t("light.es_chips") },
                      { value: "list", label: this.t("light.es_list") },
                    ],
                    onChange: (v) => this.set("effect_style", v === "menu" ? undefined : v),
                  }),
              })
            : nothing}
          ${plain("fx")}${plain("saved")}`}`;
  }

  // ---------- Entita ----------

  private found(label: string, key: string, found: string | undefined, domains: string[]): TemplateResult {
    const value = (this.stc as Record<string, unknown>)[key] as string | undefined;
    return html`${entityField({ hass: this.hass, label, value, domains, onChange: (v) => this.set(key, v || undefined) })}${!value && found
      ? html`<span class="hint">${this.t("vent.ed_found", { name: entityName(this.hass?.states?.[found], found) })}</span>`
      : nothing}`;
  }

  /** Segmenty v nastavení (i rozepsané), jinak nalezené. */
  private rows(): StripSegment[] {
    const c = this.stc;
    if (Array.isArray(c.segments)) return c.segments.map((x) => (typeof x === "string" ? { entity: x } : { ...x, entity: x?.entity ?? "" }));
    return this.setup().segments.length > 1 ? this.setup().segments.map((x) => ({ entity: x.entity, ...(x.name ? { name: x.name } : {}) })) : [];
  }

  private saveRows(list: StripSegment[]): void {
    this.set(
      "segments",
      list.length
        ? list.map((x) => {
            const o = Object.fromEntries(Object.entries(x).filter(([k, v]) => v || k === "entity")) as unknown as StripSegment;
            return Object.keys(o).length === 1 && o.entity ? o.entity : o;
          })
        : undefined,
    );
  }

  private segmentsBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const list = this.rows();
    const compact = this.stc.layout === "compact";
    const found = new Map(this.setup().segments.map((s) => [s.entity, s]));
    const put = (i: number, patch: Partial<StripSegment>) => this.saveRows(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    const own = (i: number, x: StripSegment, k: "speed_entity" | "intensity_entity" | "palette_entity", label: string, domains: string[]) => {
      const f = found.get(x.entity)?.[k];
      return html`${entityField({ hass: this.hass, label, value: x[k], domains, onChange: (v) => put(i, { [k]: v || undefined }) })}${!x[k] && f ? html`<span class="hint">${t("vent.ed_found", { name: entityName(this.hass?.states?.[f], f) })}</span>` : nothing}`;
    };
    return html`<p class="group-title">${t("strip.segments")}</p>
      <span class="hint">${t("strip.ed_segments_hint")}</span>
      <div class="rules">
        ${list.map((x, i) => {
          const n = t("strip.segment", { n: String(found.get(x.entity)?.no ?? i + 1) });
          return listRow({
            drag: { label: t("editor.item_move"), index: i, count: list.length, move: (a, b) => this.saveRows(moveItem(list, a, b)) },
            name: x.name || (x.entity ? entityName(this.hass?.states?.[x.entity], x.entity) : n),
            sub: n,
            open: !x.entity,
            remove: { label: t("strip.ed_segment_remove"), onRemove: () => this.saveRows(list.filter((_, j) => j !== i)) },
            body: html`${entityField({ hass: this.hass, label: t("light.ed_entity"), value: x.entity, domains: ["light"], onChange: (v) => put(i, { entity: v }) })}
              ${compact ? nothing : textField({ label: t("editor.item_name"), value: x.name, placeholder: n, onChange: (v) => put(i, { name: v || undefined }) })}
              ${own(i, x, "speed_entity", t("strip.speed"), NUM)}${compact ? nothing : own(i, x, "intensity_entity", t("strip.intensity"), NUM)}${own(i, x, "palette_entity", t("strip.palette"), SEL)}`,
          });
        })}
        <button type="button" class="add" @click=${() => this.saveRows([...(list.length ? list : this.stc.entity ? [{ entity: this.stc.entity }] : []), { entity: "" }])}>+ ${t("strip.ed_segment_add")}</button>
      </div>`;
  }

  private entitySection(): TemplateResult {
    const c = this.stc;
    const t = (k: string) => this.t(k);
    const s = this.setup();
    const many = s.segments.length > 1;
    // Zjednodušená podoba má jen náhled, jas a barvu: rychlost a paleta mění náhled, ostatní by nic neudělalo.
    const full = c.layout !== "compact";
    return html`
      ${entityField({ hass: this.hass, label: t("strip.ed_entity"), value: c.entity, domains: ["light"], onChange: (v) => this.set("entity", v) })}
      <span class="hint">${t("strip.ed_entity_hint")}</span>
      ${switchField({ label: t("vent.ed_find"), checked: c.auto_find !== false, onChange: (v) => this.set("auto_find", v ? undefined : false) })}
      ${this.segmentsBlock()}
      ${many ? html`${this.found(t("strip.ed_master"), "master_entity", s.master, ["light"])}<span class="hint">${t("strip.ed_master_hint")}</span>` : nothing}
      <p class="group-title">${t("strip.ed_device")}</p>
      ${many
        ? nothing
        : html`${this.found(t("strip.speed"), "fx_speed_entity", s.speed, NUM)}${full ? this.found(t("strip.intensity"), "fx_intensity_entity", s.intensity, NUM) : nothing}${this.found(t("strip.palette"), "palette_entity", s.palette, SEL)}`}
      ${full
        ? html`${this.found(t("strip.preset"), "preset_entity", s.preset, SEL)}${this.found(t("strip.playlist"), "playlist_entity", s.playlist, SEL)}${this.found(t("strip.nightlight"), "nightlight_entity", s.nightlight, SW)}${this.found(t("strip.sound"), "sound_entity", s.sound, SW)}`
        : nothing}
      ${this.found(t("strip.current"), "current_entity", s.current, ["sensor"])}
      ${entityField({ hass: this.hass, label: t("light.ed_power"), value: c.power_entity, domains: ["sensor"], onChange: (v) => this.set("power_entity", v || undefined) })}
      <span class="hint">${t("light.ed_power_hint")}</span>
    `;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    return id === "entity" ? this.entitySection() : super.renderSection(id);
  }
}
