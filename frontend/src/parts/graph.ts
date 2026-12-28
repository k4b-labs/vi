// Sdílený díl: mini graf (24. 11. 2026, karta Senzor; později Přepínač, Topení, Energie).
// SVG roztažené na šířku prvku (preserveAspectRatio none, čára má stálou tloušťku). Druhy: čára,
// plocha, sloupce; binární senzor = pruhy zapnuto / vypnuto. Barva: vlastní, podle prahů (svislý
// přechod podle hodnoty), jinak přechod akcentů Vi. Části pro vlastní CSS: graph.
import { html, svg, nothing, type TemplateResult } from "lit";
import type { Point } from "../core/history";
import type { Threshold } from "../core/thresholds";
import { cssVar, TOKEN_DEFAULTS } from "../tokens/tokens";

export type GraphKind = "line" | "area" | "bars";

export interface GraphSeries {
  points: Point[];
  color?: string;
  /** Čárkovaná čára bez plochy (předpověď, návrhy 31–33). */
  dashed?: boolean;
  /** Barva podle jiné řady (předpověď stejnou barvou jako historie). */
  paintOf?: number;
}

/**
 * Barva čáry podle hodnoty (27. 11. 2026, jako Ekvitermní křivka): od hodnoty „from“ (studená,
 * modrá) přes střed (žlutá, mid_pos %) do „to“ (teplá, červená). Prázdné meze = rozsah grafu.
 */
export interface ValueGradient {
  on?: boolean;
  from?: number;
  to?: number;
  cold?: string;
  mid?: string;
  hot?: string;
  mid_pos?: number;
  /** Zlom před horní mezí (požadovaná teplota vody, koment O51): v něm barva at_color, dál přechod do hot. */
  at?: number;
  at_color?: string;
  /** Kruh karty Graf: vlastní rozsahy barev a jejich prolínání (core/color-ranges.ts, komenty O159, O160). */
  ranges?: { from?: number; color?: string }[];
  blend?: boolean;
}

/** Barva přechodu pro jednu hodnotu (kapka a teplota vody v Topení; stejné volby jako barva čáry). */
export function gradientAt(g: ValueGradient, v: number): string {
  if (g.at !== undefined && g.at_color) {
    if (v <= g.at) return gradientAt({ ...g, to: g.at, hot: g.at_color, at: undefined }, v);
    const k = Math.min(1, (v - g.at) / (Number(g.to ?? 100) - g.at || 1));
    return `color-mix(in srgb, ${g.hot} ${Math.round(k * 100)}%, ${g.at_color})`;
  }
  const from = Number(g.from ?? 0);
  const to = Number(g.to ?? 100);
  const f = Math.min(1, Math.max(0, (v - from) / (to - from || 1)));
  const m = Math.min(0.95, Math.max(0.05, (g.mid_pos ?? 50) / 100));
  const [c1, c2, part] = f <= m ? [g.cold, g.mid, f / m] : [g.mid, g.hot, (f - m) / (1 - m)];
  return `color-mix(in srgb, ${c2} ${Math.round(part * 100)}%, ${c1})`;
}

export interface GraphOptions {
  id: string;
  series: GraphSeries[];
  kind?: GraphKind;
  hours: number;
  now?: number;
  smooth?: boolean;
  /** Hladká křivka bez schodů (návrh 22); jen karty, které ji převzaly (Graf, Senzor, Termostat). */
  mono?: boolean;
  min?: number;
  max?: number;
  fromZero?: boolean;
  thresholds?: Threshold[];
  gradient?: ValueGradient;
  /** Vodorovné čáry mřížky (osa Y): počet dílků, 0 = bez mřížky. */
  grid?: number;
  /** Svislé čáry mřížky (osa X): počet dílků, 0 = bez. */
  gridX?: number;
  /** Svislá čára „teď“ (čas), když graf ukazuje i předpověď. */
  nowMark?: number;
  label: string;
}

/** Hodnoty dílků osy Y (od spodu nahoru), pro popisky vedle grafu. */
export function graphTicks(lo: number, hi: number, n: number): number[] {
  if (n < 1) return [];
  return Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
}

