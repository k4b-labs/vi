// Přehrávání (sdílený díl, 14. 12. 2026, průzkum docs/vyzkum/prehravac.md): čas a průběh skladby,
// oblíbené jako dlaždice, procházení (media_player/browse_media) a hledání (media_player.search_media)
// s přehráním na vybraném přehrávači (media_player.play_media). Jen to, co HA nabízí: funguje se
// Spotify, Music Assistant, Sonos, Cast, Plex, Jellyfin i Radio Browser, nic z internetu (pravidlo 10).
import { css, html, nothing, type TemplateResult } from "lit";
import type { HomeAssistant, HassEntity } from "../core/types";
import { press } from "./press";
import { tv } from "../tokens/tokens";

/** Funkce přehrávače pro procházení, přehrání položky a hledání (MediaPlayerEntityFeature v HA). */
export const MP_PLAY_MEDIA = 512;
export const MP_BROWSE = 131072;
export const MP_SEARCH = 4194304;

const has = (st: HassEntity | undefined, f: number): boolean => (Number(st?.attributes?.supported_features ?? 0) & f) === f;
export const canBrowse = (st: HassEntity | undefined): boolean => has(st, MP_BROWSE);
export const canSearch = (st: HassEntity | undefined): boolean => has(st, MP_SEARCH);

/** Čas skladby „1:32“ nebo „1:02:05“. */
export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

/** Poloha skladby v sekundách (HA posílá polohu a čas, kdy platila; při hraní se dopočítá). */
export function mediaPosition(st: HassEntity | undefined, now = Date.now()): { pos: number; dur: number } | undefined {
  const a = st?.attributes ?? {};
  const dur = Number(a.media_duration);
  const pos0 = Number(a.media_position);
  if (!Number.isFinite(dur) || dur <= 0 || !Number.isFinite(pos0)) return undefined;
  let pos = pos0;
  const at = Date.parse(String(a.media_position_updated_at ?? ""));
  if (st?.state === "playing" && Number.isFinite(at)) pos += (now - at) / 1000;
  return { pos: Math.min(dur, Math.max(0, pos)), dur };
}

/** Oblíbená položka (favorites:): co přehrát, nebo skript / scéna. */
export interface MediaFavorite {
  name?: string;
  /** Obrázek (např. /local/radio.png nebo obal z procházení). */
  image?: string;
  icon?: string;
  media_content_id?: string;
  media_content_type?: string;
  /** Místo přehrání spustit skript nebo scénu (více kroků: přehrávač, hlasitost, playlist). */
  script?: string;
}

/** Položka procházení nebo hledání (BrowseMedia v HA). */
export interface MediaItem {
  title: string;
  media_content_id: string;
  media_content_type: string;
  media_class?: string;
  can_play?: boolean;
  can_expand?: boolean;
  can_search?: boolean;
  thumbnail?: string | null;
  children?: MediaItem[];
}

const CLASS_ICONS: Record<string, string> = {
  album: "mdi:album",
  app: "mdi:application",
  artist: "mdi:account-music",
  channel: "mdi:television-classic",
  directory: "mdi:folder",
  episode: "mdi:television-classic",
  game: "mdi:gamepad-variant",
  genre: "mdi:drama-masks",
  image: "mdi:image",
  movie: "mdi:movie",
  music: "mdi:music",
  playlist: "mdi:playlist-music",
  podcast: "mdi:podcast",
  season: "mdi:television-classic",
  track: "mdi:file-music",
  tv_show: "mdi:television-classic",
  url: "mdi:web",
  video: "mdi:video",
};

/** Ikona položky podle druhu (když nemá obrázek). */
export function mediaClassIcon(cls: string | undefined): string {
  return (cls && CLASS_ICONS[cls]) || "mdi:music-note";
}

