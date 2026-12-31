// Editor karty Kamera (7. 12. 2026): bloky z editoru karty Režim. Entity (kamera, čidlo pohybu), Obsah (texty,
// obraz: snímek / živě, obnovení, poměr stran, výřez, štítek; stavové štítky), Chování (potvrzení, ťuknutí a
// podržení včetně obrazu, PTZ – Blok 2 s akcí u každé šipky), Předvolby a hodnoty (přepínače pod obrazem,
// Další hodnoty), Vzhled bez posuvníků a přepínačů, Rozložení (podoba, pořadí, prvky), Pokročilé (živý přenos).
import { html, nothing, type TemplateResult } from "lit";
import type { StatusKind } from "../parts/status-chips";
import { ViModeCardEditor } from "./vi-mode-card-editor";
import { CAMERA_DOMAINS, PTZ_KEYS, cameraMinWidth, ptzKeys, type CameraCardConfig, type PtzKey } from "./vi-camera-card";
import type { CardPart, CardSection } from "./vi-mode-card";
import type { CardWidth } from "../core/card-base";
import type { SectionId } from "../editor/editor-base";
import type { TokenGroup } from "../tokens/tokens";
import { actionField } from "../editor/action-field";
import { entityField, numberField, segmentedField, switchField, textField } from "../editor/fields";
import { entityArea, entityName } from "../core/entity-filter";
import { entityListBlock } from "../editor/entity-list";
import { cameraItems, cellRatio } from "../parts/camera-grid";
import { gridBoxes, type GridBox } from "../core/grid-layout";
import { moveItem, switchBlock } from "../editor/row-drag";
import { EVENT_CATS, cameraSensors, protectKinds, type EventCat } from "../parts/camera-events";
import { detectionIds } from "./vi-camera-card";
import { confirmHoursField } from "../editor/confirm-field";

/** Co jde přepínat u kamery (přepínače přes obraz): světla, zásuvky, sirény… */
const SWITCH_DOMAINS = ["switch", "light", "input_boolean", "siren", "fan", "lock", "cover", "script", "scene", "button"];

export class ViCameraCardEditor extends ViModeCardEditor {
  private get cc(): CameraCardConfig {
    return (this.config ?? {}) as CameraCardConfig;
  }

  /** Pohyb je automaticky z čidla; navíc porucha a vlastní. */
  protected statusKinds(): StatusKind[] {
    return ["fault", "custom"];
  }

  protected hasStatusChips(): boolean {
    return true;
  }

  protected hasConfirmHours(): boolean {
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
    return cameraMinWidth(this.cc);
  }

  protected appearanceGroups(): TokenGroup[] {
    return ["colors", "shape", "font", "effects", "icons"];
  }

  protected extraGestureParts(): { id: CardPart; def: string }[] {
    const c = this.cc;
    if (c.layout === "compact" || c.layout === "minimal" || c.elements?.image === false) return [];
    return [{ id: "image", def: this.t("camera.tap_live") }];
  }

  protected extraParts(): CardSection[] {
    const c = this.cc;
    return [...(c.elements?.image !== false ? (["camera"] as CardSection[]) : []), ...(this.valueItems().length ? (["values"] as CardSection[]) : []), ...(Array.isArray(c.presets) && c.presets.length ? (["presets"] as CardSection[]) : [])];
  }

  protected orderName(p: CardSection): string | undefined {
    return p === "camera" ? this.t("camera.el_image") : p === "presets" ? this.t("camera.presets") : super.orderName(p);
  }

  protected resetLayout(): void {
    for (const k of ["layout", "order", "captions", "elements", "width"]) this.set(k, undefined);
  }

  private openPtz = -1;
  private openCam = -1;
  private openDet = -1;

