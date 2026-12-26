// Sdílený díl: kdy se stav entity opravdu změnil (koment O349). HA počítá last_changed i od návratu z nedostupnosti
// (výpadek Wi-Fi zásuvky, restart HA), uživatele ale zajímá poslední přechod mezi skutečnými stavy (vypnuto → zapnuto).
// Díl ho najde v historii HA; než dorazí, nebo bez historie platí last_changed. Každá karta s „před 5 min“ ho bere odsud.
import type { HassEntity, HomeAssistant } from "./types";

/** Přišel přesnější čas změny: karty se překreslí. */
export const CHANGED_AT_EVENT = "vi-changed-at";

/** Karta právě vypsala „před 5 min“: základ karet ji pak překreslí, jinak by „nyní“ zůstalo viset do změny entity. */
let used = false;
export const noteRelTime = (): void => void (used = true);
export function takeRelTime(): boolean {
  const u = used;
  used = false;
  return u;
}

const DAYS = 10;
const GONE = new Set(["unavailable", "unknown", ""]);

interface Known {
  state: string;
  at: string;
  /** last_changed, pro které je historie načtená. */
  seen: string;
}
const known = new Map<string, Known>();

/** Začátek posledního skutečného stavu; nedostupnost uvnitř stejného stavu se přeskočí. */
export function realChange(points: { s: string; t: number }[]): { state: string; t: number } | undefined {
  let out: { state: string; t: number } | undefined;
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    if (GONE.has(p.s)) continue;
    if (out && p.s !== out.state) break;
    out = { state: p.s, t: p.t };
  }
  return out;
}

export function changedAt(st: HassEntity | undefined, hass: HomeAssistant | undefined): string | undefined {
  const seen = st?.last_changed;
  // Číselné čidlo se mění pořád, historie by byla zbytečně velká.
  if (!st || !seen || !hass?.callWS || (st.state !== "" && Number.isFinite(Number(st.state)))) return seen;
  const id = st.entity_id;
  const old = known.get(id);
  if (old?.seen === seen) return old.at;
  const now: Known = old && (GONE.has(st.state) || st.state === old.state) ? { ...old, seen } : { state: st.state, at: seen, seen };
  known.set(id, now);
  void (async () => {
    try {
      const got = await hass.callWS!<Record<string, { s: string; lu: number; lc?: number }[]>>({
        type: "history/history_during_period",
        start_time: new Date(Date.now() - DAYS * 86_400_000).toISOString(),
        entity_ids: [id],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      const list = Array.isArray(got?.[id]) ? got[id] : [];
      // Poslední změna ještě nemusí být v databázi, proto se přidá z hass.
      const points = list.map((p) => ({ s: String(p.s), t: Number(p.lc ?? p.lu) * 1000 })).filter((p) => Number.isFinite(p.t) && p.t < Date.parse(seen));
      const r = realChange([...points, { s: st.state, t: Date.parse(seen) }]);
      if (!r || !Number.isFinite(r.t) || known.get(id) !== now) return;
      const at = new Date(r.t).toISOString();
      if (at === now.at) return;
      known.set(id, { state: r.state, at, seen });
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CHANGED_AT_EVENT, { detail: id }));
    } catch {
      // Bez historie platí last_changed.
    }
  })();
  return now.at;
}
