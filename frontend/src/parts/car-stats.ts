// Výpočty statistik karty Auto (návrh 44): čisté funkce nad dlouhodobými statistikami HA (core/history.ts).
// Tankování = skok hladiny nahoru, nabíjecí relace = souvislý růst baterie, spotřeba = úbytek baterie / nádrže
// proti ujetým km. Co se nedá spočítat (chybí kapacita, objem, tachometr), vrací undefined.
import type { StatPoint } from "../core/history";

export type CarPeriod = "day" | "week" | "month" | "year" | "custom";
export const CAR_PERIODS: CarPeriod[] = ["day", "week", "month", "year", "custom"];
export type Unit = "hour" | "day" | "month";

export interface Win {
  from: number;
  to: number;
  unit: Unit;
}

const DAY = 86400_000;

/** Okno období; vlastní rozmezí z dat „RRRR-MM-DD“ (obě včetně). */
export function periodOf(p: CarPeriod, now = Date.now(), custom?: { from?: string; to?: string }): Win {
  const d = new Date(now);
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (p === "day") return { from: midnight, to: midnight + DAY, unit: "hour" };
  if (p === "week") return { from: midnight - 6 * DAY, to: midnight + DAY, unit: "day" };
  if (p === "year") return { from: new Date(d.getFullYear(), d.getMonth() - 11, 1).getTime(), to: midnight + DAY, unit: "month" };
  if (p === "custom") {
    const a = Date.parse(`${custom?.from ?? ""}T00:00:00`);
    const b = Date.parse(`${custom?.to ?? ""}T00:00:00`);
    const from = Number.isFinite(a) ? a : midnight - 29 * DAY;
    const to = Math.max(from + DAY, (Number.isFinite(b) ? b : midnight) + DAY);
    const days = (to - from) / DAY;
    return { from, to, unit: days <= 2 ? "hour" : days <= 92 ? "day" : "month" };
  }
  return { from: midnight - 29 * DAY, to: midnight + DAY, unit: "day" };
}

export function bucketOf(t: number, unit: Unit): number {
  const d = new Date(t);
  if (unit === "month") return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  if (unit === "day") return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()).getTime();
}

export function buckets(w: Win): number[] {
  const out: number[] = [];
  let t = bucketOf(w.from, w.unit);
  while (t < w.to && out.length < 800) {
    out.push(t);
    const d = new Date(t);
    t = w.unit === "month" ? new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() : w.unit === "day" ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() : t + 3600_000;
  }
  return out;
}

/** Hodnota bodu: průměr, jinak stav. */
export const val = (p: StatPoint): number | undefined => p.mean ?? p.state;

/** Součet do úseků období. */
export function sumByBucket(items: { t: number; v: number }[], w: Win): number[] {
  const keys = buckets(w);
  const out = keys.map(() => 0);
  const at = new Map(keys.map((k, i) => [k, i]));
  for (const x of items) {
    const i = at.get(bucketOf(x.t, w.unit));
    if (i !== undefined) out[i] += x.v;
  }
  return out;
}

/** Přírůstky čítače (tachometr, energie): change ze statistik, jinak rozdíl sousedních stavů. */
export function increments(points: StatPoint[]): { t: number; v: number }[] {
  const out: { t: number; v: number }[] = [];
  let prev: number | undefined;
  for (const p of points) {
    const cur = p.state ?? p.mean;
    const v = p.change ?? (cur !== undefined && prev !== undefined ? cur - prev : undefined);
    if (cur !== undefined) prev = cur;
    if (v !== undefined && v > 0) out.push({ t: p.t, v });
  }
  return out;
}

/** Úbytky úrovně v % (spotřebováno). */
export function drops(points: StatPoint[]): { t: number; v: number }[] {
  const out: { t: number; v: number }[] = [];
  let prev: number | undefined;
  for (const p of points) {
    const v = val(p);
    if (v === undefined) continue;
    if (prev !== undefined && prev - v > 0.05) out.push({ t: p.t, v: prev - v });
    prev = v;
  }
  return out;
}

export interface Session {
  start: number;
  hours: number;
  from: number;
  to: number;
  kwh?: number;
  /** Rychlonabíjení (průměr nad 22 kW). */
  dc: boolean;
}

/** Nabíjecí relace z hodinové úrovně baterie. */
export function sessions(level: StatPoint[], capacity?: number): Session[] {
  const out: Session[] = [];
  let cur: { start: number; from: number; to: number; hours: number } | undefined;
  let prev: StatPoint | undefined;
  const close = () => {
    if (cur && cur.to - cur.from >= 3) {
      const kwh = capacity ? ((cur.to - cur.from) / 100) * capacity : undefined;
      out.push({ ...cur, kwh, dc: kwh !== undefined && kwh / cur.hours > 22 });
    }
    cur = undefined;
  };
  for (const p of level) {
    const v = val(p);
    const pv = prev ? val(prev) : undefined;
    if (v !== undefined && pv !== undefined && v - pv >= 0.5) {
      if (!cur) cur = { start: p.t, from: pv, to: v, hours: 1 };
      else {
        cur.to = v;
        cur.hours += 1;
      }
    } else close();
    if (v !== undefined) prev = p;
  }
  close();
  return out;
}

