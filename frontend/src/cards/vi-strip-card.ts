// Karta LED pásek (vi-strip-card, 25. 12. 2026, průzkum docs/vyzkum/led-pasek.md): WLED, ESPHome a jiné
// pásky rozdělené na víc světel. Staví na kartě Světlo (jas, barva, teplota, kolo, efekty, výběr části); navíc náhled
// pásku, seznam segmentů, rychlost, intenzita a paleta, tři barvy WLED nebo přechod přes segmenty, předvolby a playlisty.
// Entity zařízení se najdou samy (core/strip.ts), každá jde v editoru vybrat ručně.
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViLightCard, lightPresets, type LightCardConfig } from "./vi-light-card";
import type { CardSection, ModeCardConfig } from "./vi-mode-card";
import type { EntityStatus } from "../core/card-base";
import type { ActionItem } from "../core/entity-actions";
import { entityName } from "../core/entity-filter";
import { blend, hsRgb, lightRgb, rgbCss, rgbHs, stripFind, stripFx, type Rgb, type StripFound, type StripSegment } from "../core/strip";
import type { HomeAssistant } from "../core/types";
import type { ValueItem } from "../core/value-items";
import { LIVE_MS, liveSend } from "../parts/live";
import { renderColorWheel } from "../parts/color-wheel";
import { floatSupported, renderFloat, toggleFloat } from "../parts/floating";
import { renderPickMenu, type PickMenuOptions } from "../parts/pick-menu";
import { renderSlider } from "../parts/slider";
import { fxSeconds, renderStrip, stripStyles, type StripSeg } from "../parts/strip";
import { renderPowerSwitch } from "../parts/switch";
import { switchLook } from "../tokens/control-looks";
import { cssVar, TOKEN_DEFAULTS, tv } from "../tokens/tokens";

export const STRIP_CARD_TYPE = "vi-strip-card";
export const STRIP_CARD_EDITOR = "vi-strip-card-editor";

/** Části karty, které jdou v editoru skrýt. */
export const STRIP_PARTS = ["strip", "segs", "colors", "effects", "fx", "saved"] as const;
export type StripPart = (typeof STRIP_PARTS)[number];

export interface StripCardConfig extends LightCardConfig {
  /** Hledat entity zařízení (výchozí ano). */
  auto_find?: boolean;
  /** Hlavní světlo celého pásku (zapnout a jas); u WLED se najde samo. */
  master_entity?: string;
  /** Segmenty: světlo, název a jeho rychlost, intenzita a paleta. Bez zápisu nalezené. */
  segments?: (string | StripSegment)[];
  /** Pásek bez segmentů: rychlost, intenzita a paleta efektu (speed_entity je starší název posuvníku Režimu). */
  fx_speed_entity?: string;
  fx_intensity_entity?: string;
  palette_entity?: string;
  preset_entity?: string;
  playlist_entity?: string;
  nightlight_entity?: string;
  sound_entity?: string;
  current_entity?: string;
  /** Náhled pásku: jednotlivé LED (výchozí) nebo souvislý, výška v px, pohyb. */
  strip_look?: "leds" | "smooth";
  strip_size?: number;
  strip_motion?: boolean;
}

/** Co o segmentu ví integrace Vi z WLED (websocket vi/strip/get). */
export interface StripInfo {
  start: number;
  stop: number;
  colors: Rgb[];
}

const cleanSegments = (v: unknown): StripSegment[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => (typeof x === "string" ? { entity: x } : x && typeof x === "object" ? { ...(x as StripSegment) } : undefined))
    .filter((x): x is StripSegment => !!x && typeof x.entity === "string" && x.entity.length > 0);

export interface StripSetup extends StripFound {
  segments: StripSegment[];
}

