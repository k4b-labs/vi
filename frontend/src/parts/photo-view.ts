// Sdílený díl (Fotorámeček): zobrazení fotek z PhotoPlayer – přechody, výplň okrajů rozmazanou kopií,
// hodiny, popisek, tažení prstem (další / předchozí) a rámeček přes celou obrazovku (i jako spořič).
import { safeArea } from "../core/safe-area";
import { fromSystemEdge } from "./press";
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../core/types";
import { tv } from "../tokens/tokens";
import { memoryYears, photoDate, type PhotoPlayer, type Shown } from "./photo-source";
import { zoneName } from "./exif";
import { overlayStyles } from "./overlay-styles";

export const PHOTO_VIEW = "vi-photo-view";

export type PhotoFit = "auto" | "cover" | "contain";
export type PhotoTransition = "fade" | "slide" | "zoom" | "mix" | "none";
type Effect = Exclude<PhotoTransition, "mix">;
const MIX: readonly Effect[] = ["fade", "slide", "zoom"];

/** Mix: náhodný přechod, nikdy dvakrát po sobě stejný. */
export function mixEffect(last: Effect, random = Math.random()): Effect {
  const rest = MIX.filter((e) => e !== last);
  return rest[Math.floor(random * rest.length)] ?? "fade";
}
export type PhotoClock = "off" | "time" | "datetime";
export type PhotoCaption = "none" | "date" | "folder" | "folder_date" | "name";

export interface PhotoTexts {
  loading: string;
  empty: string;
  failed: string;
  prev: string;
  next: string;
  pause: string;
  play: string;
  close: string;
  photo: string;
  paused: string;
  /** Štítek vzpomínky („Před 3 lety“). */
  ago?: (years: number) => string;
}

/** Počasí a hodnoty přes fotku (návrh 41, bod 2). */
export interface PhotoInfo {
  weather?: { icon: string; text: string };
  values: { name: string; text: string }[];
}

/** Přepínače přes celou obrazovku (návrh 41, bod 1). */
export interface PhotoPills {
  items: { name: string; icon?: string; on?: boolean }[];
  select: (index: number) => void;
}

/** Spořič v noci nebo bez lidí: ztmavená fotka, jen hodiny, černá obrazovka. */
export type FrameMood = "" | "dim" | "clock" | "blank";

const HOLD_MS = 500;
const SWIPE_PX = 40;
const CONTROLS_MS = 4000;
const ICONS = {
  prev: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  pause: "M9 6v12M15 6v12",
  play: "M8 5l11 7-11 7z",
  close: "M6 6l12 12M18 6L6 18",
};

/** Popisek pod fotkou podle volby; prázdný = nic. */
export function captionText(shown: Shown | undefined, kind: PhotoCaption, lang: string, extra: { exif?: boolean; place?: string } = {}): string {
  if (!shown || kind === "none") return "";
  const { title, folder } = shown.item;
  const d = photoDate(shown.item, extra.exif === true);
  const date = d ? d.toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : "";
  // Podtržítka z názvu souboru se píšou jako mezery.
  const parts = kind === "name" ? [title.replace(/_+/g, " ")] : kind === "folder" ? [folder] : kind === "date" ? [date] : [folder, date];
  return [...parts, extra.place].filter(Boolean).join(" · ");
}

export class ViPhotoView extends LitElement {
  @property({ attribute: false }) player?: PhotoPlayer;
  @property({ attribute: false }) hass?: HomeAssistant;
  @property() fit: PhotoFit = "auto";
  @property() transition: PhotoTransition = "fade";
  /** Poměr stran „4:3“; „fill“ = vyplnit rodiče (celá obrazovka). */
  @property() ratio = "4:3";
  @property() clock: PhotoClock = "off";
  @property() caption: PhotoCaption = "none";
  /** Název přes obraz (záhlaví na obraze). */
  @property() heading = "";
  @property({ type: Boolean }) controls = false;
  @property({ type: Boolean, reflect: true }) full = false;
  @property({ attribute: false }) texts?: PhotoTexts;
  @property({ attribute: false }) onTap?: () => void;
  @property({ attribute: false }) onHold?: () => void;
  @property({ attribute: false }) onClose?: () => void;
  @property({ attribute: false }) info?: PhotoInfo;
  @property({ attribute: false }) pills?: PhotoPills;
  /** Přes spodek fotky leží přepínače karty: hodiny a popisek se posunou nad ně. */
  @property({ type: Boolean }) lift = false;
  /** Nálada spořiče; ptá se na ni i při každém tiknutí hodin. */
  @property({ attribute: false }) mood?: () => FrameMood;

