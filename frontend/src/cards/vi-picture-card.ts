// Obrázková karta (vi-picture-card, 8. 12. 2026, průzkum docs/vyzkum/obrazkova-karta.md). Obrázek místnosti,
// domu nebo zahrady s hodnotami, tlačítky a štítky na místech. Stojí na schématu „Obrázek“ karty Topení
// (stejný kód jako Energie a Bazén: tažení prvků, celá obrazovka, zpět, prahy, ťuknutí a podržení). Nové:
// vrstvy obrázku podle stavu (rozsvícená lampa, den a noc), obrázek z entity a z Médií HA.
import { css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { ViHeatingCard, imgForget, schemaEntities, type ImgFlow, type ImgMark, ICON_CHOICES_PICTURE } from "./vi-heating-card";
import { lightRgb, stateMatches } from "../parts/image-marks";
import { ViModeCard, type CardPart, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import type { ActionItem } from "../core/entity-actions";
import { autoColumns, inEditorPreview, textPx, withWidth, type CardWidth, type EntityStatus } from "../core/card-base";
import { viAsset } from "../core/assets";
import { press } from "../parts/press";
import { tv } from "../tokens/tokens";
import { openPopup } from "../parts/popup";
import { openFullStage, type FullStage } from "../parts/full-stage";

export const PICTURE_CARD_TYPE = "vi-picture-card";
export const PICTURE_CARD_EDITOR = "vi-picture-card-editor";
export const PICTURE_SAMPLE = "vi-sample";

/** Vrstva obrázku: ukáže se přes obrázek, když entita splní stav. */
export interface PictureLayer {
  /** „glow“ = nakreslená záře v barvě a jasu světla místo druhého obrázku. */
  type?: "glow";
  /** Střed a šířka záře v % obrázku. */
  x?: number;
  y?: number;
  size?: number;
  image?: string;
  entity?: string;
  /** Stav, při kterém je vidět (i víc, oddělené čárkou); prázdné = zapnuto, otevřeno, hraje nebo > 0. */
  state?: string;
  /** Průhlednost podle jasu světla (výchozí zapnuto). */
  brightness?: boolean;
}

export interface PictureCardConfig extends ModeCardConfig {
  /** Jen vložená karta (Auto, Robot): cesty toku, jejich výchozí zdroj a editor jen s celou obrazovkou. */
  allow_flows?: boolean;
  flow_entity?: string;
  embedded?: boolean;
  /** Obrázek z entity (image, person, camera) – má přednost před `image`. */
  image_entity?: string;
  /** Ztmavení obrázku 0–0.8. */
  image_dim?: number;
  layers?: PictureLayer[];
  marks?: ImgMark[];
  /** Plochy místností (`area: true`). */
  flows?: ImgFlow[];
  /** Další obrázky (patra, místnosti); první je přímo v kartě. */
  pages?: PicturePage[];
  page_name?: string;
  /** Karta v okně přes celou obrazovku (nastavuje karta sama). */
  full_view?: boolean;
  /** Obrázek, na kterém okno začne. */
  start_page?: number;
}

export interface PicturePage {
  name?: string;
  image?: string;
  layers?: PictureLayer[];
  marks?: ImgMark[];
  flows?: ImgFlow[];
}

/** Který obrázek se právě upravuje v editoru (náhled HA vytváří kartu znovu, proto mimo kartu). */
export const picturePage = { i: 0 };
export const PICTURE_PAGE_EVENT = "vi-picture-page";

export function setPicturePage(i: number): void {
  if (picturePage.i === i) return;
  picturePage.i = i;
  imgForget();
  window.dispatchEvent(new CustomEvent(PICTURE_PAGE_EVENT));
}

const list = <T,>(v: T[] | undefined): T[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);

/** Všechny obrázky karty: první z kořene nastavení, další z `pages`. */
export function picturePages(c: PictureCardConfig): PicturePage[] {
  return [{ name: c.page_name, image: c.image, layers: c.layers, marks: c.marks, flows: c.flows }, ...list(c.pages)];
}

/** Vestavěný ukázkový pokoj: `vi-sample`, `vi-sample:lampa`, `vi-sample:tv`. */
export function samplePath(v: string): string | undefined {
  const m = /^vi-sample(?::([a-z]+))?$/.exec(v);
  return m ? viAsset(`obrazek/pokoj${m[1] ? `-${m[1]}` : ""}.svg`) : undefined;
}

/** Je vrstva vidět? Vrací průhlednost 0–1. */
export function layerOpacity(l: PictureLayer, hass: HomeAssistant | undefined): number {
  if (!l.entity) return 0;
  const st = hass?.states?.[l.entity];
  if (!st || st.state === "unavailable" || st.state === "unknown") return 0;
  if (!stateMatches(st.state, l.state)) return 0;
  const b = Number(st.attributes?.brightness);
  return l.brightness !== false && l.entity.startsWith("light.") && b > 0 ? Math.round((0.3 + (0.7 * Math.min(255, b)) / 255) * 100) / 100 : 1;
}

export function pictureMinWidth(c: Pick<PictureCardConfig, "layout"> | undefined): CardWidth {
  return c?.layout === "minimal" ? "quarter" : c?.layout === "compact" ? "third" : "half";
}

/** Všechny entity obrázku i dalších obrázků; karta, která ho vkládá, je musí sledovat taky (komenty 679–681). */
export function pictureEntities(cfg: unknown): (string | undefined)[] {
  const c = (cfg ?? {}) as PictureCardConfig;
  return [c.image_entity, c.flow_entity, ...picturePages(c).flatMap((p) => [...list(p.layers).map((l) => l.entity), ...schemaEntities(p.flows, p.marks)])];
}

export class ViPictureCard extends ViHeatingCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(PICTURE_CARD_EDITOR);
  }

  /** Výchozí karta: ukázkový pokoj; lampa a teploměr, když se v HA najdou. */
  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const light = ids.find((id) => id.startsWith("light."));
    const temp = ids.find((id) => id.startsWith("sensor.") && hass?.states?.[id]?.attributes?.device_class === "temperature");
    return {
      image: PICTURE_SAMPLE,
      ...(light ? { layers: [{ image: `${PICTURE_SAMPLE}:lampa`, entity: light }] } : {}),
      marks: [
        ...(light ? [{ id: "m1", kind: "button", entity: light, icon: "mdi:floor-lamp", x: 83, y: 50 }] : []),
        ...(temp ? [{ id: "m2", entity: temp, icon: "mdi:thermometer", x: 22, y: 12 }] : []),
      ],
    };
  }

  /** Nastavení, jak ho napsal uživatel (karta si do `config` doplňuje skutečnou adresu obrázku). */
  private own: PictureCardConfig = {} as PictureCardConfig;
  /** Právě zobrazený obrázek (mimo editor). */
  private page = 0;
  private onPage = (): void => this.requestUpdate();

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener(PICTURE_PAGE_EVENT, this.onPage);
  }

  disconnectedCallback(): void {
    window.removeEventListener(PICTURE_PAGE_EVENT, this.onPage);
    this.stage?.close();
    super.disconnectedCallback();
  }

  private pageIndex(): number {
    const editor = this.schemaOnly || this.hasAttribute("data-in-editor") || inEditorPreview(this);
    return Math.min(picturePages(this.own).length - 1, Math.max(0, editor ? picturePage.i : this.page));
  }

  private current(): PicturePage {
    return picturePages(this.own)[this.pageIndex()];
  }

  setConfig(config: PictureCardConfig): void {
    this.own = (config && typeof config === "object" ? config : {}) as PictureCardConfig;
    this.page = Number(this.own.start_page) || this.page;
    super.setConfig(this.normalized() as ModeCardConfig);
  }

  private small(): boolean {
    return this.own.layout === "compact" || this.own.layout === "minimal";
  }

  /** Adresa obrázku: z entity (jen první obrázek), z ukázky, z Médií HA, nebo cesta tak, jak je. */
  private source(): string | undefined {
    const c = this.own;
    const fromEntity = c.image_entity && this.pageIndex() === 0 ? this.hass?.states?.[c.image_entity]?.attributes?.entity_picture : undefined;
    if (typeof fromEntity === "string" && fromEntity) return fromEntity;
    // Obrázek bez vlastní fotky použije tu první (stejný pokoj, jiné prvky).
    const raw = this.current().image || c.image;
    const i = typeof raw === "string" ? raw : "";
    if (!i) return undefined;
    return samplePath(i) ?? this.imgUrl(i);
  }

  private normalized(): PictureCardConfig {
    const c = this.own;
    const p = this.current();
    return {
      ...c,
      image: this.source(),
      layers: p.layers,
      marks: list(p.marks),
      flows: list(p.flows),
      schema: "image",
      parts: [],
      view: undefined,
      dial_entity: undefined,
      slider_entity: undefined,
      elements: { ...(c.elements ?? {}), power_button: false },
    } as PictureCardConfig;
  }

  private shownPage = 0;

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (!this.config) return;
    const i = this.pageIndex();
    const src = this.source();
    if (i !== this.shownPage || src !== this.config.image) {
      this.shownPage = i;
      this.config = { ...this.config, ...this.normalized() } as ModeCardConfig;
    }
  }

  protected t(key: string, vars?: Record<string, string>): string {
    const e = `${key}_picture`;
    const v = super.t(e, vars);
    return v && v !== e ? v : super.t(key, vars);
  }

  protected defaultIconChoices(): string[] {
    return ICON_CHOICES_PICTURE;
  }

  protected imageAllowed(): boolean {
    return true;
  }

  /** Cesty toku jen ve vložené kartě (Auto: kabel při nabíjení). */
  protected flowsAllowed(): boolean {
    return this.own.allow_flows === true;
  }

  /** Cesta bez vlastního zdroje bere entitu od hostitelské karty; zapnuto / nabíjí se = teče. */
  protected flowPower(f: ImgFlow): number {
    if (f.run?.entity && !this.isRun(f.run)) return 0;
    const id = f.entity || (f.part ? undefined : this.own.flow_entity);
    const st = id ? this.hass?.states?.[id] : undefined;
    // Ventilátor (Rekuperace): rychlost toku podle procent, 100 % = plný tok.
    const raw = st?.attributes?.percentage;
    const pct = raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
    if (st && Number.isFinite(pct) && !Number.isFinite(Number(st.state))) return (f.invert ? -1 : 1) * (["off", "unavailable", "unknown"].includes(st.state) ? 0 : pct * 10);
    if (st && !Number.isFinite(Number(st.state))) return ["on", "charging"].includes(st.state.toLowerCase()) ? (f.invert ? -1000 : 1000) : 0;
    return super.flowPower({ ...f, entity: id });
  }

  protected defaultFlowColor(): string {
    return this.own.allow_flows ? "var(--vi-status-ok, #3fcf7a)" : super.defaultFlowColor();
  }

  protected idleHidden(f: ImgFlow): boolean {
    return !!this.own.flow_entity && !f.entity && !f.duct;
  }

  protected needsParts(): boolean {
    return false;
  }

  protected areasAllowed(): boolean {
    return (this.config as { areas?: boolean } | undefined)?.areas !== false;
  }

  protected watchedEntities() {
    return [...super.watchedEntities(), ...pictureEntities(this.own)];
  }

  /** Zapnuté entity jednoho obrázku (tlačítka, vrstvy a plochy). */
  private activeOn(p: PicturePage): string[] {
    const on = (id: string | undefined) => !!id && this.hass?.states?.[id]?.state === "on";
    return [
      ...list(p.marks).filter((m) => m.kind === "button" && on(m.entity)).map((m) => m.entity!),
      ...list(p.layers).filter((l) => layerOpacity(l, this.hass) > 0).map((l) => l.entity!),
      ...list(p.flows).filter((f) => f.area && on(f.entity)).map((f) => f.entity!),
    ];
  }

  /** Kolik věcí je právě zapnutých (na všech obrázcích). */
  private activeCount(): number {
    return new Set(picturePages(this.own).flatMap((p) => this.activeOn(p))).size;
  }

  protected mainStatus(): EntityStatus {
    return this.activeCount() ? "on" : "off";
  }

  protected cardTitle(): string {
    return this.own.name || this.t("picture.title");
  }

  protected stateText(): string {
    const n = this.activeCount();
    return n ? this.t("picture.active", { n: String(n) }) : this.t("picture.all_off");
  }

  protected headerIcon(): string {
    return this.own.icon || "mdi:image";
  }

  protected defaultPresets(): ActionItem[] {
    return [];
  }

  /** Malé podoby: ťuknutí na náhled nebo název otevře okno s celým obrázkem. */
  private openWhole(): void {
    if (!this.hass || this.hasAttribute("data-in-editor")) return;
    const rest: Record<string, unknown> = { ...this.own };
    delete rest.layout;
    delete rest.width;
    const name = this.own.name;
    openPopup({ id: `vi-picture-${this.cardTitle()}`, title: name || this.t("picture.title"), icon: "mdi:image", hass: this.hass, width: "min(960px, 96vw)", cards: [{ ...rest, type: `custom:${PICTURE_CARD_TYPE}` }] });
  }

  protected gestures(part: CardPart, entity: string | undefined, name: string, fallback?: () => void): { tap?: () => void; hold?: () => void } {
    const g = super.gestures(part, entity, name, fallback);
    if ((part === "icon" || part === "name") && this.small() && !this.own.actions?.[part]?.tap_action) return { tap: () => this.openWhole(), hold: g.hold };
    return g;
  }

  protected async togglePower(): Promise<void> {
    this.openWhole();
  }

  getCardSize(): number {
    return this.small() ? 1 : 5;
  }

  getGridOptions() {
    const c = this.own;
    const min = pictureMinWidth(c);
    if (c.layout === "minimal") return withWidth(c.width, { columns: autoColumns(Math.max(120, textPx(this.cardTitle(), 15) + 90), "quarter"), min_columns: 3, rows: "auto" }, min);
    const need = c.layout === "compact" ? Math.max(240, 52 + 48 + textPx(this.cardTitle(), 20)) : 480;
    return withWidth(c.width, { columns: autoColumns(need, min), min_columns: c.layout === "compact" ? 4 : 6, rows: "auto" }, min);
  }

  protected renderCard(): TemplateResult {
    if (this.small()) return (ViModeCard.prototype as unknown as { renderCard(this: ViModeCard): TemplateResult }).renderCard.call(this);
    if (!this.config?.image) return this.renderMessage(this.t(this.own.image || this.own.image_entity ? "picture.loading" : "picture.no_image"));
    return super.renderCard();
  }

  /** Vrstvy obrázku: druhý obrázek, nebo záře v barvě světla. */
  private layerEls(layers: PictureLayer[] | undefined, base: string | undefined): unknown {
    return list(layers).map((l) => {
      if (l.type === "glow") {
        const st = l.entity ? this.hass?.states?.[l.entity] : undefined;
        const size = Math.min(200, Math.max(5, Number(l.size) || 45));
        const style = `left:${Number(l.x ?? 50)}%;top:${Number(l.y ?? 50)}%;width:${size}%;opacity:${layerOpacity(l, this.hass)};--_g:${lightRgb(st?.attributes).join(",")}`;
        return html`<i class="vglow" part="layer" aria-hidden="true" style=${style}></i>`;
      }
      // Vrstvy ukázkového pokoje patří jen k němu: přes vlastní obrázek se nekreslí.
      const foreign = !!l.image?.startsWith(PICTURE_SAMPLE) && base !== PICTURE_SAMPLE;
      const src = typeof l.image === "string" && l.image && !foreign ? (samplePath(l.image) ?? this.imgUrl(l.image)) : "";
      return src ? html`<img class="vlayer" part="layer" src=${src} alt="" draggable="false" style=${`opacity:${layerOpacity(l, this.hass)}`} />` : nothing;
    });
  }

  /** Cesta základního obrázku tak, jak je v nastavení (pro vrstvy ukázky). */
  private baseImage(): string | undefined {
    return this.own.image_entity && this.pageIndex() === 0 ? undefined : this.current().image || this.own.image;
  }

  /** Fotka vyplňuje celou kartu a má vrstvy přes sebe: plátno se kolem ní nezvětšuje. */
  protected photoGrow(): boolean {
    return false;
  }

  protected imageLayers(): unknown {
    return this.layerEls(this.current().layers, this.baseImage());
  }

  /** Náhled v malé podobě ukazuje stejné vrstvy jako velký obrázek (koment 598). */
  protected headerOverlay(): unknown {
    const src = this.small() ? this.config?.image : undefined;
    if (!src) return nothing;
    return html`<span class="vthumb" aria-hidden="true" style=${`aspect-ratio:${(1 / Math.max(0.1, this.imgRatio)).toFixed(4)}`}>
      <img src=${src} alt="" @load=${(e: Event) => {
        const im = e.target as HTMLImageElement;
        const ratio = im.naturalWidth ? im.naturalHeight / im.naturalWidth : this.imgRatio;
        if (Math.abs(ratio - this.imgRatio) > 0.001) {
          this.imgRatio = ratio;
          this.config = { ...this.config! };
        }
      }} />
      ${this.layerEls(this.current().layers, this.baseImage())}
    </span>`;
  }

  /** Přepínač obrázků; tečka = na tom obrázku je něco zapnuté. */
  protected imageTabs(): unknown {
    const pages = picturePages(this.own);
    if (pages.length < 2) return nothing;
    const cur = this.pageIndex();
    return this.segment(
      pages.map((p, i) => ({
        label: `${p.name || this.t("picture.page", { n: String(i + 1) })}${this.activeOn(p).length ? " •" : ""}`,
        active: i === cur,
        pick: () => {
          if (inEditorPreview(this) || this.hasAttribute("data-in-editor")) setPicturePage(i);
          else {
            this.page = i;
            this.requestUpdate();
            this.config = { ...this.config! };
          }
        },
      })),
      this.t("picture.pages"),
    );
  }

  protected imageCorner(): unknown {
    if (this.own.elements?.fullscreen !== true || this.own.full_view) return nothing;
    return html`<button type="button" class="vfull" part="fullscreen" aria-label=${this.t("picture.full")} title=${this.t("picture.full")} @click=${() => this.openFull()}>
      <vi-icon .icon=${"mdi:fullscreen"}></vi-icon>
    </button>`;
  }

  /** Celá obrazovka (koment 600): stejná karta přes celou plochu, ne okno. */
  private stage?: FullStage;

  private openFull(): void {
    if (!this.hass || this.stage) return;
    const rest: Record<string, unknown> = { ...this.own, full_view: true, start_page: this.pageIndex() };
    delete rest.layout;
    delete rest.width;
    const card = document.createElement(PICTURE_CARD_TYPE) as ViPictureCard;
    card.setAttribute("data-full", "");
    card.setConfig({ ...rest, type: `custom:${PICTURE_CARD_TYPE}` } as unknown as PictureCardConfig);
    card.hass = this.hass;
    this.stage = openFullStage({ card, label: this.t("picture.full_close"), ratio: () => card.imgRatio, onClosed: () => (this.stage = undefined) });
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    const card = this.stage?.card as ViPictureCard | undefined;
    if (card && this.hass) card.hass = this.hass;
  }

  /** Ťuknutí a podržení na volném místě obrázku (např. přejít na stránku místnosti). */
  protected imageHit(): unknown {
    const g = this.gestures("image" as CardPart, undefined, this.cardTitle());
    if (!g.tap && !g.hold) return nothing;
    const p = press(g.tap, g.hold);
    return html`<div
      class="vhit"
      part="image"
      role="button"
      tabindex="0"
      aria-label=${this.cardTitle()}
      @pointerdown=${p.down}
      @pointermove=${p.move}
      @pointerup=${p.up}
      @pointercancel=${p.up}
      @click=${p.click}
      @contextmenu=${p.contextmenu}
      @keydown=${p.keydown}
    ></div>`;
  }

  static styles = [
    ...ViHeatingCard.styles,
    css`
      .ischema {
        overflow: hidden;
      }
      .ischema img.vlayer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        transition: opacity 0.3s linear;
      }
      /* Hodnoty a tlačítka na obrázku místnosti: o 60 % větší než u schématu Energie (čitelné na telefonu). */
      .ischema .imark,
      .ischema .imark.lift {
        transform: translate(var(--_dx, 0px), var(--_dy, 0px)) translate(-50%, -50%) scale(calc(var(--_s, 0.5) * var(--_zoom, 1) * 1.6));
      }
      /* Tlačítko na obrázku: bílé jen zapnuté (stejně jako přepínače), vypnuté bez záře. */
      .ischema .imark.ibtn:not(.on) {
        border-color: ${tv("color-border")};
        box-shadow: none;
      }
      .ischema .imark.ibtn.on {
        --_selfg: var(--vi-color-on-selected, ${tv("color-on-light")});
        background: var(--_on, var(--vi-color-selected, ${tv("color-light")}));
        color: var(--_selfg);
      }
      .ischema .imark.ibtn.on > * {
        --vi-color-light: var(--_selfg);
      }
      /* Záře v barvě světla (návrh 42): bez druhé fotky. */
      .vglow {
        position: absolute;
        aspect-ratio: 1;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        /* Barva a maska zvlášť: barvu jde plynule prolnout (koment 604), přechod v pozadí ne. */
        background-color: rgb(var(--_g));
        -webkit-mask-image: radial-gradient(closest-side, #000, rgba(0, 0, 0, 0.65) 40%, transparent);
        mask-image: radial-gradient(closest-side, #000, rgba(0, 0, 0, 0.65) 40%, transparent);
        mix-blend-mode: screen;
        pointer-events: none;
        transition:
          opacity 0.3s linear,
          background-color 0.3s linear;
      }
      .ischema .imark.iconly {
        width: 56px;
        height: 56px;
        --vi-icon-size: 32px;
      }
      /* Náhled malé podoby: celý obrázek s vrstvami (oříznutý by schoval světlo u kraje). */
      .tile:has(> .vthumb) > .tile-image {
        visibility: hidden;
      }
      .vthumb {
        position: absolute;
        top: 50%;
        left: 0;
        width: 100%;
        transform: translateY(-50%);
        pointer-events: none;
      }
      .vthumb > img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      /* Mezera mezi přepínačem obrázků a obrázkem (koment 603). */
      .ifull > .lt-seg {
        margin-bottom: ${tv("space-gap")};
      }
      /* Přes celou obrazovku jen obrázek, bez skla karty. */
      :host([data-full]) .card {
        padding: 0;
        border: 0;
        background: none;
        box-shadow: none;
        backdrop-filter: none;
      }
      :host([data-full]) .ischema {
        border-radius: 0;
      }
      .vfull {
        position: absolute;
        top: 6px;
        right: 6px;
        z-index: 2;
        display: grid;
        place-items: center;
        width: ${tv("size-touch")};
        height: ${tv("size-touch")};
        padding: 0;
        border-radius: ${tv("radius-row")};
        border: ${tv("border-width")} solid ${tv("color-border")};
        background: color-mix(in srgb, ${tv("color-surface-base")} 70%, transparent);
        color: ${tv("color-text")};
        cursor: pointer;
      }
      .vhit {
        position: absolute;
        inset: 0;
        cursor: pointer;
      }
      @media (prefers-reduced-motion: reduce) {
        .ischema img.vlayer,
        .vglow {
          transition: none;
        }
      }
    `,
  ];
}