/** Entity karty: nastavené mají přednost před nalezenými. */
export function stripSetup(hass: HomeAssistant | undefined, c: StripCardConfig | undefined): StripSetup {
  const f = !c || c.auto_find === false ? { segments: [] } : stripFind(hass, c.entity);
  const own = cleanSegments(c?.segments);
  const found = new Map(f.segments.map((s) => [s.entity, s]));
  const list = own.length ? own.map((s) => ({ ...found.get(s.entity), ...s })) : f.segments;
  // Pásek bez segmentů (nebo s jedním): všechno patří světlu karty.
  const one = list.length === 1 ? list[0] : undefined;
  return {
    ...f,
    master: c?.master_entity ?? (list.length > 1 && f.master !== list[0].entity ? f.master : undefined),
    segments: list,
    speed: c?.fx_speed_entity ?? one?.speed_entity ?? f.speed,
    intensity: c?.fx_intensity_entity ?? one?.intensity_entity ?? f.intensity,
    palette: c?.palette_entity ?? one?.palette_entity ?? f.palette,
    preset: c?.preset_entity ?? f.preset,
    playlist: c?.playlist_entity ?? f.playlist,
    nightlight: c?.nightlight_entity ?? f.nightlight,
    sound: c?.sound_entity ?? f.sound,
    current: c?.current_entity ?? f.current,
  };
}

/** Výchozí předvolby: tři jasy ze Světla a nalezené spínače (noční světlo, reakce na zvuk). */
export function stripPresets(t: (k: string) => string, s: Pick<StripSetup, "nightlight" | "sound">): ActionItem[] {
  return [
    ...lightPresets(t),
    ...(s.nightlight ? [{ entity: s.nightlight, name: t("strip.nightlight"), icon: "mdi:weather-night" }] : []),
    ...(s.sound ? [{ entity: s.sound, name: t("strip.sound"), icon: "mdi:music-note" }] : []),
  ];
}

const isMissing = (s: string | undefined) => !s || s === "unavailable" || s === "unknown";

export class ViStripCard extends ViLightCard {
  private stc?: StripCardConfig;
  private setup: StripSetup = { segments: [] };
  private setupKey = "";
  /** Údaje z WLED podle světla segmentu; undefined = zatím nejsou, null = integrace Vi je neumí. */
  private info?: Record<string, StripInfo> | null;
  private infoKey = "";
  private openMenu?: string;
  private query = "";
  /** Hodnota posuvníku rychlosti a intenzity během tažení a chvíli po něm. */
  private fxPreview = new Map<string, number>();
  private fxQuery = "";

  static getConfigElement(): HTMLElement {
    return document.createElement(STRIP_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {}).filter((x) => x.startsWith("light."));
    const effects = (id: string) => Array.isArray(hass?.states?.[id]?.attributes?.effect_list);
    const id = ids.find((x) => stripFind(hass, x).segments.length > 0) ?? ids.find((x) => /wled|strip|pasek|pásek/i.test(x) && effects(x)) ?? ids.find(effects) ?? ids[0] ?? "";
    return { entity: id };
  }

  setConfig(config: StripCardConfig): void {
    this.stc = { ...(config ?? ({} as StripCardConfig)) };
    this.setupKey = "";
    this.expand();
  }

  /** Konfigurace karty Světlo ze segmentů a nalezených entit. */
  private expand(): void {
    const c = this.stc ?? ({} as StripCardConfig);
    const s = (this.setup = stripSetup(this.hass, c));
    const key = JSON.stringify(s);
    if (key === this.setupKey) return;
    this.setupKey = key;
    const values: ValueItem[] | undefined = c.values ?? (s.current ? [{ entity: s.current, name: this.t("strip.current") }] : undefined);
    super.setConfig({
      ...c,
      // Ovladač jako vodorovný posuvník: karta pásku je širší než vyšší.
      dial_type: c.dial_type ?? "slider",
      icon: c.icon ?? "vi:led-strip",
      presets: c.presets ?? stripPresets((k) => this.t(k), s),
      presets_layout: c.presets_layout ?? "inline",
      ...(values ? { values } : {}),
      // Víc segmentů = části svítidla (karta Světlo řídí jednu, nebo všechny).
      parts: s.segments.length > 1 ? s.segments.map((x, i) => ({ entity: x.entity, name: x.name ?? this.segmentName(x, i) })) : undefined,
      entity: s.segments.length === 1 ? s.segments[0].entity : c.entity,
      elements: { ...c.elements, effects: c.elements?.effects ?? true, members: false },
    } as LightCardConfig);
  }

  /** Nastavení, jak ho vidí základní karta (editor podle něj ukáže ovladač, posuvník a předvolby). */
  editorConfig(): ModeCardConfig {
    return { ...(this.config ?? ({} as ModeCardConfig)) };
  }

  private segmentName(s: StripSegment, i: number): string {
    // WLED čísluje segmenty od nuly; stejně se jmenují v jeho aplikaci i v HA.
    return s.name ?? this.t("strip.segment", { n: String(s.no ?? i + 1) });
  }