  @state() private layers: [string, string] = ["", ""];
  @state() private active = 0;
  @state() private contain: [boolean, boolean] = [false, false];
  /** Vrstva připravená na příjezd (bez animace). */
  @state() private incoming = -1;
  /** Vrstvy, které se přibližují; po odchodu v tom pokračují, aby fotka neposkočila. */
  @state() private zoomed: [boolean, boolean] = [false, false];
  @state() private mixed: Effect = "fade";
  @state() private now = new Date();
  @state() private peek = false;

  private unsub?: () => void;
  private io?: IntersectionObserver;
  private onScreen = true;
  private clockTimer?: number;
  private peekTimer?: number;
  private start?: { x: number; y: number; at: number };
  private holdTimer?: number;
  private held = false;

  private onVisibility = () => this.visible();

  private visible(): void {
    this.player?.setVisible(this, this.isConnected && this.onScreen && document.visibilityState !== "hidden");
  }

  private attach(): void {
    this.unsub?.();
    this.unsub = this.player?.subscribe(() => {
      this.take();
      this.requestUpdate();
    });
    this.take();
    this.visible();
  }

  /** Nová fotka do skryté vrstvy; přepne se až po načtení. */
  private take(): void {
    const url = this.player?.shown?.url;
    if (!url) {
      if (this.player && !this.player.shown && this.layers.some(Boolean)) this.layers = ["", ""];
      return;
    }
    if (this.layers[this.active] === url) return;
    const to = this.layers[this.active] ? 1 - this.active : this.active;
    const next: [string, string] = [...this.layers];
    next[to] = url;
    this.layers = next;
    if (to === this.active) return;
    // Obrázek ve skryté vrstvě už mohl být (stejná adresa) – událost load by nepřišla.
    void this.updateComplete.then(() => {
      const img = this.renderRoot.querySelectorAll<HTMLImageElement>("img.pic")[to];
      if (img?.complete && img.naturalWidth) this.loaded(to, img);
    });
  }

  private loaded(i: number, img: HTMLImageElement): void {
    const box = this.renderRoot.querySelector<HTMLElement>(".stage");
    const bw = box?.clientWidth ?? 0;
    const bh = box?.clientHeight ?? 0;
    let contain = this.fit === "contain";
    // Auto: oříznout jen mírně; fotka na výšku v rámu na šířku se ukáže celá s rozmazanými okraji.
    if (this.fit === "auto" && bw && bh && img.naturalWidth && img.naturalHeight) {
      const r = img.naturalWidth / img.naturalHeight / (bw / bh);
      contain = r > 1.34 || r < 0.75;
    }
    const c: [boolean, boolean] = [...this.contain];
    c[i] = contain;
    this.contain = c;
    if (this.layers[i] !== this.player?.shown?.url) return;
    if (i === this.active) this.setZoom(i, this.effect === "zoom");
    else void this.show(i);
  }

  private get effect(): Effect {
    return this.transition === "mix" ? this.mixed : this.transition;
  }

  private setZoom(i: number, on: boolean): void {
    if (this.zoomed[i] === on) return;
    const z: [boolean, boolean] = [...this.zoomed];
    z[i] = on;
    this.zoomed = z;
  }

