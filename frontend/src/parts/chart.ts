// Sdílený díl: velký graf karty Graf (30. 11. 2026, průzkum docs/vyzkum/graf.md).
// Nový díl vedle mini grafu (parts/graph.ts): libovolné okno času (i kalendářní, kus v budoucnosti),
// více řad s vlastním druhem (čára, plocha, schody, sloupce), dvě osy Y, sloupce po úsecích vedle sebe,
// přerušovaná řada (porovnání s předchozím obdobím), pozadí podle pásem (tarif, noc) a čára kurzoru.
// Stejný souřadný systém jako mini graf (300 × 100, okraj 6), takže sedí popisky z graphYPercent.
// Části pro vlastní CSS: chart.
import { css, html, svg, nothing, type TemplateResult } from "lit";
import type { Point } from "../core/history";
import type { Threshold } from "../core/thresholds";
import { cssVar, tv, TOKEN_DEFAULTS, type TokenName } from "../tokens/tokens";
import { graphTicks, graphYPercent, monoPath, thresholdStops, type ValueGradient } from "./graph";

export const CHART_W = 300;
const W = CHART_W;
const H = 100;
const PAD = 6;

export const tok = (n: TokenName) => `var(${cssVar(n)}, ${TOKEN_DEFAULTS[n]})`;
/** Barvy řad podle pořadí (tokeny vzhledu). */
export const CHART_COLORS: string[] = (["color-accent-1", "color-accent-3", "color-accent-2", "status-ok", "color-lamp-cool", "status-crit", "color-lamp", "color-light"] as TokenName[]).map(tok);

export type ChartKind = "line" | "area" | "step" | "bars";

export interface ChartSeries {
  points: Point[];
  /** Barva; bez ní přechod akcentů Vi (nebo podle prahů). */
  color?: string;
  kind: ChartKind;
  /** 0 = levá osa, 1 = pravá. */
  axis?: 0 | 1;
  dash?: boolean;
  smooth?: boolean;
  /** Šířka úseku sloupce v ms (sloupce po úsecích); jinak podle sousedních bodů. */
  bucket?: (t: number) => number;
  /** Skládání (návrh 21, bod 2): spodní hrana (součet řad pod touto) ve stejných časech jako points. */
  base?: Point[];
  /** Vlastní hodnoty řady pro popisky (u skládání jsou points součty). */
  own?: Point[];
  /** Sloupce pod nulou touto barvou (návrh 21, bod 4). */
  negColor?: string;
}

/** Popisek hodnoty v grafu (návrh 21, bod 3): souřadnice v jednotkách grafu (300 × 100). */
export interface ChartMark {
  x: number;
  /** Horní hrana sloupce / bod čáry. */
  y: number;
  /** Spodní hrana sloupce (u bodu = y). */
  y0: number;
  /** Šířka sloupce (u bodu 0). */
  w: number;
  v: number;
  series: number;
  bar: boolean;
}

export interface ChartBand {
  from: number;
  to: number;
  color?: string;
}

export interface ChartOptions {
  id: string;
  series: ChartSeries[];
  from: number;
  to: number;
  /** Rozsah os [min, max]; druhá jen když ji některá řada používá. */
  ranges: [number, number][];
  /** Vodorovné čáry mřížky (počet dílků levé osy). */
  grid?: number;
  /** Svislé čáry mřížky v časech. */
  gridX?: number[];
  thresholds?: Threshold[];
  gradient?: ValueGradient;
  bands?: ChartBand[];
  /** Čas kurzoru (svislá čára). */
  cursor?: number;
  /** Čára „teď“ u kalendářního období. */
  now?: number;
  label: string;
}

export const chartX = (t: number, from: number, to: number) => ((t - from) / Math.max(1, to - from)) * W;
const yOf = (v: number, [lo, hi]: [number, number]) => H - PAD - ((v - lo) / (hi - lo || 1)) * (H - 2 * PAD);
const f = (n: number) => Math.round(n * 10) / 10;

/** Rozsah osy z hodnot řad (s rezervou), od nuly, nebo pevný. */
export function chartRange(series: ChartSeries[], o: { min?: number; max?: number; fromZero?: boolean }): [number, number] {
  const vals = series.flatMap((s) => s.points.map((p) => p.v)).filter(Number.isFinite);
  const bars = series.some((s) => s.kind === "bars");
  let lo = o.min ?? (vals.length ? Math.min(...vals) : 0);
  let hi = o.max ?? (vals.length ? Math.max(...vals) : 1);
  if ((o.fromZero || bars) && o.min === undefined) lo = Math.min(0, lo);
  if ((o.fromZero || bars) && o.max === undefined && hi < 0) hi = 0;
  if (hi - lo < 1e-9) {
    hi += 1;
    if (!(o.fromZero || bars) || lo !== 0) lo -= 1;
  } else {
    const r = (hi - lo) * 0.08;
    if (o.max === undefined) hi += r;
    if (o.min === undefined && !(o.fromZero || bars) ) lo -= r;
  }
  return [lo, hi];
}