  protected willUpdate(changed: PropertyValues): void {
    // Registr HA přišel nebo se změnil: znovu najít entity (stripFind si výsledek pamatuje).
    if (changed.has("hass") && this.stc) this.expand();
    super.willUpdate(changed);
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    void this.loadInfo();
  }

  protected watchedEntities() {
    const s = this.setup;
    return [
      ...super.watchedEntities(),
      ...[this.stc?.entity, s.master, s.speed, s.intensity, s.palette, s.preset, s.playlist, s.nightlight, s.sound, s.current, s.reverse, s.freeze],
      ...s.segments.flatMap((x) => [x.entity, x.speed_entity, x.intensity_entity, x.palette_entity]),
    ];
  }

  // ---------- cíl ovládání: celý pásek, nebo jeden segment ----------

  /** Světla, kterých se změna týká. */
  private targets(): string[] {
    const parts = this.partIds();
    if (!parts.length) return this.targetId() ? [this.targetId()!] : [];
    return this.target >= 0 && parts[this.target] ? [parts[this.target]] : parts;
  }

  /** Entity rychlosti, intenzity nebo palety podle vybraného segmentu. */
  private fxIds(k: "speed" | "intensity" | "palette"): string[] {
    const s = this.setup;
    if (s.segments.length < 2) return s[k] ? [s[k]!] : [];
    const list = this.target >= 0 && s.segments[this.target] ? [s.segments[this.target]] : s.segments;
    const ids = [...new Set(list.map((x) => x[`${k}_entity`]).filter((x): x is string => !!x))];
    return ids.length ? ids : s[k] ? [s[k]!] : [];
  }

  private pickSegment(id: string | undefined): void {
    const i = id ? this.partIds().indexOf(id) : -1;
    this.target = i === this.target ? -1 : i;
    this.fxPreview.clear();
    this.remap();
  }

  protected dialEntity(id: string | undefined): string | undefined {
    // Celý pásek: jas mění hlavní světlo, poměr jasů segmentů zůstane.
    return this.target < 0 && this.setup.master ? this.setup.master : id;
  }

  protected mainStatus(): EntityStatus {
    const m = this.setup.master;
    const s = super.mainStatus();
    if (!m) return s;
    const ms = this.statusOf(m);
    return ms === "on" ? (s === "on" ? "on" : "off") : ms;
  }

  protected async togglePower(): Promise<void> {
    const m = this.setup.master;
    if (!m) return super.togglePower();
    const service = this.mainStatus() === "on" ? "turn_off" : "turn_on";
    if (!(await this.confirmPower(service))) return;
    if (!(await this.callService("light", service, { entity_id: m }))) return;
    // Zapnuté hlavní světlo samo nerozsvítí vypnuté segmenty.
    const parts = this.partIds();
    if (service === "turn_on" && parts.length && !parts.some((id) => this.stateOf(id)?.state === "on")) await this.hass?.callService?.("light", "turn_on", { entity_id: parts });
  }

  protected cardTitle(): string {
    const c = this.stc;
    if (c?.name) return c.name;
    const dev = c?.entity ? this.hass?.entities?.[c.entity]?.device_id : undefined;
    const d = dev && this.setup.segments.length > 1 ? this.hass?.devices?.[dev] : undefined;
    return d?.name_by_user || d?.name || (c?.entity ? entityName(this.stateOf(c.entity), c.entity) : super.cardTitle());
  }

  protected controlConfig(): Record<string, unknown> & { type: string } {
    const { layout: _l, minimal: _m, minimal_size: _s, width: _w, actions: _a, css: _c, grid_options: _g, ...rest } = (this.stc ?? {}) as StripCardConfig & { css?: unknown; grid_options?: unknown };
    void [_l, _m, _s, _w, _a, _c, _g];
    return { ...rest, type: `custom:${STRIP_CARD_TYPE}` };
  }

  /** Minimalistická podoba: jeden jas celého pásku, ne posuvník ke každému segmentu. */
  protected minimalSliders(): TemplateResult | undefined {
    return undefined;
  }

  /** Výběr části tlačítky, jen když na kartě není seznam segmentů ani náhled (v něm se segment vybírá ťuknutím). */
  protected bodyHeader(): unknown {
    return this.partOn("segs") || this.partOn("strip") || this.stc?.layout === "compact" ? nothing : super.bodyHeader();
  }

