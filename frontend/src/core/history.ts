// Sdílený díl: historie entit pro grafy (karta Senzor, 24. 11. 2026; později Přepínač, Topení,
// Energie). Načte se přes WebSocket HA (history/history_during_period, minimální odpověď), uloží se
// do mezipaměti na 5 minut a nový stav z hass se přidá na konec. Bez spojení prázdná historie, nikdy výjimka.
import type { HomeAssistant } from "./types";

export interface Point {
  /** Čas v ms. */
  t: number;
  /** Číslo, nebo NaN u textového stavu. */
  v: number;
  /** Původní stav (binární senzor: on / off). */
  s: string;
}

interface Entry {
  at: number;
  points: Point[];
  loading?: Promise<Point[]>;
}

const cache = new Map<string, Entry>();
const TTL = 5 * 60_000;

const toPoint = (s: string, t: number): Point => ({ t, v: s.trim() === "" ? NaN : Number(s), s });

/** Naposledy načtené body (i starší než mezipaměť dovolí), než dorazí nové: nový náhled v editoru neproblikne. */
export const lastHistory = (entity: string, hours: number, attr?: string): Point[] => cache.get(`${entity}|${hours}|${attr ?? ""}`)?.points ?? [];

/** Body historie entity za posledních `hours` hodin (z mezipaměti, jinak se načtou). */
export async function loadHistory(hass: HomeAssistant | undefined, entity: string, hours: number, now = Date.now(), attr?: string): Promise<Point[]> {
  if (!hass?.callWS || !entity) return [];
  const key = `${entity}|${hours}|${attr ?? ""}`;
  let failed = false;
  const hit = cache.get(key);
  if (hit && now - hit.at < TTL) return hit.loading ?? hit.points;
  const start = new Date(now - hours * 3600_000).toISOString();
  const loading = hass
    .callWS<Record<string, { s: string; lu: number; a?: Record<string, unknown> }[]>>({
      type: "history/history_during_period",
      start_time: start,
      entity_ids: [entity],
      // Atribut (např. aktuální teplota termostatu) potřebuje úplné záznamy s atributy.
      minimal_response: !attr,
      no_attributes: !attr,
      significant_changes_only: false,
    })
    .then((r) => {
      let last = "";
      return (r?.[entity] ?? [])
        .map((p) => {
          // Atribut se posílá jen při změně; jinak platí poslední známá hodnota.
          if (attr && p.a && p.a[attr] !== undefined) last = String(p.a[attr]);
          return toPoint(attr ? last : String(p.s), Math.round(Number(p.lu) * 1000));
        })
        .filter((p) => Number.isFinite(p.t));
    })
    .catch(() => {
      failed = true;
      return hit?.points ?? ([] as Point[]);
    });
  cache.set(key, { at: now, points: hit?.points ?? [], loading });
  const points = await loading;
  // Mezitím začal novější dotaz na stejný klíč: jeho záznam v cache se nepřepisuje.
  if (cache.get(key)?.loading !== loading) return points;
  // Chyba se neukládá jako úspěch na 5 minut: příští pokus se zeptá znovu a zatím zůstanou předchozí body.
  if (failed) {
    if (hit) cache.set(key, hit);
    else cache.delete(key);
  } else cache.set(key, { at: now, points });
  return points;
}

/**
 * Body od začátku období (s hodinou rezervy). Když je poslední starší změna dávno před začátkem, platí její hodnota
 * od začátku období: hodnota, která se celou dobu nezměnila, je rovná čára, ne tečka na konci.
 */
export function sinceWithCarry(points: Point[], from: number): Point[] {
  const out = points.filter((p) => p.t >= from - 3600_000);
  if (out.length && out[0].t <= from) return out;
  let prev: Point | undefined;
  for (const p of points) if (p.t < from - 3600_000 && (!prev || p.t > prev.t)) prev = p;
  return prev ? [{ ...prev, t: from }, ...out] : out;
}

/** Historie doplněná o aktuální stav (a oříznutá na období). */
export function withCurrent(points: Point[], state: string | undefined, hours: number, now = Date.now()): Point[] {
  const from = now - hours * 3600_000;
  const out = sinceWithCarry(points, from);
  if (state !== undefined) out.push(toPoint(state, now));
  return out;
}

export interface Stats {
  min: number;
  max: number;
  mean: number;
  first: number;
  last: number;
}

