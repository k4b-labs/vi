// Sdílený díl: časové řady pro kartu Graf (30. 11. 2026, průzkum docs/vyzkum/graf.md).
// Období (klouzavé i kalendářní), seskupení do úseků (hodina, den, týden, měsíc) s funkcí
// průměr / min / max / součet / poslední / rozdíl a redukce bodů na šířku grafu (zachová špičky),
// aby graf běžel plynule i na tabletu s Chrome 119. Nový díl: mini graf (parts/graph.ts) pracuje
// jen s klouzavým obdobím a bez seskupení. Nikdy nevyhodí výjimku.
import type { Point } from "./history";

export type PeriodId = "1h" | "6h" | "24h" | "48h" | "7d" | "30d" | "90d" | "365d" | "today" | "week" | "month" | "year";
export type GroupUnit = "5minute" | "hour" | "day" | "week" | "month";
export type GroupFunc = "avg" | "min" | "max" | "sum" | "last" | "delta";

export const PERIODS: PeriodId[] = ["1h", "6h", "24h", "48h", "7d", "30d", "90d", "365d", "today", "week", "month", "year"];
export const GROUP_UNITS: GroupUnit[] = ["5minute", "hour", "day", "week", "month"];
export const GROUP_FUNCS: GroupFunc[] = ["avg", "min", "max", "sum", "last", "delta"];

const H = 3600_000;
const ROLLING: Partial<Record<PeriodId, number>> = { "1h": 1, "6h": 6, "24h": 24, "48h": 48, "7d": 168, "30d": 720, "90d": 2160, "365d": 8760 };

export interface TimeWindow {
  from: number;
  to: number;
  /** Kalendářní období (dnes, týden, měsíc): konec je v budoucnosti. */
  calendar: boolean;
  /** Zarovnané na celé úseky (alignWindow): konec může být v budoucnosti, i když okno není kalendářní. */
  aligned?: boolean;
}

export const isPeriod = (p: unknown): p is PeriodId => typeof p === "string" && (PERIODS as string[]).includes(p);

/** Začátek dne, týdne (pondělí) nebo měsíce v místním čase. */
export function startOf(t: number, unit: "day" | "week" | "month"): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  if (unit === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (unit === "month") d.setDate(1);
  return d.getTime();
}

/** Další hranice úseku (kalendářní u dne, týdne a měsíce – i přes změnu času). */
export function nextStart(t: number, unit: GroupUnit): number {
  if (unit === "5minute") return t + 5 * 60_000;
  if (unit === "hour") return t + H;
  const d = new Date(t);
  if (unit === "day") d.setDate(d.getDate() + 1);
  else if (unit === "week") d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return d.getTime();
}

/** Míra vyhlazení: false = vypnuté, light / strong, jinak střední. */
export type SmoothLevel = boolean | "light" | "strong";

/**
 * Vyhlazení řady pro hladkou čáru (návrh 22, bod 1, Graf, Senzor, Termostat): průměr po úsecích.
 * Počet bodů podle míry (Slabé 60 / Střední 24 / Silné 12 na okno), nebo body za hodinu (* points_per_hour). Mimo „vypnuto“ nikdy víc než 1200 bodů.
 */
export function smoothSeries(points: Point[], from: number, to: number, level: SmoothLevel | undefined, pph?: number, windowMs = to - from): Point[] {
  if (level === false || to <= from) return points;
  const n = pph && pph > 0 ? (pph * (to - from)) / H : ((level === "light" ? 60 : level === "strong" ? 12 : 24) * (to - from)) / Math.max(1, windowMs);
  return smoothPoints(points, from, to, Math.min(1200, Math.max(2, Math.round(n))));
}

/** Vlastní délka období v hodinách (návrh 22: např. 0,2 h = 12 min, jako hours_to_show). */
export function hoursWindow(hours: number, now = Date.now()): TimeWindow {
  return { from: now - hours * H, to: now, calendar: false };
}