  protected effectsMixed(): boolean {
    return new Set(this.targets().map((id) => String(this.stateOf(id)?.attributes?.effect ?? ""))).size > 1;
  }

  protected effectSearch(count: number): PickMenuOptions["search"] {
    // Zavřený seznam začne příště znovu bez hledaného textu.
    if (!this.effectsOpen) this.fxQuery = "";
    return this.menuSearch(count, this.fxQuery, (v) => (this.fxQuery = v));
  }

  /** Dlouhé seznamy mají hledání; krátké se otevřou rovnou. */
  private menuSearch(count: number, value: string, set: (v: string) => void): PickMenuOptions["search"] {
    if (count <= 12) return undefined;
    return {
      label: this.t("strip.search"),
      none: this.t("strip.search_none"),
      value,
      onInput: (v) => {
        set(v);
        this.requestUpdate();
      },
    };
  }

  private partOn(p: StripPart): boolean {
    return (this.stc?.elements as Record<string, boolean | undefined> | undefined)?.[p] !== false;
  }

  // ---------- části karty ----------

  protected sectionDefaults(classic: boolean, vertical: boolean): CardSection[] {
    const base = super.sectionDefaults(classic, vertical).filter((p) => !["values", "dial", "presets", "slider", "effects", "members"].includes(p));
    return ["strip", "segs", "dial", "slider", "colors", "effects", "fx", "saved", "presets", "values", ...base];
  }

  protected extraPart(p: CardSection): unknown {
    const compact = this.stc?.layout === "compact";
    if (p === "strip") return this.partOn("strip") ? this.renderPreview() : nothing;
    if (!["segs", "colors", "effects", "fx", "saved"].includes(p)) return super.extraPart(p);
    if (compact || !this.partOn(p as StripPart)) return nothing;
    const off = this.mainStatus() !== "on";
    if (off && this.stc?.hide_when_off && p !== "segs") return nothing;
    if (p === "segs") return this.renderSegments();
    const tpl = p === "colors" ? this.renderColors() : p === "fx" ? this.renderFx() : p === "saved" ? this.renderSaved() : super.extraPart(p);
    // Vypnutý pásek: barvy a efekt ztlumené na svém místě, karta nemění výšku. Předvolbou jde pásek rozsvítit.
    // Výběr efektu ztlumí karta Světlo sama, když nesvítí její světlo (pásek ho má zapnuté i s vypnutým hlavním).
    const dim = off && p !== "saved" && (p !== "effects" || this.stateOf(this.targetId())?.state === "on");
    return dim && tpl !== nothing ? html`<div class="lt-fxoff" inert aria-disabled="true">${tpl}</div>` : tpl;
  }

  /** Údaje segmentu pro náhled. */
  private segs(): StripSeg[] {
    const s = this.setup;
    const dark = !!s.master && this.stateOf(s.master)?.state !== "on";
    const list: StripSegment[] = s.segments.length > 1 ? s.segments : [{ entity: this.targetId() ?? "", speed_entity: s.speed, palette_entity: s.palette }];
    const main = s.master ? this.stateOf(s.master)?.attributes?.brightness : undefined;
    return list.map((x, i) => {
      const st = this.stateOf(x.entity);
      const info = this.info?.[x.entity];
      const rgb = lightRgb(st);
      const speed = Number(this.stateOf(x.speed_entity)?.state);
      const bri = typeof st?.attributes?.brightness === "number" ? (st.attributes.brightness as number) / 255 : 1;
      // Druhá a třetí barva jen když nejsou černé (WLED je tak posílá, když je efekt nepoužívá).
      const more = (info?.colors ?? []).slice(1).filter((c) => c.some((v) => v > 8));
      const frozen = i === 0 && s.segments.length < 2 && this.stateOf(s.freeze)?.state === "on";
      return {
        id: x.entity,
        name: this.segmentName(x, i),
        on: !dark && st?.state === "on",
        level: bri * (typeof main === "number" ? main / 255 : 1),
        colors: rgb ? [rgb, ...more] : more,
        fx: stripFx(st?.attributes?.effect, this.stateOf(x.palette_entity)?.state),
        seconds: fxSeconds(Number.isFinite(speed) ? speed / this.maxOf(x.speed_entity) : 0.5),
        length: info ? info.stop - info.start : 1,
        reverse: s.segments.length < 2 && this.stateOf(s.reverse)?.state === "on",
        still: frozen || this.stc?.strip_motion === false,
      };
    });
  }