/** Obrázek bezpečně: jen relativní cesta nebo http(s), nic jiného do src. */
export function safeImage(url: unknown): string | undefined {
  if (typeof url !== "string" || !url) return undefined;
  return /^(\/|https?:\/\/)/i.test(url) ? url : undefined;
}

/** Přehrát položku na přehrávači; oblíbená se skriptem spustí skript nebo scénu. */
export async function playMedia(hass: HomeAssistant | undefined, entity: string, item: { media_content_id?: string; media_content_type?: string; script?: string }): Promise<void> {
  if (!hass?.callService) return;
  try {
    if (item.script) {
      const domain = item.script.split(".")[0];
      await hass.callService(domain === "scene" ? "scene" : "script", "turn_on", { entity_id: item.script });
      return;
    }
    if (!item.media_content_id || !entity) return;
    await hass.callService("media_player", "play_media", { entity_id: entity, media_content_id: item.media_content_id, media_content_type: item.media_content_type || "music" });
  } catch (err) {
    console.error("Vi:", err);
  }
}

/** Obsah složky (bez id = kořen přehrávače). Chyba = undefined, karta ukáže hlášku. */
export async function browseMedia(hass: HomeAssistant | undefined, entity: string, id?: string, type?: string): Promise<MediaItem | undefined> {
  if (!hass?.callWS || !entity) return undefined;
  try {
    const msg: Record<string, unknown> = { type: "media_player/browse_media", entity_id: entity };
    if (id) {
      msg.media_content_id = id;
      msg.media_content_type = type ?? "";
    }
    return await hass.callWS<MediaItem>(msg);
  } catch (err) {
    console.error("Vi:", err);
    return undefined;
  }
}

/** Hledání (akce media_player.search_media s odpovědí). */
export async function searchMedia(hass: HomeAssistant | undefined, entity: string, query: string, folder?: MediaItem): Promise<MediaItem[] | undefined> {
  if (!hass?.callWS || !entity || !query.trim()) return undefined;
  try {
    const r = await hass.callWS<{ response?: Record<string, { result?: MediaItem[] }> }>({
      type: "call_service",
      domain: "media_player",
      service: "search_media",
      // V otevřené složce (Zdroje médií, Radio Browser…) se hledá v ní.
      service_data: { entity_id: entity, search_query: query.trim(), ...(folder?.media_content_id ? { media_content_id: folder.media_content_id, media_content_type: folder.media_content_type } : {}) },
      return_response: true,
    });
    const list = r?.response?.[entity]?.result;
    return Array.isArray(list) ? list : [];
  } catch (err) {
    console.error("Vi:", err);
    return undefined;
  }
}

/** Dlaždice s obrázkem nebo ikonou (oblíbené, procházení, hledání). */
function tile(o: { name: string; image?: string; icon: string; sub?: string; label?: string; onTap: () => void; onHold?: () => void }): TemplateResult {
  const p = press(o.onTap, o.onHold);
  return html`<button type="button" class="stile mtile" role="listitem" title=${o.name} aria-label=${o.label ?? o.name}
    @pointerdown=${p.down} @pointermove=${p.move} @pointerup=${p.up} @pointercancel=${p.up} @click=${p.click} @contextmenu=${p.contextmenu} @keydown=${p.keydown}>
    <span class="mimg" aria-hidden="true">${o.image
      ? html`<img src=${o.image} alt="" loading="lazy" @load=${(e: Event) => ((e.currentTarget as HTMLElement).hidden = false)} @error=${(e: Event) => ((e.currentTarget as HTMLElement).hidden = true)} /><vi-icon class="sic" .icon=${o.icon} still></vi-icon>`
      : html`<vi-icon class="sic" .icon=${o.icon} still></vi-icon>`}</span>
    <span class="sn">${o.name}</span>${o.sub ? html`<span class="ss">${o.sub}</span>` : nothing}
  </button>`;
}