/**
 * Vlastní délka v měsících (koment O195). `whole` (sloupce): celé kalendářní měsíce včetně tohoto; jinak
 * od stejného dne před `months` měsíci do teď. `back` = posun do minulosti o tolik celých období.
 */
export function monthsWindow(months: number, now = Date.now(), whole = false, back = 0): TimeWindow {
  const m = Math.max(1, Math.round(months));
  const move = (t: number, n: number) => {
    const d = new Date(t);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return d.getTime();
  };
  if (!whole) return { from: move(now, -m * (back + 1)), to: move(now, -m * back), calendar: false };
  const next = nextStart(startOf(now, "month"), "month");
  return { from: move(next, -m * (back + 1)), to: move(next, -m * back), calendar: false, aligned: true };
}

/**
 * Posun okna o `steps` celých období (záporné = do minulosti, návrh 22 bod 2). Kalendářní období
 * se posouvá po dnech, týdnech, měsících nebo letech (i přes změnu času), klouzavé o svou délku.
 */
export function shiftWindow(w: TimeWindow, p: PeriodId | undefined, steps: number): TimeWindow {
  if (!steps) return w;
  const unit = p === "today" ? "day" : p === "week" ? "week" : p === "month" ? "month" : p === "year" ? "year" : undefined;
  if (!unit) {
    const len = w.to - w.from;
    return { from: w.from + steps * len, to: w.to + steps * len, calendar: w.calendar };
  }
  const move = (t: number) => {
    const d = new Date(t);
    if (unit === "day") d.setDate(d.getDate() + steps);
    else if (unit === "week") d.setDate(d.getDate() + 7 * steps);
    else if (unit === "month") d.setMonth(d.getMonth() + steps);
    else d.setFullYear(d.getFullYear() + steps);
    return d.getTime();
  };
  return { from: move(w.from), to: move(w.to), calendar: w.calendar };
}

/** Výřez okna (přiblížení, návrh 22 bod 2): `a` a `b` jsou podíly 0–1 délky okna. */
export function zoomWindow(w: TimeWindow, a: number, b: number): TimeWindow {
  const len = w.to - w.from;
  return { from: w.from + a * len, to: w.from + b * len, calendar: w.calendar, ...(w.aligned ? { aligned: true } : {}) };
}

/** Okno grafu pro období; kalendářní období končí koncem dne / týdne / měsíce. */
export function periodWindow(p: PeriodId, now = Date.now()): TimeWindow {
  const h = ROLLING[p];
  if (h) return { from: now - h * H, to: now, calendar: false };
  if (p === "year") {
    // Tento rok (návrh 21, bod 9): od 1. ledna do konce roku.
    const y = new Date(now).getFullYear();
    return { from: new Date(y, 0, 1).getTime(), to: new Date(y + 1, 0, 1).getTime(), calendar: true };
  }
  const unit = p === "today" ? "day" : p === "week" ? "week" : "month";
  const from = startOf(now, unit);
  return { from, to: nextStart(from, unit), calendar: true };
}

/** Předchozí okno stejné délky (porovnání: včera, minulý týden…). */
export function previousWindow(w: TimeWindow): TimeWindow {
  if (!w.calendar) return { from: w.from - (w.to - w.from), to: w.from, calendar: false };
  const len = w.to - w.from;
  // Rok a měsíc: předchozí kalendářní rok / měsíc, jinak stejná délka.
  if (len > 300 * 24 * H) {
    const d = new Date(w.from);
    d.setFullYear(d.getFullYear() - 1);
    return { from: d.getTime(), to: w.from, calendar: true };
  }
  if (len > 20 * 24 * H) {
    const d = new Date(w.from);
    d.setMonth(d.getMonth() - 1);
    return { from: d.getTime(), to: w.from, calendar: true };
  }
  return { from: w.from - len, to: w.from, calendar: true };
}

/** Rozumné seskupení pro sloupce: do 2 dnů po hodinách, do 5 týdnů po dnech, do 4 měsíců po týdnech,
 *  delší (rok) po měsících. */
