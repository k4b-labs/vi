// Obraz kamery (vi-camera-view, 7. 12. 2026, karta Kamera; průzkum docs/vyzkum/kamera.md). Nový díl: žádná
// hotová karta obraz kamery neumí. Snímek se obnovuje po `refresh` s, jen když je obraz vidět a stránka je
// otevřená (tablet, baterie); nový snímek se načte na pozadí a vymění bez probliknutí. Živě: proud HLS, když
// ho kamera (supported_features & 2) i prohlížeč umí, jinak MJPEG přes HA (camera_proxy_stream); zastaví se,
// když obraz zmizí z obrazovky. Chyba = tmavá plocha s ikonou, nikdy výjimka.
import { LitElement, css, html, nothing, svg, type PropertyValues } from "lit";
import { property, state } from "lit/decorators.js";
import type { HassEntity, HomeAssistant } from "../core/types";
import { tv } from "../tokens/tokens";

export const CAMERA_VIEW = "vi-camera-view";
/** Kamera umí proud (CameraEntityFeature.STREAM). */
const FEAT_STREAM = 2;

export type CameraStream = "auto" | "hls" | "mjpeg";

/** Kamery, u kterých HLS nešel: dál rovnou MJPEG (HA jinak každý pokus zapíše do logu jako chybu). */
const noHls = new Set<string>();
/** Pořadí posledního úspěšného požadavku HLS entity (v kterémkoli přehrávači). */
const hlsOk = new Map<string, number>();
let hlsRequest = 0;

/** Adresa snímku: entity_picture (s platným tokenem), jinak camera_proxy s access_token; `tick` obejde mezipaměť. */
export function snapshotUrl(st: HassEntity | undefined, tick = 0): string {
  if (!st) return "";
  const pic = typeof st.attributes?.entity_picture === "string" ? st.attributes.entity_picture : "";
  const token = typeof st.attributes?.access_token === "string" ? st.attributes.access_token : "";
  const base = pic || (token ? `/api/camera_proxy/${st.entity_id}?token=${encodeURIComponent(token)}` : "");
  if (!base) return "";
  return tick ? `${base}${base.includes("?") ? "&" : "?"}_vi=${tick}` : base;
}

/** Adresa proudu MJPEG přes HA (umí ho každá kamera, HA ho případně skládá ze snímků). */
export function mjpegUrl(st: HassEntity | undefined): string {
  const token = typeof st?.attributes?.access_token === "string" ? st.attributes.access_token : "";
  return st && token ? `/api/camera_proxy_stream/${st.entity_id}?token=${encodeURIComponent(token)}` : "";
}

/** Proud HLS: kamera ho umí a prohlížeč ho přehraje sám (Chrome na Androidu, Safari); jinak MJPEG. */
export function canHls(st: HassEntity | undefined, pref: CameraStream = "auto", play: (t: string) => string = defaultCanPlay): boolean {
  if (pref === "mjpeg" || !st) return false;
  const feat = Number(st.attributes?.supported_features ?? 0);
  if (!(feat & FEAT_STREAM)) return false;
  try {
    return play("application/vnd.apple.mpegurl") !== "";
  } catch {
    return false;
  }
}

function defaultCanPlay(type: string): string {
  return typeof document === "undefined" ? "" : document.createElement("video").canPlayType(type);
}

/** Poměr stran pro CSS: „16:9“ → „16 / 9“; auto = podle kamery (frontend_stream_type nezná rozměr → 16 / 9 do načtení). */
export function cameraRatio(r: string | undefined): string {
  const m = /^(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)$/.exec(String(r ?? "16:9").trim());
  return m && Number(m[1]) > 0 && Number(m[2]) > 0 ? `${m[1]} / ${m[2]}` : "16 / 9";
}