function linePath(xy: [number, number][], smooth: boolean, step: boolean): string {
  if (!xy.length) return "";
  if (xy.length === 1) return `M${f(xy[0][0])} ${f(xy[0][1])} L${f(xy[0][0] + 0.01)} ${f(xy[0][1])}`;
  // Hladká čára (návrh 22, bod 1): monotónní křivka bez schodů na svazích.
  if (smooth && !step) return monoPath(xy, f);
  let d = `M${f(xy[0][0])} ${f(xy[0][1])}`;
  for (let i = 1; i < xy.length; i++) {
    const [x, y] = xy[i];
    const py = xy[i - 1][1];
    if (step) d += ` L${f(x)} ${f(py)} L${f(x)} ${f(y)}`;
    else d += ` L${f(x)} ${f(y)}`;
  }
  return d;
}

/** Úseky bez dat (NaN) přeruší čáru: souvislé kusy bodů. */
function runs(points: Point[]): Point[][] {
  const out: Point[][] = [];
  let cur: Point[] = [];
  for (const p of points) {
    if (Number.isFinite(p.v)) cur.push(p);
    else if (cur.length) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Sloupce: počet míst vedle sebe (skládané řady sdílí jedno místo) a místo řady. */
function barSlots(series: ChartSeries[]): { count: number; slot: (s: ChartSeries) => number } {
  const bars = series.filter((s) => s.kind === "bars");
  const solo = bars.filter((s) => !s.base);
  const stacked = bars.some((s) => s.base);
  return { count: Math.max(1, solo.length + (stacked ? 1 : 0)), slot: (s) => (s.base ? solo.length : solo.indexOf(s)) };
}

interface BarGeo {
  x: number;
  w: number;
  y: number;
  y0: number;
  p: Point;
  own: number;
}

function barGeometry(o: ChartOptions, s: ChartSeries): BarGeo[] {
  const left = o.ranges[0] ?? [0, 1];
  const range = o.ranges[s.axis ?? 0] ?? left;
  const { count: m, slot } = barSlots(o.series);
  const j = slot(s);
  const zero = Math.min(Math.max(0, range[0]), range[1]);
  const pts = s.points.filter((p) => p.t >= o.from - 1 && p.t <= o.to);
  const baseBy = s.base ? new Map(s.base.map((b) => [b.t, b.v])) : undefined;
  const ownBy = s.own ? new Map(s.own.map((b) => [b.t, b.v])) : undefined;
  const out: BarGeo[] = [];
  pts.forEach((p, k) => {
    if (!Number.isFinite(p.v)) return;
    const next = s.bucket ? p.t + s.bucket(p.t) : (pts[k + 1]?.t ?? Math.min(o.to, p.t + (p.t - (pts[k - 1]?.t ?? p.t - 3600_000))));
    const x0 = chartX(p.t, o.from, o.to);
    const bw = Math.max(0.6, chartX(next, o.from, o.to) - x0);
    const w = (bw * 0.76) / m;
    const bv = baseBy?.get(p.t);
    const own = ownBy?.get(p.t) ?? p.v;
    // Skládání: prázdný úsek (0) se nekreslí, jinak by vznikl tenký proužek.
    if (s.base && own === 0) return;
    out.push({ x: x0 + bw * 0.12 + w * j, w: Math.max(0.5, w - (m > 1 ? 0.4 : 0)), y: yOf(p.v, range), y0: yOf(Number.isFinite(bv) ? (bv as number) : zero, range), p, own });
  });
  return out;
}

/** Popisky hodnot: sloupce (vrchol každého) a u čar nejnižší a nejvyšší bod. */
export function chartMarks(o: ChartOptions): ChartMark[] {
  const left = o.ranges[0] ?? [0, 1];
  const out: ChartMark[] = [];
  o.series.forEach((s, i) => {
    if (s.dash) return;
    if (s.kind === "bars") {
      for (const g of barGeometry(o, s)) out.push({ x: g.x + g.w / 2, y: Math.min(g.y, g.y0), y0: Math.max(g.y, g.y0), w: g.w, v: g.own, series: i, bar: true });
      return;
    }
    const range = o.ranges[s.axis ?? 0] ?? left;
    const pts = (s.own ?? s.points).filter((p) => p.t >= o.from && p.t <= o.to && Number.isFinite(p.v));
    const top = s.base ? s.points.filter((p) => p.t >= o.from && p.t <= o.to && Number.isFinite(p.v)) : pts;
    if (pts.length < 2) return;
    let lo = 0;
    let hi = 0;
    pts.forEach((p, k) => {
      if (p.v < pts[lo].v) lo = k;
      if (p.v > pts[hi].v) hi = k;
    });
    for (const k of lo === hi ? [hi] : [lo, hi]) {
      const y = yOf((top[k] ?? pts[k]).v, range);
      out.push({ x: chartX(pts[k].t, o.from, o.to), y, y0: y, w: 0, v: pts[k].v, series: i, bar: false });
    }
  });
  return out;
}

export function renderChart(o: ChartOptions): TemplateResult {
  const left = o.ranges[0] ?? [0, 1];
  const tStops = thresholdStops(o.thresholds, left[0], left[1]);
  const defs = o.series.map((s, i) => {
    if (s.color) return nothing;
    const gid = `${o.id}-c${i}`;
    if (tStops)
      return svg`<linearGradient id=${gid} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2=${H}>${tStops.map((st) => svg`<stop offset=${st.offset} style=${`stop-color: ${st.color}`}></stop>`)}</linearGradient>`;
    if (o.gradient?.on) {
      const g = o.gradient;
      let a = Number.isFinite(g.from) ? Number(g.from) : left[0];
      let b = Number.isFinite(g.to) ? Number(g.to) : left[1];
      if (b < a) [a, b] = [b, a];
      if (b - a < 1e-6) b = a + 1;
      const mid = Math.min(0.95, Math.max(0.05, (Number.isFinite(g.mid_pos) ? Number(g.mid_pos) : 50) / 100));
      return svg`<linearGradient id=${gid} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1=${yOf(a, left)} y2=${yOf(b, left)}>
        <stop offset="0" style=${`stop-color: ${g.cold || "var(--vi-curve-cold, #35c6ff)"}`}></stop>
        <stop offset=${mid} style=${`stop-color: ${g.mid || "var(--vi-curve-mid, #ffd23f)"}`}></stop>
        <stop offset="1" style=${`stop-color: ${g.hot || "var(--vi-curve-hot, #ff4b3a)"}`}></stop>
      </linearGradient>`;
    }
    return svg`<linearGradient id=${gid} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2=${W} y2="0"><stop offset="0" style=${`stop-color: ${tok("color-accent-1")}`}></stop><stop offset="0.6" style=${`stop-color: ${tok("color-accent-3")}`}></stop><stop offset="1" style=${`stop-color: ${tok("color-accent-2")}`}></stop></linearGradient>`;
  });
  const bands = (o.bands ?? []).map((b) => {
    const x1 = Math.max(0, chartX(b.from, o.from, o.to));
    const x2 = Math.min(W, chartX(b.to, o.from, o.to));
    return x2 > x1 ? svg`<rect class="cband" x=${f(x1)} y="0" width=${f(x2 - x1)} height=${H} style=${`fill: ${b.color || tok("color-accent-3")}`}></rect>` : nothing;
  });
  const body = o.series.map((s, i) => {
    const range = o.ranges[s.axis ?? 0] ?? left;
    const paint = s.color ?? `url(#${o.id}-c${i})`;
    const pts = s.points.filter((p) => p.t >= o.from - 1 && p.t <= o.to);
    if (s.kind === "bars") {
      return svg`${barGeometry(o, s).map((g) => {
        const neg = s.negColor && g.own < 0;
        return svg`<rect class="cbar ${s.dash ? "dash" : ""}" x=${f(g.x)} y=${f(Math.min(g.y, g.y0))} width=${f(g.w)} height=${f(Math.max(0.8, Math.abs(g.y0 - g.y)))} rx=${s.base ? "0" : "0.8"} style=${`fill: ${neg ? s.negColor : paint}`}></rect>`;
      })}`;
    }
    const baseBy = s.base ? new Map(s.base.map((b) => [b.t, b.v])) : undefined;
    return svg`${runs(pts).map((run) => {
      const xy = run.map((p) => [chartX(p.t, o.from, o.to), yOf(p.v, range)] as [number, number]);
      const d = linePath(xy, s.smooth !== false && s.kind !== "step", s.kind === "step");
      const x0 = xy[0][0];
      const x1 = xy[xy.length - 1][0];
      // Skládaná plocha: mezi touto řadou a součtem řad pod ní (bez masky, ať jsou vrstvy rozlišitelné).
      if (baseBy && s.kind === "area") {
        const back = [...run].reverse().map((p) => [chartX(p.t, o.from, o.to), yOf(baseBy.get(p.t) ?? 0, range)] as [number, number]);
        const db = linePath(back, s.smooth !== false, false).replace(/^M/, "L");
        return svg`<path class="carea stk" d=${`${d} ${db} Z`} style=${`fill: ${paint}`}></path>
          <path class="cline" d=${d} style=${`stroke: ${paint}`} vector-effect="non-scaling-stroke"></path>`;
      }
      return svg`${s.kind === "area" ? svg`<path class="carea" d=${`${d} L${f(x1)} ${H} L${f(x0)} ${H} Z`} mask=${`url(#${o.id}-fade)`} style=${`fill: ${paint}`}></path>` : nothing}
        <path class="cline ${s.dash ? "dash" : ""}" d=${d} style=${`stroke: ${paint}`} vector-effect="non-scaling-stroke"></path>`;
    })}`;
  });
  const gridY = graphTicks(left[0], left[1], o.grid ?? 0).map((v) => H * (graphYPercent(v, left[0], left[1]) / 100));
  const gridX = (o.gridX ?? []).map((t) => chartX(t, o.from, o.to)).filter((x) => x > 0.5 && x < W - 0.5);
  const nowX = o.now !== undefined && o.now > o.from && o.now < o.to ? chartX(o.now, o.from, o.to) : undefined;
  const curX = o.cursor !== undefined ? chartX(o.cursor, o.from, o.to) : undefined;
  return html`<svg class="chart" part="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label=${o.label}>
    <defs>
      ${defs}
      <!-- Maska plochy: shora plná, dolů mizí (bílá = viditelné, není to barva vzhledu). -->
      <linearGradient id=${`${o.id}-fg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"></stop><stop offset="1" stop-color="#fff" stop-opacity="0"></stop></linearGradient>
      <mask id=${`${o.id}-fade`} maskContentUnits="userSpaceOnUse"><rect x="0" y="0" width=${W} height=${H} fill=${`url(#${o.id}-fg)`}></rect></mask>
    </defs>
    ${bands}
    ${gridY.map((y) => svg`<line class="ggrid" x1="0" x2=${W} y1=${f(y)} y2=${f(y)} vector-effect="non-scaling-stroke"></line>`)}
    ${gridX.map((x) => svg`<line class="ggrid gx" x1=${f(x)} x2=${f(x)} y1="0" y2=${H} vector-effect="non-scaling-stroke"></line>`)}
    ${nowX !== undefined ? svg`<line class="cnow" x1=${f(nowX)} x2=${f(nowX)} y1="0" y2=${H} vector-effect="non-scaling-stroke"></line>` : nothing}
    ${body}
    ${curX !== undefined ? svg`<line class="ccur" x1=${f(curX)} x2=${f(curX)} y1="0" y2=${H} vector-effect="non-scaling-stroke"></line>` : nothing}
  </svg>`;
}

/** Popisky osy X: rozumné časy podle délky okna (hodiny, dny, data). */
export function timeTicks(from: number, to: number): number[] {
  const span = to - from;
  const H1 = 3600_000;
  const D = 24 * H1;
  let step: number;
  if (span <= 2 * H1) step = 15 * 60_000;
  else if (span <= 8 * H1) step = H1;
  else if (span <= 26 * H1) step = 6 * H1;
  else if (span <= 3 * D) step = 12 * H1;
  else if (span <= 9 * D) step = D;
  else step = 7 * D;
  const out: number[] = [];
  // Delší než ~3 měsíce: začátky měsíců (rok po měsících, návrh 21 bod 9).
  if (span > 100 * D) {
    const m = new Date(from);
    m.setHours(0, 0, 0, 0);
    m.setDate(1);
    if (m.getTime() < from) m.setMonth(m.getMonth() + 1);
    const every = span > 400 * D ? 3 : span > 200 * D ? 2 : 1;
    for (let i = 0; m.getTime() <= to && i < 40; i++) {
      if (i % every === 0) out.push(m.getTime());
      m.setMonth(m.getMonth() + 1);
    }
    return out;
  }
  const d = new Date(from);
  if (step >= D) {
    d.setHours(0, 0, 0, 0);
    if (step === 7 * D) d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  } else {
    const ms = d.getTime();
    const off = d.getTimezoneOffset() * 60_000;
    d.setTime(Math.ceil((ms - off) / step) * step + off);
  }
  let t = d.getTime();
  while (t < from) t = step >= D ? new Date(new Date(t).setDate(new Date(t).getDate() + step / D)).getTime() : t + step;
  for (let i = 0; t <= to && i < 60; i++) {
    out.push(t);
    t = step >= D ? new Date(new Date(t).setDate(new Date(t).getDate() + step / D)).getTime() : t + step;
  }
  return out;
}

/** Kruhový ukazatel procent (prstenec): podíl 0–1, barva, text uprostřed dělá karta. */
export function renderRing(o: { share: number; color?: string; label: string }): TemplateResult {
  const r = 42;
  const c = 2 * Math.PI * r;
  // Prstenec začíná dole vlevo a končí dole vpravo (270°), jako ovladače Vi.
  const arc = c * 0.75;
  const share = Number.isFinite(o.share) ? Math.min(1, Math.max(0, o.share)) : 0;
  return html`<svg class="ring" part="ring" viewBox="0 0 100 100" role="img" aria-label=${o.label}>
    <circle class="ring-track" cx="50" cy="50" r=${r} style=${`stroke-dasharray: ${f(arc)} ${f(c)}`} transform="rotate(135 50 50)"></circle>
    <circle class="ring-fill" cx="50" cy="50" r=${r} style=${`stroke-dasharray: ${f(arc * share)} ${f(c)}; ${o.color ? `stroke: ${o.color}` : ""}`} transform="rotate(135 50 50)"></circle>
  </svg>`;
}

/** Pruh průběhu (baterie, nádrž, zbývající čas): podíl 0–1, volitelná barva. Nový díl pro Graf → Pruhy. */
export function renderProgress(o: { share: number; color?: string; label: string }): TemplateResult {
  const share = Number.isFinite(o.share) ? Math.min(1, Math.max(0, o.share)) : 0;
  return html`<div class="pbar" part="bar" role="progressbar" aria-label=${o.label} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(share * 100)}>
    <div class="pfill" style=${`width: ${f(share * 100)}%; ${o.color ? `background: ${o.color}` : ""}`}></div>
  </div>`;
}

/** Podíly (návrh 21, bod 6): prstenec nebo koláč z dílů. Koláč = kruh s tak silným tahem, že vyplní střed
 *  (stejná technika jako prstenec, levné i na Chrome 119). Text uprostřed dělá karta. */
export function renderShares(o: { parts: { v: number; color: string }[]; shape: "ring" | "pie"; label: string }): TemplateResult {
  const pie = o.shape === "pie";
  const r = pie ? 25 : 40;
  const sw = pie ? 50 : 16;
  const c = 2 * Math.PI * r;
  const total = o.parts.reduce((a, p) => a + Math.max(0, p.v), 0);
  const gap = o.parts.filter((p) => p.v > 0).length > 1 && !pie ? 0.8 : 0;
  let acc = 0;
  return html`<svg class="shares" part="shares" viewBox="0 0 100 100" role="img" aria-label=${o.label}>
    ${!pie ? svg`<circle class="ring-track" cx="50" cy="50" r=${r} style=${`stroke-width: ${sw}`}></circle>` : nothing}
    ${o.parts.map((p) => {
      if (!(p.v > 0) || total <= 0) return nothing;
      const len = (p.v / total) * c;
      const seg = svg`<circle class="share" cx="50" cy="50" r=${r} transform="rotate(-90 50 50)" style=${`stroke: ${p.color}; stroke-width: ${sw}; stroke-dasharray: ${f(Math.max(0.01, len - gap))} ${f(c)}; stroke-dashoffset: ${f(-acc)}`}></circle>`;
      acc += len;
      return seg;
    })}
  </svg>`;
}

/** Styly čar, ploch a mřížky grafu (sdílené: Graf, Bazén; přesunuto beze změny z karty Graf, 3. 12. 2026). */
export const chartStyles = css`
  .chart {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .cline {
    fill: none;
    stroke-width: ${tv("graph-line-width")};
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .cline.dash {
    stroke-dasharray: 4 4;
    opacity: 0.7;
  }
  .carea {
    opacity: ${tv("graph-fill-opacity")};
    stroke: none;
  }
  .cbar.dash {
    opacity: 0.45;
  }
  .cband {
    fill-opacity: var(--vi-graph-band-opacity, 0.14);
  }
  .ggrid {
    stroke: ${tv("color-border")};
    stroke-width: 1;
  }
  .cnow {
    stroke: ${tv("color-text-muted")};
    stroke-width: 1;
    stroke-dasharray: 2 3;
  }
  .ccur {
    stroke: ${tv("color-text")};
    stroke-width: 1;
  }
`;