  private maxOf(id: string | undefined): number {
    const m = Number(this.stateOf(id)?.attributes?.max);
    return Number.isFinite(m) && m > 0 ? m : 255;
  }

  private renderPreview(): TemplateResult {
    const segs = this.segs();
    const many = segs.length > 1;
    const size = Number(this.stc?.strip_size);
    return renderStrip({
      segments: segs,
      label: this.t("strip.preview"),
      look: this.stc?.strip_look === "smooth" ? "smooth" : "leds",
      size: Number.isFinite(size) && size > 0 ? Math.min(80, Math.max(6, size)) : undefined,
      selected: many && this.target >= 0 ? this.partIds()[this.target] : undefined,
      onSelect: many && this.stc?.layout !== "compact" ? (id) => this.pickSegment(id) : undefined,
    });
  }

  /** Seznam segmentů: ťuknutí vybere, co karta ovládá; vypínač vpravo přepne jen ten segment. */
  private renderSegments(): TemplateResult | typeof nothing {
    const segs = this.segs();
    if (segs.length < 2) return nothing;
    const look = switchLook((n) => this.tokenValue(n));
    const texts = { on: this.t("looks.sw_on"), off: this.t("looks.sw_off") };
    const row = (sel: boolean, name: string, text: string, pick: () => void, dot: unknown, power: unknown) =>
      html`<div class="sg-row ${sel ? "active" : ""}" role="listitem">
        <button type="button" class="sg-main" aria-pressed=${sel ? "true" : "false"} @click=${pick}>${dot}<span class="sg-name">${name}</span><span class="sg-val">${text}</span></button>${power}
      </div>`;
    const on = segs.filter((s) => s.on).length;
    return html`<div class="sg-list" role="list" aria-label=${this.t("strip.segments")}>
      ${row(this.target < 0, this.t("strip.whole"), this.t("light.members_on", { on: String(on), all: String(segs.length) }), () => this.pickSegment(undefined), html`<vi-icon class="sg-ic" icon="mdi:led-strip-variant" still></vi-icon>`, nothing)}
      ${segs.map((s, i) => {
        const st = this.stateOf(s.id);
        const gone = !st || st.state === "unavailable";
        // Vypnuté hlavní světlo: segment nesvítí, i když ho WLED drží zapnutý.
        const lit = s.on;
        const b = st?.attributes?.brightness;
        const text = gone ? this.t("card.unavailable") : lit ? (typeof b === "number" ? `${Math.max(1, Math.round(b / 2.55))} %` : this.t("card.on")) : this.t("card.off");
        return row(
          this.target === i,
          s.name,
          text,
          () => this.pickSegment(s.id),
          html`<span class="lt-dot rounded sg-dot" style=${lit && s.colors[0] ? `background: ${rgbCss(s.colors[0])}` : ""}></span>`,
          renderPowerSwitch({ look, texts, on: lit, disabled: gone, label: `${s.name}: ${this.t(lit ? "card.turn_off" : "card.turn_on")}`, cls: "sg-sw", onTap: () => void this.toggleSegment(s.id, lit) }),
        );
      })}
    </div>`;
  }

  private async toggleSegment(id: string, on: boolean): Promise<void> {
    if (this.controlDenied()) return;
    const m = this.setup.master;
    // Segment vypnutého pásku se rozsvítí jen se zapnutým hlavním světlem.
    if (!on && m && this.stateOf(m)?.state === "off") await this.hass?.callService?.("light", "turn_on", { entity_id: m });
    await this.hass?.callService?.("light", on ? "turn_off" : "turn_on", { entity_id: id });
  }

  // ---------- efekt: paleta, rychlost, intenzita ----------

