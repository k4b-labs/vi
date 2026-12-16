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

/** Historie doplněná o aktuální stav (a oříznutá na období). */
export function withCurrent(points: Point[], state: string | undefined, hours: number, now = Date.now()): Point[] {
  const from = now - hours * 3600_000;
  const out = points.filter((p) => p.t >= from - 3600_000);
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
    return withCurrent(this.data.get(`${id}.${attr ?? ""}`) ?? [], now, hours);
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
  period: "5minute" | "hour" | "day" | "week" | "month",
): Promise<StatPoint[]> {
  if (!hass?.callWS || !entity) return [];
  const key = `${entity}|${from}|${to}|${period}`;
  let failed = false;
  const now = Date.now();
  const hit = statCache.get(key);
  if (hit && now - hit.at < TTL) return hit.loading ?? hit.points;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  const loading = hass
    .callWS<Record<string, { start: number | string; mean?: number; min?: number; max?: number; change?: number; state?: number }[]>>({
      type: "recorder/statistics_during_period",
      start_time: new Date(from).toISOString(),
      end_time: new Date(to).toISOString(),
      statistic_ids: [entity],
      period,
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
    )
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