/** Minimum, maximum, průměr (vážený časem) a první a poslední hodnota; undefined bez čísel. */
export function statsOf(points: Point[]): Stats | undefined {
  const nums = points.filter((p) => Number.isFinite(p.v));
  if (!nums.length) return undefined;
  let min = Infinity;
  let max = -Infinity;
  let area = 0;
  let span = 0;
  nums.forEach((p, i) => {
    min = Math.min(min, p.v);
    max = Math.max(max, p.v);
    const next = nums[i + 1];
    if (next) {
      const dt = Math.max(0, next.t - p.t);
      area += p.v * dt;
      span += dt;
    }
  });
  return { min, max, mean: span > 0 ? area / span : nums[nums.length - 1].v, first: nums[0].v, last: nums[nums.length - 1].v };
}

/** Pro testy. */
export function _clearHistory(): void {
  statCache?.clear();
  cache.clear();
}

/**
 * Historie pro kartu (Termostat, později další): načte body entit za období a kartu překreslí.
 * Znovu načte po změně entit nebo období, jinak nejvýš jednou za 5 minut.
 */
export class HistoryLoader {
  private data = new Map<string, Point[]>();
  private key = "";
  private at = 0;
  private seq = 0;

  constructor(private redraw: () => void) {}

  /** Položky: entita a volitelně atribut (aktuální teplota termostatu). */
  update(hass: HomeAssistant | undefined, items: { id: string; attr?: string }[], hours: number): void {
    const list = items.filter((x) => !!x.id);
    if (!list.length || !hass) {
      this.seq++;   // rozběhnutý dotaz už nic nezapíše; návrat ke stejné sadě se načte znovu
      this.key = "";
      return;
    }
    const key = `${list.map((x) => `${x.id}.${x.attr ?? ""}`).join(",")}|${hours}`;
    if (key === this.key && Date.now() - this.at < 5 * 60_000) return;
    this.key = key;
    this.at = Date.now();
    const seq = ++this.seq;
    void Promise.all(list.map(async (x) => [`${x.id}.${x.attr ?? ""}`, await loadHistory(hass, x.id, hours, Date.now(), x.attr)] as const)).then((res) => {
      if (seq !== this.seq) return;   // novější dotaz už běží: stará odpověď data nepřepíše
      for (const [k, pts] of res) this.data.set(k, pts);
      this.redraw();
    });
  }

  points(hass: HomeAssistant | undefined, id: string, hours: number, attr?: string): Point[] {
    const st = hass?.states?.[id];
    const now = attr ? (st?.attributes?.[attr] === undefined ? undefined : String(st.attributes[attr])) : st?.state;
    return withCurrent(this.data.get(`${id}.${attr ?? ""}`) ?? lastHistory(id, hours, attr), now, hours);
  }
}

/** Úsek dlouhodobé statistiky HA (recorder/statistics_during_period). */
export interface StatPoint {
  t: number;
  mean?: number;
  min?: number;
  max?: number;
  change?: number;
  state?: number;
}

type StatPeriod = "5minute" | "hour" | "day" | "week" | "month";

const HOUR = 3600_000;

/** Přírůstek neodpovídá stavu měřiče: součet HA k němu přičetl celý stav znovu (`prev` = stav na konci předchozího úseku). */
function falseReset(p: StatPoint, prev: number | undefined): boolean {
  if (p.change === undefined || p.state === undefined) return false;
  if (prev === undefined) return p.state > 0 && p.change > 0.5 * p.state;
  if (prev <= 0) return false;
  return p.change - (p.state >= prev ? p.state - prev : p.state) > 0.5 * prev;
}

const usable = (points: StatPoint[]) => points.filter((p) => p.change !== undefined && p.state !== undefined);

/**
 * Oprava hodinových přírůstků po falešném vynulování měřiče (koment O172). Když měřič (často šablona sečtená z víc entit)
 * na chvíli spadne, HA to bere jako nový začátek a k součtu přičte celý jeho stav: den místo 40 kWh ukáže desetitisíce.
 * Stav na konci hodiny je přitom správný. Skutečné vynulování (denní měřič o půlnoci) stav sníží a zůstane.
 */
export function repairHours(points: StatPoint[], prev?: number): StatPoint[] {
  let last = prev;
  return points.map((p) => {
    if (p.change === undefined || p.state === undefined) return p;
    const b = last;
    last = p.state;
    if (!falseReset(p, b)) return p;
    return { ...p, change: b === undefined ? undefined : p.state >= b ? p.state - b : p.state };
  });
}

/** Je co opravovat? Denní měřič po dnech (přírůstek = stav) je v pořádku. */
export function needsRepair(points: StatPoint[]): boolean {
  const list = usable(points);
  if (list.length >= 3 && list.every((p) => Math.abs(p.change! - p.state!) <= 0.05 * Math.abs(p.state!))) return false;
  return list.some((p, i) => falseReset(p, i ? list[i - 1].state : undefined));
}

