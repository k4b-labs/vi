// Sdílený díl: co patří k televizi a co je právě na obrazovce (karta Televize, 26. 12. 2026).
// Televize sama hlásí jen spuštěnou aplikaci; název pořadu zná Kodi nebo YouTube. Díl je k televizi najde
// (ovladač podle zařízení, přehrávače podle místnosti) a vybere, který z nich na obrazovce opravdu je.
import type { HomeAssistant } from "../core/types";
import { TV_PLATFORMS, type TvPlatform } from "./tv-remote";

/** Aplikace televize, které mají v HA vlastní přehrávač. */
const APP_PLATFORM: Record<string, string> = {
  "org.xbmc.kodi": "kodi",
  "com.google.android.youtube.tv": "youtube_on_tv",
};
/** Integrace, které Vi k televizi přiřadí samo. */
const AUTO_PLATFORMS = ["kodi", "youtube_on_tv"];
const ACTIVE = new Set(["playing", "paused", "buffering"]);
const OFF = new Set(["off", "standby"]);
const GONE = new Set(["unavailable", "unknown"]);
const HOME = new Set(["com.google.android.apps.tv.launcherx", "com.google.android.tvlauncher"]);
const LIVE = new Set(["org.droidtv.playtv", "org.droidtv.nettvtv", "com.google.android.tv", "com.android.tv"]);

type Reg = { platform?: string; device_id?: string | null; area_id?: string | null };

export function platformOf(hass: HomeAssistant | undefined, id: string | undefined): string | undefined {
  return id ? (hass?.entities?.[id] as Reg | undefined)?.platform : undefined;
}

export const isTvPlatform = (p: string | undefined): boolean => !!p && p !== "generic" && TV_PLATFORMS.includes(p as TvPlatform);

export function areaOf(hass: HomeAssistant | undefined, id: string): string | undefined {
  const e = hass?.entities?.[id] as Reg | undefined;
  const d = e?.device_id ? (hass?.devices as Record<string, Reg> | undefined)?.[e.device_id] : undefined;
  return e?.area_id || d?.area_id || undefined;
}

export interface TvParts {
  remote?: string;
  players: string[];
}

/**
 * Ovladač = entita remote stejného zařízení. Kodi a YouTube = přehrávač ze stejné místnosti, ale jen když je tam
 * od dané integrace jediný a v místnosti není druhá televize stejné integrace (jinak by se karta mohla splést).
 */
export function findTvParts(hass: HomeAssistant | undefined, tv: string | undefined): TvParts {
  const reg = hass?.entities as Record<string, Reg> | undefined;
  if (!reg || !tv) return { players: [] };
  const device = reg[tv]?.device_id;
  const ids = Object.keys(reg);
  const remote = device ? ids.find((id) => id.startsWith("remote.") && reg[id]?.device_id === device) : undefined;
  const area = areaOf(hass, tv);
  if (!area) return { remote, players: [] };
  const near = ids.filter((id) => id.startsWith("media_player.") && id !== tv && !!hass?.states?.[id] && areaOf(hass, id) === area);
  const own = reg[tv]?.platform;
  if (isTvPlatform(own) && near.some((id) => reg[id]?.platform === own)) return { remote, players: [] };
  const players = AUTO_PLATFORMS.flatMap((p) => {
    const found = near.filter((id) => reg[id]?.platform === p);
    return found.length === 1 ? found : [];
  });
  return { remote, players };
}

const SELECT_SOURCE = 2048;
export const hasInputs = (hass: HomeAssistant | undefined, id: string): boolean => {
  const a = hass?.states?.[id]?.attributes;
  return Array.isArray(a?.source_list) && a.source_list.length > 0 && (Number(a.supported_features) & SELECT_SOURCE) !== 0;
};

/**
 * Která entita přepíná vstupy (HDMI): vybraná, sama televize, nebo druhá integrace téže televize v místnosti
 * (Android TV vstupy nehlásí, Philips ano). Jen když je tam jediná taková a není tam druhá stejná televize.
 */
export function findSources(hass: HomeAssistant | undefined, tv: string | undefined, own?: string): string | undefined {
  if (own) return own;
  if (!tv || hasInputs(hass, tv)) return tv;
  const area = areaOf(hass, tv);
  if (!area) return tv;
  const near = Object.keys(hass?.entities ?? {}).filter((id) => id.startsWith("media_player.") && id !== tv && isTvPlatform(platformOf(hass, id)) && areaOf(hass, id) === area);
  if (near.some((id) => platformOf(hass, id) === platformOf(hass, tv))) return tv;
  return near.length === 1 && hasInputs(hass, near[0]) ? near[0] : tv;
}

/** Entity televizí, které umí hlásit vstupy (ruční výběr v editoru); Android TV Remote vstupy nemá. */
export function inputEntities(hass: HomeAssistant | undefined): string[] {
  return Object.keys(hass?.states ?? {}).filter((id) => {
    const p = platformOf(hass, id) ?? "";
    if (!id.startsWith("media_player.") || p === "androidtv_remote" || AUTO_PLATFORMS.includes(p)) return false;
    return isTvPlatform(p) || (hass?.states?.[id]?.attributes?.device_class === "tv" && hasInputs(hass, id));
  });
}

/** Televize pro novou kartu: nejdřív integrace televizí, pak jiný přehrávač třídy tv (ne YouTube a Kodi). */
export function firstTv(hass: HomeAssistant | undefined): string | undefined {
  const ids = Object.keys(hass?.states ?? {}).filter((id) => id.startsWith("media_player."));
  return ids.find((id) => isTvPlatform(platformOf(hass, id))) ?? ids.find((id) => hass?.states?.[id]?.attributes?.device_class === "tv" && !AUTO_PLATFORMS.includes(platformOf(hass, id) ?? ""));
}

/**
 * Který přehrávač je na obrazovce: Kodi nebo YouTube, když je televize má spuštěné a hrají; při jiné aplikaci
 * televize sama. Na domovské obrazovce, vysílání a HDMI (Kodi v krabičce) nebo bez spojení s televizí ten, který hraje.
 * Vypnutá televize = nic.
 */
export function pickScreen(hass: HomeAssistant | undefined, tv: string | undefined, players: string[], remote?: string): string | undefined {
  const st = tv ? hass?.states?.[tv] : undefined;
  if (!st || OFF.has(st.state)) return undefined;
  const state = (id: string) => hass?.states?.[id]?.state ?? "";
  const active = players.filter((id) => ACTIVE.has(state(id)));
  const running = active.find((id) => state(id) !== "paused") ?? active[0];
  if (GONE.has(st.state)) return running ?? tv;
  const app = st.attributes?.app_id || (remote ? hass?.states?.[remote]?.attributes?.current_activity : undefined);
  // Televize, která aplikaci nehlásí: i pozastavený, jinak by po pauze nešel z karty znovu spustit.
  if (typeof app !== "string" || !app) return running ?? tv;
  if (HOME.has(app) || LIVE.has(app)) return active.find((id) => state(id) !== "paused") ?? tv;
  const own = APP_PLATFORM[app];
  const known = own ? active.find((id) => platformOf(hass, id) === own) : undefined;
  // Jinak přehrávač, který uživatel přidal sám (Plex, Jellyfin…), nebo televize.
  return known ?? active.find((id) => !AUTO_PLATFORMS.includes(platformOf(hass, id) ?? "")) ?? tv;
}