  /** Dva kroky: nejdřív vrstvu bez animace postavit na start, potom ji přepnout. */
  private async show(i: number): Promise<void> {
    if (this.transition === "mix") this.mixed = mixEffect(this.mixed);
    this.incoming = i;
    this.setZoom(i, false);
    await this.updateComplete;
    void this.renderRoot.querySelector<HTMLElement>(".layer.next")?.offsetWidth;
    if (this.incoming !== i || this.layers[i] !== this.player?.shown?.url) return;
    this.incoming = -1;
    this.setZoom(i, this.effect === "zoom");
    this.active = i;
  }

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener("visibilitychange", this.onVisibility);
    if (typeof IntersectionObserver !== "undefined") {
      this.io = new IntersectionObserver((e) => {
        this.onScreen = e.some((x) => x.isIntersecting);
        this.visible();
      });
      this.io.observe(this);
    }
    this.clockTimer = window.setInterval(() => {
      if (this.clock !== "off" || this.mood) this.now = new Date();
    }, 5000);
    if (this.hasUpdated) this.attach();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.io?.disconnect();
    this.unsub?.();
    this.unsub = undefined;
    this.player?.setVisible(this, false);
    window.clearInterval(this.clockTimer);
    window.clearTimeout(this.peekTimer);
    window.clearTimeout(this.holdTimer);
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("player")) {
      (changed.get("player") as PhotoPlayer | undefined)?.setVisible(this, false);
      this.attach();
    }
    this.toggleAttribute("data-low", document.documentElement.getAttribute("data-vi-perf") === "low");
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has("fit") && changed.get("fit") !== undefined)
      this.renderRoot.querySelectorAll<HTMLImageElement>("img.pic").forEach((img, i) => img.complete && img.naturalWidth && this.loaded(i, img));
  }

  /** Ukázat ovládání na chvíli (celá obrazovka). */
  showControls(): void {
    this.peek = true;
    window.clearTimeout(this.peekTimer);
    this.peekTimer = window.setTimeout(() => (this.peek = false), CONTROLS_MS);
  }

  private down(e: PointerEvent): void {
    this.start = { x: e.clientX, y: e.clientY, at: Date.now() };
    this.held = false;
    window.clearTimeout(this.holdTimer);
    if (fromSystemEdge(e)) return;
    this.holdTimer = window.setTimeout(() => {
      if (!this.start || !this.onHold) return;
      this.held = true;
      this.onHold();
    }, HOLD_MS);
  }

  private move(e: PointerEvent): void {
    if (this.start && Math.hypot(e.clientX - this.start.x, e.clientY - this.start.y) > 10) window.clearTimeout(this.holdTimer);
  }

  private up(e: PointerEvent): void {
    const s = this.start;
    this.start = undefined;
    window.clearTimeout(this.holdTimer);
    if (!s || this.held) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) void (dx < 0 ? this.player?.next() : this.player?.prev());
    else if (Math.hypot(dx, dy) <= 10) this.onTap?.();
  }

  private cancel(): void {
    this.start = undefined;
    window.clearTimeout(this.holdTimer);
  }

  private key(e: KeyboardEvent): void {
    if (e.key === "Enter" || e.key === " ") this.onTap?.();
    else if (e.key === "ArrowRight") void this.player?.next();
    else if (e.key === "ArrowLeft") void this.player?.prev();
    else return;
    e.preventDefault();
  }

  private button(kind: keyof typeof ICONS, label: string, run: () => void): TemplateResult {
    const stop = (e: Event) => e.stopPropagation();
    return html`<button type="button" class="ovb b-${kind}" aria-label=${label} title=${label} @pointerdown=${stop} @pointerup=${stop} @keydown=${stop} @click=${(e: Event) => {
      stop(e);
      run();
      if (this.full && kind !== "close") this.showControls();
    }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[kind]}></path></svg>
    </button>`;
  }

  private renderPills(pills: PhotoPills): TemplateResult {
    const stop = (e: Event) => e.stopPropagation();
    return html`<div class="pills" part="photo-presets">
      ${pills.items.map(
        (x, i) => html`<button
          type="button"
          class="pill ${x.on ? "on" : ""}"
          aria-pressed=${x.on ? "true" : "false"}
          @pointerdown=${stop}
          @pointerup=${stop}
          @keydown=${stop}
          @click=${(e: Event) => {
            stop(e);
            pills.select(i);
          }}
        >
          ${x.icon ? html`<vi-icon .icon=${x.icon} classic still></vi-icon>` : nothing}<span>${x.name}</span>
        </button>`,
      )}
    </div>`;
  }

  render() {
    const p = this.player;
    const t = this.texts;
    const ratio = /^(\d+)\s*:\s*(\d+)$/.exec(this.ratio);
    const style = this.full ? "" : `aspect-ratio: ${ratio ? `${ratio[1]} / ${ratio[2]}` : "4 / 3"}`;
    const message = !p || p.status === "loading" || p.status === "idle" ? t?.loading : p.status === "empty" ? t?.empty : p.status === "failed" ? t?.failed : "";
    const lang = this.hass?.locale?.language ?? this.hass?.language ?? "en";
    const shot = p?.shown;
    const place = p?.showPlace ? zoneName(this.hass, shot?.item.lat, shot?.item.lon) : "";
    const cap = captionText(shot, this.caption, lang, { exif: p?.exifDate, place });
    const years = p?.memories && shot ? memoryYears(photoDate(shot.item, p.exifDate)) : undefined;
    const ago = years !== undefined ? t?.ago?.(years) : "";
    const mood = this.mood?.() ?? "";
    // Přes spodek leží přepínače karty: plocha pro ťuknutí končí nad nimi (jako u Kamery).
    const lifted = this.lift && !this.full;
    const label = cap || p?.shown?.item.title || t?.photo || "";
    const time = this.now.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
    const info = this.info && (this.info.weather || this.info.values.length) ? this.info : undefined;
    const many = (p?.items.length ?? 0) > 1;
    const buttons = (this.controls && !this.full) || (this.full && this.peek);
    return html`<div
      class="stage t-${this.effect} ${mood ? `mood-${mood}` : ""}"
      part="photo"
      style=${style}
      role=${lifted ? nothing : "button"}
      tabindex=${lifted ? nothing : "0"}
      aria-label=${lifted ? nothing : label}
      @pointerdown=${this.down}
      @pointermove=${this.move}
      @pointerup=${this.up}
      @pointercancel=${this.cancel}
      @contextmenu=${(e: Event) => e.preventDefault()}
      @keydown=${this.key}
    >
      ${this.layers.map(
        (url, i) => html`<div class="layer ${i === this.active && url ? "on" : ""} ${i === this.incoming ? "next" : ""} ${this.zoomed[i] ? "zoomed" : ""} ${this.contain[i] ? "contain" : ""}" aria-hidden="true">
          ${url && this.contain[i] ? html`<div class="back" style=${`background-image: url("${url.replace(/"/g, "%22")}")`}></div>` : nothing}
          <img class="pic" alt="" draggable="false" src=${url || nothing} style=${`animation-duration: ${(p?.seconds ?? 20) + 2}s`} @load=${(e: Event) => this.loaded(i, e.target as HTMLImageElement)} />
        </div>`,
      )}
      ${lifted ? html`<div class="hit ${buttons ? "up" : ""}" role="button" tabindex="0" aria-label=${label}></div>` : nothing}
      ${message ? html`<span class="msg">${message}</span>` : nothing}
      ${this.heading || ago
        ? html`<span class="tags">
            ${this.heading ? html`<span class="heading ovcap" part="photo-title">${this.heading}</span>` : nothing}
            ${ago ? html`<span class="ago ovcap" part="photo-memory">✨ ${ago}</span>` : nothing}
          </span>`
        : nothing}
      ${p?.paused ? html`<span class="state ovcap">${t?.paused}</span>` : nothing}
      <div class="dock ${lifted ? "lift" : ""}">
        <div class="foot">
          ${this.clock !== "off"
            ? html`<span class="clock ovcap" part="photo-clock">
                <b>${time}</b>
                ${this.clock === "datetime" ? html`<small>${this.now.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}</small>` : nothing}
              </span>`
            : html`<span></span>`}
          <span class="side">
            ${info
              ? html`<span class="info ovcap" part="photo-info">
                  ${info.weather ? html`<b><vi-icon .icon=${info.weather.icon} still></vi-icon>${info.weather.text}</b>` : nothing}
                  ${info.values.map((v) => html`<small>${v.name} ${v.text}</small>`)}
                </span>`
              : nothing}
            ${cap ? html`<span class="cap ovcap" part="photo-caption">${cap.split(" · ").map((x) => html`<span>${x}</span>`)}</span>` : nothing}
          </span>
        </div>
        ${this.full && this.pills?.items.length ? this.renderPills(this.pills) : nothing}
        ${buttons
          ? html`<div class="bar">
              ${many ? this.button("prev", t?.prev ?? "", () => void p?.prev()) : nothing}
              ${many ? this.button(p?.paused ? "play" : "pause", (p?.paused ? t?.play : t?.pause) ?? "", () => p?.setPaused(!p.paused)) : nothing}
              ${many ? this.button("next", t?.next ?? "", () => void p?.next()) : nothing}
            </div>`
          : nothing}
      </div>
      ${mood === "clock" || mood === "blank" ? html`<div class="night">${mood === "clock" ? html`<b>${time}</b>` : nothing}</div>` : nothing}
      ${this.full && this.peek ? html`<div class="top">${this.button("close", t?.close ?? "", () => this.onClose?.())}</div>` : nothing}
    </div>`;
  }

  static styles = [
    overlayStyles,
    css`
      :host {
        display: block;
        width: 100%;
        color: ${tv("color-text")};
        font-family: ${tv("font-body")};
      }
      :host([full]) {
        position: fixed;
        inset: 0;
        z-index: 1000;
        background: ${tv("color-surface-base")};
      }
      .stage {
        position: relative;
        width: 100%;
        container-type: inline-size;
        overflow: hidden;
        border-radius: ${tv("radius-panel")};
        background: ${tv("color-panel")};
        cursor: pointer;
        outline: none;
        user-select: none;
        touch-action: pan-y;
        isolation: isolate;
        -webkit-tap-highlight-color: transparent;
        -webkit-touch-callout: none;
      }
      :host([full]) .stage {
        height: 100%;
        border-radius: 0;
        background: transparent;
        touch-action: none;
      }
      .stage:focus-visible {
        box-shadow: 0 0 0 2px ${tv("color-highlight")};
      }
      :host([full]) .stage:focus-visible {
        box-shadow: none;
      }
      .layer {
        position: absolute;
        inset: 0;
        overflow: hidden;
        opacity: 0;
      }
      .layer.on {
        opacity: 1;
      }
      .pic {
        position: relative;
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .pic:not([src]) {
        visibility: hidden;
      }
      .contain .pic {
        object-fit: contain;
      }
      .back {
        position: absolute;
        inset: -8%;
        background-size: cover;
        background-position: center;
        filter: blur(var(--vi-photo-blur, 24px)) brightness(0.6);
      }
      :host([data-low]) .back {
        display: none;
      }
      .t-fade .layer,
      .t-zoom .layer {
        transition: opacity 1s ease;
      }
      /* Posun: stará odjede doleva, nová přijede zprava. */
      .t-slide .layer {
        transform: translateX(-100%);
        opacity: 1;
        transition: transform 0.7s ease;
      }
      .t-slide .layer.on {
        transform: none;
      }
      .t-slide .layer.next {
        transform: translateX(100%);
      }
      .stage .layer.next {
        transition: none;
      }
      @keyframes vi-photo-zoom {
        from {
          transform: scale(1);
        }
        to {
          transform: scale(1.09);
        }
      }
      .layer.zoomed .pic {
        animation-name: vi-photo-zoom;
        animation-timing-function: linear;
        animation-fill-mode: forwards;
      }
      :host([data-low]) .layer {
        transition: none;
      }
      :host([data-low]) .pic {
        animation: none !important;
      }
      @media (prefers-reduced-motion: reduce) {
        .layer {
          transition: none !important;
          transform: none !important;
        }
        .layer:not(.on) {
          opacity: 0 !important;
        }
        .pic {
          animation: none !important;
        }
      }
      .msg {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        padding: ${tv("space-panel")};
        text-align: center;
        color: ${tv("color-text-muted")};
        font-size: ${tv("font-size-body")};
      }
      .tags,
      .state {
        position: absolute;
        top: ${tv("space-gap-small")};
        max-width: calc(100% - 2 * ${tv("space-gap-small")});
      }
      .tags {
        left: ${tv("space-gap-small")};
        display: grid;
        justify-items: start;
        gap: 4px;
      }
      .tags .ovcap {
        max-width: 100%;
      }
      .state {
        right: ${tv("space-gap-small")};
      }
      .hit {
        position: absolute;
        inset: 0 0 calc(${tv("size-touch")} + 3 * ${tv("space-gap-small")}) 0;
        border-radius: ${tv("radius-panel")};
        outline: none;
      }
      /* I nad tlačítky předchozí / další. */
      .hit.up {
        bottom: calc(2 * ${tv("size-touch")} + 4 * ${tv("space-gap-small")});
      }
      .hit:focus-visible {
        box-shadow: 0 0 0 2px ${tv("color-highlight")};
      }
      .dock {
        position: absolute;
        left: ${tv("space-gap-small")};
        right: ${tv("space-gap-small")};
        bottom: ${tv("space-gap-small")};
        display: flex;
        flex-direction: column;
        gap: ${tv("space-gap-small")};
        pointer-events: none;
      }
      /* Mezera nad přepínači na kartě (koment 593): jejich řada má okraj nahoře i dole. */
      .dock.lift {
        bottom: calc(${tv("size-touch")} + 3 * ${tv("space-gap-small")});
      }
      .foot {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: ${tv("space-gap-small")};
      }
      .clock {
        display: grid;
        flex: 0 0 auto;
        max-width: 70%;
      }
      .clock b {
        font-size: clamp(20px, 9cqw, 72px);
        line-height: 1.1;
        font-weight: 700;
      }
      .clock small {
        font-size: clamp(11px, 3cqw, 24px);
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .side {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
        min-width: 0;
        margin-left: auto;
      }
      .side .ovcap {
        max-width: 100%;
      }
      .cap span + span::before {
        content: " · ";
      }
      /* Úzký rámeček (telefon): části popisku pod sebou, ať se vejdou vedle hodin (komenty 595, 597). */
      @container (max-width: 480px) {
        .cap {
          text-align: right;
        }
        .cap span {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cap span + span::before {
          content: none;
        }
      }
      .info {
        display: grid;
        justify-items: end;
        text-align: right;
      }
      .info b {
        display: flex;
        align-items: center;
        gap: 0.2em;
        font-size: clamp(18px, 7cqw, 56px);
        line-height: 1.1;
        --vi-icon-size: 1em;
      }
      .info small {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: clamp(11px, 3cqw, 24px);
      }
      :host([full]) .cap,
      :host([full]) .tags .ovcap {
        font-size: ${tv("font-size-body")};
      }
      .bar,
      .pills {
        display: flex;
        justify-content: center;
        gap: ${tv("space-gap")};
      }
      .bar button,
      .pills button {
        pointer-events: auto;
      }
      .pills {
        flex-wrap: wrap;
        gap: ${tv("space-gap-small")};
      }
      .pill {
        display: inline-flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        min-height: ${tv("size-touch")};
        padding: 0 ${tv("space-row")};
        border: 0;
        border-radius: ${tv("radius-row")};
        background: color-mix(in srgb, ${tv("color-surface-base")} 62%, transparent);
        color: ${tv("color-text")};
        font: inherit;
        font-size: ${tv("font-size-body")};
        font-weight: ${tv("font-weight-label")};
        cursor: pointer;
      }
      .pill.on {
        background: var(--vi-color-selected, ${tv("color-light")});
        color: var(--vi-color-on-selected, ${tv("color-on-light")});
      }
      /* Obyčejná ikona v barvě textu: čitelná na bílém i na tmavém. */
      .pill vi-icon {
        --vi-icon-size: ${tv("size-button-icon")};
      }
      .top {
        position: absolute;
        top: ${tv("space-gap-small")};
        right: ${tv("space-gap-small")};
      }
      /* Přes celou obrazovku: fotka do krajů, prvky mimo lišty telefonu (koment O366). */
      :host([full]) .top,
      :host([full]) .tags,
      :host([full]) .state {
        margin-top: ${safeArea("top")};
      }
      :host([full]) .top,
      :host([full]) .state {
        margin-right: ${safeArea("right")};
      }
      :host([full]) .tags {
        margin-left: ${safeArea("left")};
      }
      :host([full]) .dock {
        margin: 0 ${safeArea("right")} ${safeArea("bottom")} ${safeArea("left")};
      }
      /* Noc: ztmavená fotka, jen hodiny, nebo černá obrazovka. */
      .mood-dim {
        filter: brightness(var(--vi-photo-night-brightness, 0.3));
      }
      .night {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        background: var(--vi-photo-night-color, #000);
      }
      .night b {
        font-size: clamp(32px, 18cqw, 200px);
        font-weight: 700;
        opacity: 0.4;
      }
      .ovb svg {
        width: 24px;
        height: 24px;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
    `,
  ];
}