/**
 * Kulaté hodnoty osy Y (karta Graf, 23. 12. 2026): násobky 1, 2 nebo 5 × 10ⁿ uvnitř rozsahu. Vybere největší
 * krok, který dá aspoň `min` popisků. `digits` = potřebná desetinná místa (krok 0,5 → 1).
 */
export function niceTicks(lo: number, hi: number, min: number): { values: number[]; step: number; digits: number } {
  const none = { values: [], step: 0, digits: 0 };
  if (!(hi > lo) || !Number.isFinite(hi - lo) || min < 1) return none;
  const eps = (hi - lo) * 1e-9;
  let exp = Math.floor(Math.log10(hi - lo));
  for (const end = exp - 3; exp >= end; exp--) {
    for (const m of [5, 2, 1]) {
      const step = m * 10 ** exp;
      const first = Math.ceil((lo - eps) / step);
      const last = Math.floor((hi + eps) / step);
      if (last - first + 1 < min) continue;
      const digits = Math.min(12, Math.max(0, -exp));
      // toFixed odstraní chyby zaokrouhlení (0,30000000000000004); + 0 odstraní zápornou nulu.
      return { values: Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(digits)) + 0), step, digits };
    }
  }
  return none;
}

/**
 * Kulatá osa Y bez velké mezery nahoře (koment O185): když je nad poslední čárou víc než třetina kroku, osa se
 * o kousek prodlouží na další čáru, a kdyby to graf moc zploštilo, zvolí se jemnější krok. `fixed` = pevné maximum.
 */
export function niceAxis(lo: number, hi: number, min: number, fixed = false): { hi: number; ticks: ReturnType<typeof niceTicks> } {
  let ticks = niceTicks(lo, hi, min);
  if (fixed || !ticks.step) return { hi, ticks };
  for (let i = 0; i < 3; i++) {
    const last = ticks.values[ticks.values.length - 1];
    if (hi - last <= ticks.step * 0.35) break;
    const top = Number((last + ticks.step).toFixed(ticks.digits));
    if (top - hi <= (hi - lo) * 0.2) return { hi: top, ticks: { ...ticks, values: [...ticks.values, top] } };
    const finer = niceTicks(lo, hi, ticks.values.length + 1);
    if (!finer.step || finer.values.length > 8) break;
    ticks = finer;
  }
  return { hi, ticks };
}

/** Svislá poloha hodnoty v procentech výšky (0 = nahoře), shodná s kresbou grafu. */
export function graphYPercent(v: number, lo: number, hi: number): number {
  return ((H - PAD - ((v - lo) / (hi - lo)) * (H - 2 * PAD)) / H) * 100;
}

const W = 300;
const H = 100;
const PAD = 6;
const tok = (n: "color-accent-1" | "color-accent-2" | "color-accent-3") => `var(${cssVar(n)}, ${TOKEN_DEFAULTS[n]})`;

/** Rezerva osy nesmí přes nulu: bez záporných hodnot osa nejde pod nulu, bez kladných nad ni (koment O358). */
export function keepSign(vals: number[], lo: number, hi: number, o: { min?: number; max?: number }): [number, number] {
  if (!vals.length) return [lo, hi];
  if (o.min === undefined && lo < 0 && vals.every((v) => v >= 0)) lo = 0;
  else if (o.max === undefined && hi > 0 && vals.every((v) => v <= 0)) hi = 0;
  return [lo, hi];
}

/** Rozsah osy: z hodnot (s malou rezervou), od nuly, nebo pevný. */
export function graphRange(series: GraphSeries[], o: Pick<GraphOptions, "min" | "max" | "fromZero">): [number, number] {
  const vals = series.flatMap((s) => s.points.map((p) => p.v)).filter(Number.isFinite);
  let lo = o.min ?? (vals.length ? Math.min(...vals) : 0);
  let hi = o.max ?? (vals.length ? Math.max(...vals) : 1);
  if (o.fromZero && o.min === undefined) lo = Math.min(0, lo);
  if (hi - lo < 1e-9) {
    hi += 1;
    lo -= 1;
  } else if (o.min === undefined && o.max === undefined) {
    const r = (hi - lo) * 0.08;
    hi += r;
    if (!o.fromZero) lo -= r;
  }
  return keepSign(vals, lo, hi, o);
}

