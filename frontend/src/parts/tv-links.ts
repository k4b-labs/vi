// Sdílený díl: z čeho Vi kartu Televize poskládalo a co v HA chybí (přehled v editoru, 26. 12. 2026).
// Uživatel vybere jen televizi; integrace, které k ní v HA jsou, Vi pozná samo (parts/tv-screen.ts). Díl jen řekne,
// která schopnost funguje, která integrace chybí a které přehrávače se nepodařilo přiřadit.
import type { HomeAssistant } from "../core/types";
import { areaOf, hasInputs, isTvPlatform, platformOf } from "./tv-screen";
import { isKnownApp } from "./tv-apps";

export type LinkId = "room" | "control" | "inputs" | "apps" | "kodi" | "youtube";

export interface TvLink {
  id: LinkId;
  /** ok = funguje, warn = chybí, info = nepovinné nebo televize neumí. */
  state: "ok" | "warn" | "info";
  /** Entity, přes které to funguje. */
  via?: string[];
  /** Klíč textu tv.<need>. */
  need?: string;
  /** Integrace, která chybí. */
  domain?: string;
  /** Nepřiřazené přehrávače, které k televizi mohou patřit. */
  use?: string[];
}

/** Názvy integrací tak, jak je ukazuje HA. */
export const INTEGRATION_NAMES: Record<string, string> = {
  androidtv_remote: "Android TV Remote",
  philips_js: "Philips TV",
  samsungtv: "Samsung Smart TV",
  webostv: "LG webOS TV",
  braviatv: "Sony Bravia TV",
  roku: "Roku",
  apple_tv: "Apple TV",
  kodi: "Kodi",
  youtube_on_tv: "YouTube on TV",
};

/** Integrace, které umí hlásit vstupy nebo zdroje televize. */
const INPUT_PLATFORMS = ["philips_js", "samsungtv", "webostv", "braviatv", "roku"];

type Reg = { device_id?: string | null };
const makerOf = (hass: HomeAssistant | undefined, id: string): string => {
  const device = (hass?.entities?.[id] as Reg | undefined)?.device_id;
  const d = device ? (hass?.devices as Record<string, { manufacturer?: string | null }> | undefined)?.[device] : undefined;
  return (d?.manufacturer ?? "").toLowerCase();
};

/** Integrace pro ovládání podle výrobce televize; neznámý výrobce = žádná se nehádá. */
function controlDomain(maker: string): string | undefined {
  if (/samsung/.test(maker)) return "samsungtv";
  if (/^lg\b/.test(maker)) return "webostv";
  if (/apple/.test(maker)) return "apple_tv";
  if (/roku/.test(maker)) return "roku";
  if (/philips|tpv|tp vision|sony|tcl|hisense|xiaomi|google/.test(maker)) return "androidtv_remote";
  return undefined;
}

/** Druhá integrace, která u Android TV doplní vstupy (TPV vyrábí televize Philips). */
function inputDomain(maker: string): string | undefined {
  if (/philips|tpv|tp vision/.test(maker)) return "philips_js";
  if (/sony/.test(maker)) return "braviatv";
  return undefined;
}

export interface TvLinkInput {
  tv: string;
  remote?: string;
  players: string[];
  /** Entita se vstupy (findSources). */
  sources?: string;
  /** Balíčky aplikací, které televize má nebo jsou na kartě: chybějící integrace je pak upozornění, ne jen nabídka. */
  apps?: (string | undefined)[];
}

export function tvLinks(hass: HomeAssistant | undefined, o: TvLinkInput): TvLink[] {
  const { tv, remote, players, sources } = o;
  const platform = platformOf(hass, tv);
  const area = areaOf(hass, tv);
  const maker = makerOf(hass, tv);
  const media = Object.keys(hass?.entities ?? {}).filter((id) => id.startsWith("media_player.") && id !== tv && !!hass?.states?.[id]);
  const device = (id: string) => (hass?.entities?.[id] as Reg | undefined)?.device_id;
  // Přehrávač v jiné místnosti, kde je jiná televize, patří jí; nenabízí se.
  const free = (domain: string) =>
    media.filter((id) => {
      if (platformOf(hass, id) !== domain || players.includes(id) || id === sources) return false;
      const a = areaOf(hass, id);
      return !a || a === area || !media.some((x) => areaOf(hass, x) === a && isTvPlatform(platformOf(hass, x)) && device(x) !== device(id));
    });
  const out: TvLink[] = [];
  if (!area) out.push({ id: "room", state: "warn", need: "room_none" });

  // LG webOS a Android TV přes ADB se ovládají přes přehrávač, entitu ovladače nemají.
  const viaPlayer = platform === "webostv" || platform === "androidtv";
  const control = !!remote || viaPlayer;
  out.push(control ? { id: "control", state: "ok", via: [remote ?? tv] } : { id: "control", state: "warn", need: "need_control", domain: controlDomain(maker) });

  const from = sources ?? tv;
  const reports = (id: string) => INPUT_PLATFORMS.includes(platformOf(hass, id) ?? "");
  const quiet = [tv, from, ...media.filter((id) => !!area && areaOf(hass, id) === area && isTvPlatform(platformOf(hass, id)))].filter(reports);
  if (hasInputs(hass, from)) out.push({ id: "inputs", state: "ok", via: [from] });
  else if (new Set(quiet).size === 1) out.push({ id: "inputs", state: "info", need: "inputs_on" });
  else {
    const domain = platform === "androidtv_remote" ? inputDomain(maker) : undefined;
    const use = domain ? free(domain) : quiet.filter((id) => id !== tv);
    out.push(domain ? { id: "inputs", state: "warn", need: "need_integration", domain, use } : { id: "inputs", state: "info", need: "inputs_none", use });
  }

  const list = hass?.states?.[from]?.attributes?.source_list;
  const launch = platformOf(hass, remote) === "androidtv_remote" ? remote : platformOf(hass, from) === "philips_js" ? from : Array.isArray(list) && list.some(isKnownApp) ? from : undefined;
  if (launch) out.push({ id: "apps", state: "ok", via: [launch] });
  else if (control) out.push({ id: "apps", state: "info", need: viaPlayer || platform === "roku" ? "apps_on" : "apps_none" });

  const app = (id: "kodi" | "youtube", domain: string, pack: string) => {
    const via = players.filter((p) => platformOf(hass, p) === domain);
    if (via.length) return void out.push({ id, state: "ok", via });
    const wanted = !!o.apps?.includes(pack);
    out.push({ id, state: wanted ? "warn" : "info", need: wanted ? "need_integration" : "opt_integration", domain, use: free(domain) });
  };
  app("kodi", "kodi", "org.xbmc.kodi");
  app("youtube", "youtube_on_tv", "com.google.android.youtube.tv");
  return out;
}