// ---------- Rámeček přes celou obrazovku ----------

let frame: ViPhotoView | undefined;
let frameCleanup: (() => void) | undefined;

export function photoFrameOpen(): boolean {
  return !!frame;
}

export function closePhotoFrame(): void {
  frameCleanup?.();
  frameCleanup = undefined;
  frame?.remove();
  frame = undefined;
}

/**
 * Fotky přes celou obrazovku. Zavře ťuknutí (koment 596); tažení listuje, podržení ukáže ovládání
 * (po otevření se na chvíli ukáže samo). Spořič (`saver`) zavře jakýkoli dotyk.
 * Zavře i Esc, tlačítko zpět a přechod na jinou stránku.
 */
export function openPhotoFrame(o: {
  player: PhotoPlayer;
  hass?: HomeAssistant;
  fit?: PhotoFit;
  transition?: PhotoTransition;
  clock?: PhotoClock;
  caption?: PhotoCaption;
  texts: PhotoTexts;
  saver?: boolean;
  info?: PhotoInfo;
  pills?: PhotoPills;
  mood?: () => FrameMood;
}): ViPhotoView | undefined {
  if (frame || !customElements.get(PHOTO_VIEW)) return frame;
  const v = document.createElement(PHOTO_VIEW) as ViPhotoView;
  v.player = o.player;
  v.hass = o.hass;
  v.fit = o.fit ?? "auto";
  v.transition = o.transition ?? "fade";
  v.clock = o.clock ?? "off";
  v.caption = o.caption ?? "none";
  v.texts = o.texts;
  v.info = o.info;
  v.pills = o.pills;
  v.mood = o.mood;
  v.ratio = "fill";
  v.full = true;
  v.onClose = closePhotoFrame;
  // Zavření až po doznění dotyku, ať se klepnutí nepropadne na to, co je pod rámečkem.
  v.onTap = () => void window.setTimeout(closePhotoFrame, 50);
  if (!o.saver) v.onHold = () => v.showControls();
  const key = (e: KeyboardEvent) => (e.key === "Escape" || o.saver) && closePhotoFrame();
  const nav = () => closePhotoFrame();
  window.addEventListener("keydown", key);
  window.addEventListener("popstate", nav);
  window.addEventListener("location-changed", nav);
  // Displej nezhasne, dokud rámeček běží (jen kde to prohlížeč umí, tedy přes https).
  let lock: { release(): Promise<void> } | undefined;
  const wake = (navigator as { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock;
  wake?.request("screen").then(
    (l) => (frame === v ? (lock = l) : void l.release()),
    () => undefined,
  );
  frameCleanup = () => {
    window.removeEventListener("keydown", key);
    window.removeEventListener("popstate", nav);
    window.removeEventListener("location-changed", nav);
    void lock?.release();
  };
  frame = v;
  document.body.appendChild(v);
  if (!o.saver) v.showControls();
  return v;
}
