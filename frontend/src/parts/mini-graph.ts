// Sdílený díl: graf na kartě (CLAUDE.md bod 8, 2. 12. 2026). Jeden kód pro graf Termostatu a Senzoru
// (období, druh, vyhlazení, předpověď, osy, výška), malé grafy bez os (Režim, Přepínač, řádek Entit,
// Okno nastavení, řádek Topení, buňky Senzoru) a osu času (Senzor, Topení). Kreslí parts/graph.ts.
import { noNegZero } from "../core/format-number";
import { css, html, nothing, type TemplateResult } from "lit";
import { graphRange, graphTicks, graphYPercent, renderGraph, type GraphKind, type GraphSeries, type ValueGradient } from "./graph";
import type { Point } from "../core/history";
import type { HomeAssistant } from "../core/types";
import type { Threshold } from "../core/thresholds";
import { futurePoints } from "../core/forecast";
import { smoothSeries, type SmoothLevel } from "../core/series";
import { tv } from "../tokens/tokens";
import { cursorTime, cursorTipStyles, type GraphCursor } from "./graph-cursor";

/** Společné nastavení grafu na kartě (graph: u Senzoru a Termostatu, temp_graph: u Topení…). */
export interface GraphLook {
  show?: boolean;
  hours?: number;
  kind?: GraphKind;
  smooth?: SmoothLevel | true;
  points_per_hour?: number;
  min?: number;
  max?: number;
  from_zero?: boolean;
  height?: number;
  y_axis?: "none" | "minmax" | "grid";
  x_axis?: "none" | "time";
  forecast?: string;
  forecast_attribute?: string;
  future?: number;
  gradient?: ValueGradient;
  /** Hodnota při přejetí prstem / myší po grafu (komenty 451, 452, 462); výchozí zapnuto. */
  cursor?: boolean;
}

/** Období grafu (hodiny) z povolených, jinak výchozí. */
export function graphHours(v: unknown, allowed: number[] = [1, 6, 24, 168], def = 24): number {
  const n = Number(v);
  return allowed.includes(n) ? n : def;
}

/** Délka předpovědi za „teď“ (ms): jen s entitou předpovědi a mimo sloupce; výchozí 6 h. */
export function futureMs(look: Pick<GraphLook, "forecast" | "future" | "kind"> | undefined, kind = look?.kind): number {
  if (!look?.forecast || kind === "bars") return 0;
  return ([3, 6, 12, 24].includes(Number(look.future)) ? Number(look.future) : 6) * 3600_000;
}

const smoothOf = (s: GraphLook["smooth"]): SmoothLevel | undefined => (s === true ? undefined : s);

export interface GraphBoxOptions {
  /** Třída obalu (tgraph, gwrap…) – vzhled okrajů zůstává kartě. */
  cls: string;
  part?: string;
  id: string;
  label: string;
  look: GraphLook;
  hours: number;
  /** Druh, když ho nastavení neurčí. */
  kind?: GraphKind;
  /** Čáry: první je hlavní (na ni navazuje předpověď). */
  lines: { points: Point[]; color?: string }[];
  /** Body předpovědi (ForecastLoader); navazují na hlavní čáru, nebo ne (Termostat: venku ≠ uvnitř). */
  forecast?: Point[];
  forecastJoin?: boolean;
  thresholds?: Threshold[];
  /** Popisek hodnoty osy Y. */
  fmt: (v: number, lo: number, hi: number) => string;
  /** Osa času pod grafem (jazyk a text „teď“). */
  axis?: { lang?: string; nowText: string };
  maxHeight?: number;
  /** Kurzor (hodnota při přejetí): stav kurzoru karty, názvy čar a formát hodnoty. */
  cursor?: { c: GraphCursor; names: string[]; fmt: (v: number) => string; lang?: string };
}