/** Delší úseky opravené o rozdíl, který vyšel po hodinách. `hours` začínají aspoň hodinu před prvním úsekem. */
export function repairByHours(points: StatPoint[], hours: StatPoint[]): StatPoint[] {
  const first = points[0]?.t ?? 0;
  const older = usable(hours.filter((h) => h.t < first)).pop()?.state;
  const own = hours.filter((h) => h.t >= first);
  // Nic staršího = nový měřič, který začal od nuly.
  const fixed = repairHours(own, older ?? 0);
  const off = points.map(() => 0);
  let k = 0;
  own.forEach((h, i) => {
    while (k + 1 < points.length && points[k + 1].t <= h.t) k++;
    if (h.change !== undefined && fixed[i].change !== undefined) off[k] += fixed[i].change! - h.change;
  });
  return points.map((p, i) => (p.change !== undefined && off[i] ? { ...p, change: p.change + off[i] } : p));
}

/** Dlouhé období bez hodinových dat: jen měřič, který se sám nenuluje (stav v celém okně neklesá, aspoň 5 úseků). */
export function repairByState(points: StatPoint[]): StatPoint[] {
  const list = usable(points);
  if (list.length < 5 || list.some((p, i) => i > 0 && p.state! < 0.995 * list[i - 1].state!)) return points;
  const before = new Map(list.map((p, i) => [p, i ? list[i - 1].state : undefined]));
  return points.map((p) => {
    if (!before.has(p)) return p;
    const b = before.get(p);
    return { ...p, change: b !== undefined ? p.state! - b : falseReset(p, undefined) ? undefined : p.change };
  });
}

/** Do kolika dní se vadné součty opravují podle hodin (víc by znamenalo tisíce řádků). */
const HOURS_MAX = 130 * 24 * HOUR;

const statCache = new Map<string, { at: number; points: StatPoint[]; loading?: Promise<StatPoint[]> }>();

/**
 * Dlouhodobé statistiky entity (karta Graf: delší období a sloupce po dnech; rychlejší než historie
 * a sahají dál než 10 dní). Jen entity se state_class; jinak prázdné pole. Mezipaměť 5 minut.
 */
export async function loadStatistics(
  hass: HomeAssistant | undefined,
  entity: string,
  from: number,
  to: number,
  period: StatPeriod,
): Promise<StatPoint[]> {
  if (!hass?.callWS || !entity) return [];
  const key = `${entity}|${from}|${to}|${period}`;
  let failed = false;
  const now = Date.now();
  const hit = statCache.get(key);
  if (hit && now - hit.at < TTL) return hit.loading ?? hit.points;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  const load = (a: number, b: number, step: StatPeriod) =>
    hass.callWS!<Record<string, { start: number | string; mean?: number; min?: number; max?: number; change?: number; state?: number }[]>>({
      type: "recorder/statistics_during_period",
      start_time: new Date(a).toISOString(),
      end_time: new Date(b).toISOString(),
      statistic_ids: [entity],
      period: step,
      types: ["mean", "min", "max", "change", "state"],
    })
    .then((r) =>
      (Array.isArray(r?.[entity]) ? r[entity] : [])
        .map((p) => ({
          t: typeof p.start === "number" ? (p.start < 1e12 ? p.start * 1000 : p.start) : Date.parse(String(p.start)),
          mean: num(p.mean),
          min: num(p.min),
          max: num(p.max),
          change: num(p.change),
          state: num(p.state),
        }))
        .filter((p) => Number.isFinite(p.t)),
    );
  const loading = load(from, to, period)
    .then(async (pts) => {
      if (!needsRepair(pts)) return pts;
      const first = pts[0].t;
      if (period !== "5minute" && to - first > HOURS_MAX) return repairByState(pts);
      const hours = await load(first - 3 * HOUR, to, "hour").catch(() => [] as StatPoint[]);
      if (!hours.length) return period === "hour" || period === "5minute" ? repairHours(pts) : repairByState(pts);
      return period === "5minute" ? repairHours(pts, usable(hours.filter((h) => h.t < first)).pop()?.state) : repairByHours(pts, hours);
    })
    .catch(() => {
      failed = true;
      return hit?.points ?? ([] as StatPoint[]);
    });
  statCache.set(key, { at: now, points: hit?.points ?? [], loading });
  const points = await loading;
  if (statCache.get(key)?.loading !== loading) return points;
  // Chyba se neukládá jako úspěch na 5 minut.
  if (failed) {
    if (hit) statCache.set(key, hit);
    else statCache.delete(key);
  } else statCache.set(key, { at: now, points });
  return points;
}
