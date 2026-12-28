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
import { graphTicks, graphYPercent, keepSign, monoPath, outOfRange, rangeClip, thresholdStops, type ValueGradient } from "./graph";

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
  /** Plocha pod čárou i u schodů. */
  fill?: boolean;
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
  /** Sloupec přesahuje rozsah osy (nahoře uříznutý): popisek patří dovnitř pod horní okraj. */
  cut?: boolean;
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
  /** Vodorovné čáry na daných hodnotách levé osy (kulatá čísla); má přednost před `grid`. */
  gridV?: number[];
  /** Výplň plochy končí u nuly (když je v rozsahu osy), ne u spodního okraje. */
  zeroBase?: boolean;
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
  return keepSign(vals, lo, hi, o);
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
    const x = x0 + bw * 0.12 + w * j;
    // Sloupec nikdy nepřesáhne pravý okraj grafu (přiblížený výřez končí uprostřed úseku; koment O154).
    if (x >= W) return;
    const bv = baseBy?.get(p.t);
    const own = ownBy?.get(p.t) ?? p.v;
    // Skládání: prázdný úsek (0) se nekreslí, jinak by vznikl tenký proužek.
    if (s.base && own === 0) return;
    out.push({ x, w: Math.min(W - x, Math.max(0.5, w - (m > 1 ? 0.4 : 0))), y: yOf(p.v, range), y0: yOf(Number.isFinite(bv) ? (bv as number) : zero, range), p, own });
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
      for (const g of barGeometry(o, s)) {
        // Jen viditelná část sloupce (pevný rozsah osy, koment O170); celý mimo rozsah = bez popisku.
        const y = Math.min(g.y, g.y0);
        const y0 = Math.max(g.y, g.y0);
        if (y >= H || y0 <= 0) continue;
        out.push({ x: g.x + g.w / 2, y: Math.max(0, y), y0: Math.min(H, y0), w: g.w, v: g.own, series: i, bar: true, ...(y < 0 ? { cut: true } : {}) });
      }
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
      if (y < 0 || y > H) continue;
      out.push({ x: chartX(pts[k].t, o.from, o.to), y, y0: y, w: 0, v: pts[k].v, series: i, bar: false });
    }
  });
  return out;
}