/** Graf s osami, předpovědí a výškou (Termostat, Senzor). */
export function renderGraphBox(o: GraphBoxOptions): TemplateResult {
  const g = o.look;
  const kind = g.kind ?? o.kind ?? "area";
  const now = Date.now();
  const from = now - o.hours * 3600_000;
  const sm = (pts: Point[]) => (kind === "bars" ? pts : smoothSeries(pts, from, now, smoothOf(g.smooth), g.points_per_hour));
  const series: GraphSeries[] = o.lines.map((l) => ({ points: sm(l.points), color: l.color }));
  const fut = o.forecast ? futureMs(g, kind) : 0;
  if (fut && o.forecast) series.push({ points: futurePoints(o.forecastJoin === false ? [] : series[0]?.points ?? [], o.forecast, now, fut), dashed: true, paintOf: 0 });
  const max = o.maxHeight ?? 240;
  const height = typeof g.height === "number" ? Math.min(max, Math.max(24, g.height)) : undefined;
  const yAxis = g.y_axis ?? "none";
  const [lo, hi] = graphRange(series, { min: g.min, max: g.max, fromZero: g.from_zero === true });
  const ticks = yAxis === "grid" ? graphTicks(lo, hi, 3) : yAxis === "minmax" ? [lo, hi] : [];
  const hasX = !!o.axis && g.x_axis === "time";
  const cur = o.cursor && g.cursor !== false ? o.cursor : undefined;
  const h = cur?.c.handlers(from, now + fut);
  return html`<div class="vgraph ${o.cls} ${hasX ? "has-x" : ""} ${ticks.length ? "has-y" : ""}" part=${o.part ?? nothing} style=${height ? `height: ${height}px` : ""}>
    <div
      class="gplot ${cur ? "gcurz" : ""}"
      @pointerdown=${h ? h.down : nothing}
      @pointermove=${h ? h.move : nothing}
      @pointerup=${h ? h.up : nothing}
      @pointercancel=${h ? h.cancel : nothing}
      @pointerleave=${h ? h.leave : nothing}
      @click=${cur ? (e: Event) => cur.c.consumeClick() && e.stopPropagation() : nothing}
    >
      ${ticks.map((v) => html`<span class="ylab" style=${`top: ${graphYPercent(v, lo, hi)}%`}>${o.fmt(v, lo, hi)}</span>`)}
      ${renderGraph({
        grid: yAxis === "grid" ? 3 : 0,
        id: o.id,
        series,
        kind,
        hours: o.hours + fut / 3600_000,
        now: now + fut,
        nowMark: fut ? now : undefined,
        smooth: g.smooth !== false,
        mono: true,
        min: g.min,
        max: g.max,
        fromZero: g.from_zero === true,
        thresholds: o.thresholds,
        gradient: g.gradient,
        label: o.label,
      })}
      ${cur ? cur.c.render(from, now + fut, series.slice(0, o.lines.length).map((sr, i) => ({ name: cur.names[i] ?? "", color: sr.color, points: sr.points, fmt: cur.fmt })), (t) => cursorTime(t, cur.lang)) : nothing}
    </div>
    ${hasX ? renderTimeAxis({ hours: o.hours, fut, lang: o.axis!.lang, nowText: o.axis!.nowText }) : nothing}
  </div>`;
}