  private menu(id: string, label: string, entity: string | undefined, pick: (v: string) => void, targetIds: string[] = entity ? [entity] : []): TemplateResult | typeof nothing {
    const st = this.stateOf(entity);
    const options = Array.isArray(st?.attributes?.options) ? (st!.attributes.options as unknown[]).map(String) : [];
    if (!st || st.state === "unavailable" || !options.length) return nothing;
    // Segmenty s různou paletou: „Různé“, dokud se nevybere jedna.
    const all = new Set(targetIds.map((x) => this.stateOf(x)?.state));
    const cur = isMissing(st.state) ? "" : all.size > 1 ? "" : st.state;
    return renderPickMenu({
      host: this,
      id,
      label,
      current: cur,
      emptyText: all.size > 1 ? this.t("strip.mixed") : "—",
      options,
      open: this.openMenu === id,
      onOpen: (open) => {
        // Zavření jednoho seznamu nesmí zrušit právě otevřený jiný.
        if (open) this.query = "";
        if (open || this.openMenu === id) this.openMenu = open ? id : undefined;
        this.requestUpdate();
      },
      onPick: pick,
      search: this.menuSearch(options.length, this.openMenu === id ? this.query : "", (v) => (this.query = v)),
    });
  }

  private select(ids: string[], option: string): void {
    for (const dom of ["select", "input_select"]) {
      const list = ids.filter((x) => x.startsWith(`${dom}.`) && ((this.stateOf(x)?.attributes?.options as unknown[] | undefined) ?? []).includes(option));
      if (list.length) void this.callService(dom, "select_option", { entity_id: list, option });
    }
  }

  private renderFx(): TemplateResult | typeof nothing {
    const pal = this.fxIds("palette");
    const palette = this.menu("st-pal", this.t("strip.palette"), pal[0], (v) => this.select(pal, v), pal);
    // Stálá barva rychlost ani intenzitu nepoužívá.
    const moving = this.targets().some((id) => stripFx(this.stateOf(id)?.attributes?.effect) !== "solid");
    const speed = moving ? this.fxSlider("speed") : nothing;
    const intensity = moving ? this.fxSlider("intensity") : nothing;
    if (palette === nothing && speed === nothing && intensity === nothing) return nothing;
    return html`${palette}${speed}${intensity}`;
  }

  private fxSlider(k: "speed" | "intensity"): TemplateResult | typeof nothing {
    const ids = this.fxIds(k);
    const st = this.stateOf(ids[0]);
    if (!st || isMissing(st.state)) return nothing;
    const max = this.maxOf(ids[0]);
    const min = Number(st.attributes?.min) || 0;
    const value = this.fxPreview.get(k) ?? Number(st.state);
    if (!Number.isFinite(value)) return nothing;
    return renderSlider({
      id: k,
      min,
      max,
      step: Number(st.attributes?.step) || 1,
      value,
      label: this.t(`strip.${k}`),
      valueText: `${Math.round(((value - min) / (max - min || 1)) * 100)} %`,
      ticks: [],
      active: this.mainStatus() === "on",
      look: this.sliderLookFor("slider"),
      size: `var(${cssVar("size-member-slider")}, ${TOKEN_DEFAULTS["size-member-slider"]})`,
      live: LIVE_MS,
      onInput: (v) => {
        this.fxPreview.set(k, v);
        this.requestUpdate();
      },
      onCancel: () => {
        this.fxPreview.delete(k);
        this.requestUpdate();
      },
      onCommit: (v) => void this.sendFx(k, ids, v),
    });
  }

  private async sendFx(k: "speed" | "intensity", ids: string[], v: number): Promise<void> {
    const live = liveSend.active;
    for (const dom of ["number", "input_number"]) {
      const list = ids.filter((x) => x.startsWith(`${dom}.`));
      if (list.length) await this.callService(dom, "set_value", { entity_id: list, value: v });
    }
    if (live) return;
    // Hodnota zůstane pod prstem, dokud ji zařízení nepotvrdí.
    setTimeout(() => {
      if (this.fxPreview.get(k) !== v) return;
      this.fxPreview.delete(k);
      this.requestUpdate();
    }, 1500);
  }

  // ---------- předvolby a playlisty zařízení ----------

  private renderSaved(): TemplateResult | typeof nothing {
    const s = this.setup;
    const preset = this.menu("st-preset", this.t("strip.preset"), s.preset, (v) => this.select([s.preset!], v));
    const playlist = this.menu("st-list", this.t("strip.playlist"), s.playlist, (v) => this.select([s.playlist!], v));
    return preset === nothing && playlist === nothing ? nothing : html`${preset}${playlist}`;
  }

  // ---------- barvy: tři barvy WLED, jinak přechod přes segmenty ----------

