// Adresa obrázku z Médií HA (Obrázková karta, od návrhu 42 i obrázek schématu Energie a Bazénu).
// Adresy jsou podepsané, proto se drží jen v paměti.
import type { HomeAssistant } from "../core/types";

const CACHE = new Map<string, { url: string; at: number }>();
const BUSY = new Set<string>();
const TTL = 3_600_000;

/** Vrátí hotovou adresu; když ji ještě nemá (nebo je stará), vyžádá ji a po načtení zavolá `ready`. */
export function mediaUrl(hass: HomeAssistant | undefined, id: string, ready: () => void): string | undefined {
  if (!id.startsWith("media-source://")) return id;
  const hit = CACHE.get(id);
  if (hass?.callWS && (!hit || Date.now() - hit.at >= TTL) && !BUSY.has(id)) {
    BUSY.add(id);
    void hass
      .callWS({ type: "media_source/resolve_media", media_content_id: id })
      .then((r) => {
        const url = (r as { url?: string } | undefined)?.url;
        if (!url) return;
        CACHE.set(id, { url, at: Date.now() });
        ready();
      })
      .catch(() => undefined)
      .finally(() => BUSY.delete(id));
  }
  return hit?.url;
}
