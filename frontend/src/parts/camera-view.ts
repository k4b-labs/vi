// Obraz kamery (vi-camera-view, 7. 12. 2026, karta Kamera; průzkum docs/vyzkum/kamera.md). Nový díl: žádná
// hotová karta obraz kamery neumí. Snímek se obnovuje po `refresh` s, jen když je obraz vidět a stránka je
// otevřená (tablet, baterie); nový snímek se načte na pozadí a vymění bez probliknutí. Živě: proud HLS, když
// ho kamera (supported_features & 2) i prohlížeč umí, jinak MJPEG přes HA (camera_proxy_stream); zastaví se,
// (Koment O83: přednost má WebRTC přes HA – plynulý obraz jako u vestavěných karet; bez něj HLS / MJPEG.)
// když obraz zmizí z obrazovky. Chyba = tmavá plocha s ikonou, nikdy výjimka.
import { LitElement, css, html, nothing, svg, type PropertyValues } from "lit";
import { property, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import type { HassEntity, HomeAssistant } from "../core/types";
import { tv } from "../tokens/tokens";

export const CAMERA_VIEW = "vi-camera-view";
/** Kamera umí proud (CameraEntityFeature.STREAM). */
const FEAT_STREAM = 2;

export type CameraStream = "auto" | "hls" | "mjpeg";

/** Kamery, u kterých WebRTC nešlo: dál HLS / MJPEG. */
const noRtc = new Set<string>();
/** Jak dlouho čekat na obraz WebRTC, než se přejde na HLS / MJPEG. */
const RTC_WAIT_MS = 10_000;

interface RtcMsg {
  type?: string;
  session_id?: string;
  answer?: string;
  candidate?: RTCIceCandidateInit;
  message?: string;
}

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
  /** Vyplní výšku rodiče (vlastní rozmístění mřížky, koment O137); poměr stran se pak neuplatní. */
  @property({ type: Boolean, reflect: true }) fill = false;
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
  /** Živý proud WebRTC (koment O83). */
  @state() private rtc?: MediaStream;
  private pc?: RTCPeerConnection;
  private rtcUnsub?: () => Promise<void>;
  private rtcTimer?: number;
  /** Video už má první obrázek; do té doby je pod ním poslední snímek (koment O181). */
  @state() private ready = false;
  private poster = "";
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
      // Táž kamera (zvětšení z mřížky): poslední snímek zůstane, než naběhne nový obraz.
      if (changed.has("entity")) this.src = this.poster = "";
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
      if (!this.mjpeg && !this.hls && !this.pc) void this.startLive();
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
    this.closeRtc();
    // MJPEG drží spojení: bez obrazu se zavře (src pryč).
    if (this.mjpeg || this.hls) {
      if (this.mjpeg) this.src = "";
      this.mjpeg = "";
      this.hls = "";
      this.ready = false;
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

  /** Ukončí spojení WebRTC (skrytí, jiná kamera, chyba). */
  private closeRtc(): void {
    if (this.rtcTimer !== undefined) window.clearTimeout(this.rtcTimer);
    this.rtcTimer = undefined;
    const unsub = this.rtcUnsub;
    this.rtcUnsub = undefined;
    if (unsub) void unsub().catch(() => undefined);
    try {
      this.pc?.close();
    } catch {
      /* už zavřené */
    }
    this.pc = undefined;
    if (this.rtc) this.ready = false;
    this.rtc = undefined;
  }

  /** WebRTC nešlo: příště rovnou HLS / MJPEG, teď hned náhradní proud. */
  private rtcFailed(entity: string, pc: RTCPeerConnection): void {
    if (this.pc !== pc) return;
    noRtc.add(entity);
    this.closeRtc();
    if (this.entity === entity && this.active && this.live) void this.startLive();
  }

  /** WebRTC jde zkusit: Auto, prohlížeč ho umí, HA má websocket a u kamery dřív nezklamal. */
  private rtcPossible(entity: string): boolean {
    return this.stream === "auto" && !noRtc.has(entity) && !!this.hass?.callWS && !!this.hass?.connection?.subscribeMessage && typeof RTCPeerConnection === "function";
  }

  /** Proud WebRTC přes HA (camera/webrtc/offer). true = spojení se navazuje (nebo už neplatí), false = zkusit jiný proud. */
  private async openRtc(entity: string, key: string, seq: number): Promise<boolean> {
    const hass = this.hass;
    const conn = hass?.connection;
    if (!this.rtcPossible(entity) || !hass?.callWS || !conn?.subscribeMessage) return false;
    const stale = () => this.liveKey() !== key || this.liveSeq !== seq || !this.active || !this.live;
    let pc: RTCPeerConnection | undefined;
    try {
      const cap = await hass.callWS<{ frontend_stream_types?: string[] }>({ type: "camera/capabilities", entity_id: entity });
      if (!cap?.frontend_stream_types?.includes("web_rtc")) return false;
      let cfg: { configuration?: RTCConfiguration; dataChannel?: string } = {};
      try {
        cfg = (await hass.callWS<typeof cfg>({ type: "camera/webrtc/get_client_config", entity_id: entity })) ?? {};
      } catch {
        /* bez nastavení: výchozí */
      }
      if (stale()) return true;
      pc = new RTCPeerConnection(cfg.configuration ?? {});
      const peer = pc;
      this.pc = peer;
      if (cfg.dataChannel) peer.createDataChannel(cfg.dataChannel);
      peer.addTransceiver("video", { direction: "recvonly" });
      peer.addTransceiver("audio", { direction: "recvonly" });
      const stream = new MediaStream();
      peer.ontrack = (e) => {
        if (this.pc !== peer) return;
        stream.addTrack(e.track);
        if (e.track.kind === "video") {
          if (this.rtcTimer !== undefined) window.clearTimeout(this.rtcTimer);
          this.rtcTimer = undefined;
          this.failed = false;
          this.rtc = stream;
          this.requestUpdate();
        }
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === "failed") this.rtcFailed(entity, peer);
      };
      let session = "";
      const pending: RTCIceCandidateInit[] = [];
      const send = (c: RTCIceCandidateInit) =>
        void hass.callWS?.({ type: "camera/webrtc/candidate", entity_id: entity, session_id: session, candidate: c }).catch(() => undefined);
      peer.onicecandidate = (e) => {
        if (!e.candidate) return;
        const c = e.candidate.toJSON();
        if (session) send(c);
        else pending.push(c);
      };
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      if (stale() || this.pc !== peer) {
        if (this.pc === peer) this.closeRtc();
        return true;
      }
      this.rtcTimer = window.setTimeout(() => {
        if (!this.rtc) this.rtcFailed(entity, peer);
      }, RTC_WAIT_MS);
      const unsub = await conn.subscribeMessage<RtcMsg>(
        (m) => {
          if (this.pc !== peer) return;
          if (m.type === "session" && m.session_id) {
            session = m.session_id;
            pending.splice(0).forEach(send);
          } else if (m.type === "answer" && m.answer) {
            void peer.setRemoteDescription({ type: "answer", sdp: m.answer }).catch(() => this.rtcFailed(entity, peer));
          } else if (m.type === "candidate" && m.candidate) {
            void peer.addIceCandidate(m.candidate).catch(() => undefined);
          } else if (m.type === "error") this.rtcFailed(entity, peer);
        },
        { type: "camera/webrtc/offer", entity_id: entity, offer: offer.sdp },
      );
      if (this.pc !== peer) void unsub().catch(() => undefined);
      else this.rtcUnsub = unsub;
      return true;
    } catch {
      noRtc.add(entity);
      if (pc && this.pc === pc) this.closeRtc();
      return false;
    }
  }

  private async openLive(entity: string, key: string, seq: number): Promise<void> {
    // Bez možnosti WebRTC se nečeká (HLS / MJPEG hned, jako dřív).
    if (this.rtcPossible(entity) && (await this.openRtc(entity, key, seq))) return;
    if (this.liveKey() !== key || this.liveSeq !== seq || !this.active || !this.live) return;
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
    this.ready = false;
    this.mjpeg = mjpegUrl(this.st);
    this.src = this.mjpeg;
    this.failed = !this.src;
  }

  private onImgError(): void {
    if (this.hls || this.rtc) return;   // jen snímek pod videem
    if (this.live) this.failed = true;
    else if (!this.shotAt) this.failed = true;
  }

  private onImgLoad(e: Event): void {
    const img = e.target as HTMLImageElement;
    if (!this.shotAt && !this.live) this.shotAt = Date.now();
    if (this.ratio === "auto" && img.naturalWidth && img.naturalHeight) this.natural = `${img.naturalWidth} / ${img.naturalHeight}`;
    this.failed = false;
  }

  private onVideoReady(): void {
    this.ready = true;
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
    if (!this.ready || !this.poster) this.poster = this.live && this.usable && !this.failed ? snapshotUrl(this.st) : "";
    const src = this.src || (this.live && this.usable && !this.failed ? this.poster : "");
    const video = !!(this.hls || this.rtc);
    const off = !this.usable || this.failed || (!src && !video);
    // Obraz nejde: karta podle toho skryje PTZ (data-off na prvku).
    this.toggleAttribute("data-off", off && !video);
    const label = this.live ? this.texts.live : this.time() ? this.texts.at(this.time()) : "";
    return html`<div class="cv ${this.fit}" style=${this.fill ? "height:100%" : `aspect-ratio:${ratio}`} part="camera">
      ${src && this.usable && !this.failed ? html`<img class=${video && this.ready ? "under" : ""} src=${src} alt="" @error=${this.onImgError} @load=${this.onImgLoad} />` : nothing}
      ${this.rtc && this.usable
        ? html`<video class=${this.ready ? "" : "wait"} @loadeddata=${this.onVideoReady} .srcObject=${live(this.rtc)} autoplay .muted=${this.muted} playsinline @loadedmetadata=${this.onVideoMeta}></video>`
        : this.hls && this.usable
        ? html`<video class=${this.ready ? "" : "wait"} @loadeddata=${this.onVideoReady} src=${this.hls} autoplay .muted=${this.muted} playsinline @error=${this.onVideoError} @loadedmetadata=${this.onVideoMeta}></video>`
        : nothing}
      ${off && !video
        ? html`<div class="none" role="img" aria-label=${!this.usable ? this.texts.off : this.failed ? this.texts.failed : ""}>
            <vi-icon icon="mdi:cctv-off" still></vi-icon>${!this.usable ? html`<span>${this.texts.off}</span>` : this.failed ? html`<span>${this.texts.failed}</span>` : nothing}
          </div>`
        : nothing}
      ${this.badge && label && !off ? html`<span class="badge ${this.live ? "live" : ""}" part="camera-badge">${label}</span>` : nothing}
      ${this.sound && video && this.usable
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
    :host([fill]) {
      height: 100%;
      container-type: size;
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
    img.under {
      visibility: hidden;
    }
    video.wait {
      opacity: 0;
    }
    .contain img,
    .contain video {
      object-fit: contain;
    }
    /* Celá obrazovka: vždy celý obraz bez ořezu, ať má displej jakýkoli poměr stran (koment O110). */
    :host(:fullscreen) {
      width: 100%;
      height: 100%;
      background: var(--vi-camera-video-bg, #000);
    }
    :host(:fullscreen) .cv {
      width: 100%;
      height: 100%;
      border-radius: 0;
      background: var(--vi-camera-video-bg, #000);
    }
    :host(:fullscreen) img,
    :host(:fullscreen) video {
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
    /* Malá buňka vlastního rozmístění: čas by se kryl s názvem kamery. */
    @container (max-width: 130px) or (max-height: 76px) {
      :host([fill]) .badge {
        display: none;
      }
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