  /** Údaje z WLED (délky segmentů a jejich tři barvy); starší integrace Vi nebo jiný pásek = null. */
  private async loadInfo(): Promise<void> {
    const s = this.setup;
    if (!this.hass?.callWS || (!s.speed && !s.palette && !s.segments.some((x) => x.speed_entity))) return;
    const ids = s.segments.length ? s.segments.map((x) => x.entity) : this.targetId() ? [this.targetId()!] : [];
    // Znovu jen po změně světla (barva, efekt, předvolba), ne při každém překreslení.
    const key = ids.map((x) => `${x}:${(this.stateOf(x) as { last_updated?: string } | undefined)?.last_updated ?? ""}`).join("|");
    if (!ids.length || key === this.infoKey || this.info === null) return;
    this.infoKey = key;
    // Prázdná odpověď nebo chyba (WLED ještě není načtené po restartu HA): zkusí se to znovu při další změně světla.
    let got: Record<string, StripInfo> | null | undefined;
    try {
      const r = await this.hass.callWS<{ segments?: Record<string, StripInfo> }>({ type: "vi/strip/get", entities: ids });
      if (r?.segments && Object.keys(r.segments).length) got = r.segments;
    } catch (e) {
      // Integrace Vi bez podpory pásků: už se neptat.
      if ((e as { code?: string })?.code === "unknown_command") got = null;
    }
    if (got === undefined || JSON.stringify(got) === JSON.stringify(this.info)) return;
    this.info = got;
    this.requestUpdate();
  }

  /** Barvy k úpravě: u WLED tři barvy segmentu, u jiného pásku první, prostřední a poslední segment. */
  private colorSlots(): { mode: "wled" | "blend"; colors: Rgb[] } | undefined {
    // Přechod platí vždy pro celý pásek, i když je vybraný segment (karta při výběru neposkočí).
    const ids = this.info ? this.targets() : this.partIds();
    const own = this.info?.[ids[0]];
    if (own?.colors.length) return { mode: "wled", colors: [0, 1, 2].map((i) => own.colors[i] ?? [0, 0, 0]) };
    if (this.info || ids.length < 2) return undefined;
    const rgb = ids.map((id) => lightRgb(this.stateOf(id)));
    const can = (id: string) => ((this.stateOf(id)?.attributes?.supported_color_modes as unknown[] | undefined) ?? []).some((m) => ["hs", "xy", "rgb", "rgbw", "rgbww"].includes(String(m)));
    if (!ids.every(can)) return undefined;
    const at = ids.length > 2 ? [0, Math.floor((ids.length - 1) / 2), ids.length - 1] : [0, 1];
    return { mode: "blend", colors: at.map((i) => rgb[i] ?? [255, 217, 166]) };
  }

  private renderColors(): TemplateResult | typeof nothing {
    const s = this.colorSlots();
    if (!s || !floatSupported) return nothing;
    const names = s.mode === "wled" ? [1, 2, 3].map((n) => this.t("strip.color_n", { n: String(n) })) : s.colors.length > 2 ? [this.t("strip.from"), this.t("strip.middle"), this.t("strip.to")] : [this.t("strip.from"), this.t("strip.to")];
    return html`<div class="sc-box">
      <span class="sc-title">${this.t(s.mode === "wled" ? "strip.colors" : "strip.blend")}</span>
      <div class="sc-row">
        ${s.colors.map((c, i) => {
          const dark = c.every((v) => v <= 8);
          const [h, sat] = rgbHs(c);
          return html`<button type="button" class="sc-btn" aria-haspopup="dialog" aria-label=${names[i]} @click=${(e: Event) => toggleFloat(e.currentTarget as HTMLElement, `st-c${i}`)}>
              <i class="sc-dot ${dark ? "dark" : ""}" style=${`background: ${rgbCss(c)}`}></i><span>${names[i]}</span></button
            >${renderFloat({
              id: `st-c${i}`,
              label: names[i],
              content: html`<div class="lt-wheel">${renderColorWheel({ h, s: sat, label: names[i], onPick: (a, b) => void this.setColor(i, hsRgb(a, b)) })}</div>
              ${s.mode === "wled" && i > 0 ? html`<button type="button" class="sc-off" @click=${() => void this.setColor(i, [0, 0, 0])}>${this.t("strip.no_color")}</button>` : nothing}`,
            })}`;
        })}
      </div>
    </div>`;
  }

