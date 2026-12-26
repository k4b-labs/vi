// Sdílený díl: aplikace televize – logo a barva známých aplikací, seznam aplikací, které televize nahlásí, a jejich
// spuštění. Nový díl: ovladač TV uměl jen ručně zapsané aplikace přes remote.turn_on (komenty O347, O348).
import { html, svg, type TemplateResult } from "lit";
import type { HomeAssistant } from "../core/types";

interface AppLook {
  name: string;
  packages: string[];
  /** Ikona mdi; bez ní vlastní kresba (draw) nebo zkratka. */
  icon?: string;
  short?: string;
  color: string;
}

/** Známé aplikace; barva jde změnit tokenem --vi-color-app-<klíč>. */
const APPS: Record<string, AppLook> = {
  kodi: { name: "Kodi", packages: ["org.xbmc.kodi"], icon: "mdi:kodi", color: "#17b2e7" },
  youtube: { name: "YouTube", packages: ["com.google.android.youtube.tv"], icon: "mdi:youtube", color: "#ff3b30" },
  stremio: { name: "Stremio", packages: ["com.stremio.one"], color: "#8a6cf0" },
  netflix: { name: "Netflix", packages: ["com.netflix.ninja"], icon: "mdi:netflix", color: "#ff3a43" },
  spotify: { name: "Spotify", packages: ["com.spotify.tv.android"], icon: "mdi:spotify", color: "#1ed760" },
  plex: { name: "Plex", packages: ["com.plexapp.android"], icon: "mdi:plex", color: "#ebaf00" },
  jellyfin: { name: "Jellyfin", packages: ["org.jellyfin.androidtv"], short: "JF", color: "#00a4dc" },
  disney: { name: "Disney+", packages: ["com.disney.disneyplus"], short: "D+", color: "#6fb7ff" },
  hbo: { name: "HBO Max", packages: ["com.wbd.stream"], short: "HBO", color: "#b9a5ff" },
  prime: { name: "Prime Video", packages: ["com.amazon.amazonvideo.livingroom"], short: "PV", color: "#35b5ff" },
  vlc: { name: "VLC", packages: ["org.videolan.vlc"], icon: "mdi:vlc", color: "#ff8a1f" },
};

const keyOf = (app: unknown): string | undefined => (typeof app === "string" && app ? Object.keys(APPS).find((k) => APPS[k].packages.includes(app) || APPS[k].name.toLowerCase() === app.toLowerCase()) : undefined);

/** Aplikace, které Vi nabídne, když televize seznam nehlásí. */
export const COMMON_APPS: TvAppChoice[] = Object.values(APPS).map((a) => ({ name: a.name, activity: a.packages[0] }));

export interface TvAppChoice {
  name: string;
  /** Jméno balíčku Androidu (com.netflix.ninja). */
  activity: string;
  /** Číslo aplikace pro media_player.play_media. */
  id?: string;
}

/** Barva loga známé aplikace. */
export function appColor(app: unknown): string {
  const k = keyOf(app);
  return k ? `var(--vi-color-app-${k}, ${APPS[k].color})` : "var(--vi-color-text, #f4f5f8)";
}

export function isKnownApp(app: unknown): boolean {
  return keyOf(app) !== undefined;
}

/** Logo aplikace: vlastní ikona, známé logo, jinak první písmena názvu. */
export function appLogo(app: unknown, name = "", icon?: string): TemplateResult {
  const k = keyOf(app) ?? keyOf(name);
  const mdi = icon ?? (k ? APPS[k].icon : undefined);
  if (mdi) return html`<vi-icon .icon=${mdi} still></vi-icon>`;
  if (k === "stremio")
    return html`<svg class="appsvg" viewBox="0 0 24 24" aria-hidden="true">${svg`<path fill="currentColor" fill-rule="evenodd" d="M10.6 1.6a2 2 0 0 1 2.8 0l9 9a2 2 0 0 1 0 2.8l-9 9a2 2 0 0 1-2.8 0l-9-9a2 2 0 0 1 0-2.8zM9.4 7.6v8.8l7.4-4.4z"/>`}</svg>`;
  const text = (k && APPS[k].short) || name.split(/[\s–-]+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
  return html`<span class="appabc" aria-hidden="true">${text}</span>`;
}

const LIST_TTL = 10 * 60 * 1000;
const lists = new Map<string, { until: number; apps: Promise<TvAppChoice[]> }>();

/** Aplikace nainstalované v televizi (media_player/browse_media); když je nehlásí nebo je vypnutá, prázdný seznam. */
export function installedApps(hass: HomeAssistant | undefined, entity_id: string | undefined): Promise<TvAppChoice[]> {
  if (!hass?.callWS || !entity_id) return Promise.resolve([]);
  const old = lists.get(entity_id);
  if (old && old.until > Date.now()) return old.apps;
  const apps = (async () => {
    try {
      const got = (await hass.callWS!({ type: "media_player/browse_media", entity_id, media_content_type: "apps", media_content_id: "applications" })) as { children?: { title?: string; media_content_type?: string; media_content_id?: string }[] } | undefined;
      return (got?.children ?? []).flatMap((c) => (c?.media_content_type === "app" && c.media_content_id && c.title ? [{ name: c.title, id: c.media_content_id, activity: c.media_content_id.split("-").pop()! }] : []));
    } catch {
      return [];
    }
  })();
  lists.set(entity_id, { until: Date.now() + LIST_TTL, apps });
  // Vypnutá televize seznam nedá: příště se zeptat znovu.
  void apps.then((l) => !l.length && lists.delete(entity_id));
  return apps;
}