  /** Bod 1: Kamery (mřížka) – Blok 2 s ⠿, u každé kamery název a čidlo pohybu. */
  private camerasBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return entityListBlock({
      t,
      hass: this.hass,
      title: t("camera.cameras"),
      hint: t("camera.ed_cameras_hint"),
      value: this.cc.cameras,
      domains: CAMERA_DOMAINS,
      itemLabel: t("camera.ed_camera"),
      addLabel: t("camera.ed_camera_add"),
      removeLabel: t("camera.ed_camera_remove"),
      open: this.openCam,
      onOpen: (i) => {
        this.openCam = i;
        this.requestUpdate();
      },
      extra: (x, put) => {
        // PTZ a přepínače pro každou kameru (v okně s živým obrazem a na zvětšené kameře v mřížce).
        const ptz = (x.ptz ?? undefined) as CameraCardConfig["ptz"];
        const sw = (Array.isArray(x.presets) ? x.presets : []) as { entity?: string }[];
        // Upravuje původní pole po řádcích: předvolba bez entity (vlastní akce) ani duplicitní entity se neztratí.
        const rows = sw.map((p, i) => ({ p, i })).filter((r) => typeof r.p?.entity === "string");
        const putSw = (next: unknown[]) => put({ presets: next.length ? next : undefined });
        const swSet = (at: number, v: string | undefined) => putSw(v ? sw.map((p, j) => (j === at ? { ...p, entity: v } : p)) : sw.filter((_, j) => j !== at));
        return html`${entityField({ hass: this.hass, label: t("camera.ed_motion"), value: x.motion_entity as string | undefined, domains: ["binary_sensor", "input_boolean"], onChange: (v) => put({ motion_entity: v || undefined }) })}
          ${this.ptzBlock(ptz, (k, v) => {
            const next = { ...(ptz ?? {}) } as Record<string, unknown>;
            if (v === undefined || v === null) delete next[k];
            else next[k] = v;
            put({ ptz: Object.keys(next).length ? next : undefined });
          }, false)}
          <details class="subsec">
            <summary><span>${t("camera.ed_cam_switches")}</span>${rows.length ? html`<small>${rows.length}</small>` : nothing}</summary>
            <span class="hint">${t("camera.ed_cam_switches_hint")}</span>
            ${rows.map((r) => entityField({ hass: this.hass, label: t("camera.ed_cam_switch"), value: r.p.entity, domains: SWITCH_DOMAINS, onChange: (v) => swSet(r.i, v) }))}
            ${entityField({ hass: this.hass, label: t("camera.ed_cam_switch_add"), value: undefined, domains: SWITCH_DOMAINS, onChange: (v) => v && putSw([...sw, { entity: v }]) })}
          </details>`;
      },
      onChange: (v) => this.set("cameras", v),
    });
  }

  /** Koment O137: vlastní rozmístění kamer – hotová rozmístění, kreslení a přidání kamery. */
  private gridLayoutBlock(): TemplateResult {
    const c = this.cc;
    const t = (k: string) => this.t(k);
    const raw = (Array.isArray(c.cameras) ? c.cameras : []) as unknown[];
    const cams = cameraItems(raw);
    const save = (boxes: GridBox[]) => {
      let k = 0;
      // Rozepsaný řádek bez entity zůstane, jak je.
      this.set("cameras", raw.map((x) => (cameraItems([x]).length ? { ...cams[k], cell: boxes[k++] } : x)));
    };
    return html`<div class="group lv-bas">
      <vi-grid-layout
        .items=${cams.map((x) => ({ name: x.name || entityName(this.hass?.states?.[x.entity], x.entity), image: this.hass?.states?.[x.entity]?.attributes?.entity_picture as string | undefined }))}
        .boxes=${gridBoxes(cams.map((x) => x.cell))}
        .ratio=${cellRatio(c.aspect_ratio)}
        .texts=${{ label: t("camera.ed_gl_draw"), templates: t("camera.ed_gl_templates") }}
        @layout-change=${(e: CustomEvent<{ boxes: GridBox[] }>) => save(e.detail.boxes)}
      ></vi-grid-layout>
      <span class="hint">${t("camera.ed_gl_hint")}</span>
      ${entityField({ hass: this.hass, label: t("camera.ed_camera_add"), value: undefined, domains: CAMERA_DOMAINS, onChange: (v) => v && this.set("cameras", [...raw, v]) })}
      <span class="hint">${t("camera.ed_gl_phone")}</span>
    </div>`;
  }

  /** Bod 2: Čidla detekcí (osoba, auto, zvíře…). */
  private detectionsBlock(): TemplateResult {
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    return entityListBlock({
      t,
      hass: this.hass,
      title: t("camera.detections"),
      hint: t("camera.ed_detections_hint"),
      value: this.cc.detections,
      domains: ["binary_sensor", "input_boolean"],
      itemLabel: t("camera.ed_detection"),
      addLabel: t("camera.ed_detection_add"),
      removeLabel: t("camera.ed_detection_remove"),
      open: this.openDet,
      onOpen: (i) => {
        this.openDet = i;
        this.requestUpdate();
      },
      onChange: (v) => this.set("detections", v),
    });
  }

  /** Bod 4: Při detekci otevřít okno (čidla, zavřít po, jen v čase od–do). */
  private detectPopupBlock(): TemplateResult {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const on = !!c.detect_popup;
    const q = typeof c.detect_popup === "object" ? c.detect_popup : {};
    const own = Array.isArray(q.entities) ? q.entities : [];
    // Celý blok se ukládá najednou; bez voleb zůstane detect_popup: true.
    const put = (patch: Record<string, unknown>) => {
      const next = Object.fromEntries(Object.entries({ ...q, ...patch }).filter(([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)));
      this.set("detect_popup", Object.keys(next).length ? next : true);
    };
    return switchBlock({
      label: t("camera.ed_detect_popup"),
      checked: on,
      onChange: (v) => this.set("detect_popup", v ? true : undefined),
      body: () => html`<span class="hint">${t("camera.ed_detect_popup_hint")}</span>
        ${entityListBlock({
            t,
            hass: this.hass,
            title: t("camera.ed_detect_popup_entities"),
            hint: t(detectionIds(c).length ? "camera.ed_detect_popup_entities_hint" : "camera.ed_detect_popup_entities_hint_motion"),
            value: own,
            domains: ["binary_sensor", "input_boolean", "event"],
            itemLabel: t("camera.ed_detection"),
            addLabel: t("camera.ed_detection_add"),
            removeLabel: t("camera.ed_detection_remove"),
            open: -1,
            onOpen: () => undefined,
            onChange: (v) => put({ entities: v?.map((x) => (typeof x === "string" ? x : x.entity)) }),
          })}
          ${numberField({ label: t("camera.ed_close_after"), value: q.close_after, placeholder: "30", min: 5, max: 3600, step: 5, onChange: (v) => put({ close_after: v === 30 ? undefined : v }) })}
          ${confirmHoursField({
            t,
            value: q.from || q.to ? { from: q.from, to: q.to } : undefined,
            onChange: (v) => put({ from: v?.from, to: v?.to }),
          })}`,
    });
  }

  /** PTZ (Blok 2): řádek u každé šipky, rozbalí se akce HA. */
  private ptzBlock(ptz: CameraCardConfig["ptz"] = this.cc.ptz, put: (k: PtzKey, v: unknown) => void = (k, v) => this.set(`ptz.${k}`, v), main = true): TemplateResult {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const set = ptzKeys({ ptz });
    return html`<details class="subsec">
      <summary><span>${t("camera.ptz")}</span>${set.length ? html`<small>${set.length}</small>` : nothing}</summary>
      <span class="hint">${t("camera.ed_ptz_hint")}</span>
      ${PTZ_KEYS.map(
        (k: PtzKey, i) => html`<details class="subsec" ?open=${this.openPtz === i} @toggle=${(e: Event) => (this.openPtz = (e.target as HTMLDetailsElement).open ? i : this.openPtz === i ? -1 : this.openPtz)}>
          <summary><span>${t(`camera.ptz_${k}`)}</span>${set.includes(k) ? html`<small>✓</small>` : nothing}</summary>
          ${actionField({
            t,
            hass: this.hass,
            label: t("editor.tap_action"),
            value: ptz?.[k],
            defaultLabel: t("tap.none"),
            onChange: (v) => put(k, v),
          })}
        </details>`,
      )}
      ${set.length && main
        ? segmentedField<"popup" | "card" | "off">({
            label: t("camera.ed_ptz_show"),
            value: c.ptz_show ?? "popup",
            options: [
              { value: "popup", label: t("camera.ptz_show_popup") },
              { value: "card", label: t("camera.ptz_show_card") },
              { value: "off", label: t("camera.ptz_show_off") },
            ],
            onChange: (v) => this.set("ptz_show", v === "popup" ? undefined : v),
          })
        : nothing}
    </details>`;
  }

  /** Obraz: snímek / živě, obnovení, poměr stran, výřez, štítek. */
  private imageFields(): TemplateResult {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const live = c.camera_view === "live";
    return html`<p class="group-title">${t("camera.el_image")}</p>
      ${segmentedField<"auto" | "live">({
        label: t("camera.ed_view"),
        value: live ? "live" : "auto",
        options: [
          { value: "auto", label: t("camera.view_auto") },
          { value: "live", label: t("camera.view_live") },
        ],
        onChange: (v) => this.set("camera_view", v === "auto" ? undefined : v),
      })}
      <span class="hint">${t(live ? "camera.ed_view_live_hint" : "camera.ed_view_hint")}</span>
      ${live ? nothing : numberField({ label: t("camera.ed_refresh"), value: c.refresh, placeholder: "10", min: 2, max: 3600, step: 1, onChange: (v) => this.set("refresh", v === undefined || v === 10 ? undefined : v) })}
      ${segmentedField<string>({
        label: t("camera.ed_ratio"),
        value: c.aspect_ratio ?? "16:9",
        options: [
          { value: "16:9", label: "16 : 9" },
          { value: "4:3", label: "4 : 3" },
          { value: "1:1", label: "1 : 1" },
          { value: "auto", label: t("camera.ratio_auto") },
        ],
        onChange: (v) => this.set("aspect_ratio", v === "16:9" ? undefined : v),
      })}
      ${segmentedField<"cover" | "contain">({
        label: t("camera.ed_fit"),
        value: c.fit === "contain" ? "contain" : "cover",
        options: [
          { value: "cover", label: t("camera.fit_cover") },
          { value: "contain", label: t("camera.fit_contain") },
        ],
        onChange: (v) => this.set("fit", v === "cover" ? undefined : v),
      })}
      ${switchField({ label: t("camera.ed_badge"), checked: c.texts?.badge !== false, hint: t("camera.ed_badge_hint"), onChange: (v) => this.set("texts.badge", v ? undefined : false) })}
      ${switchField({ label: t("camera.ed_sound"), checked: c.sound !== false, hint: t("camera.ed_sound_hint"), onChange: (v) => this.set("sound", v ? undefined : false) })}
      ${detectionIds(c).length ? numberField({ label: t("camera.ed_detections_count"), value: c.detections_count, placeholder: "3", min: 1, max: 10, step: 1, onChange: (v) => this.set("detections_count", v === undefined || v === 3 ? undefined : v) }) : nothing}`;
  }

  /** Druhy událostí, které kamery umí (zjistí se jednou pro stejnou sestavu kamer). */
  private kindOrder?: EventCat[];
  private kinds?: { key: string; list: EventCat[] };

  /** Které druhy ukázat ve filtru: jen ty, které kamery umí rozpoznat (koment O127). */
  private filterKindsField(): TemplateResult {
    const c = this.cc;
    const cams = [...new Set([c.entity, ...cameraItems(c.cameras).map((x) => x.entity)].filter((x): x is string => !!x))];
    const key = `${cams.join()}|${c.recordings_root ?? ""}`;
    if (this.hass && this.kinds?.key !== key) {
      this.kinds = { key, list: [] };
      void protectKinds(this.hass, cams.map((entity) => ({ entity, name: String(this.hass?.states?.[entity]?.attributes?.friendly_name ?? entity), sensors: cameraSensors(this.hass, entity, cams.length === 1 ? [c.motion_entity, ...detectionIds(c)] : []) })), c.recordings_root).then((list) => {
        if (this.kinds?.key !== key) return;
        this.kinds = { key, list };
        this.requestUpdate();
      });
    }
    // Zatím nezjištěno (nebo jiný zdroj záznamů): nabídnou se všechny druhy; dřív vybraný druh zůstane vidět.
    const known = this.kinds?.list ?? [];
    const own = Array.isArray(c.timeline_filters) ? c.timeline_filters : undefined;
    const list = known.length ? EVENT_CATS.filter((k) => known.includes(k) || own?.includes(k)) : [...EVENT_CATS];
    // Skryté druhy si v editoru drží místo; do nastavení jde jen pořadí ukázaných (koment O132).
    const base = this.kindOrder ?? own ?? [];
    const order = [...new Set([...base, ...list])].filter((k) => list.includes(k));
    const on = (k: EventCat) => !own || own.includes(k);
    const put = (next: EventCat[], shown: (k: EventCat) => boolean) => {
      this.kindOrder = next;
      const out = next.filter(shown);
      this.set("timeline_filters", out.join() === EVENT_CATS.filter((k) => list.includes(k)).join() ? undefined : out);
    };
    return html`<details class="subsec">
      <summary><span>${this.t("camera.ed_tl_kinds")}</span>${own ? html`<small>${order.filter(on).length} / ${order.length}</small>` : nothing}</summary>
      <vi-action-list
        toggles
        fixed
        .items=${order.map((k) => ({ name: this.t(k === "audio" ? "camera.tl_kind_audio" : `camera.kind_${k}`), on: on(k) }))}
        .labels=${{ move: this.t("editor.item_move"), remove: "", open: "" }}
        @item-move=${(e: CustomEvent<{ from: number; to: number }>) => put(moveItem(order, e.detail.from, e.detail.to), on)}
        @item-toggle=${(e: CustomEvent<{ index: number }>) => {
          const k = order[e.detail.index];
          put(order, (x) => (x === k ? !on(k) : on(x)));
        }}
      ></vi-action-list>
      <span class="hint">${this.t("camera.ed_tl_kinds_hint")}</span>
    </details>`;
  }

  /** Přihlášení k UniFi Protect potřebuje jen časová osa záznamů. */
  protected loginEntities(): (string | undefined)[] {
    const c = this.cc;
    if (c.recordings_view !== "timeline" || c.elements?.recordings === false || c.layout === "compact" || c.layout === "minimal") return [];
    return [c.entity, ...(Array.isArray(c.cameras) ? c.cameras : []).map((x) => (typeof x === "string" ? x : x?.entity))];
  }

  /** Záznamy pod obrazem: vše, co k nim patří, v jednom bloku (koment O117). */
  private recordingsFields(): TemplateResult {
    const c = this.cc;
    const t = (k: string) => this.t(k);
    const on = c.elements?.recordings !== false;
    const timeline = c.recordings_view === "timeline";
    return switchBlock({
      label: t("camera.recordings"),
      checked: on,
      onChange: (v) => this.set("elements.recordings", v ? undefined : false),
      body: () => html`<span class="hint">${t("camera.ed_recordings_hint")}</span>
            ${segmentedField<"button" | "timeline">({
              label: t("camera.ed_rec_view"),
              value: timeline ? "timeline" : "button",
              options: [
                { value: "button", label: t("camera.rec_view_button") },
                { value: "timeline", label: t("camera.rec_view_timeline") },
              ],
              onChange: (v) => this.set("recordings_view", v === "timeline" ? v : undefined),
            })}<span class="hint">${t("camera.ed_rec_view_hint")}</span>
            ${timeline && cameraItems(c.cameras).length + (c.entity ? 1 : 0) > 1
              ? segmentedField<"switch" | "stack">({
                  label: t("camera.ed_tl_cameras"),
                  value: c.timeline_cameras === "stack" ? "stack" : "switch",
                  options: [
                    { value: "switch", label: t("camera.tl_cameras_switch") },
                    { value: "stack", label: t("camera.tl_cameras_stack") },
                  ],
                  onChange: (v) => this.set("timeline_cameras", v === "stack" ? v : undefined),
                })
              : nothing}
            ${timeline ? switchField({ label: t("camera.ed_tl_filter"), checked: c.elements?.timeline_filter !== false, onChange: (v) => this.set("elements.timeline_filter", v ? undefined : false) }) : nothing}
            ${timeline && c.elements?.timeline_filter !== false
              ? segmentedField<"row" | "wheel">({
                  label: t("camera.ed_tl_filter_layout"),
                  value: c.timeline_filter_layout === "wheel" ? "wheel" : "row",
                  options: [
                    { value: "row", label: t("entities.chips_rows") },
                    { value: "wheel", label: t("scenes.arrange_wheel") },
                  ],
                  onChange: (v) => this.set("timeline_filter_layout", v === "wheel" ? v : undefined),
                })
              : nothing}
            ${timeline && c.elements?.timeline_filter !== false ? this.filterKindsField() : nothing}
            ${timeline ? switchField({ label: t("camera.ed_tl_legend"), checked: c.elements?.timeline_legend !== false, onChange: (v) => this.set("elements.timeline_legend", v ? undefined : false) }) : nothing}`,
    });
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const c = this.cc;
    const t = (k: string, v?: Record<string, string>) => this.t(k, v);
    const st = c.entity ? this.hass?.states?.[c.entity] : undefined;
    const small = c.layout === "compact" || c.layout === "minimal";
    switch (id) {
      case "entity":
        return html`
          ${entityField({ hass: this.hass, label: t("camera.ed_entity"), value: c.entity, domains: CAMERA_DOMAINS, onChange: (v) => this.set("entity", v || undefined) })}
          ${entityField({ hass: this.hass, label: t("camera.ed_motion"), value: c.motion_entity, domains: ["binary_sensor", "input_boolean"], onChange: (v) => this.set("motion_entity", v || undefined) })}
          <span class="hint">${t("camera.ed_motion_hint")}</span>
          ${small ? nothing : this.camerasBlock()}
          ${small ? nothing : this.detectionsBlock()}
        `;
      case "content": {
        const shown = (k: "name" | "state" | "subtitle") => c.texts?.[k] !== false;
        const toggle = (k: "name" | "state" | "subtitle", label: string, field?: TemplateResult) => html`<div class="text-item">
          ${switchField({ label, checked: shown(k), onChange: (v) => this.set(`texts.${k}`, v ? undefined : false) })}
          ${shown(k) && field ? field : nothing}
        </div>`;
        return html`
          ${toggle("name", t("editor.text_name"), textField({ ess: true, label: t("editor.text_custom"), value: c.name, placeholder: entityName(st, c.entity ?? ""), onChange: (v) => this.set("name", v) }))}
          ${toggle("state", t("editor.text_state"), textField({ label: t("editor.text_custom"), value: c.state_text, placeholder: "{state}", hint: t("editor.state_text_hint"), onChange: (v) => this.set("state_text", v) }))}
          ${toggle("subtitle", t("editor.text_subtitle"), textField({ label: t("editor.text_custom"), value: c.subtitle, placeholder: entityArea(this.hass, c.entity ?? ""), onChange: (v) => this.set("subtitle", v) }))}
          ${small ? nothing : html`${this.imageFields()}${this.recordingsFields()}`}
        `;
      }
      case "behavior":
        return html`${super.renderSection(id) ?? nothing}
          ${cameraItems(c.cameras).length && !small
            ? segmentedField<"expand" | "fullscreen" | "popup">({
                label: t("camera.ed_grid_tap"),
                value: c.grid_tap ?? "expand",
                options: [
                  { value: "expand", label: t("camera.grid_tap_expand") },
                  { value: "fullscreen", label: t("camera.fullscreen") },
                  { value: "popup", label: t("camera.grid_tap_popup") },
                ],
                onChange: (v) => this.set("grid_tap", v === "expand" ? undefined : v),
              })
            : nothing}
          ${this.ptzBlock()}${this.detectPopupBlock()}`;
      // Prvky karty (co je vidět) a pořadí částí: sbalený blok v Obsahu (ViEditorBase).
      case "parts": {
        const el = (k: string) => (c.elements as Record<string, boolean> | undefined)?.[k];
        return html`
          ${switchField({ label: t(small ? "camera.el_thumb" : "camera.el_image"), checked: el("image") !== false, onChange: (v) => this.set("elements.image", v ? undefined : false) })}
          ${switchField({ label: t("camera.presets"), checked: el("presets") !== false && c.presets !== false, onChange: (v) => (this.set("elements.presets", v ? undefined : false), v && c.presets === false ? this.set("presets", undefined) : undefined) })}
          ${!small && this.valueItems().length ? switchField({ label: t("editor.values_title"), checked: el("values") !== false, onChange: (v) => this.set("elements.values", v ? undefined : false) }) : nothing}
          ${!small && detectionIds(c).length ? switchField({ label: t("camera.detections"), checked: el("detections") !== false, onChange: (v) => this.set("elements.detections", v ? undefined : false) }) : nothing}
          ${!small ? switchField({ label: t("camera.ed_hover_bar"), checked: el("hover_bar") !== false, hint: t("camera.ed_hover_bar_hint"), onChange: (v) => this.set("elements.hover_bar", v ? undefined : false) }) : nothing}
          ${(Number(st?.attributes?.supported_features) & 1) === 1 ? switchField({ label: t("camera.ed_power"), checked: el("camera_power") === true, hint: t("camera.ed_power_hint"), onChange: (v) => this.set("elements.camera_power", v ? true : undefined) }) : nothing}
          ${switchField({ label: t("editor.el_more"), checked: el("more_button") === true, hint: t("editor.el_more_hint"), onChange: (v) => this.set("elements.more_button", v ? true : undefined) })}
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
          <span class="hint">${t("camera.layout_hint")}</span>
          ${c.layout === "minimal"
            ? segmentedField<"square" | "wide">({ label: t("camera.ed_thumb"), value: c.thumb === "wide" ? "wide" : "square", options: [{ value: "square", label: t("camera.thumb_square") }, { value: "wide", label: t("camera.thumb_wide") }], onChange: (v) => this.set("thumb", v === "square" ? undefined : v) })
            : nothing}
          ${!small && cameraItems(c.cameras).length
            ? segmentedField<string>({
                bas: true,
                label: t("camera.ed_grid"),
                value: String(c.grid ?? "auto"),
                options: [
                  { value: "auto", label: t("camera.grid_auto") },
                  { value: "row", label: t("camera.grid_row") },
                  { value: "column", label: t("camera.grid_column") },
                  { value: "2", label: "2" },
                  { value: "3", label: "3" },
                  { value: "4", label: "4" },
                  { value: "custom", label: t("camera.grid_custom") },
                ],
                onChange: (v) => this.set("grid", v === "auto" ? undefined : /^\d$/.test(v) ? Number(v) : v),
              })
            : nothing}
          ${!small && c.grid === "custom" && cameraItems(c.cameras).length ? this.gridLayoutBlock() : nothing}
          ${!small
            ? html`${segmentedField<"above" | "overlay">({ label: t("camera.ed_header_place"), value: c.header_place === "overlay" ? "overlay" : "above", options: [{ value: "above", label: t("camera.place_above") }, { value: "overlay", label: t("camera.place_overlay") }], onChange: (v) => this.set("header_place", v === "above" ? undefined : v) })}
              ${Array.isArray(c.presets) && c.presets.length ? segmentedField<"below" | "overlay">({ label: t("camera.ed_presets_place"), value: c.presets_place === "overlay" ? "overlay" : "below", options: [{ value: "below", label: t("camera.place_below") }, { value: "overlay", label: t("camera.place_overlay") }], onChange: (v) => this.set("presets_place", v === "below" ? undefined : v) }) : nothing}
              ${c.presets_place === "overlay" ? html`<span class="hint">${t("camera.ed_presets_place_hint")}</span>` : nothing}`
            : nothing}
          <button type="button" class="secondary" @click=${() => this.resetLayout()}>${t("editor.layout_reset")}</button>
        `;
      }
      case "advanced":
        return html`${segmentedField<"auto" | "mjpeg">({
          label: t("camera.ed_stream"),
          value: c.stream === "mjpeg" ? "mjpeg" : "auto",
          options: [
            { value: "auto", label: t("camera.stream_auto") },
            { value: "mjpeg", label: "MJPEG" },
          ],
          onChange: (v) => this.set("stream", v === "auto" ? undefined : v),
        })}
          <span class="hint">${t("camera.ed_stream_hint")}</span>
          ${textField({ label: t("camera.ed_rec_root"), value: c.recordings_root, placeholder: "media-source://frigate", hint: t("camera.ed_rec_root_hint"), onChange: (v) => this.set("recordings_root", v || undefined) })}
          ${this.renderAdvanced(["entity", "motion_entity"])}`;
      default:
        return super.renderSection(id);
    }
  }
}
