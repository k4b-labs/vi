// Sdílený díl (nový, 23. 12. 2026): historie uložená v atributu senzoru. Některé integrace a skripty
// (PND, ceny elektřiny, odečty) nemají záznamy v HA, ale celý seznam hodnot v atributu:
//   a) dva stejně dlouhé seznamy – hodnoty a k nim časy (pnddate + consumption),
//   b) seznam záznamů {čas, hodnota}, c) slovník {čas: hodnota} – čte core/forecast.ts.
import { forecastPoints } from "./forecast";
import type { Point } from "./history";
import { nextStart, type GroupFunc, type GroupUnit } from "./series";

const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.trim().replace(",", ".")) : NaN);

/** Čas z textu; samotné datum je půlnoc místního času (Date.parse ho bere jako UTC). */
function timeOf(v: unknown): number {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(v)) return NaN;
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return d ? new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3])).getTime() : Date.parse(v);
}

const cache = new WeakMap<object, Map<string, Point[] | undefined>>();

function read(attrs: Record<string, unknown>, attribute: string, unit?: string): Point[] | undefined {
  const data = attrs[attribute];
  if (!data || typeof data !== "object") return undefined;
  if (Array.isArray(data) && data.length && data.every((v) => v === null || typeof v !== "object")) {
    if (!data.some((v) => Number.isFinite(num(v)))) return undefined;
    const times = Object.keys(attrs)
      .filter((k) => k !== attribute && Array.isArray(attrs[k]) && (attrs[k] as unknown[]).length === data.length)
      .map((k) => (attrs[k] as unknown[]).map(timeOf))
      .find((ts) => ts.every(Number.isFinite));
    if (!times) return undefined;
    const pts = data.map((v, i) => ({ t: times[i], v: num(v), s: String(v) })).filter((p) => Number.isFinite(p.v));
    return pts.sort((a, b) => a.t - b.t);
  }
  const pts = forecastPoints(data, undefined, unit);
  return pts.length ? pts : undefined;
}

/** Body ze seznamu v atributu; undefined = atribut není seznam hodnot s časy. */
export function listPoints(attrs: Record<string, unknown> | undefined, attribute: string | undefined, unit?: string): Point[] | undefined {
  if (!attrs || !attribute || typeof attrs[attribute] !== "object") return undefined;
  let by = cache.get(attrs);
  if (!by) cache.set(attrs, (by = new Map()));
  const key = `${attribute}|${unit ?? ""}`;
  if (!by.has(key)) by.set(key, read(attrs, attribute, unit));
  return by.get(key);
}

/** Atributy, které jdou kreslit jako seznam hodnot s časy (nabídka v editoru). */
export const listAttributes = (attrs: Record<string, unknown> | undefined): string[] => Object.keys(attrs ?? {}).filter((k) => listPoints(attrs, k) !== undefined);

/** Seskupení: záznam platí jen pro svůj čas (denní spotřeba), nepřenáší se do dalšího úseku jako stav entity. */
export function aggregateList(points: Point[], starts: number[], unit: GroupUnit, func: GroupFunc): Point[] {
  return starts.map((t) => {
    const e = nextStart(t, unit);
    const vals = points.filter((p) => p.t >= t && p.t < e).map((p) => p.v);
    const sum = vals.reduce((a, b) => a + b, 0);
    const v = !vals.length ? NaN : func === "min" ? Math.min(...vals) : func === "max" ? Math.max(...vals) : func === "last" ? vals[vals.length - 1] : func === "avg" ? sum / vals.length : sum;
    return { t, v, s: String(v) };
  });
}
