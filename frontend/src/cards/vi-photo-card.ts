// Karta Fotorámeček (vi-photo-card, 8. 12. 2026, průzkum docs/vyzkum/fotoramecek.md). Fotky ze složek v Médiích
// HA (i s podsložkami), z adres a z entit s obrázkem. Postavená na kartě Režim (dědí, nic se nekopíruje):
// štítky, Další hodnoty, předvolby jako přepínače pod fotkou, ťuknutí a podržení, podoby. Nové: obraz
// (sdílené díly parts/photo-source.ts a parts/photo-view.ts) – přechody, hodiny a popisek přes fotku,
// tažení = další / předchozí, ťuknutí = celá obrazovka, podržení = pozastavit, spořič po nečinnosti.
import { weatherIcon } from "../core/weather";
import { css, html, nothing, type PropertyValues } from "lit";
import { ViModeCard, type CardPart, type CardSection, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import type { ActionItem } from "../core/entity-actions";
import { autoColumns, textPx, withWidth, type CardWidth, type EntityStatus } from "../core/card-base";
import { define } from "../core/define";
import { PhotoPlayer, isPhotoEntity, photoList, type PhotoSourceConfig } from "../parts/photo-source";
import { PHOTO_VIEW, ViPhotoView, closePhotoFrame, openPhotoFrame, photoFrameOpen, type FrameMood, type PhotoCaption, type PhotoClock, type PhotoFit, type PhotoInfo, type PhotoPills, type PhotoTexts, type PhotoTransition } from "../parts/photo-view";
import { presetsOnImageStyles, thumbStyles } from "../parts/overlay-styles";
import { valueOf, type ValueItem } from "../core/value-items";
import { tv } from "../tokens/tokens";

export const PHOTO_CARD_TYPE = "vi-photo-card";
export const PHOTO_CARD_EDITOR = "vi-photo-card-editor";
export const DEFAULT_INTERVAL = 20;

export interface PhotoCardConfig extends ModeCardConfig, PhotoSourceConfig {
  /** Střídat po (s), výchozí 20. */
  interval?: number;
  transition?: PhotoTransition;
  fit?: PhotoFit;
  /** Poměr stran: 4:3 (výchozí), 16:9, 1:1, 3:4. */
  aspect_ratio?: string;
  clock?: PhotoClock;
  caption?: PhotoCaption;
  /** Záhlaví: bez (výchozí), nad fotkou, nebo název přes fotku. */
  header_place?: "off" | "above" | "overlay";
  /** Spořič: po tolika minutách bez dotyku přes celou obrazovku. 0 / nevyplněno = vypnuto. */
  screensaver?: number;
  /** Přepínače pod fotkou (výchozí), nebo na ní. */
  presets_place?: "below" | "overlay";
  /** Počasí přes fotku (entita weather). */
  weather_entity?: string;
  /** Ikona počasí: klasická (výchozí), nebo kreslená Vi (návrh 43). */
  weather_icons?: "vi";
  /** Další hodnoty pod fotkou (výchozí), nebo první dvě přes ni. */
  values_place?: "below" | "overlay";
  /** Čidlo pohybu u tabletu: schová spořič (výchozí), nebo ukazuje fotky jen s lidmi v místnosti. */
  motion_entity?: string;
  motion_mode?: "hide" | "show";
  /** Spořič v noci: ztmavit, nebo jen hodiny. */
  night?: "off" | "dim" | "clock";
  night_from?: string;
  night_to?: string;
  /** Noc podle entity (zapnuto nebo slunce pod obzorem) místo hodin. */
  night_entity?: string;
  elements?: ModeCardConfig["elements"] & { image?: boolean; controls?: boolean };
}

/** Nejmenší šířka: minimalistická čtvrtina, zjednodušená třetina, jinak polovina. */
export function photoMinWidth(c: Pick<PhotoCardConfig, "layout"> | undefined): CardWidth {
  return c?.layout === "minimal" ? "quarter" : c?.layout === "compact" ? "third" : "half";
}

export const NIGHT_FROM = "22:00";
export const NIGHT_TO = "06:00";

const minutes = (v: string | undefined, def: string): number => {
  const m = /^(\d{1,2}):(\d\d)/.exec(v || "") ?? /^(\d{1,2}):(\d\d)/.exec(def)!;
  return (Number(m[1]) % 24) * 60 + Number(m[2]);
};

/** Je teď mezi „od“ a „do“? Rozsah smí jít přes půlnoc. */
export function isNight(from: string | undefined, to: string | undefined, now: Date = new Date()): boolean {
  const a = minutes(from, NIGHT_FROM);
  const b = minutes(to, NIGHT_TO);
  const n = now.getHours() * 60 + now.getMinutes();
  return a <= b ? n >= a && n < b : n >= a || n < b;
}

const WEATHER_ICONS: Record<string, string> = {
  "clear-night": "mdi:weather-night",
  cloudy: "mdi:weather-cloudy",
  exceptional: "mdi:alert-circle-outline",
  fog: "mdi:weather-fog",
  hail: "mdi:weather-hail",
  lightning: "mdi:weather-lightning",
  "lightning-rainy": "mdi:weather-lightning-rainy",
  partlycloudy: "mdi:weather-partly-cloudy",
  pouring: "mdi:weather-pouring",
  rainy: "mdi:weather-rainy",
  snowy: "mdi:weather-snowy",
  "snowy-rainy": "mdi:weather-snowy-rainy",
  sunny: "mdi:weather-sunny",
  windy: "mdi:weather-windy",
  "windy-variant": "mdi:weather-windy-variant",
};

const WAKE_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "mousemove"] as const;

