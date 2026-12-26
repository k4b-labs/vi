// Editor Obrázkové karty (8. 12. 2026): bloky z editorů Topení / Energie (obrázek, hodnoty a tlačítka na
// obrázku, štítky, tlačítka pod ním) ve stejných sekcích jako ostatní karty. Nové: vrstvy podle stavu.
import { html, nothing, type TemplateResult } from "lit";
import { ViHeatingCardEditor } from "./vi-heating-card-editor";
import { imgOpenFs } from "./vi-heating-card";
import { PICTURE_SAMPLE, picturePage, picturePages, pictureMinWidth, samplePath, setPicturePage, type PictureCardConfig, type PictureLayer, type PicturePage } from "./vi-picture-card";
import type { HeatingCardConfig } from "./vi-heating-card";
import { mediaUrl } from "../parts/media-url";
import type { CardPart } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import { entityField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { listRow, moveItem } from "../editor/row-drag";

export class ViPictureCardEditor extends ViHeatingCardEditor {
  protected hasBlocks(): boolean {
    return false;
  }

  protected ductHintKey(): string {
    return "heat.img_duct_hint";
  }

  private openLayer = -1;

  connectedCallback(): void {
    setPicturePage(0);
    super.connectedCallback();
  }

  private pageIndex(): number {
    return Math.min(picturePages((this.config ?? {}) as PictureCardConfig).length - 1, picturePage.i);
  }

  /** Bloky editoru čtou obrázek, vrstvy, prvky a plochy právě vybraného obrázku. */
  protected get hc(): HeatingCardConfig {
    const c = (this.config ?? {}) as PictureCardConfig;
    const i = this.pageIndex();
    if (i <= 0) return c as HeatingCardConfig;
    const p = picturePages(c)[i];
    return { ...c, image: p.image, layers: p.layers, marks: p.marks, flows: p.flows } as HeatingCardConfig;
  }

  protected set(path: string, value: unknown): void {
    const i = this.config ? this.pageIndex() : 0;
    if (i > 0 && ["image", "layers", "marks", "flows"].includes(path)) {
      const pages = picturePages(this.config as PictureCardConfig).slice(1);
      const next = { ...pages[i - 1], [path]: value } as Record<string, unknown>;
      if (value === undefined) delete next[path];
      pages[i - 1] = next as PicturePage;
      super.set("pages", pages);
      return;
    }
    super.set(path, value);
  }

  protected areasAllowed(): boolean {
    return (this.config as { areas?: boolean } | undefined)?.areas !== false;
  }

  /** Uloží všechny obrázky: první do kořene nastavení, ostatní do `pages`. */
  private savePages(all: PicturePage[]): void {
    const [first, ...rest] = all;
    for (const [key, value] of [["pages", rest.length ? rest : undefined], ["page_name", first?.name], ["image", first?.image], ["layers", first?.layers], ["marks", first?.marks], ["flows", first?.flows]] as const) super.set(key, value);
  }

  private showPage(i: number): void {
    this.openLayer = -1;
    setPicturePage(i);
    this.requestUpdate();
  }

  private pagesBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const all = picturePages(this.config as PictureCardConfig);
    const cur = this.pageIndex();
    const name = (p: PicturePage, i: number) => p.name || t("picture.page", { n: String(i + 1) });
    const add = () => {
      this.savePages([...all, { name: t("picture.page", { n: String(all.length + 1) }), image: PICTURE_SAMPLE }]);
      this.showPage(all.length);
    };
    return html`<p class="group-title">${t("picture.ed_pages")}</p>
      ${all.length < 2
        ? nothing
        : all.map((p, i) =>
            listRow({
              cls: i === cur ? "shown" : "",
              drag: {
                label: t("editor.item_move"),
                index: i,
                count: all.length,
                move: (a, b) => {
                  this.savePages(moveItem(all, a, b));
                  this.showPage(b);
                },
              },
              name: name(p, i),
              open: i === cur,
              onToggle: (o) => {
                if (o && i !== cur) this.showPage(i);
              },
              remove: {
                label: t("picture.ed_page_remove"),
                onRemove: () => {
                  this.savePages(all.filter((_, j) => j !== i));
                  this.showPage(0);
                },
              },
              body: textField({ label: t("picture.ed_page_name"), value: p.name, placeholder: name({}, i), onChange: (v) => this.savePages(all.map((x, j) => (j === i ? { ...x, name: v || undefined } : x))) }),
            }),
          )}
      <button type="button" class="add" @click=${add}>+ ${t("picture.ed_page_add")}</button>`;
  }

  private get vc(): PictureCardConfig {
    return this.hc as unknown as PictureCardConfig;
  }

  private small(): boolean {
    return this.vc.layout === "compact" || this.vc.layout === "minimal";
  }

  protected t(key: string, vars?: Record<string, string>): string {
    const e = `${key}_picture`;
    const v = super.t(e, vars);
    return v && v !== e ? v : super.t(key, vars);
  }

  protected imageAllowed(): boolean {
    return true;
  }

  protected isImg(): boolean {
    return true;
  }

  protected flowsAllowed(): boolean {
    return (this.config as PictureCardConfig | undefined)?.allow_flows === true;
  }

  private embedded(): boolean {
    return (this.config as PictureCardConfig | undefined)?.embedded === true;
  }

  protected plainSource(): boolean {
    return this.embedded() && this.flowsAllowed();
  }

  /** Vložený editor (Auto, Robot) nemá sekce, jen okno celé obrazovky otevřené tlačítkem hostitele. */
  protected baseRender() {
    return this.embedded() ? nothing : super.baseRender();
  }

  /** Vložený editor: seznamy v celé obrazovce nesou i obrázek (když ho hostitel nedává) a vrstvy. */
  protected imgLists(fs = false): TemplateResult {
    const lists = super.imgLists(fs);
    if (!this.embedded()) return lists;
    const cfg = this.config as PictureCardConfig & { image_own?: boolean; image_presets?: { name: string; image: string }[] };
    const own = cfg.allow_flows !== true || cfg.image_own === true;
    // Hostitel (Rekuperace, koment 642) nabídne hotové obrázky (dům od Vi, bez domu) i v celé obrazovce.
    const presets = Array.isArray(cfg.image_presets) ? cfg.image_presets : [];
    return html`${lists}
      ${own
        ? html`<details class="subsec"><summary><span>${this.t("heat.img_path")}</span></summary>
            ${presets.length ? html`<div class="row-buttons">${presets.map((p) => html`<button type="button" class="secondary" @click=${() => this.set("image", p.image)}>${p.name}</button>`)}</div>` : nothing}
            ${this.imageEditor()}</details>`
        : nothing}
      <details class="subsec"><summary><span>${this.t("picture.ed_layers")}</span></summary>${this.layersBlock()}</details>`;
  }

  protected sectionIds(): SectionId[] {
    return ["entity", "content", "behavior", "values", "appearance", "layout", "advanced"];
  }

  protected minWidth(): CardWidth {
    return pictureMinWidth(this.vc);
  }

  protected gestureParts(parts: { id: CardPart; def: string }[]): { id: CardPart; def: string }[] {
    const def = this.t("tap.none");
    if (this.small()) return parts.filter((p) => p.id === "icon" || p.id === "name");
    return [{ id: "image" as CardPart, def }, ...(this.vc.name ? [{ id: "name" as CardPart, def }] : [])];
  }

  protected resetLayout(): void {
    for (const k of ["layout", "elements", "width"]) this.set(k, undefined);
  }

  /** Místo záře: ťuknutí do náhledu obrázku (nebo čísla). */
  private glowFields(l: PictureLayer, put: (patch: Partial<PictureLayer>) => void): TemplateResult {
    const t = (k: string) => this.t(k);
    const raw = this.vc.image || (this.config as PictureCardConfig).image || "";
    const src = raw ? (samplePath(raw) ?? mediaUrl(this.hass, raw, () => this.requestUpdate())) : undefined;
    const x = Number(l.x ?? 50);
    const y = Number(l.y ?? 50);
    return html`<span class="hint">${t("picture.ed_layer_pos")}</span>
      ${src
        ? html`<div
            style="position:relative;cursor:crosshair"
            @click=${(e: MouseEvent) => {
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              if (r.width && r.height) put({ x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) });
            }}
          >
            <img src=${src} alt="" style="display:block;width:100%" />
            <i aria-hidden="true" style=${`position:absolute;left:${x}%;top:${y}%;width:18px;height:18px;transform:translate(-50%,-50%);border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px #000;pointer-events:none`}></i>
          </div>`
        : nothing}
      ${numberField({ label: t("picture.ed_layer_x"), value: l.x, min: 0, max: 100, step: 1, placeholder: 50, onChange: (v) => put({ x: v ?? undefined }) })}
      ${numberField({ label: t("picture.ed_layer_y"), value: l.y, min: 0, max: 100, step: 1, placeholder: 50, onChange: (v) => put({ y: v ?? undefined }) })}
      ${numberField({ label: t("picture.ed_layer_size"), value: l.size, min: 5, max: 200, step: 5, placeholder: 45, onChange: (v) => put({ size: v ?? undefined }) })}`;
  }

  private layersBlock(): TemplateResult {
    const list: PictureLayer[] = Array.isArray(this.vc.layers) ? this.vc.layers : [];
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const save = (next: PictureLayer[]) => this.set("layers", next.length ? next : undefined);
    const put = (i: number, patch: Partial<PictureLayer>) =>
      save(list.map((x, j) => (j === i ? (Object.fromEntries(Object.entries({ ...x, ...patch }).filter(([, v]) => v !== undefined && v !== "")) as PictureLayer) : x)));
    const open = (i: number) => {
      this.openLayer = i;
      this.requestUpdate();
    };
    return html`<p class="group-title">${t("picture.ed_layers")}</p>
      <span class="hint">${t("picture.ed_layers_hint")}</span>
      ${list.map((l, i) =>
        listRow({
          drag: { label: t("editor.item_move"), index: i, count: list.length, move: (a, b) => save(moveItem(list, a, b)) },
          name: String(this.hass?.states?.[l.entity ?? ""]?.attributes?.friendly_name ?? l.entity ?? `${t("picture.ed_layer")} ${i + 1}`),
          sub: l.state,
          open: this.openLayer === i,
          onToggle: (o) => open(o ? i : this.openLayer === i ? -1 : this.openLayer),
          remove: { label: t("picture.ed_layer_remove"), onRemove: () => save(list.filter((_, j) => j !== i)) },
          body: html`${segmentedField<"image" | "glow">({
              label: t("picture.ed_layer_type"),
              value: l.type === "glow" ? "glow" : "image",
              options: [
                { value: "image", label: t("picture.ed_layer_type_image") },
                { value: "glow", label: t("picture.ed_layer_type_glow") },
              ],
              onChange: (v) => put(i, { type: v === "glow" ? "glow" : undefined }),
            })}
            ${entityField({ hass: this.hass, label: t("editor.entity"), value: l.entity, onChange: (v) => put(i, { entity: v || undefined }) })}
            ${l.type === "glow"
              ? this.openLayer === i
                ? this.glowFields(l, (patch) => put(i, patch))
                : nothing
              : html`${textField({ label: t("picture.ed_layer_image"), value: l.image, placeholder: "/local/vi/pokoj-lampa.png", onChange: (v) => put(i, { image: v.trim() }) })}
                ${this.openLayer === i ? this.pickImage(l.image, (v) => put(i, { image: v })) : nothing}`}
            ${textField({ label: t("picture.ed_layer_state"), value: l.state, placeholder: "on", hint: t("picture.ed_layer_state_hint"), onChange: (v) => put(i, { state: v }) })}
            ${l.entity?.startsWith("light.") ? switchField({ label: t("picture.ed_layer_brightness"), checked: l.brightness !== false, onChange: (v) => put(i, { brightness: v ? undefined : false }) }) : nothing}`,
        }),
      )}
      <button
        type="button"
        class="add"
        @click=${() => {
          open(list.length);
          save([...list, {}]);
        }}
      >
        + ${t("picture.ed_layer_add")}
      </button>`;
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.vc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const sub = (title: string, body: unknown) => html`<details class="subsec"><summary><span>${title}</span></summary>${body}</details>`;
    switch (id) {
      case "entity":
        return html`
          ${this.pagesBlock()}
          ${this.imageEditor()}
          <span class="hint">${t("picture.ed_server_hint")}</span>
          ${c.image === PICTURE_SAMPLE
            ? nothing
            : html`<button type="button" class="secondary" @click=${() => this.set("image", PICTURE_SAMPLE)}>${t("picture.ed_sample")}</button>`}
          ${this.pageIndex() > 0 ? nothing : entityField({ hass: this.hass, label: t("picture.ed_image_entity"), value: c.image_entity, domains: ["image", "person", "camera"], onChange: (v) => this.set("image_entity", v || undefined) })}
          ${this.layersBlock()}
        `;
      case "content": {
        const named = typeof c.name === "string" && c.name !== "";
        return html`<div class="text-item">
            ${switchField({ label: t("editor.text_name"), checked: named || this.small(), onChange: (v) => this.keepSwitch("name", v, () => t("picture.title")) })}
            ${named || this.small() ? textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: t("picture.title"), onChange: (v) => this.set("name", v || undefined) }) : nothing}
          </div>
          ${sub(t("heat.ed_status"), this.statusEditor())}
          ${this.small() ? nothing : sub(t("picture.ed_buttons"), this.buttonsEditor())}`;
      }
      case "behavior":
        return html`${this.renderGestures()}<span class="hint">${t("picture.ed_gesture_hint")}</span>`;
      case "values":
        return this.small()
          ? html`<span class="hint">${t("picture.ed_small_hint")}</span>`
          : html`<span class="hint">${t("picture.ed_marks_hint")}</span>
              <div class="row-buttons"><button type="button" class="secondary" ?disabled=${!c.image && !(this.config as PictureCardConfig).image && !c.image_entity} @click=${() => imgOpenFs()}>✎ ${t("heat.img_edit")}</button></div>
              ${this.imgLists()}`;
      case "parts":
        return undefined;
      case "layout":
        return html`${this.widthField()}
          ${segmentedField<"normal" | "compact" | "minimal">({
            ess: true, label: t("editor.layout"),
            value: this.small() ? (c.layout as "compact" | "minimal") : "normal",
            options: [
              { value: "normal", label: t("editor.layout_normal") },
              { value: "compact", label: t("editor.layout_compact") },
              { value: "minimal", label: t("editor.layout_minimal") },
            ],
            onChange: (v) => this.set("layout", v === "normal" ? undefined : v),
          })}
          ${this.small() ? nothing : switchField({ label: t("picture.ed_fullscreen"), checked: c.elements?.fullscreen === true, onChange: (v) => this.set("elements.fullscreen", v || undefined) })}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>`;
      case "advanced":
        return this.renderAdvanced(["layers", "marks", "flows", "pages"]);
      default:
        return super.renderSection(id);
    }
  }
}