export interface Refuel {
  t: number;
  pct: number;
  litres?: number;
  odometer?: number;
  /** l/100 km do dalšího tankování. */
  consumption?: number;
}

/** Tankování ze skoků hladiny; spotřeba mezi dvěma tankováními z úbytku a tachometru. */
export function refuels(fuel: StatPoint[], tank?: number, odometer: StatPoint[] = []): Refuel[] {
  const odoAt = (t: number) => {
    let v: number | undefined;
    for (const p of odometer) {
      if (p.t > t) break;
      v = p.state ?? p.mean ?? v;
    }
    return v;
  };
  const marks: { i: number; t: number; pct: number }[] = [];
  const list = fuel.filter((p) => val(p) !== undefined);
  for (let i = 1; i < list.length; i++) {
    const d = val(list[i])! - val(list[i - 1])!;
    if (d < 8) continue;
    const last = marks[marks.length - 1];
    if (last && i - last.i <= 1) {
      last.pct += d;
      last.i = i;
    } else marks.push({ i, t: list[i].t, pct: d });
  }
  return marks.map((m, k) => {
    const next = marks[k + 1];
    const r: Refuel = { t: m.t, pct: m.pct, litres: tank ? (m.pct / 100) * tank : undefined, odometer: odoAt(m.t) };
    const end = next ? next.i - 1 : list.length - 1;
    const used = val(list[m.i])! - val(list[end])!;
    const a = odoAt(m.t);
    const b = odoAt(list[end].t);
    if (tank && a !== undefined && b !== undefined && b - a >= 20 && used > 0) r.consumption = (((used / 100) * tank) / (b - a)) * 100;
    return r;
  });
}

/** Zápis knihy tankování. */
export interface FuelEntry {
  id: string;
  date: string;
  odometer?: number;
  litres: number;
  price?: number;
}

/** Spotřeba mezi zápisy (litry zápisu / km od předchozího). */
export function logConsumption(entries: FuelEntry[]): (FuelEntry & { consumption?: number })[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || (a.odometer ?? 0) - (b.odometer ?? 0));
  return sorted.map((e, i) => {
    const p = sorted[i - 1];
    const km = p?.odometer !== undefined && e.odometer !== undefined ? e.odometer - p.odometer : 0;
    return { ...e, consumption: km >= 20 ? (e.litres / km) * 100 : undefined };
  });
}

/** Podíl času v pásmech nabití: pod 20 %, 20–80 %, nad 80 %. */
export function levelHabits(level: StatPoint[]): { low: number; mid: number; high: number } | undefined {
  const vals = level.map(val).filter((v): v is number => v !== undefined);
  if (!vals.length) return undefined;
  const share = (f: (v: number) => boolean) => Math.round((vals.filter(f).length / vals.length) * 100);
  const low = share((v) => v < 20);
  const high = share((v) => v > 80);
  return { low, high, mid: Math.max(0, 100 - low - high) };
}

/** Ztráta při stání: úbytek % v hodinách bez ujetých km, přepočtený na den. */
export function standbyDrain(level: StatPoint[], odometer: StatPoint[], unitHours = 1): number | undefined {
  const moved = new Set(increments(odometer).map((x) => bucketOf(x.t, "hour")));
  let lost = 0;
  let hours = 0;
  let prev: StatPoint | undefined;
  for (const p of level) {
    const v = val(p);
    const pv = prev ? val(prev) : undefined;
    if (v !== undefined && pv !== undefined && !moved.has(bucketOf(p.t, "hour")) && v <= pv) {
      lost += pv - v;
      hours += unitHours;
    }
    if (v !== undefined) prev = p;
  }
  return hours >= 24 ? (lost / hours) * 24 : undefined;
}

/** Dojezd přepočtený na 100 % (stárnutí baterie): po dnech. */
export function fullRange(range: StatPoint[], level: StatPoint[]): { t: number; v: number }[] {
  const lv = new Map(level.map((p) => [p.t, val(p)]));
  const days = new Map<number, number[]>();
  for (const p of range) {
    const r = val(p);
    const l = lv.get(p.t);
    if (r === undefined || l === undefined || l < 20) continue;
    const d = bucketOf(p.t, "day");
    days.set(d, [...(days.get(d) ?? []), (r / l) * 100]);
  }
  return [...days.entries()].sort((a, b) => a[0] - b[0]).map(([t, xs]) => ({ t, v: xs.reduce((s, x) => s + x, 0) / xs.length }));
}

/** Rozdíl nejvyššího a nejnižšího článku v mV (vstup ve V nebo mV). */
export function cellDelta(min: number | undefined, max: number | undefined): number | undefined {
  if (min === undefined || max === undefined) return undefined;
  const d = max - min;
  return Math.round(Math.abs(max) > 100 ? d : d * 1000);
}

export const sum = (xs: number[]): number => xs.reduce((s, x) => s + x, 0);