/** Body v okně; hodnota z doby před oknem platí od jeho začátku, jinak čára začne až první změnou (koment O296). */
export function windowPoints(points: Point[], from: number, to: number): Point[] {
  const inside = points.filter((p) => p.t >= from - 1 && p.t <= to);
  if (inside.length && inside[0].t <= from + 1) return inside;
  let prev: Point | undefined;
  for (const p of points) if (p.t < from - 1 && (!prev || p.t > prev.t)) prev = p;
  return prev && Number.isFinite(prev.v) ? [{ ...prev, t: from }, ...inside] : inside;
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
  // Výplň k nule: každá osa má nulu jinde, proto vlastní maska. Krytí roste se vzdáleností od nuly na obě strany.
  const zeroOf = (axis: number): number | undefined => {
    const r = o.ranges[axis] ?? left;
    return o.zeroBase && r[0] <= 0 && r[1] >= 0 ? yOf(0, r) : undefined;
  };
  const zeroMasks = [...new Set(o.series.filter((s) => (s.kind === "area" || s.fill) && !s.base).map((s) => s.axis ?? 0))].map((axis) => {
    const z = zeroOf(axis);
    if (z === undefined) return nothing;
    const far = Math.max(z, H - z);
    return svg`<linearGradient id=${`${o.id}-zg${axis}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2=${H}><stop offset="0" stop-color="#fff" stop-opacity=${z / far}></stop><stop offset=${z / H} stop-color="#fff" stop-opacity="0"></stop><stop offset="1" stop-color="#fff" stop-opacity=${(H - z) / far}></stop></linearGradient>
      <mask id=${`${o.id}-zero${axis}`} maskUnits="userSpaceOnUse" x="0" y="0" width=${W} height=${H} maskContentUnits="userSpaceOnUse"><rect x="0" y="0" width=${W} height=${H} fill=${`url(#${o.id}-zg${axis})`}></rect></mask>`;
  });
  const bands = (o.bands ?? []).map((b) => {
    const x1 = Math.max(0, chartX(b.from, o.from, o.to));
    const x2 = Math.min(W, chartX(b.to, o.from, o.to));
    return x2 > x1 ? svg`<rect class="cband" x=${f(x1)} y="0" width=${f(x2 - x1)} height=${H} style=${`fill: ${b.color || tok("color-accent-3")}`}></rect>` : nothing;
  });
  const body = o.series.map((s, i) => {
    const range = o.ranges[s.axis ?? 0] ?? left;
    const paint = s.color ?? `url(#${o.id}-c${i})`;
    const pts = s.base ? s.points.filter((p) => p.t >= o.from - 1 && p.t <= o.to) : windowPoints(s.points, o.from, o.to);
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
      const zero = zeroOf(s.axis ?? 0);
      const floor = zero === undefined ? H : f(zero);
      return svg`${s.kind === "area" || s.fill ? svg`<path class="carea" d=${`${d} L${f(x1)} ${floor} L${f(x0)} ${floor} Z`} mask=${`url(#${o.id}-${zero === undefined ? "fade" : `zero${s.axis ?? 0}`})`} style=${`fill: ${paint}`}></path>` : nothing}
        <path class="cline ${s.dash ? "dash" : ""}" d=${d} style=${`stroke: ${paint}`} vector-effect="non-scaling-stroke"></path>`;
    })}`;
  });
  // Hodnoty mimo pevný rozsah osy se oříznou, jinak čára jde přes popisky pod grafem (koment O170).
  const cut = o.series.map((s) => outOfRange(s.points, o.ranges[s.axis ?? 0] ?? left));
  const shown = body.map((b, i) => (cut[i] ? svg`<g clip-path=${`url(#${o.id}-clip)`}>${b}</g>` : b));
  const gridY = (o.gridV ?? graphTicks(left[0], left[1], o.grid ?? 0)).map((v) => H * (graphYPercent(v, left[0], left[1]) / 100));
  const gridX = (o.gridX ?? []).map((t) => chartX(t, o.from, o.to)).filter((x) => x > 0.5 && x < W - 0.5);
  const nowX = o.now !== undefined && o.now > o.from && o.now < o.to ? chartX(o.now, o.from, o.to) : undefined;
  const curX = o.cursor !== undefined ? chartX(o.cursor, o.from, o.to) : undefined;
  return html`<svg class="chart" part="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label=${o.label}>
    <defs>
      ${defs}
      <!-- Maska plochy: shora plná, dolů mizí (bílá = viditelné, není to barva vzhledu). -->
      <linearGradient id=${`${o.id}-fg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"></stop><stop offset="1" stop-color="#fff" stop-opacity="0"></stop></linearGradient>
      <mask id=${`${o.id}-fade`} maskContentUnits="userSpaceOnUse"><rect x="0" y="0" width=${W} height=${H} fill=${`url(#${o.id}-fg)`}></rect></mask>
      ${zeroMasks}
      ${cut.some(Boolean) ? rangeClip(`${o.id}-clip`, W, H) : nothing}
    </defs>
    ${bands}
    ${gridY.map((y) => svg`<line class="ggrid" x1="0" x2=${W} y1=${f(y)} y2=${f(y)} vector-effect="non-scaling-stroke"></line>`)}
    ${gridX.map((x) => svg`<line class="ggrid gx" x1=${f(x)} x2=${f(x)} y1="0" y2=${H} vector-effect="non-scaling-stroke"></line>`)}
    ${nowX !== undefined ? svg`<line class="cnow" x1=${f(nowX)} x2=${f(nowX)} y1="0" y2=${H} vector-effect="non-scaling-stroke"></line>` : nothing}
    ${shown}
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

/** Značka na konci prstence (koment O155); názvy jako u úchytu kruhového ovladače (dial-knob). */
export type RingEnd = "none" | "dot" | "ring" | "line";
export const RING_ENDS: RingEnd[] = ["none", "dot", "ring", "line"];
/** Výchozí šířka čáry prstence v % jeho velikosti. */
export const RING_WIDTH = 9;

/** Kruhový ukazatel procent (prstenec): podíl 0–1, barva, text uprostřed dělá karta. Volitelně šířka
 *  čáry (v % velikosti) a značka na konci; poloměr se zmenší, aby se silná čára i značka vešly. */
export function renderRing(o: { share: number; color?: string; label: string; width?: number; end?: RingEnd; endColor?: string }): TemplateResult {
  const sw = Number.isFinite(o.width) ? Math.min(24, Math.max(2, Number(o.width))) : RING_WIDTH;
  const end = o.end && o.end !== "none" && RING_ENDS.includes(o.end) ? o.end : undefined;
  const reach = end === "line" ? sw / 2 + 4 : end === "ring" ? sw / 2 + 3 : end === "dot" ? Math.max(sw / 2, 2) : sw / 2;
  const r = f(Math.min(42, 49.5 - reach));
  const c = 2 * Math.PI * r;
  // Prstenec začíná dole vlevo a končí dole vpravo (270°), jako ovladače Vi.
  const arc = c * 0.75;
  const share = Number.isFinite(o.share) ? Math.min(1, Math.max(0, o.share)) : 0;
  const line = sw === RING_WIDTH ? "" : `; stroke-width: ${sw}`;
  const x = 50 + r;
  const endPaint = o.endColor ? (end === "dot" ? `fill: ${o.endColor}` : `stroke: ${o.endColor}`) : "";
  return html`<svg class="ring" part="ring" viewBox="0 0 100 100" role="img" aria-label=${o.label}>
    <circle class="ring-track" cx="50" cy="50" r=${r} style=${`stroke-dasharray: ${f(arc)} ${f(c)}${line}`} transform="rotate(135 50 50)"></circle>
    <circle class="ring-fill" cx="50" cy="50" r=${r} style=${`stroke-dasharray: ${f(arc * share)} ${f(c)}; ${o.color ? `stroke: ${o.color}` : ""}${line}`} transform="rotate(135 50 50)"></circle>
    ${end
      ? svg`<g class=${`ring-end re-${end}`} part="ring-end" style=${`transform: rotate(${f(135 + 270 * share)}deg)`}>${
          end === "dot"
            ? svg`<circle cx=${x} cy="50" r=${f(Math.max(sw * 0.3, 2))} style=${endPaint}></circle>`
            : end === "ring"
              ? svg`<circle cx=${x} cy="50" r=${f(sw / 2 + 1.5)} style=${endPaint}></circle>`
              : svg`<line x1=${f(x - sw / 2 - 3)} x2=${f(x + sw / 2 + 3)} y1="50" y2="50" style=${endPaint}></line>`
        }</g>`
      : nothing}
  </svg>`;
}

/** Pruh průběhu (baterie, nádrž, zbývající čas): podíl 0–1, volitelná barva. Nový díl pro Graf → Pruhy. */
export function renderProgress(o: { share: number; color?: string; label: string }): TemplateResult {
  const share = Number.isFinite(o.share) ? Math.min(1, Math.max(0, o.share)) : 0;
  return html`<div class="pbar" part="bar" role="progressbar" aria-label=${o.label} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(share * 100)}>
    <div class="pfill" style=${`width: ${f(share * 100)}%; ${o.color ? `background: ${o.color}` : ""}`}></div>
  </div>`;
}

/** Vzhled pruhu; sdílí Graf (disky) a seznam kanálů (karta Média). */
export const progressStyles = css`
  .pbar {
    position: relative;
    height: calc(${tv("size-dot")} * 1.2);
    border-radius: ${tv("size-dot")};
    background: ${tv("color-panel")};
    overflow: hidden;
  }
  .pfill {
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, ${tv("color-accent-1")}, ${tv("color-accent-3")});
    transition: width ${tv("motion-base")} ${tv("motion-ease")};
  }
`;

/** Podíly (návrh 21, bod 6): prstenec nebo koláč z dílů. Koláč = kruh s tak silným tahem, že vyplní střed
 *  (stejná technika jako prstenec, levné i na Chrome 119). Text uprostřed dělá karta. */
export function renderShares(o: { parts: { v: number; color: string }[]; shape: "ring" | "pie"; label: string; hot?: number }): TemplateResult {
  const pie = o.shape === "pie";
  const r = pie ? 25 : 40;
  const sw = pie ? 50 : 16;
  const c = 2 * Math.PI * r;
  const total = o.parts.reduce((a, p) => a + Math.max(0, p.v), 0);
  const gap = o.parts.filter((p) => p.v > 0).length > 1 && !pie ? 0.8 : 0;
  let acc = 0;
  return html`<svg class="shares" part="shares" viewBox="0 0 100 100" role="img" aria-label=${o.label}>
    ${!pie ? svg`<circle class="ring-track" cx="50" cy="50" r=${r} style=${`stroke-width: ${sw}`}></circle>` : nothing}
    ${o.parts.map((p, i) => {
      if (!(p.v > 0) || total <= 0) return nothing;
      const len = (p.v / total) * c;
      const seg = svg`<circle class="share" cx="50" cy="50" r=${r} transform="rotate(-90 50 50)" style=${`stroke: ${p.color}; stroke-width: ${sw}; stroke-dasharray: ${f(Math.max(0.01, len - gap))} ${f(c)}; stroke-dashoffset: ${f(-acc)}`}></circle>`;
      acc += len;
      return svg`<g class="shg ${o.hot === undefined ? "" : o.hot === i ? "hot" : "dim"}">${seg}</g>`;
    })}
  </svg>`;
}

/** Díl pod bodem grafu (koment O179); `x`, `y` = 0–1 v ploše grafu. Mimo prstenec nebo koláč undefined. */
export function shareAt(parts: { v: number }[], shape: "ring" | "pie", x: number, y: number): number | undefined {
  const dx = x * 100 - 50;
  const dy = y * 100 - 50;
  const r = Math.hypot(dx, dy);
  const total = parts.reduce((a, p) => a + Math.max(0, p.v), 0);
  if (r > 51 || (shape === "ring" && r < 29) || total <= 0) return undefined;
  // Od svislice nahoru po směru hodin, jako kresba dílů.
  const at = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * total;
  let acc = 0;
  for (let i = 0; i < parts.length; i++) {
    if (!(parts[i].v > 0)) continue;
    acc += parts[i].v;
    if (at < acc) return i;
  }
  return undefined;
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