/** Oblíbené jako dlaždice: ťuknutí přehraje, podržení (volitelně) nabídne, kde hrát. */
export function renderFavorites(o: { items: MediaFavorite[]; label: string; onPlay: (f: MediaFavorite, i: number) => void; onHold?: (f: MediaFavorite, i: number) => void; extra?: unknown }): TemplateResult | typeof nothing {
  if (!o.items.length && !o.extra) return nothing;
  return html`<div class="sgrid g-tiles mfav" part="favorites" role="list" aria-label=${o.label}>
    ${o.items.map((f, i) =>
      tile({
        name: f.name || f.media_content_id || f.script || "",
        image: safeImage(f.image),
        icon: f.icon || (f.script ? "mdi:play-circle" : "mdi:star"),
        onTap: () => o.onPlay(f, i),
        onHold: o.onHold ? () => o.onHold!(f, i) : undefined,
      }),
    )}
    ${o.extra ?? nothing}
  </div>`;
}

/**
 * Procházení a hledání (stav mimo prvek, jako ovladač TV): cesta složek, výsledky, hledaný text.
 * Prvek karty předá překreslení; vykreslení `render` dostane přehrávač a texty.
 */
export class MediaBrowser {
  private stack: MediaItem[] = [];
  private results?: MediaItem[];
  private query = "";
  private busy = false;
  private failed = false;
  private searched = false;
  private searching = false;
  private entity = "";
  /** Číslo posledního dotazu: opožděná odpověď staršího se zahodí. */
  private seq = 0;

  constructor(private readonly update: () => void) {}

  /** Otevřít kořen (nebo zadanou složku) přehrávače. */
  async open(hass: HomeAssistant | undefined, entity: string, root?: { media_content_id?: string; media_content_type?: string }): Promise<void> {
    this.entity = entity;
    this.stack = [];
    this.results = undefined;
    this.query = "";
    await this.load(hass, root?.media_content_id, root?.media_content_type);
  }

  get loaded(): boolean {
    return this.entity !== "" && (this.stack.length > 0 || this.failed);
  }

  forEntity(entity: string): boolean {
    return this.entity === entity;
  }

  private async load(hass: HomeAssistant | undefined, id?: string, type?: string): Promise<void> {
    this.busy = true;
    this.searching = false;
    this.failed = false;
    this.searched = false;
    this.update();
    const seq = ++this.seq;
    const r = await browseMedia(hass, this.entity, id, type);
    if (seq !== this.seq) return;
    this.busy = false;
    if (r) this.stack.push(r);
    else this.failed = true;
    this.update();
  }

  private async search(hass: HomeAssistant | undefined): Promise<void> {
    if (!this.query.trim()) {
      if (this.searching) {
        this.seq++;   // běžící hledání už nemá co ukázat (procházení složek se nezruší)
        this.busy = false;
        this.searching = false;
      }
      this.searched = false;
      this.failed = false;
      this.results = undefined;
      this.update();
      return;
    }
    this.busy = true;
    this.searching = true;
    this.failed = false;
    this.update();
    const cur = this.stack[this.stack.length - 1];
    const seq = ++this.seq;
    const r = await searchMedia(hass, this.entity, this.query, this.stack.length > 1 ? cur : undefined);
    if (seq !== this.seq) return;
    this.searching = false;
    this.busy = false;
    this.results = r ?? [];
    this.failed = !r;
    this.searched = true;
    this.update();
  }

