// Editor Fotorámečku (8. 12. 2026): bloky z editoru karty Režim. Entity (složky z Médií HA, další obrázky),
// Obsah (název, střídání, obraz, hodiny a popisek; štítky), Chování (spořič, ťuknutí a podržení), Předvolby
// a hodnoty (přepínače pod fotkou, Další hodnoty), Vzhled bez posuvníků a přepínačů, Rozložení, Pokročilé.
import { html, nothing, type TemplateResult } from "lit";
import type { StatusKind } from "../parts/status-chips";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { DEFAULT_INTERVAL, NIGHT_FROM, NIGHT_TO, photoMinWidth, type PhotoCardConfig } from "./vi-photo-card";
import type { CardPart, CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import type { TokenGroup } from "../tokens/tokens";
import { entityField, numberField, segmentedField, selectField, switchField, textField } from "../editor/fields";
import { listRow, moveItem } from "../editor/row-drag";
import { MEDIA_FOLDERS, ViMediaFolders, folderLabel } from "../editor/media-folders";
import { define } from "../core/define";
import type { PhotoCaption, PhotoClock, PhotoFit, PhotoTransition } from "../parts/photo-view";

export class ViPhotoCardEditor extends ViModeCardEditor {
  private openPhoto = -1;

  connectedCallback(): void {
    define(MEDIA_FOLDERS, ViMediaFolders);
    super.connectedCallback();
  }

  private get pc(): PhotoCardConfig {
    return (this.config ?? {}) as PhotoCardConfig;
  }

  private small(): boolean {
    return this.pc.layout === "compact" || this.pc.layout === "minimal";
  }

  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected hasPresetsLayout(): boolean {
    return true;
  }

  protected hasPresetsWidth(): boolean {
    return true;
  }

  protected presetsLayoutDefault(): "rows" | "inline" {
    return "inline";
  }

  protected minWidth(): CardWidth {
    return photoMinWidth(this.pc);
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons"];
  }

  /** Bez záhlaví jde klepat jen na fotku; ikona a název až se záhlavím nebo v malé podobě. */
  protected gestureParts(parts: { id: CardPart; def: string }[]): { id: CardPart; def: string }[] {
    if (this.small()) return parts.map((p) => (p.id === "icon" || p.id === "name" ? { ...p, def: this.t("photo.tap_frame") } : p));
    const image = parts.filter((p) => p.id === "image");
    return this.pc.header_place === "above" ? [...image, ...parts.filter((p) => p.id !== "image")] : image.length ? image : parts;
  }

  protected extraGestureParts(): { id: CardPart; def: string }[] {
    return this.small() || this.pc.elements?.image === false ? [] : [{ id: "image", def: this.t("photo.tap_frame") }];
  }

  protected extraParts(): CardSection[] {
    const c = this.pc;
    return [...(c.elements?.image !== false ? (["photo"] as CardSection[]) : []), ...(this.valueItems().length ? (["values"] as CardSection[]) : []), ...(Array.isArray(c.presets) && c.presets.length ? (["presets"] as CardSection[]) : [])];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "photo" ? this.t("photo.el_image") : p === "presets" ? this.t("photo.presets") : super.orderName(p);
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width", "header_place", "presets_place"]) this.set(k, undefined);
  }

  private folders(): string[] {
    const f = this.pc.folder;
    return (Array.isArray(f) ? f : f ? [f] : []).filter(Boolean);
  }

  /** Další obrázky (Blok 2 s ⠿): adresa, soubor z Médií nebo entita image / camera / person. */
  private photosBlock(): TemplateResult {
    const list = Array.isArray(this.pc.photos) ? this.pc.photos : [];
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const save = (next: string[]) => this.set("photos", next.length ? next : undefined);
    const open = (i: number) => {
      this.openPhoto = i;
      this.requestUpdate();
    };
    return html`<p class="group-title">${t("photo.ed_photos")}</p>
      <span class="hint">${t("photo.ed_photos_hint")}</span>
      ${list.map((x, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: list.length, move: (from, to) => save(moveItem(list, from, to)) },
          name: `${t("photo.ed_photo")} ${i + 1}`,
          sub: x.startsWith("media-source://") ? folderLabel(x) : String(this.hass?.states?.[x]?.attributes?.friendly_name ?? x),
          open: this.openPhoto === i,
          onToggle: (o) => open(o ? i : this.openPhoto === i ? -1 : this.openPhoto),
          remove: { label: t("photo.ed_photo_remove"), onRemove: () => save(list.filter((_, j) => j !== i)) },
          body: textField({ label: t("photo.ed_photo_src"), value: x, placeholder: "/local/foto.jpg · image.xyz", onChange: (v) => save(list.map((y, j) => (j === i ? (v ?? "") : y))) }),
        }),
      )}
      <vi-media-folders files upload .hass=${this.hass} .value=${list} @folders-changed=${(e: CustomEvent<{ value: string[] }>) => save(e.detail.value)}></vi-media-folders>
      <button
        type="button"
        class="add"
        @click=${() => {
          open(list.length);
          save([...list, ""]);
        }}
      >
        + ${t("photo.ed_photo_add")}
      </button>`;
  }

  /** Střídání, obraz, hodiny a popisek. */
  private pictureFields(): TemplateResult {
    const c = this.pc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const seg = <T extends string>(label: string, value: T, def: T, key: string, options: [T, string][]) =>
      segmentedField<T>({ label, value, options: options.map(([v, l]) => ({ value: v, label: t(l) })), onChange: (v) => this.set(key, v === def ? undefined : v) });
    return html`<p class="group-title">${t("photo.ed_rotation")}</p>
      ${numberField({ label: t("photo.ed_interval"), value: c.interval, placeholder: String(DEFAULT_INTERVAL), min: 3, max: 3600, step: 1, onChange: (v) => this.set("interval", v === undefined || v === DEFAULT_INTERVAL ? undefined : v) })}
      ${seg(t("photo.ed_order"), c.sort ?? "random", "random", "sort", [
        ["random", "photo.order_random"],
        ["name", "photo.order_name"],
        ["reverse", "photo.order_reverse"],
        ...(c.photos?.length ? ([["list", "photo.order_list"]] as ["list", string][]) : []),
      ])}
      ${this.small()
        ? nothing
        : html`${seg<PhotoTransition>(t("photo.ed_transition"), c.transition ?? "fade", "fade", "transition", [["fade", "photo.tr_fade"], ["slide", "photo.tr_slide"], ["zoom", "photo.tr_zoom"], ["mix", "photo.tr_mix"], ["none", "photo.tr_none"]])}
            <p class="group-title">${t("photo.el_image")}</p>
            ${seg<PhotoFit>(t("photo.ed_fit"), c.fit ?? "auto", "auto", "fit", [["auto", "photo.fit_auto"], ["cover", "photo.fit_cover"], ["contain", "photo.fit_contain"]])}
            <span class="hint">${t("photo.ed_fit_hint")}</span>
            ${segmentedField<string>({
              label: t("photo.ed_ratio"),
              value: c.aspect_ratio ?? "4:3",
              options: ["4:3", "16:9", "1:1", "3:4"].map((v) => ({ value: v, label: v.replace(":", " : ") })),
              onChange: (v) => this.set("aspect_ratio", v === "4:3" ? undefined : v),
            })}
            ${seg<PhotoClock>(t("photo.ed_clock"), c.clock ?? "off", "off", "clock", [["off", "photo.clock_off"], ["time", "photo.clock_time"], ["datetime", "photo.clock_datetime"]])}
            ${selectField({
              label: t("photo.ed_caption"),
              value: c.caption ?? "none",
              options: (["none", "folder", "date", "folder_date", "name"] as PhotoCaption[]).map((v) => ({ value: v, label: t(`photo.cap_${v}`) })),
              onChange: (v) => this.set("caption", v === "none" ? undefined : v),
            })}
            ${this.captionFields()}
            ${this.onImageFields()}`}`;
  }

  /** Datum a místo z fotky; datum z fotky se hodí i vzpomínkám. */
  private captionFields(): TemplateResult {
    const c = this.pc;
    const t = (k: string) => this.t(k);
    const date = c.caption === "date" || c.caption === "folder_date";
    const memories = c.memories === "first" || c.memories === "only";
    return html`${date || memories
      ? html`${switchField({ label: t("photo.ed_exif_date"), checked: c.exif_date === true, hint: t("photo.ed_exif_date_hint"), onChange: (v) => this.set("exif_date", v ? true : undefined) })}`
      : nothing}
    ${c.caption && c.caption !== "none" ? switchField({ label: t("photo.ed_place"), checked: c.show_place === true, hint: t("photo.ed_place_hint"), onChange: (v) => this.set("show_place", v ? true : undefined) }) : nothing}`;
  }

  /** Počasí a Další hodnoty přes fotku. */
  private onImageFields(): TemplateResult {
    const c = this.pc;
    const t = (k: string) => this.t(k);
    return html`${entityField({ hass: this.hass, label: t("photo.ed_weather"), value: c.weather_entity, domains: ["weather"], onChange: (v) => this.set("weather_entity", v || undefined) })}
    ${c.weather_entity
      ? segmentedField<"classic" | "vi">({
          label: t("photo.ed_weather_icons"),
          value: c.weather_icons === "vi" ? "vi" : "classic",
          options: [
            { value: "classic", label: t("photo.icons_classic") },
            { value: "vi", label: "Vi" },
          ],
          onChange: (v) => this.set("weather_icons", v === "vi" ? v : undefined),
        })
      : nothing}
    ${this.valueItems().length
      ? html`${segmentedField<"below" | "overlay">({
            label: t("editor.values_title"),
            value: c.values_place === "overlay" ? "overlay" : "below",
            options: [
              { value: "below", label: t("photo.place_below") },
              { value: "overlay", label: t("photo.place_overlay") },
            ],
            onChange: (v) => this.set("values_place", v === "below" ? undefined : v),
          })}
          ${c.values_place === "overlay" ? html`<span class="hint">${t("photo.ed_values_place_hint")}</span>` : nothing}`
      : nothing}`;
  }

  /** Spořič: čidlo pohybu a noc (jen když je spořič zapnutý). */
  private saverFields(): TemplateResult {
    const c = this.pc;
    const t = (k: string) => this.t(k);
    const night = c.night === "dim" || c.night === "clock" ? c.night : "off";
    const time = (key: "night_from" | "night_to", label: string, def: string) =>
      textField({ label: t(label), value: c[key], placeholder: def, onChange: (v) => this.set(key, v || undefined) });
    return html`${entityField({ hass: this.hass, label: t("photo.ed_motion"), value: c.motion_entity, domains: ["binary_sensor", "input_boolean"], onChange: (v) => this.set("motion_entity", v || undefined) })}
    ${c.motion_entity
      ? html`${segmentedField<"hide" | "show">({
            label: t("photo.ed_motion_mode"),
            value: c.motion_mode === "show" ? "show" : "hide",
            options: [
              { value: "hide", label: t("photo.motion_hide") },
              { value: "show", label: t("photo.motion_show") },
            ],
            onChange: (v) => this.set("motion_mode", v === "hide" ? undefined : v),
          })}
          <span class="hint">${t(c.motion_mode === "show" ? "photo.motion_show_hint" : "photo.motion_hide_hint")}</span>`
      : nothing}
    ${segmentedField<"off" | "dim" | "clock">({
      label: t("photo.ed_night"),
      value: night,
      options: [
        { value: "off", label: t("photo.night_off") },
        { value: "dim", label: t("photo.night_dim") },
        { value: "clock", label: t("photo.night_clock") },
      ],
      onChange: (v) => this.set("night", v === "off" ? undefined : v),
    })}
    ${night === "off"
      ? nothing
      : html`${c.night_entity ? nothing : html`${time("night_from", "photo.ed_night_from", NIGHT_FROM)}${time("night_to", "photo.ed_night_to", NIGHT_TO)}`}
          ${entityField({ hass: this.hass, label: t("photo.ed_night_entity"), value: c.night_entity, domains: ["binary_sensor", "input_boolean", "schedule", "sun"], onChange: (v) => this.set("night_entity", v || undefined) })}`}`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.pc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const small = this.small();
    switch (id) {
      case "entity": {
        const folders = this.folders();
        return html`
          <p class="group-title">${t("photo.ed_folders")}</p>
          <span class="hint">${t("photo.ed_folders_hint")}</span>
          <span class="hint">${t("photo.ed_upload_hint")}</span>
          <vi-media-folders upload .hass=${this.hass} .value=${folders} @folders-changed=${(e: CustomEvent<{ value: string[] }>) => this.set("folder", e.detail.value.length > 1 ? e.detail.value : e.detail.value[0])}></vi-media-folders>
          ${folders.length ? switchField({ label: t("photo.ed_subfolders"), checked: c.subfolders !== false, onChange: (v) => this.set("subfolders", v ? undefined : false) }) : nothing}
          ${this.photosBlock()}
        `;
      }
      case "content": {
        const header = small || c.header_place === "above" || c.header_place === "overlay";
        const shown = (k: "name" | "state" | "subtitle") => c.texts?.[k] !== false;
        const toggle = (k: "name" | "state" | "subtitle", label: string, field: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: shown(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${shown(k) ? field : nothing}
        </div>`;
        return html`
          ${header ? toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: t("photo.title"), onChange: (v) => this.set("name", v) })) : nothing}
          ${header && c.header_place !== "overlay" ? toggle("state", t("editor.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) })) : nothing}
          ${header && c.header_place !== "overlay" ? toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, onChange: (v) => this.set("subtitle", v) })) : nothing}
          ${this.pictureFields()}
        `;
      }
      case "behavior":
        return html`${segmentedField<"off" | "first" | "only">({
            label: t("photo.ed_memories"),
            value: c.memories ?? "off",
            options: [
              { value: "off", label: t("photo.memories_off") },
              { value: "first", label: t("photo.memories_first") },
              { value: "only", label: t("photo.memories_only") },
            ],
            onChange: (v) => this.set("memories", v === "off" ? undefined : v),
          })}
          <span class="hint">${t("photo.ed_memories_hint")}</span>
          ${numberField({ label: t("photo.ed_saver"), value: c.screensaver, placeholder: "0", min: 0, max: 240, step: 1, onChange: (v) => this.set("screensaver", v ? v : undefined) })}
          <span class="hint">${t("photo.ed_saver_hint")}</span>
          ${Number(c.screensaver) > 0 ? this.saverFields() : nothing}
          ${this.renderGestures()}
          <span class="hint">${t("photo.ed_gesture_hint")}</span>`;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t(small ? "photo.el_thumb" : "photo.el_image"), checked: el("image") !== false, onChange: (v) => this.set("elements.image", v ? undefined : false) })}
          ${small ? nothing : switchField({ label: t("photo.el_controls"), checked: el("controls") === true, hint: t("photo.el_controls_hint"), onChange: (v) => this.set("elements.controls", v ? true : undefined) })}
          ${switchField({ label: t("photo.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${!small && this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${small ? nothing : this.renderOrder()}
        `;
      }
      case "layout": {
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
          ${!small && Array.isArray(c.presets) && c.presets.length
            ? segmentedField<"below" | "overlay">({
                label: t("photo.presets"),
                value: c.presets_place === "overlay" ? "overlay" : "below",
                options: [
                  { value: "below", label: t("photo.place_below") },
                  { value: "overlay", label: t("photo.place_overlay") },
                ],
                onChange: (v) => this.set("presets_place", v === "below" ? undefined : v),
              })
            : nothing}
          ${small
            ? nothing
            : html`${segmentedField<"off" | "above" | "overlay">({
                label: t("photo.ed_header"),
                value: c.header_place ?? "off",
                options: [
                  { value: "off", label: t("photo.header_off") },
                  { value: "above", label: t("photo.header_above") },
                  { value: "overlay", label: t("photo.header_overlay") },
                ],
                onChange: (v) => this.set("header_place", v === "off" ? undefined : v),
              })}`}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return this.renderAdvanced(["folder", "photos", "subfolders"]);
      default:
        return super.renderSection(id);
    }
  }
}
