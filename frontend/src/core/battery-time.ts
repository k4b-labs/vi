// Sdílený výpočet: za jak dlouho bude baterie nabitá nebo vybitá (Domácí baterie, pilulka Energie – koment O246).

export type BatteryPhase = "charging" | "discharging" | "idle";

/** Směr: nabíjí, vybíjí, nebo klid (pod 20 W). */
export function storagePhase(watts: number | undefined, invert = false): BatteryPhase | undefined {
  if (watts === undefined) return undefined;
  const w = invert ? -watts : watts;
  return w > 20 ? "charging" : w < -20 ? "discharging" : "idle";
}

/** Odhad času v minutách: do cíle při nabíjení, do rezervy při vybíjení. */
export function storageMinutes(o: { soc: number; watts: number; capacityKwh: number; target?: number; reserve?: number; phase: string | undefined }): number | undefined {
  const w = Math.abs(o.watts);
  if (!(o.capacityKwh > 0) || !(w > 20) || !Number.isFinite(o.soc)) return undefined;
  const pct = o.phase === "charging" ? (o.target ?? 100) - o.soc : o.phase === "discharging" ? o.soc - (o.reserve ?? 0) : NaN;
  if (!(pct > 0)) return undefined;
  return Math.round(((pct / 100) * o.capacityKwh * 1000 * 60) / w);
}

/** Delší odhad nic neříká (skoro nulový výkon). */
export const MAX_BATTERY_MINUTES = 48 * 60;

/** Doba slovy: „1 h 20 min“, „5 h“, „12 min“. */
export function minutesText(m: number, t: (key: string, vars?: Record<string, string>) => string): string {
  const h = Math.floor(m / 60);
  return h ? (m % 60 ? t("storage.hm", { h: String(h), m: String(m % 60) }) : t("storage.h", { h: String(h) })) : t("storage.m", { m: String(m) });
}