/** Body převedené na souřadnice SVG (čísla jen). */
export function graphXY(points: Point[], hours: number, now: number, lo: number, hi: number): [number, number][] {
  const from = now - hours * 3600_000;
  return points
    .filter((p) => Number.isFinite(p.v))
    .map((p) => [Math.max(0, Math.min(W, ((p.t - from) / (hours * 3600_000)) * W)), H - PAD - ((p.v - lo) / (hi - lo)) * (H - 2 * PAD)] as [number, number]);
}

/**
 * Hladká čára bez schodů (návrh 22, bod 1): monotónní kubická křivka (Fritsch–Carlson). Tečna v bodě
 * pokračuje ve směru čáry, takže na svazích nevznikají schody, a křivka nikdy nepřestřelí nad sousední
 * body (žádné falešné maximum). Body se stejným časem se přeskočí.
 */
export function monoPath(pts: [number, number][], f: (n: number) => number | string = (n) => Math.round(n * 10) / 10): string {
  const xy = pts.filter((p, i) => i === 0 || p[0] > pts[i - 1][0]);
  if (!xy.length) return "";
  const n = xy.length;
  let d = `M${f(xy[0][0])} ${f(xy[0][1])}`;
  if (n === 1) return d;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = xy[i + 1][0] - xy[i][0];
    m[i] = (xy[i + 1][1] - xy[i][1]) / dx[i];
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  }
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${f(xy[i][0] + h)} ${f(xy[i][1] + t[i] * h)} ${f(xy[i + 1][0] - h)} ${f(xy[i + 1][1] - t[i + 1] * h)} ${f(xy[i + 1][0])} ${f(xy[i + 1][1])}`;
  }
  return d;
}

function linePath(xy: [number, number][], smooth: boolean, mono = false): string {
  if (!xy.length) return "";
  const f = (n: number) => Math.round(n * 10) / 10;
  if (xy.length === 1) return `M0 ${f(xy[0][1])} L${W} ${f(xy[0][1])}`;
  if (smooth && mono) return monoPath(xy, f);
  let d = `M${f(xy[0][0])} ${f(xy[0][1])}`;
  for (let i = 1; i < xy.length; i++) {
    const [x, y] = xy[i];
    if (smooth) {
      const [px, py] = xy[i - 1];
      const mx = (px + x) / 2;
      d += ` C${f(mx)} ${f(py)} ${f(mx)} ${f(y)} ${f(x)} ${f(y)}`;
    } else d += ` L${f(x)} ${f(y)}`;
  }
  return d;
}

/** Svislý přechod podle prahů (tvrdé hranice v místě prahu), jinak null. */
export function thresholdStops(th: Threshold[] | undefined, lo: number, hi: number): { offset: number; color: string }[] | undefined {
  const list = (th ?? []).filter((t) => typeof t.value === "number" && t.color) as (Threshold & { value: number; color: string })[];
  if (!list.length) return undefined;
  const y = (v: number) => Math.min(1, Math.max(0, (H - PAD - ((v - lo) / (hi - lo)) * (H - 2 * PAD)) / H));
  // Přechod jde shora (vysoké hodnoty) dolů; offset = poměr výšky.
  const stops: { offset: number; color: string }[] = [];
  const sorted = [...list].sort((a, b) => b.value - a.value);
  sorted.forEach((t, i) => {
    const top = i === 0 ? 0 : y(sorted[i - 1].value);
    const bottom = i === sorted.length - 1 ? 1 : y(t.value);
    stops.push({ offset: top, color: t.color }, { offset: bottom, color: t.color });
  });
  return stops;
}

/** Leží některá hodnota mimo rozsah osy (pevné minimum nebo maximum)? Pak se kresba ořízne (koment O170). */
export function outOfRange(points: { v: number }[], [lo, hi]: [number, number]): boolean {
  return points.some((p) => Number.isFinite(p.v) && (p.v < lo || p.v > hi));
}

/** Ořez kresby na výšku grafu; do stran volný, ať se neuřízne kulatý konec čáry. */
export const rangeClip = (id: string, w: number, h: number) => svg`<clipPath id=${id}><rect x=${-w} y="0" width=${3 * w} height=${h}></rect></clipPath>`;

export function renderGraph(o: GraphOptions): TemplateResult {
  const now = o.now ?? Date.now();
  const [lo, hi] = graphRange(o.series, o);
  const kind = o.kind ?? "area";
  const tStops = thresholdStops(o.thresholds, lo, hi);
  const defs = o.series.map((s, i) => {
    const gid = `${o.id}-c${i}`;
    if (s.color) return nothing;
    if (tStops)
      return svg`<linearGradient id=${gid} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2=${H}>${tStops.map((st) => svg`<stop offset=${st.offset} style=${`stop-color: ${st.color}`}></stop>`)}</linearGradient>`;
    if (o.gradient?.on) {
      const g = o.gradient;
      const y = (v: number) => H - PAD - ((v - lo) / (hi - lo || 1)) * (H - 2 * PAD);
      let from = Number.isFinite(g.from) ? Number(g.from) : lo;
      let to = Number.isFinite(g.to) ? Number(g.to) : hi;
      if (to < from) [from, to] = [to, from];
      if (to - from < 1e-6) to = from + 1;
      const mid = Math.min(0.95, Math.max(0.05, (Number.isFinite(g.mid_pos) ? Number(g.mid_pos) : 50) / 100));
      return svg`<linearGradient id=${gid} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1=${y(from)} y2=${y(to)}>
        <stop offset="0" style=${`stop-color: ${g.cold || "var(--vi-curve-cold, #35c6ff)"}`}></stop>
        <stop offset=${mid} style=${`stop-color: ${g.mid || "var(--vi-curve-mid, #ffd23f)"}`}></stop>
        <stop offset="1" style=${`stop-color: ${g.hot || "var(--vi-curve-hot, #ff4b3a)"}`}></stop>
      </linearGradient>`;
    }
    // Souřadnice grafu, ne obrys čáry: rovná čára má nulovou výšku a přechod by se nevykreslil.
    return svg`<linearGradient id=${gid} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2=${W} y2="0"><stop offset="0" style=${`stop-color: ${tok("color-accent-1")}`}></stop><stop offset="0.6" style=${`stop-color: ${tok("color-accent-3")}`}></stop><stop offset="1" style=${`stop-color: ${tok("color-accent-2")}`}></stop></linearGradient>`;
  });
  const body = o.series.map((s, i) => {
    const xy = graphXY(s.points, o.hours, now, lo, hi);
    if (!xy.length) return nothing;
    const pi = s.paintOf ?? i;
    const paint = o.series[pi]?.color ?? s.color ?? `url(#${o.id}-c${pi})`;
    if (kind === "bars") {
      // Sloupce: 24 úseků, v každém průměr.
      const n = 24;
      const sums = new Array<number>(n).fill(0);
      const counts = new Array<number>(n).fill(0);
      xy.forEach(([x, y]) => {
        const k = Math.min(n - 1, Math.floor((x / W) * n));
        sums[k] += y;
        counts[k]++;
      });
      const bw = W / n;
      return svg`${sums.map((sum, k) =>
        counts[k] ? svg`<rect class="gbar" x=${k * bw + bw * 0.15} y=${sum / counts[k]} width=${bw * 0.7} height=${Math.max(1, H - sum / counts[k])} style=${`fill: ${paint}`}></rect>` : nothing,
      )}`;
    }
    const d = linePath(xy, o.smooth !== false, o.mono);
    if (s.dashed) return svg`<path class="gline gdash" d=${d} style=${`stroke: ${paint}`} stroke-dasharray="5 4" vector-effect="non-scaling-stroke"></path>`;
    const first = xy[0][0];
    const last = xy[xy.length - 1][0];
    return svg`${kind === "area" && i === 0 ? svg`<path class="garea" d=${`${d} L${last} ${H} L${first} ${H} Z`} mask=${`url(#${o.id}-fade)`} style=${`fill: ${paint}`}></path>` : nothing}
      <path class="gline" d=${d} style=${`stroke: ${paint}`} vector-effect="non-scaling-stroke"></path>`;
  });
  const cut = o.series.some((s) => outOfRange(s.points, [lo, hi]));
  const gridY = graphTicks(lo, hi, o.grid ?? 0).map((v) => H * (graphYPercent(v, lo, hi) / 100));
  const gridX = o.gridX ? Array.from({ length: o.gridX + 1 }, (_, i) => (W * i) / o.gridX!) : [];
  return html`<svg class="graph" part="graph" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label=${o.label}>
    <defs>
      ${defs}
      <!-- Maska plochy: shora plná, dolů mizí (bílá = viditelné, není to barva vzhledu). -->
      <linearGradient id=${`${o.id}-fg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"></stop><stop offset="1" stop-color="#fff" stop-opacity="0"></stop></linearGradient>
      <mask id=${`${o.id}-fade`} maskContentUnits="userSpaceOnUse"><rect x="0" y="0" width=${W} height=${H} fill=${`url(#${o.id}-fg)`}></rect></mask>
      ${cut ? rangeClip(`${o.id}-clip`, W, H) : nothing}
    </defs>
    ${gridY.map((y) => svg`<line class="ggrid" x1="0" x2=${W} y1=${y} y2=${y} vector-effect="non-scaling-stroke"></line>`)}
    ${gridX.map((x) => svg`<line class="ggrid" x1=${x} x2=${x} y1="0" y2=${H} vector-effect="non-scaling-stroke"></line>`)}
    ${cut ? svg`<g clip-path=${`url(#${o.id}-clip)`}>${body}</g>` : body}
    ${o.nowMark !== undefined ? svg`<line class="gnow" x1=${graphXY([{ t: o.nowMark, v: lo, s: "" }], o.hours, now, lo, hi)[0][0]} x2=${graphXY([{ t: o.nowMark, v: lo, s: "" }], o.hours, now, lo, hi)[0][0]} y1="0" y2=${H} vector-effect="non-scaling-stroke"></line>` : nothing}
  </svg>`;
}

/** Binární senzor: dílky období (výchozí 24); dílek svítí, když v něm byl stav zapnuto (jako v návrhu). */
export function renderTimeline(o: { points: { t: number; s: string }[]; hours: number; now?: number; label: string; onStates?: string[]; color?: string; slots?: number }): TemplateResult {
  const now = o.now ?? Date.now();
  const from = now - o.hours * 3600_000;
  const on = new Set(o.onStates ?? ["on", "open", "home", "detected", "true"]);
  const n = Math.max(4, Math.min(96, o.slots ?? 24));
  const slot = (now - from) / n;
  const lit = new Array<boolean>(n).fill(false);
  const pts = [...o.points].sort((a, b) => a.t - b.t);
  pts.forEach((p, i) => {
    if (!on.has(p.s)) return;
    const start = Math.max(from, p.t);
    const end = Math.min(now, pts[i + 1]?.t ?? now);
    if (end <= start) return;
    const k0 = Math.max(0, Math.floor((start - from) / slot));
    const k1 = Math.min(n - 1, Math.floor((end - from - 1) / slot));
    for (let k = k0; k <= k1; k++) lit[k] = true;
  });
  const w = W / n;
  return html`<svg class="timeline" part="graph" viewBox="0 0 ${W} 10" preserveAspectRatio="none" role="img" aria-label=${o.label}>
    ${lit.map((l, k) => svg`<rect class=${l ? "tl-on" : "tl-off"} x=${k * w + w * 0.08} y="0" width=${w * 0.84} height="10" style=${l && o.color ? `fill: ${o.color}` : ""}></rect>`)}
  </svg>`;
}