export function autoUnit(w: TimeWindow): GroupUnit {
  const span = w.to - w.from;
  if (span <= 2 * 24 * H) return "hour";
  if (span <= 35 * 24 * H) return "day";
  if (span <= 120 * 24 * H) return "week";
  return "month";
}

/** Začátky úseků v okně. */
export function bucketStarts(w: TimeWindow, unit: GroupUnit): number[] {
  let t = unit === "day" || unit === "week" || unit === "month" ? startOf(w.from, unit) : Math.floor(w.from / (unit === "hour" ? H : 5 * 60_000)) * (unit === "hour" ? H : 5 * 60_000);
  const out: number[] = [];
  for (let i = 0; t < w.to && i < 2000; i++) {
    out.push(t);
    t = nextStart(t, unit);
  }
  return out;
}

/**
 * Okno sloupcového grafu na celé úseky (koment O154): klouzavé období končí teď, dnešní (týdenní, měsíční)
 * sloupec ale sahá do konce úseku a přečníval přes okraj grafu. Začíná prvním celým úsekem v okně
 * (`whole`: úsekem, ve kterém okno začíná – vlastní období od–do) a končí koncem posledního.
 */
export function alignWindow(w: TimeWindow, unit: GroupUnit, whole = false): TimeWindow {
  if (!(w.to > w.from)) return w;
  const first = bucketStarts({ from: w.from, to: w.from + 1, calendar: false }, unit)[0];
  const next = nextStart(first, unit);
  const from = whole || first === w.from || next >= w.to ? first : next;
  const last = bucketStarts({ from: w.to - 1, to: w.to, calendar: false }, unit)[0];
  return { from, to: nextStart(last, unit), calendar: w.calendar, aligned: true };
}

/** Hodnota platná v čase t (poslední bod do t), jinak undefined. */
export function valueAt(points: Point[], t: number): number | undefined {
  let lo = 0;
  let hi = points.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].t <= t) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  for (let i = found; i >= 0; i--) if (Number.isFinite(points[i].v)) return points[i].v;
  return undefined;
}

/** Seskupení bodů do úseků; úsek bez dat (nebo v budoucnosti) má NaN. Bod = začátek úseku. */
export function aggregate(points: Point[], starts: number[], unit: GroupUnit, func: GroupFunc, now = Date.now()): Point[] {
  const pts = points.filter((p) => Number.isFinite(p.v)).sort((a, b) => a.t - b.t);
  return starts.map((s) => {
    const e = nextStart(s, unit);
    const point = (v: number): Point => ({ t: s, v, s: String(v) });
    if (s > now || !pts.length) return point(NaN);
    const end = Math.min(e, now);
    const inside = pts.filter((p) => p.t >= s && p.t < end);
    const carry = valueAt(pts, s);
    if (func === "delta") {
      const last = valueAt(pts, end);
      const first = carry ?? inside[0]?.v;
      return point(last === undefined || first === undefined ? NaN : last - first);
    }
    const vals = [...(carry !== undefined ? [carry] : []), ...inside.map((p) => p.v)];
    if (!vals.length) return point(NaN);
    if (func === "min") return point(Math.min(...vals));
    if (func === "max") return point(Math.max(...vals));
    if (func === "sum") return point(inside.reduce((a, p) => a + p.v, 0));
    if (func === "last") return point(vals[vals.length - 1]);
    // Průměr vážený časem.
    let area = 0;
    let span = 0;
    let v = carry ?? inside[0].v;
    let t = carry !== undefined ? s : inside[0].t;
    for (const p of inside) {
      area += v * Math.max(0, p.t - t);
      span += Math.max(0, p.t - t);
      v = p.v;
      t = p.t;
    }
    area += v * Math.max(0, end - t);
    span += Math.max(0, end - t);
    return point(span > 0 ? area / span : v);
  });
}