  private async setColor(slot: number, rgb: Rgb): Promise<void> {
    const s = this.colorSlots();
    if (!s || this.controlDenied()) return;
    const ids = s.mode === "blend" ? this.partIds() : this.targets();
    if (s.mode === "blend") {
      const stops = s.colors.map((c, i) => (i === slot ? rgb : c));
      const all = blend(stops, ids.length);
      // Každý segment svou barvu; ostatní segmenty karta Světlo do volání nepřidá.
      await Promise.all(ids.map((id, i) => this.hass?.callService?.("light", "turn_on", { entity_id: id, rgb_color: all[i] })));
      return;
    }
    if (slot === 0) return void (await this.callService("light", "turn_on", { entity_id: ids[0], rgb_color: rgb }));
    const colors = [null, null, null].map((x, i) => (i === slot ? rgb : x));
    // Hned na kartě; WLED pošle nový stav vzápětí.
    this.info = { ...this.info, ...Object.fromEntries(ids.filter((id) => this.info?.[id]).map((id) => [id, { ...this.info![id], colors: [0, 1, 2].map((i) => (i === slot ? rgb : this.info![id].colors[i] ?? [0, 0, 0])) as Rgb[] }])) };
    this.requestUpdate();
    try {
      await this.hass?.callWS?.({ type: "vi/strip/colors", entities: ids, colors });
      this.serviceError = "";
    } catch (e) {
      this.infoKey = "";
      this.serviceError = String((e as { message?: string })?.message ?? e);
      this.requestUpdate();
    }
  }

  static styles = [
    ...ViLightCard.styles,
    stripStyles,
    css`
      .pm-search {
        box-sizing: border-box;
        width: 100%;
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
      }
      .pm-search::placeholder {
        color: ${tv("color-text-muted")};
      }
      .pm-none {
        margin: ${tv("space-row")} 0;
        color: ${tv("color-text-muted")};
      }
      .sg-list,
      .sc-box {
        display: grid;
        margin-top: ${tv("space-section")};
        padding: ${tv("space-status-top")};
        border: ${tv("border-width")} solid ${tv("color-panel-border")};
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
      }
      .sg-row {
        display: flex;
        align-items: center;
        gap: ${tv("space-status-top")};
        padding-right: ${tv("space-status-top")};
        border-radius: ${tv("radius-row")};
      }
      .sg-row.active {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
      }
      .sg-main {
        display: flex;
        flex: 1;
        align-items: center;
        gap: ${tv("space-row")};
        min-width: 0;
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-preset-x")};
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .sg-row.active .sg-main {
        /* Světlé části ikony by na bílém řádku zmizely. */
        --vi-color-light: var(--vi-color-on-selected, ${tv("color-on-light")});
        font-weight: ${tv("font-weight-label")};
      }
      .sg-ic {
        flex: none;
        width: ${tv("size-button-icon")};
        --vi-icon-size: ${tv("size-button-icon")};
      }
      .sg-dot {
        width: calc(${tv("size-button-icon")} * 0.7);
        height: calc(${tv("size-button-icon")} * 0.7);
        margin: 0 calc(${tv("size-button-icon")} * 0.15);
      }
      .sg-name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .sg-val {
        flex: none;
        font-size: ${tv("font-size-small")};
        opacity: 0.8;
      }
      .sc-box {
        gap: ${tv("space-status-top")};
        padding: ${tv("space-panel")};
      }
      .sc-title {
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
      }
      .sc-row {
        display: flex;
        flex-wrap: wrap;
        gap: ${tv("space-status-top")};
      }
      .sc-btn,
      .sc-off {
        display: flex;
        flex: 1 1 0;
        align-items: center;
        justify-content: center;
        gap: ${tv("space-status-top")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-status-top")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        border-radius: ${tv("radius-row")};
        background: ${tv("color-control")};
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-small")};
        white-space: nowrap;
        cursor: pointer;
      }
      .sc-off {
        width: 100%;
        margin-top: ${tv("space-status-top")};
      }
      .sc-dot {
        flex: none;
        width: ${tv("size-button-icon")};
        height: ${tv("size-button-icon")};
        border-radius: 50%;
        box-shadow: inset 0 0 0 ${tv("border-width")} ${tv("color-border")};
      }
    `,
  ];
}