export class ViCameraView extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property() entity = "";
  /** Živý obraz (jinak obnovovaný snímek). */
  @property({ type: Boolean }) live = false;
  /** Obnovení snímku v sekundách (výchozí 10, nejméně 2). */
  @property({ type: Number }) refresh = 10;
  @property() stream: CameraStream = "auto";
  @property() fit: "cover" | "contain" = "cover";
  /** Poměr stran „16:9“, „4:3“, „1:1“, nebo „auto“ (podle obrazu kamery). */
  @property() ratio = "16:9";
  /** Popisky (Živě, nedostupná), aby díl nemusel znát překlady. */
  @property({ attribute: false }) texts: { live: string; off: string; failed: string; at: (time: string) => string } = { live: "Live", off: "Unavailable", failed: "No image", at: (t) => t };
  /** Štítek vlevo nahoře (● Živě / čas snímku). */
  @property({ type: Boolean }) badge = true;
  /** Tlačítko zvuku u proudu HLS (návrh 39, bod 9; okno s živým obrazem). MJPEG zvuk nemá. */
  @property({ type: Boolean }) sound = false;
  @property({ attribute: false }) soundTexts: { on: string; off: string } = { on: "Sound on", off: "Mute" };
  @state() private muted = true;

  @state() private src = "";
  @state() private hls = "";
  @state() private failed = false;
  @state() private shotAt = 0;
  @state() private natural = "";
  private visible = false;
  private timer?: number;
  private io?: IntersectionObserver;
  private mjpeg = "";
  private loading = false;
  private loadingEntity = "";
  private shotSeq = 0;
  private liveSeq = 0;
  /** Nenačtené snímky za sebou: po dvou se ukáže „Obraz se nenačetl“ (vypnutá kamera), zkouší se dál. */
  private misses = 0;
  private onVis = () => this.sync();

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener("visibilitychange", this.onVis);
    if (typeof IntersectionObserver === "function") {
      this.io = new IntersectionObserver((e) => {
        this.visible = e.some((x) => x.isIntersecting);
        this.sync();
      });
      this.io.observe(this);
    } else this.visible = true;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("visibilitychange", this.onVis);
    this.io?.disconnect();
    this.io = undefined;
    this.visible = false;
    this.stop();
  }

  private get st(): HassEntity | undefined {
    return this.entity ? this.hass?.states?.[this.entity] : undefined;
  }

  private get usable(): boolean {
    const s = this.st?.state;
    return !!s && s !== "unavailable" && s !== "unknown";
  }

  /** Obraz běží jen viditelný na otevřené stránce. */
  private get active(): boolean {
    return this.visible && document.visibilityState !== "hidden" && this.usable;
  }

  protected updated(changed: PropertyValues): void {
    if (changed.has("entity") || changed.has("live") || changed.has("stream") || changed.has("refresh")) {
      this.stop();
      this.failed = false;
      this.src = "";
    }
    // První snímek hned z entity_picture (i když proud ještě startuje), ať karta není prázdná.
    if (!this.src && !this.live && this.usable) this.src = snapshotUrl(this.st);
    this.sync();
  }

  /** Spustí nebo zastaví obraz podle viditelnosti a nastavení. */
  private sync(): void {
    if (!this.active) {
      this.stop();
      return;
    }
    if (this.live) {
      if (!this.mjpeg && !this.hls) void this.startLive();
      // Proud po hodinách zamrzá (průzkum): MJPEG se každých 10 minut tiše obnoví; nenačtený obraz
      // (vypnutá kamera) se zkusí znovu po 30 s.
      if (this.timer === undefined) {
        let ticks = 0;
        this.timer = window.setInterval(() => {
          if (!this.active) return;
          ticks++;
          if (this.failed || (this.mjpeg && ticks % 20 === 0)) {
            this.failed = false;
            this.mjpeg = mjpegUrl(this.st);
            this.src = this.mjpeg ? `${this.mjpeg}&_vi=${Date.now()}` : "";
            this.failed = !this.src;
          }
        }, 30_000);
      }
      return;
    }
    if (this.timer === undefined) {
      const sec = Math.max(2, Number(this.refresh) || 10);
      this.timer = window.setInterval(() => this.nextShot(), sec * 1000);
      // Po návratu na stránku hned čerstvý snímek.
      if (this.shotAt && Date.now() - this.shotAt > sec * 1000) this.nextShot();
      else if (!this.shotAt) this.nextShot();
    }
  }

  private stop(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
    // Rozběhnutý snímek už neplatí (přepnutí na živý obraz, skrytí) a příští kamera nemá na co čekat.
    this.shotSeq++;
    this.loading = false;
    // MJPEG drží spojení: bez obrazu se zavře (src pryč).
    if (this.mjpeg || this.hls) {
      this.mjpeg = "";
      this.hls = "";
      this.src = "";
    }
  }

  /** Nový snímek se načte na pozadí a vymění, až je celý (žádné probliknutí). */
  private nextShot(): void {
    if ((this.loading && this.loadingEntity === this.entity) || !this.active) return;
    const url = snapshotUrl(this.st, Date.now());
    if (!url) return;
    this.loading = true;
    const entity = this.entity;
    this.loadingEntity = entity;
    const seq = ++this.shotSeq;   // jen odpověď posledního dotazu smí cokoli změnit (i při A → B → A)
    const img = new Image();
    img.onload = () => {
      if (seq !== this.shotSeq) return;
      this.loading = false;
      if (this.entity !== entity) return;   // mezitím jiná kamera: starý snímek se nezobrazí
      this.src = url;
      this.shotAt = Date.now();
      this.failed = false;
      this.misses = 0;
    };
    img.onerror = () => {
      if (seq !== this.shotSeq) return;
      this.loading = false;
      if (this.entity !== entity) return;
      this.misses++;
      if (!this.src || this.misses >= 2) this.failed = true;
    };
    img.src = url;
  }

  /** Kamera a druh proudu, pro které se právě čeká na adresu proudu (jeden dotaz naráz). */
  private starting = "";

  private liveKey(): string {
    return `${this.entity}|${this.stream}`;
  }

  private async startLive(): Promise<void> {
    const key = this.liveKey();
    if (this.starting === key) return;
    this.starting = key;
    const seq = ++this.liveSeq;
    try {
      await this.openLive(this.entity, key, seq);
    } finally {
      // Uvolnit jen vlastní dotaz: novější dotaz téže kamery (A → B → A) si klíč drží.
      if (this.starting === key && this.liveSeq === seq) this.starting = "";
    }
  }

  private async openLive(entity: string, key: string, seq: number): Promise<void> {
    const st = this.st;
    if (canHls(st, this.stream) && this.hass?.callWS && !noHls.has(this.entity)) {
      const request = ++hlsRequest;
      try {
        const r = await this.hass.callWS<{ url?: string }>({ type: "camera/stream", entity_id: entity });
        if (r?.url) hlsOk.set(entity, Math.max(hlsOk.get(entity) ?? 0, request));
        // Mezitím se přepnulo na jinou kameru nebo druh proudu: odpověď už neplatí.
        if (this.liveKey() !== key || this.liveSeq !== seq) return;
        if (r?.url && this.active && this.live) {
          this.hls = r.url;
          return;
        }
      } catch {
        // Proud HLS nejde: MJPEG (a příště rovnou).
        if (this.liveSeq === seq && (hlsOk.get(entity) ?? 0) <= request) noHls.add(entity);   // chyba staršího požadavku (i z jiného přehrávače) nevypne HLS po novějším úspěchu
      }
    }
    if (this.liveKey() !== key || this.liveSeq !== seq || !this.active || !this.live) return;
    this.mjpeg = mjpegUrl(this.st);
    this.src = this.mjpeg;
    this.failed = !this.src;
  }

  private onVideoError(): void {
    // HLS se nepřehrál: zkusit MJPEG (a příště rovnou).
    noHls.add(this.entity);
    this.hls = "";
    this.mjpeg = mjpegUrl(this.st);
    this.src = this.mjpeg;
    this.failed = !this.src;
  }

  private onImgError(): void {
    if (this.live) this.failed = true;
    else if (!this.shotAt) this.failed = true;
  }

  private onImgLoad(e: Event): void {
    const img = e.target as HTMLImageElement;
    if (!this.shotAt && !this.live) this.shotAt = Date.now();
    if (this.ratio === "auto" && img.naturalWidth && img.naturalHeight) this.natural = `${img.naturalWidth} / ${img.naturalHeight}`;
    this.failed = false;
  }

  private onVideoMeta(e: Event): void {
    const v = e.target as HTMLVideoElement;
    if (this.ratio === "auto" && v.videoWidth && v.videoHeight) this.natural = `${v.videoWidth} / ${v.videoHeight}`;
  }

  private time(): string {
    if (!this.shotAt) return "";
    try {
      return new Date(this.shotAt).toLocaleTimeString(this.hass?.locale?.language ?? this.hass?.language, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch {
      return "";
    }
  }

  render() {
    const ratio = this.ratio === "auto" ? this.natural || "16 / 9" : cameraRatio(this.ratio);
    // Živý obraz, než proud naběhne (nebo mimo obrazovku): poslední snímek místo prázdné plochy.
    const src = this.src || (this.live && this.usable && !this.failed ? snapshotUrl(this.st) : "");
    const off = !this.usable || this.failed || (!src && !this.hls);
    // Obraz nejde: karta podle toho skryje PTZ (data-off na prvku).
    this.toggleAttribute("data-off", off && !this.hls);
    const label = this.live ? this.texts.live : this.time() ? this.texts.at(this.time()) : "";
    return html`<div class="cv ${this.fit}" style="aspect-ratio:${ratio}" part="camera">
      ${this.hls && this.usable
        ? html`<video src=${this.hls} autoplay .muted=${this.muted} playsinline @error=${this.onVideoError} @loadedmetadata=${this.onVideoMeta}></video>`
        : src && this.usable && !this.failed
          ? html`<img src=${src} alt="" @error=${this.onImgError} @load=${this.onImgLoad} />`
          : nothing}
      ${off && !this.hls
        ? html`<div class="none" role="img" aria-label=${!this.usable ? this.texts.off : this.failed ? this.texts.failed : ""}>
            <vi-icon icon="mdi:cctv-off" still></vi-icon>${!this.usable ? html`<span>${this.texts.off}</span>` : this.failed ? html`<span>${this.texts.failed}</span>` : nothing}
          </div>`
        : nothing}
      ${this.badge && label && !off ? html`<span class="badge ${this.live ? "live" : ""}" part="camera-badge">${label}</span>` : nothing}
      ${this.sound && this.hls && this.usable
        ? html`<button
            type="button"
            class="snd"
            part="camera-sound"
            aria-pressed=${this.muted ? "false" : "true"}
            aria-label=${this.muted ? this.soundTexts.on : this.soundTexts.off}
            title=${this.muted ? this.soundTexts.on : this.soundTexts.off}
            @click=${(e: Event) => (e.stopPropagation(), (this.muted = !this.muted))}
            @pointerdown=${(e: Event) => e.stopPropagation()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"></path>${this.muted ? svg`<path d="M16 9l5 6M21 9l-5 6"></path>` : svg`<path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12"></path>`}</svg>
          </button>`
        : nothing}
      <slot></slot>
    </div>`;
  }

  static styles = css`
    :host {
      display: block;
      min-width: 0;
    }
    .cv {
      position: relative;
      width: 100%;
      overflow: hidden;
      border-radius: ${tv("radius-panel")};
      background: ${tv("color-panel")};
    }
    img,
    video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .contain img,
    .contain video {
      object-fit: contain;
    }
    .none {
      position: absolute;
      inset: 0;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: ${tv("space-gap-small")};
      color: ${tv("color-text-muted")};
      font-size: ${tv("font-size-small")};
      --vi-icon-size: 32px;
    }
    /* Štítek vlevo nahoře: nevýrazné sklo, ať nezakrývá obraz. */
    .badge {
      position: absolute;
      top: ${tv("space-gap-small")};
      left: ${tv("space-gap-small")};
      max-width: calc(100% - 2 * ${tv("space-gap-small")});
      padding: 2px ${tv("space-gap-small")};
      border-radius: ${tv("radius-tile-small")};
      background: color-mix(in srgb, ${tv("color-surface-base")} 70%, transparent);
      color: ${tv("color-text")};
      font-size: ${tv("font-size-small")};
      font-weight: ${tv("font-weight-label")};
      line-height: 1.4;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      pointer-events: none;
    }
    /* Zvuk (vpravo nahoře): stejné sklo jako šipky PTZ, dotyková plocha 44 px. */
    .snd {
      position: absolute;
      top: ${tv("space-gap-small")};
      right: ${tv("space-gap-small")};
      display: grid;
      place-items: center;
      width: ${tv("size-touch")};
      height: ${tv("size-touch")};
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: color-mix(in srgb, ${tv("color-surface-base")} 62%, transparent);
      color: ${tv("color-text")};
      cursor: pointer;
    }
    .snd svg {
      width: 22px;
      height: 22px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .badge.live::before {
      content: "";
      display: inline-block;
      width: 0.55em;
      height: 0.55em;
      margin-inline-end: 0.35em;
      border-radius: 50%;
      background: ${tv("status-crit")};
      vertical-align: 0.05em;
    }
    @media (prefers-reduced-motion: no-preference) {
      .badge.live::before {
        animation: vi-cam-blink 2s ease-in-out infinite;
      }
    }
    @keyframes vi-cam-blink {
      50% {
        opacity: 0.35;
      }
    }
  `;
}