/**
 * Redukce bodů na nejvýš `n` úseků: v každém první, nejnižší, nejvyšší a poslední bod (v pořadí času),
 * takže špičky zůstanou. Při menším počtu bodů beze změny.
 */
export function reducePoints(points: Point[], from: number, to: number, n = 300): Point[] {
  if (points.length <= n * 2 || to <= from) return points;
  const size = (to - from) / n;
  const out: Point[] = [];
  let k = -1;
  let group: Point[] = [];
  const flush = () => {
    if (!group.length) return;
    const nums = group.filter((p) => Number.isFinite(p.v));
    if (!nums.length) {
      out.push(group[0]);
    } else {
      let lo = nums[0];
      let hi = nums[0];
      for (const p of nums) {
        if (p.v < lo.v) lo = p;
        if (p.v > hi.v) hi = p;
      }
      const keep = new Set([nums[0], lo, hi, nums[nums.length - 1]]);
      out.push(...[...keep].sort((a, b) => a.t - b.t));
    }
    group = [];
  };
  for (const p of points) {
    const i = Math.floor((p.t - from) / size);
    if (i !== k) {
      flush();
      k = i;
    }
    group.push(p);
  }
  flush();
  return out;
}

/** Měřič, který jen roste (energie, voda, plyn): výchozí funkce je rozdíl za úsek. */
export function isMeter(attrs: Record<string, unknown> | undefined): boolean {
  const sc = attrs?.state_class;
  const dc = attrs?.device_class;
  return sc === "total_increasing" || sc === "total" || dc === "energy" || dc === "gas" || dc === "water";
}

/** Jednotka měřiče: součet nemůže být ve W ani kW, šablony ji tak ale často mají (koment O172) → Wh, kWh. */
export function meterUnit(unit: string, attrs: Record<string, unknown> | undefined): string {
  const total = attrs?.state_class === "total_increasing" || attrs?.state_class === "total";
  return total && (unit === "W" || unit === "kW" || unit === "MW") ? `${unit}h` : unit;
}

/** Vyhlazení čáry (30. 11. 2026; jako mini-graph-card): průměr vážený časem po `n` stejných
 *  úsecích okna, bod uprostřed úseku. Šum z čidla zmizí, tvar průběhu zůstane. Poslední bod je
 *  skutečná poslední hodnota, ať konec grafu sedí s hodnotou v záhlaví. Mezery bez dat zůstanou. */
export function smoothPoints(points: Point[], from: number, to: number, n = 60): Point[] {
  const pts = points.filter((p) => Number.isFinite(p.v)).sort((a, b) => a.t - b.t);
  if (pts.length < 4 || to <= from) return points;
  const end = Math.min(to, pts[pts.length - 1].t);
  const step = (to - from) / n;
  const out: Point[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = from + i * step;
    const e = Math.min(s + step, end);
    if (e <= s) break;
    while (j < pts.length && pts[j].t <= s) j++;
    const carry = j > 0 ? pts[j - 1].v : undefined;
    let t = carry !== undefined ? s : (pts[j]?.t ?? e);
    let v = carry ?? pts[j]?.v;
    if (v === undefined || t >= e) continue;
    let area = 0;
    for (let k = j; k < pts.length && pts[k].t < e; k++) {
      area += v * (pts[k].t - t);
      t = pts[k].t;
      v = pts[k].v;
    }
    area += v * (e - t);
    const span = e - (carry !== undefined ? s : pts[j].t);
    const avg = span > 0 ? area / span : v;
    out.push({ t: (s + e) / 2, v: avg, s: String(avg) });
  }
  // Čára začíná hned na začátku období (u osy Y), ne až v půlce prvního úseku (koment O296).
  const start = Math.max(from, pts[0].t);
  if (out.length && out[0].t > start) out.unshift({ ...out[0], t: start });
  const last = pts[pts.length - 1];
  if (last.t >= from && (!out.length || last.t > out[out.length - 1].t)) out.push(last);
  return out.length >= 2 ? out : points;
}
