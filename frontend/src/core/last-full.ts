// Kdy byla baterie naposledy plná (koment O240): z dlouhodobých statistik entity stavu nabití, ne z běhu
// automatizace – ta může proběhnout, a baterie se přesto nenabije (třeba zamčený střídač).
import { loadStatistics } from "./history";
import type { HomeAssistant } from "./types";

/** Od kolika procent se baterie bere jako plná (některé BMS končí na 99 %). */
export const FULL_FROM = 99;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const REFRESH = 30 * 60_000;

/** Konec poslední hodiny, kdy byla baterie plná; undefined = za poslední rok ani jednou. */
export async function findLastFull(hass: HomeAssistant | undefined, entity: string, now = Date.now()): Promise<number | undefined> {
  const to = Math.ceil(now / HOUR) * HOUR;
  const full = (p: { max?: number }) => (p.max ?? -1) >= FULL_FROM;
  const day = (await loadStatistics(hass, entity, to - 366 * DAY, to, "day")).filter(full).pop();
  if (!day) return undefined;
  // Den přechodu času má 25 hodin; hodina navíc patří už dalšímu dni a plná v ní být nemusí.
  const hour = (await loadStatistics(hass, entity, day.t, Math.min(to, day.t + 25 * HOUR), "hour")).filter(full).pop();
  return Math.min(now, (hour?.t ?? day.t) + HOUR);
}

/** Drží nalezený čas pro kartu; při plné baterii je to teď. */
export class LastFull {
  private data = new Map<string, { at: number; time?: number; done: boolean }>();
  constructor(private changed: () => void) {}

  get(hass: HomeAssistant | undefined, entity: string): string | undefined {
    const now = Date.now();
    const hit = this.data.get(entity);
    const soc = Number(hass?.states?.[entity]?.state || NaN);
    if (soc >= FULL_FROM) {
      this.data.set(entity, { at: hit?.at ?? 0, time: now, done: true });
      return new Date(now).toISOString();
    }
    if (hass && (!hit || now - hit.at > REFRESH)) {
      this.data.set(entity, { at: now, time: hit?.time, done: hit?.done ?? false });
      void findLastFull(hass, entity, now).then(
        (t) => {
          // Čas zachycený přímo na kartě je novější než statistika z poslední celé hodiny.
          const known = this.data.get(entity)?.time;
          const time = Math.max(t ?? 0, known ?? 0) || undefined;
          this.data.set(entity, { at: now, time, done: true });
          if (time !== hit?.time || !hit?.done) this.changed();
        },
        () => undefined,
      );
    }
    const time = this.data.get(entity)?.time;
    return time ? new Date(time).toISOString() : undefined;
  }
}