export class ViPhotoCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(PHOTO_CARD_EDITOR);
  }

  static getStubConfig(): Record<string, unknown> {
    return { folder: "" };
  }

  private player = new PhotoPlayer();
  private unsubscribe?: () => void;
  private idle?: number;
  private lastActive = 0;
  /** Rámeček přes celou obrazovku otevřený touto kartou. */
  private frame?: ViPhotoView;
  private frameSaver = false;
  private hadMotion?: boolean;

  setConfig(config: PhotoCardConfig): void {
    define(PHOTO_VIEW, ViPhotoView);
    const c = (config && typeof config === "object" ? config : {}) as PhotoCardConfig;
    // Fotorámeček nemá kruhový ovladač, posuvník ani vypínač.
    super.setConfig({
      ...c,
      dial_entity: undefined,
      slider_entity: undefined,
      presets_layout: c.presets_layout ?? "inline",
      elements: { ...(c.elements ?? {}), power_button: false },
    } as PhotoCardConfig);
    if (this.player.hass) this.player.configure(this.pc, Number(this.pc.interval) || DEFAULT_INTERVAL);
    this.armSaver();
  }

  private get pc(): PhotoCardConfig {
    return (this.config ?? {}) as PhotoCardConfig;
  }

  private small(): boolean {
    return this.pc.layout === "compact" || this.pc.layout === "minimal";
  }

  getCardSize(): number {
    return this.small() ? 1 : 5;
  }

  getGridOptions() {
    const c = this.pc;
    const min = photoMinWidth(c);
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(120, textPx(this.cardTitle(), 15) + 40), "quarter"), min_columns: 3, rows: "auto" }, min);
    const need = c.layout === "compact" ? Math.max(240, 52 + 48 + textPx(this.cardTitle(), 20)) : 360;
    return withWidth(c.width, { columns: autoColumns(need, min), min_columns: c.layout === "compact" ? 4 : 6, rows: "auto" }, min);
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.unsubscribe = this.player.subscribe(() => {
      // Malé podoby a stav v záhlaví ukazují aktuální fotku; velkou překresluje vi-photo-view sám.
      if (this.small() || this.pc.header_place === "above") this.requestUpdate();
    });
    WAKE_EVENTS.forEach((e) => window.addEventListener(e, this.onActivity, { capture: true, passive: true }));
    this.armSaver();
    if (this.hasUpdated) this.requestUpdate();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.player.setVisible(this, false);
    WAKE_EVENTS.forEach((e) => window.removeEventListener(e, this.onActivity, { capture: true }));
    window.clearTimeout(this.idle);
    this.idle = undefined;
  }

  private onActivity = () => {
    // Pohyb myší chodí často: časovač se přestaví nejvýš jednou za vteřinu.
    if (Date.now() - this.lastActive > 1000) this.armSaver();
  };

  /** Spořič: znovu odpočítat minuty bez dotyku. V editoru karty se nespouští. */
  private armSaver(): void {
    window.clearTimeout(this.idle);
    this.idle = undefined;
    this.lastActive = Date.now();
    const min = Number(this.pc.screensaver);
    if (!this.isConnected || !(min > 0)) return;
    this.idle = window.setTimeout(() => {
      // S čidlem „schovat spořič“ se spořič nespustí, dokud je někdo u tabletu.
      const someone = this.pc.motion_mode !== "show" && this.motion();
      if (this.hasAttribute("data-in-editor") || photoFrameOpen() || !this.player.items.length || someone) return this.armSaver();
      this.openFrame(true);
      this.armSaver();
    }, Math.max(0.1, min) * 60_000);
  }

  private motion(): boolean {
    const id = this.pc.motion_entity;
    return !!id && ["on", "detected", "home"].includes(String(this.hass?.states?.[id]?.state));
  }

  private night(): boolean {
    const c = this.pc;
    if (c.night_entity) return ["on", "below_horizon"].includes(String(this.hass?.states?.[c.night_entity]?.state));
    return isNight(c.night_from, c.night_to);
  }

  /** Jak má spořič právě vypadat. */
  private mood(): FrameMood {
    const c = this.pc;
    if (c.motion_entity && c.motion_mode === "show" && !this.motion()) return "blank";
    return (c.night === "dim" || c.night === "clock") && this.night() ? c.night : "";
  }

  /** Pohyb u tabletu: spořič zmizí; po odchodu se odpočítá znovu. */
  private watchMotion(): void {
    const now = this.motion();
    if (now === this.hadMotion) return;
    const first = this.hadMotion === undefined;
    this.hadMotion = now;
    if (first || this.pc.motion_mode === "show") return;
    if (now && this.frame?.isConnected && this.frameSaver) closePhotoFrame();
    this.armSaver();
  }

  /** Přes spodek fotky leží přepínače. */
  private pillsOnImage(): boolean {
    const c = this.pc;
    return c.presets_place === "overlay" && !this.small() && c.elements?.image !== false && Array.isArray(c.presets) && c.presets.length > 0;
  }

  private valuesOnImage(): boolean {
    return this.pc.values_place === "overlay" && !this.small() && this.pc.elements?.image !== false;
  }

  protected rowValues(): ValueItem[] {
    const all = super.rowValues();
    return this.valuesOnImage() ? all.slice(2) : all;
  }

  /** Počasí a hodnoty přes fotku. */
  private info(): PhotoInfo | undefined {
    const c = this.pc;
    const st = c.weather_entity ? this.hass?.states?.[c.weather_entity] : undefined;
    const temp = st?.attributes?.temperature;
    const weather =
      st && st.state !== "unavailable" && st.state !== "unknown"
        ? { icon: c.weather_icons === "vi" ? weatherIcon(st.state) : (WEATHER_ICONS[st.state] ?? "mdi:weather-partly-cloudy"), text: typeof temp === "number" ? `${Math.round(temp)}°` : "" }
        : undefined;
    const values =
      this.valuesOnImage() && c.elements?.values !== false
        ? super
            .rowValues()
            .slice(0, 2)
            .map((v) => {
              const r = valueOf(v, this.hass, c.entity);
              return { name: v.show_name === false ? "" : r.name, text: r.text };
            })
        : [];
    return weather || values.length ? { weather, values } : undefined;
  }

  /** Přepínače pro celou obrazovku (jen když jsou na kartě na fotce). */
  private pills(): PhotoPills | undefined {
    const o = this.shownPresets;
    const c = this.pc;
    if (!o || !o.items.length || !this.pillsOnImage()) return undefined;
    return {
      items: o.items.map((x, i) => ({ name: x.name, icon: x.icon ?? x.lead, on: x.on || i === o.activeIndex })),
      select: (i) => {
        // Potvrzení se ptá na kartě: celá obrazovka by ho zakryla.
        if ((c.presets as ActionItem[])[i]?.confirm) closePhotoFrame();
        o.onSelect(o.items[i], i);
      },
    };
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute("data-pp", this.pillsOnImage());
    if (this.hass && this.pc.motion_entity) this.watchMotion();
    if (this.frame?.isConnected && changed.has("hass")) {
      this.frame.hass = this.hass;
      this.frame.info = this.info();
      this.frame.pills = this.pills();
      this.frame.requestUpdate();
    }
    if (this.hass) {
      const was = this.player.hass;
      this.player.hass = this.hass;
      if (!was || changed.has("config")) this.player.configure(this.pc, Number(this.pc.interval) || DEFAULT_INTERVAL);
      // Jediný obrázek z entity (image, kamera): nový stav = nový obrázek hned.
      const only = this.player.items.length === 1 ? this.player.items[0] : undefined;
      const before = changed.get("hass") as HomeAssistant | undefined;
      if (only?.kind === "entity" && before && before.states?.[only.id] !== this.hass.states?.[only.id]) void this.player.next();
    }
    // Malé podoby nemají vi-photo-view, o střídání náhledu se stará karta.
    this.player.setVisible(this, this.isConnected && this.small() && this.pc.elements?.image !== false);
  }

  protected watchedEntities() {
    const c = this.pc;
    const extra = [c.weather_entity, c.motion_entity, c.night_entity].filter((x): x is string => !!x);
    return [...super.watchedEntities(), ...photoList(c).filter(isPhotoEntity), ...extra];
  }

  /** Karta nemá hlavní entitu: je pořád „v klidu“ (žádná hláška Bez entity). */
  protected mainStatus(): EntityStatus {
    return this.pc.entity ? super.mainStatus() : "off";
  }

  protected cardTitle(): string {
    return this.pc.name || this.t("photo.title");
  }

  protected stateText(s: EntityStatus): string {
    if (this.pc.entity) return super.stateText(s);
    const p = this.player;
    const n = p.items.length;
    const text = p.paused
      ? this.t("photo.paused")
      : p.status === "empty"
        ? this.t("photo.none_short")
        : n
          ? this.t(n === 1 ? "photo.count_one" : n < 5 ? "photo.count_few" : "photo.count_many", { n: String(n) })
          : this.t("photo.loading");
    return this.pc.state_text ? this.pc.state_text.replace(/\{state\}/g, text) : text;
  }

  protected headerIcon(icon: string): string {
    return this.pc.icon || (this.pc.entity ? icon : "mdi:image-multiple");
  }

  /** Zjednodušená a minimalistická podoba: místo ikony aktuální fotka (vlastní obrázek má přednost). */
  protected headerImage(): string | undefined {
    const c = this.pc;
    if (c.image) return c.image;
    return this.small() && c.elements?.image !== false ? this.player.shown?.url : undefined;
  }

  /** Záhlaví je ve výchozím stavu skryté – na kartě je jen fotka. */
  protected headerReplace(): unknown {
    if (this.small() || this.pc.header_place === "above" || this.pc.elements?.image === false) return undefined;
    return nothing;
  }

  protected defaultPresets(): ActionItem[] {
    return [];
  }

  protected presetsOnBg(): boolean {
    return true;
  }

  protected sectionDefaults(): CardSection[] {
    // Přepínače na fotce musí být hned za ní.
    return this.pc.presets_place === "overlay" ? ["photo", "presets", "values"] : ["photo", "values", "presets"];
  }

  private photoTexts(): PhotoTexts {
    const k = (x: string) => this.t(`photo.${x}`);
    const ago = (n: number) => this.t(n === 1 ? "photo.ago_one" : "photo.ago_many", { n: String(n) });
    return { loading: k("loading"), empty: k("none"), failed: k("failed"), prev: k("prev"), next: k("next"), pause: k("pause"), play: k("play"), close: k("close"), photo: k("title"), paused: k("paused"), ago };
  }

  openFrame(saver = false): void {
    if (this.hasAttribute("data-in-editor")) return;
    const c = this.pc;
    if (photoFrameOpen()) return;
    this.frameSaver = saver;
    this.frame = openPhotoFrame({
      info: this.info(),
      pills: this.pills(),
      mood: saver ? () => this.mood() : undefined,
      player: this.player,
      hass: this.hass,
      fit: c.fit,
      transition: c.transition,
      // Na celou obrazovku se hodí hodiny, i když na kartě nejsou (spořič).
      clock: c.clock ?? (saver ? "datetime" : "off"),
      caption: c.caption,
      texts: this.photoTexts(),
      saver,
    });
  }

  protected extraPart(p: CardSection): unknown {
    if (p !== "photo") return super.extraPart(p);
    const c = this.pc;
    if (this.small() || c.elements?.image === false) return nothing;
    const g = this.gestures("image", c.entity, this.cardTitle(), () => this.openFrame());
    const hold = c.actions?.image?.hold_action ? g.hold : () => this.player.setPaused(!this.player.paused);
    return html`<div class="photo">
      <vi-photo-view
        .player=${this.player}
        .hass=${this.hass}
        .fit=${c.fit ?? "auto"}
        .transition=${c.transition ?? "fade"}
        .ratio=${c.aspect_ratio ?? "4:3"}
        .clock=${c.clock ?? "off"}
        .caption=${c.caption ?? "none"}
        .heading=${c.header_place === "overlay" && c.texts?.name !== false ? this.cardTitle() : ""}
        .info=${this.info()}
        .lift=${this.pillsOnImage()}
        .controls=${c.elements?.controls === true}
        .texts=${this.photoTexts()}
        .onTap=${g.tap}
        .onHold=${hold}
      ></vi-photo-view>
    </div>`;
  }

  /** Ve zjednodušené a minimalistické podobě otevře ťuknutí na náhled fotky přes celou obrazovku. */
  protected gestures(part: CardPart, entity: string | undefined, name: string, fallback?: () => void): { tap?: () => void; hold?: () => void } {
    if ((part === "icon" || part === "name") && this.small() && !this.pc.actions?.[part]?.tap_action) {
      const g = super.gestures(part, entity, name, fallback);
      return { tap: () => this.openFrame(), hold: g.hold };
    }
    return super.gestures(part, entity, name, fallback);
  }

  protected async togglePower(): Promise<void> {
    if (this.pc.entity) return super.togglePower();
    this.openFrame();
  }

  static styles = [
    ...ViModeCard.styles,
    thumbStyles,
    presetsOnImageStyles("photo"),
    css`
      .photo {
        width: 100%;
        margin-top: ${tv("space-gap-small")};
      }
      /* Bez záhlaví začíná fotka hned nahoře. */
      .card > .controls:first-child > .photo {
        margin-top: 0;
      }
    `,
  ];
}