/** Osa času: začátek, polovina, „teď“; s předpovědí začátek, „teď“ na svém místě a konec předpovědi. */
export function renderTimeAxis(o: { hours: number; fut?: number; lang?: string; nowText: string; cls?: string; now?: number }): TemplateResult {
  const now = o.now ?? Date.now();
  const span = o.hours * 3600_000;
  const fut = o.fut ?? 0;
  const fmt = (t: number) => {
    try {
      return new Date(t).toLocaleString(o.lang, o.hours >= 168 ? { weekday: "short" } : { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  };
  const cls = o.cls ?? "xaxis";
  if (fut)
    return html`<div class=${cls} aria-hidden="true"><span style=${`flex:${span}`}>${fmt(now - span)}</span><span style=${`flex:${fut};text-align:left`}>${o.nowText}</span><span style="flex:none">${fmt(now + fut)}</span></div>`;
  return html`<div class=${cls} aria-hidden="true"><span>${fmt(now - span)}</span><span>${fmt(now - span / 2)}</span><span>${o.nowText}</span></div>`;
}

/** Hodnota v bublině malého grafu: číslo s jednotkou entity. */
export function sparkValue(hass: HomeAssistant | undefined, entity: string | undefined): (v: number) => string {
  const st = entity ? hass?.states?.[entity] : undefined;
  const unit = String(st?.attributes?.unit_of_measurement ?? "");
  return (v) => `${noNegZero(v, 1).toLocaleString(hass?.language, { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 })}${unit ? ` ${unit}` : ""}`;
}

/** Malý graf bez os (hladká čára nebo plocha): Režim, Přepínač, řádek Entit, Okno nastavení, Topení, Senzor. */
export function renderSpark(o: { cls: string; part?: string; tag?: "div" | "span"; id: string; points: Point[]; hours: number; kind?: GraphKind; smooth?: GraphLook["smooth"]; pph?: number; raw?: boolean; color?: string; label: string; /** Hodnota při najetí myší nebo tahu prstem (koment O206); `small` = graf v řádku: bublina nad ním a jen myš. */ cursor?: { c: GraphCursor; fmt: (v: number) => string; lang?: string; small?: boolean } }): TemplateResult {
  const now = Date.now();
  const pts = o.raw ? o.points : smoothSeries(o.points, now - o.hours * 3600_000, now, smoothOf(o.smooth), o.pph);
  const g = renderGraph({ id: o.id, series: [{ points: pts, color: o.color }], kind: o.kind ?? "area", hours: o.hours, now, mono: !o.raw, smooth: !o.raw, label: o.label });
  const cur = o.cursor;
  if (!cur) return o.tag === "span" ? html`<span class="vgraph ${o.cls}" part=${o.part ?? nothing}>${g}</span>` : html`<div class="vgraph ${o.cls}" part=${o.part ?? nothing}>${g}</div>`;
  const from = now - o.hours * 3600_000;
  const h = cur.c.handlers(from, now, o.id);
  const only = (f: (e: PointerEvent) => void) => (e: PointerEvent) => (cur.small && e.pointerType !== "mouse" ? undefined : f(e));
  const tip = cur.c.key === o.id ? cur.c.render(from, now, [{ name: o.label, points: pts, fmt: cur.fmt }], (t) => cursorTime(t, cur.lang)) : nothing;
  const cls = `vgraph ${o.cls} gspark ${cur.small ? "gsmall" : "gcurz"}`;
  const click = (e: Event) => cur.c.consumeClick() && e.stopPropagation();
  return o.tag === "span"
    ? html`<span class=${cls} part=${o.part ?? nothing} @pointerdown=${only(h.down)} @pointermove=${only(h.move)} @pointerup=${only(h.up)} @pointercancel=${h.cancel} @pointerleave=${h.leave} @click=${click}>${g}${tip}</span>`
    : html`<div class=${cls} part=${o.part ?? nothing} @pointerdown=${only(h.down)} @pointermove=${only(h.move)} @pointerup=${only(h.up)} @pointercancel=${h.cancel} @pointerleave=${h.leave} @click=${click}>${g}${tip}</div>`;
}

/** Vzhled čar grafu (dřív zvlášť v kartách Senzor, Termostat, Režim, Entity, Okno nastavení, Topení). */
export const graphStyles = css`
  ${cursorTipStyles}
  .vgraph .gplot {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .vgraph.gspark {
    position: relative;
  }
  /* Malý graf v řádku: bublina nad grafem, ať nezakryje čáru ani nepřeteče řádek. */
  .vgraph.gsmall .ctip {
    top: auto;
    bottom: 100%;
    max-width: none;
    width: max-content;
  }
  .vgraph .graph {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .vgraph .gline {
    fill: none;
    stroke-width: ${tv("graph-line-width")};
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .vgraph .garea {
    opacity: ${tv("graph-fill-opacity")};
    stroke: none;
  }
  .vgraph .ggrid {
    stroke: ${tv("color-border")};
    stroke-width: 1;
  }
  .vgraph .ylab,
  .vgraph .xaxis {
    font-size: ${tv("graph-axis-size")};
    color: ${tv("color-text-muted")};
    pointer-events: none;
    font-variant-numeric: tabular-nums;
  }
  .vgraph .ylab {
    position: absolute;
    left: ${tv("space-panel")};
    transform: translateY(-50%);
    text-shadow: 0 0 4px ${tv("color-surface-base")};
  }
  .vgraph .xaxis {
    display: flex;
    justify-content: space-between;
    padding: ${tv("space-panel-gap")} ${tv("space-panel")} ${tv("space-panel")};
  }
`;