  render(o: {
    hass: HomeAssistant | undefined;
    search: boolean;
    t: (key: string) => string;
    /** Výběr položky: přehrát (karta), nebo uložit do oblíbených (editor). */
    onPick: (item: MediaItem) => void;
    pickLabel?: string;
  }): TemplateResult {
    const cur = this.stack[this.stack.length - 1];
    const list = this.results ?? cur?.children ?? [];
    const open = (it: MediaItem) => {
      if (it.can_expand) {
        this.results = undefined;
        void this.load(o.hass, it.media_content_id, it.media_content_type);
      } else if (it.can_play) o.onPick(it);
    };
    const back = () => {
      this.seq++;
      this.busy = false;
      this.searching = false;
      this.failed = false;
      this.searched = false;
      if (this.results) this.results = undefined;
      else this.stack.pop();
      this.update();
    };
    const title = this.results ? o.t("audio.search_results") : (cur?.title ?? o.t("audio.browse"));
    return html`<div class="mbrowse" part="browser">
      ${o.search
        ? html`<form class="msearch" role="search" @submit=${(e: Event) => (e.preventDefault(), void this.search(o.hass))}>
            <input type="search" .value=${this.query} placeholder=${o.t("audio.search_hint")} aria-label=${o.t("audio.search")}
              @input=${(e: Event) => (this.query = (e.currentTarget as HTMLInputElement).value)} />
            <button type="submit" class="mbtn" aria-label=${o.t("audio.search")}><vi-icon .icon=${"mdi:magnify"} still></vi-icon></button>
          </form>`
        : nothing}
      <div class="mpath">
        ${this.stack.length > 1 || this.results
          ? html`<button type="button" class="mbtn" aria-label=${o.t("audio.back")} @click=${back}><vi-icon .icon=${"mdi:arrow-left"} still></vi-icon></button>`
          : nothing}
        <b>${title}</b>
      </div>
      ${this.busy
        ? html`<p class="mnote">${o.t("audio.loading")}</p>`
        : this.failed
          ? html`<p class="mnote">${o.t(this.searched ? "audio.search_error" : "audio.browse_error")}</p>`
          : !list.length
            ? html`<p class="mnote">${o.t("audio.browse_empty")}</p>`
            : html`<div class="sgrid g-tiles mlist" role="list" aria-label=${title}>
                ${list.map((it) =>
                  tile({
                    name: it.title,
                    image: safeImage(it.thumbnail),
                    icon: it.can_expand && !it.can_play ? "mdi:folder" : mediaClassIcon(it.media_class),
                    label: it.can_play && o.pickLabel ? `${o.pickLabel}: ${it.title}` : it.title,
                    onTap: () => open(it),
                    onHold: it.can_play && it.can_expand ? () => o.onPick(it) : undefined,
                  }),
                )}
              </div>`}
    </div>`;
  }
}

/** Dlaždice s obrázkem, procházení a hledání (doplňuje tileStyles). */
export const playbackStyles = css`
  .mtile {
    align-content: start;
  }
  .mimg {
    position: relative;
    display: grid;
    place-items: center;
    width: calc(${tv("size-touch")} * 1.25);
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-panel")};
  }
  .mimg img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .mimg img + .sic {
    visibility: hidden;
  }
  .mimg img[hidden] + .sic {
    visibility: visible;
  }
  .mbrowse {
    display: grid;
    gap: ${tv("space-gap")};
  }
  .msearch,
  .mpath {
    display: flex;
    align-items: center;
    gap: ${tv("space-panel-gap")};
    min-width: 0;
  }
  .mpath b {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-weight: ${tv("font-weight-label")};
  }
  .msearch input {
    flex: 1;
    min-width: 0;
    min-height: ${tv("size-touch")};
    padding: 0 ${tv("space-preset-x")};
    border: ${tv("border-width")} solid ${tv("color-panel-border")};
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-panel")};
    color: ${tv("color-text")};
    font: inherit;
  }
  .mbtn {
    display: grid;
    place-items: center;
    flex: none;
    width: ${tv("size-touch")};
    height: ${tv("size-touch")};
    padding: 0;
    border: 0;
    border-radius: ${tv("radius-preset")};
    background: ${tv("color-panel")};
    color: ${tv("color-text")};
    cursor: pointer;
  }
  .mnote {
    margin: 0;
    color: ${tv("color-text-muted")};
    font-size: ${tv("font-size-small")};
  }
  .mlist {
    max-height: 60vh;
    overflow-y: auto;
  }
`;
