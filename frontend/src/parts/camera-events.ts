// Sdílený díl (návrh 39, body 2–4): detekce kamer a záznamy z Médií HA.
// - Poslední detekce: z historie HA (binary_sensor osoba / auto / zvíře / pohyb – UniFi Protect, Frigate,
//   Reolink…), druh podle device_class, názvu a id entity.
// - Záznamy: zdroj v Médiích HA (media_source) – UniFi Protect a Frigate tam dávají události s náhledy a klipy.
// Nic tu nevyhodí výjimku: chyba = prázdný seznam.
import type { HassEntity, HomeAssistant } from "../core/types";

export type DetectKind = "person" | "car" | "animal" | "package" | "ring" | "motion";

export const DETECT_ICONS: Record<DetectKind, string> = {
  person: "mdi:account",
  car: "mdi:car",
  animal: "mdi:paw",
  package: "mdi:package-variant",
  ring: "mdi:bell-ring",
  motion: "mdi:motion-sensor",
};

/** Druh detekce podle device_class, id a názvu entity. */
export function detectKind(id: string, st?: HassEntity): DetectKind {
  const s = `${id} ${String(st?.attributes?.friendly_name ?? "")} ${String(st?.attributes?.device_class ?? "")}`.toLowerCase();
  if (/person|osob|people|human|face|obli/.test(s)) return "person";
  if (/vehicle|car\b|_car|auto|vozid|licen/.test(s)) return "car";
  if (/animal|pet|dog|cat|zv[ií]ř|pes|ko[cč]k|bird/.test(s)) return "animal";
  if (/package|parcel|bal[ií]k/.test(s)) return "package";
  if (/doorbell|ring|zvon/.test(s)) return "ring";
  return "motion";
}

export interface Detection {
  entity: string;
  kind: DetectKind;
  /** Začátek detekce (ms). */
  at: number;
}

const ON = new Set(["on", "detected", "home"]);

/** Začátky detekcí z odpovědi history/history_during_period (minimal_response, zkrácený zápis s/lu/lc). */
export function parseDetections(raw: unknown, states?: Record<string, HassEntity>): Detection[] {
  const out: Detection[] = [];
  if (!raw || typeof raw !== "object") return out;
  for (const [entity, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    let prev = "";
    for (const p of list as Record<string, unknown>[]) {
      const s = String(p?.s ?? p?.state ?? "");
      const tRaw = p?.lc ?? p?.lu ?? p?.last_changed;
      const at = typeof tRaw === "number" ? tRaw * 1000 : Date.parse(String(tRaw ?? ""));
      if (ON.has(s) && !ON.has(prev) && Number.isFinite(at)) out.push({ entity, kind: detectKind(entity, states?.[entity]), at });
      prev = s;
    }
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Právě probíhající detekce ze stavu (historie HA se zapisuje se zpožděním), bez opakování. */
export function withLive(list: Detection[], ids: string[], states?: Record<string, HassEntity>): Detection[] {
  const out = [...list];
  for (const id of ids) {
    const st = states?.[id];
    if (!st || !ON.has(String(st.state))) continue;
    const at = Date.parse(String(st.last_changed ?? ""));
    if (!Number.isFinite(at) || out.some((d) => d.entity === id && Math.abs(d.at - at) < 2000)) continue;
    out.push({ entity: id, kind: detectKind(id, st), at });
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Detekce za posledních `hours` hodin (nejnovější první). */
export async function loadDetections(hass: HomeAssistant | undefined, entities: string[], hours = 24, now = Date.now()): Promise<Detection[]> {
  const ids = entities.filter(Boolean);
  if (!hass?.callWS || !ids.length) return [];
  try {
    const raw = await hass.callWS<unknown>({
      type: "history/history_during_period",
      start_time: new Date(now - hours * 3600_000).toISOString(),
      entity_ids: ids,
      minimal_response: true,
      no_attributes: true,
      significant_changes_only: false,
    });
    return parseDetections(raw, hass.states);
  } catch {
    return [];
  }
}

// ---------- Záznamy (Média HA) ----------

export interface MediaItem {
  title: string;
  media_content_id: string;
  media_class?: string;
  can_play?: boolean;
  can_expand?: boolean;
  thumbnail?: string | null;
  children?: MediaItem[];
}

/** Zdroje záznamů, které Vi pozná v Médiích HA. */
export const RECORDING_SOURCES = ["unifiprotect", "frigate", "reolink"] as const;

/** Kořen záznamů: vlastní cesta, jinak první známý zdroj v Médiích HA (UniFi Protect, Frigate, Reolink). */
export async function recordingsRoot(hass: HomeAssistant | undefined, custom?: string): Promise<string | undefined> {
  if (custom) return custom;
  const root = await browseMedia(hass, "media-source://");
  const found = root?.children?.find((c) => RECORDING_SOURCES.some((s) => c.media_content_id.startsWith(`media-source://${s}`)));
  return found?.media_content_id;
}

export async function browseMedia(hass: HomeAssistant | undefined, id: string): Promise<MediaItem | undefined> {
  if (!hass?.callWS) return undefined;
  try {
    return await hass.callWS<MediaItem>({ type: "media_source/browse_media", media_content_id: id });
  } catch {
    return undefined;
  }
}

export async function resolveMedia(hass: HomeAssistant | undefined, id: string): Promise<string | undefined> {
  if (!hass?.callWS) return undefined;
  try {
    const r = await hass.callWS<{ url?: string }>({ type: "media_source/resolve_media", media_content_id: id });
    return r?.url || undefined;
  } catch {
    return undefined;
  }
}

/** Složka kamery ve zdroji: podle názvu kamery nebo id (bez ohledu na velikost písmen a diakritiku). */
export function matchCamera(items: MediaItem[] | undefined, entity: string, name: string): MediaItem | undefined {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const keys = [norm(name), norm(entity.replace(/^camera\./, ""))].filter(Boolean);
  return items?.find((c) => c.can_expand && keys.some((k) => norm(c.title) === k || norm(c.media_content_id).includes(k)));
}
