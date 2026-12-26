// Sdílený díl: barvy podle rozsahů hodnoty (komenty O158–O160, 23. 12. 2026). Rozsahy na sebe navazují:
// první začíná spodní mezí, každý další hodnotou `from`, poslední končí horní mezí. Volitelně se barvy
// prolínají – čistou barvu má střed rozsahu, na hranici jsou obě napůl.
//   gradient:
//     on: true
//     blend: false
//     ranges: [{ color: "#ff4b3a" }, { from: 11, color: "#ff9b30" }, { from: 29, color: "#35c6ff" }]
import { cleanThresholds } from "./thresholds";
import type { ValueGradient } from "../parts/graph";

export interface ColorRange {
  /** Začátek rozsahu; u prvního chybí (začíná spodní mezí). */
  from?: number;
  color?: string;
}

/** Nejvyšší počet barev. */
export const MAX_RANGES = 12;
/** Výchozí barvy v pořadí přidávání. */
export const RANGE_COLORS = ["#35c6ff", "#ffd23f", "#ff4b3a", "#3fcf7a", "#ff9b30", "#8f7bff", "#2fd6c3", "#ff5fa2"];

/** Rozsahy z konfigurace: barvy a hranice mezi nimi (vždy o jednu méně), vzestupně. */
export interface RangeModel {
  colors: string[];
  bounds: number[];
  blend: boolean;
}

const num = (v: unknown): number | undefined => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v));
const r2 = (n: number) => +n.toFixed(2);

/** `sorted: false` nechá pořadí ze zápisu (editor během psaní čísla nesmí řádky přeskládat). */
export function rangeModel(g: ValueGradient | undefined, lo: number, hi: number, sorted = true): RangeModel {
  const raw = Array.isArray(g?.ranges) ? (g!.ranges as ColorRange[]).filter((x) => x && typeof x === "object").filter((x, i) => i === 0 || num(x.from) !== undefined).slice(0, MAX_RANGES) : [];
  if (raw.length) {
    const list = raw.map((x, i) => ({
      from: i === 0 ? -Infinity : num(x.from)!,
      color: cleanThresholds([{ value: 0, color: x.color }])[0]?.color ?? RANGE_COLORS[i % RANGE_COLORS.length],
    }));
    if (sorted) list.sort((a, b) => a.from - b.from);
    return { colors: list.map((x) => x.color), bounds: list.slice(1).map((x) => x.from), blend: g?.blend === true };
  }
  // Zápis se třemi barvami (cold, mid, hot): hranice jsou v půlce mezi nimi.
  const a = num(g?.from) ?? lo;
  const b = num(g?.to) ?? hi;
  const m = a + ((b - a) * Math.min(95, Math.max(5, num(g?.mid_pos) ?? 50))) / 100;
  return {
    colors: [g?.cold, g?.mid, g?.hot].map((c, i) => c || RANGE_COLORS[i]),
    bounds: [r2((a + m) / 2), r2((m + b) / 2)],
    blend: g?.blend !== false,
  };
}

/** Středy rozsahů: místa s čistou barvou při prolínání. */
export function rangeCenters(m: RangeModel, lo: number, hi: number): number[] {
  return m.colors.map((_, i) => ((i === 0 ? Math.min(lo, m.bounds[0] ?? lo) : m.bounds[i - 1]) + (i < m.bounds.length ? m.bounds[i] : Math.max(hi, m.bounds[i - 1] ?? hi))) / 2);
}

/** Barva pro hodnotu. */
export function rangeColorAt(m: RangeModel, lo: number, hi: number, v: number): string {
  let i = 0;
  while (i < m.bounds.length && v >= m.bounds[i]) i++;
  if (!m.blend || m.colors.length < 2) return m.colors[i];
  const c = rangeCenters(m, lo, hi);
  if (v <= c[0]) return m.colors[0];
  if (v >= c[c.length - 1]) return m.colors[c.length - 1];
  const k = c.findIndex((x) => v < x);
  const part = (v - c[k - 1]) / (c[k] - c[k - 1] || 1);
  return `color-mix(in srgb, ${m.colors[k]} ${Math.round(part * 100)}%, ${m.colors[k - 1]})`;
}

/** Pozadí pruhu s ukázkou barev (linear-gradient). */
export function rangeStrip(m: RangeModel, lo: number, hi: number): string {
  const p = (v: number) => `${r2(Math.min(100, Math.max(0, ((v - lo) / (hi - lo || 1)) * 100)))}%`;
  if (m.colors.length < 2) return m.colors[0];
  if (m.blend) {
    const c = rangeCenters(m, lo, hi);
    return `linear-gradient(90deg, ${m.colors.map((x, i) => `${x} ${p(c[i])}`).join(", ")})`;
  }
  return `linear-gradient(90deg, ${m.colors.map((x, i) => `${x} ${i ? p(m.bounds[i - 1]) : "0%"} ${i < m.bounds.length ? p(m.bounds[i]) : "100%"}`).join(", ")})`;
}
