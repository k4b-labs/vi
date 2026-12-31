// Sdílený díl (návrh 39, bod 3): okno Záznamy – klipy a události kamery z Médií HA (UniFi Protect, Frigate,
// Reolink) s přehráváním. Prvek se vkládá do Vi Popup jako karta (`custom:vi-camera-recordings`).
// Zdroj najde sám (recordingsRoot), u kamery rovnou otevře její složku (podle názvu); složky (dny, druhy
// detekcí) jsou filtry nahoře jako čipy, položky řádky s náhledem. Ťuknutí na klip ho přehraje nahoře.
// Chyba nebo nic = text „Žádné záznamy“, nikdy výjimka.
import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../core/types";
import { localize } from "../core/localize";
import { tv } from "../tokens/tokens";
import { ifDefined } from "lit/directives/if-defined.js";
import { startVideo, unlockVideo } from "../core/video-start";
import { AuthThumbs, browseMedia, matchCamera, recordingsRoot, resolveMedia, type MediaItem } from "./camera-events";

export const CAMERA_RECORDINGS = "vi-camera-recordings";

export interface RecordingsConfig {
  entity?: string;
  name?: string;
  /** Vlastní cesta v Médiích HA (media-source://…), jinak automaticky. */
  root?: string;
}

export class ViCameraRecordings extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private path: MediaItem[] = [];
  @state() private loading = true;
  @state() private playing?: { title: string; url?: string };
  @state() private failed = false;
  private config: RecordingsConfig = {};
  private started = false;

  setConfig(c: RecordingsConfig): void {
    this.config = c && typeof c === "object" ? c : {};
  }

  getCardSize(): number {
    return 6;
  }

  private t(key: string, vars?: Record<string, string>): string {
    return localize(this.hass, key, vars);
  }

  protected updated(): void {
    if (!this.started && this.hass) {
      this.started = true;
      void this.start();
    }
  }

  private async start(): Promise<void> {
    try {
      const rootId = await recordingsRoot(this.hass, this.config.root);
      const root = rootId ? await browseMedia(this.hass, rootId) : undefined;
      if (!root) return;
      const path = [root];
      // Složka kamery (v prvních dvou úrovních), ať je hned vidět jen tahle kamera.
      const name = this.config.name ?? String(this.hass?.states?.[this.config.entity ?? ""]?.attributes?.friendly_name ?? "");
      let cam = this.config.entity ? matchCamera(root.children, this.config.entity, name, this.hass) : undefined;
      if (!cam && this.config.entity && root.children?.length === 1 && root.children[0].can_expand) {
        const one = await browseMedia(this.hass, root.children[0].media_content_id);
        if (one) {
          path.push(one);
          cam = matchCamera(one.children, this.config.entity, name, this.hass);
        }
      }
      if (cam) {
        const open = await browseMedia(this.hass, cam.media_content_id);
        if (open) path.push(open);
      }
      this.path = path;
    } finally {
      this.loading = false;
    }
  }

  private async open(item: MediaItem): Promise<void> {
    if (item.can_play && !item.can_expand) {
      // Prvek videa vznikne hned po ťuknutí, jinak ho telefon se zvukem nepustí (O398).
      const mine = { title: item.title };
      this.playing = mine;
      await this.updateComplete;
      unlockVideo(this.renderRoot.querySelector<HTMLVideoElement>(".player video"));
      const url = await resolveMedia(this.hass, item.media_content_id);
      if (this.playing !== mine) return;
      this.failed = !url;
      this.playing = url ? { ...mine, url } : undefined;
      return;
    }
    this.loading = true;
    const next = await browseMedia(this.hass, item.media_content_id);
    this.loading = false;
    if (next) this.path = [...this.path, next];
  }

  /** Náhledy za přihlášením (koment O97): sdílený díl AuthThumbs. */
  private thumbs = new AuthThumbs(() => this.requestUpdate());

  private thumbSrc(url: string): string | undefined {
    return this.thumbs.src(this.hass, url);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.thumbs.clear();
  }

  private back(): void {
    if (this.path.length > 1) this.path = this.path.slice(0, -1);
  }

  render() {
    const cur = this.path[this.path.length - 1];
    const kids = cur?.children ?? [];
    const folders = kids.filter((k) => k.can_expand);
    const clips = kids.filter((k) => !k.can_expand);
    return html`<div class="rec" part="recordings">
      ${this.playing
        ? html`<div class="player">
            <video src=${ifDefined(this.playing.url)} controls autoplay playsinline @loadeddata=${(e: Event) => void startVideo(e.target as HTMLVideoElement)}></video>
            <span class="ptitle">${this.playing.title}</span>
          </div>`
        : nothing}
      ${this.path.length > 1 || folders.length
        ? html`<div class="chips" role="group" aria-label=${this.t("camera.rec_filters")}>
            ${this.path.length > 1 ? html`<button type="button" class="chip back" @click=${() => this.back()}>‹ ${this.path[this.path.length - 2]?.title ?? this.t("camera.rec_back")}</button>` : nothing}
            ${folders.map((f) => html`<button type="button" class="chip" @click=${() => void this.open(f)}>${f.title}</button>`)}
          </div>`
        : nothing}
      ${this.loading
        ? html`<p class="msg">${this.t("camera.rec_loading")}</p>`
        : !cur
          ? html`<p class="msg">${this.t("camera.rec_none_source")}</p>`
          : !clips.length && !folders.length
            ? html`<p class="msg">${this.t("camera.rec_none")}</p>`
            : html`<div class="list" role="list">
                ${clips.map(
                  (k) => html`<button type="button" role="listitem" class="row ${this.playing?.title === k.title ? "on" : ""}" @click=${() => void this.open(k)}>
                    ${k.thumbnail && this.thumbSrc(k.thumbnail) ? html`<img src=${this.thumbSrc(k.thumbnail)!} alt="" loading="lazy" @error=${(e: Event) => ((e.target as HTMLElement).style.visibility = "hidden")} />` : html`<span class="noimg"></span>`}
                    <span class="rt">${k.title}</span>
                    <span class="play" aria-hidden="true">▶</span>
                  </button>`,
                )}
              </div>`}
      ${this.failed ? html`<p class="msg">${this.t("camera.rec_failed")}</p>` : nothing}
    </div>`;
  }

  static styles = css`
    :host {
      display: block;
      color: ${tv("color-text")};
      font-family: ${tv("font-body")};
    }
    .rec {
      display: grid;
      gap: ${tv("space-gap-small")};
      padding: ${tv("space-panel")};
    }
    .player {
      display: grid;
      gap: 4px;
    }
    video {
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: ${tv("radius-panel")};
      background: ${tv("color-panel")};
    }
    .ptitle {
      font-size: ${tv("font-size-small")};
      color: ${tv("color-text-muted")};
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: ${tv("space-gap-small")};
    }
    .chip {
      min-height: ${tv("size-touch")};
      padding: 0 ${tv("space-row")};
      border: ${tv("border-width")} solid ${tv("color-border")};
      border-radius: ${tv("radius-row")};
      background: ${tv("color-control")};
      color: ${tv("color-text")};
      font: inherit;
      font-size: ${tv("font-size-small")};
      cursor: pointer;
    }
    .chip.back {
      font-weight: ${tv("font-weight-label")};
    }
    .list {
      display: grid;
      gap: 4px;
      max-height: min(60vh, 520px);
      overflow: auto;
    }
    .row {
      display: grid;
      grid-template-columns: 72px minmax(0, 1fr) auto;
      align-items: center;
      gap: ${tv("space-gap-small")};
      min-height: ${tv("size-touch")};
      padding: 4px;
      border: 0;
      border-radius: ${tv("radius-row")};
      background: ${tv("color-tile")};
      color: ${tv("color-text")};
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .row.on {
      background: var(--vi-color-selected, ${tv("color-light")});
      color: var(--vi-color-on-selected, ${tv("color-on-light")});
    }
    .row img,
    .noimg {
      width: 72px;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: ${tv("radius-tile-small")};
      background: ${tv("color-panel")};
    }
    .rt {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: ${tv("font-size-body")};
    }
    .play {
      padding: 0 ${tv("space-gap-small")};
      color: ${tv("color-text-muted")};
    }
    .msg {
      margin: 0;
      padding: ${tv("space-panel")};
      color: ${tv("color-text-muted")};
      font-size: ${tv("font-size-small")};
      text-align: center;
    }
  `;
}
