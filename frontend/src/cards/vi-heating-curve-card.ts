// Karta Ekvitermní křivka (vi-heating-curve-card, 25. 11. 2026, návrh
// https://claude.ai/artifact/6kFbNHzRbeg7UFkmFgk9oS). Dva body + korekce: horní a spodní teplota vody
// při spodní a horní venkovní teplotě, mimo meze je čára rovná; korekce posune celou křivku
// (přerušovaná čára). Zelený bod ukazuje „teď“ (venku → voda); výpočet může dělat zařízení
// (computed_entity). Šipky u každé meze: vlastní akce (např. mqtt.publish) nebo změna čísla o krok;
// graf se překreslí hned po stisku, ještě před odpovědí zařízení. Vykreslení je sdílené
// (renderCurve), používá ho i karta Topení pod schématem.
import { tecomatTopic } from "../parts/step-entity";
import { css, html, nothing, svg, type TemplateResult } from "lit";
import { ViModeCard, type ModeCardConfig } from "./vi-mode-card";
import type { HomeAssistant } from "../core/types";
import { autoColumns, withWidth } from "../core/card-base";
import type { TextSpec } from "../core/text-styles";
import type { HaAction } from "../core/actions";
import { renderStepper } from "../parts/stepper";
import { renderConfirm } from "../parts/confirm";
import { press } from "../parts/press";
import { tv } from "../tokens/tokens";
import { HistoryLoader } from "../core/history";
import { valueAt } from "../core/series";

export const CURVE_CARD_TYPE = "vi-heating-curve-card";
export const CURVE_CARD_EDITOR = "vi-heating-curve-card-editor";

export type CurveKey = "correction" | "water_high" | "water_low" | "outdoor_low" | "outdoor_high" | "slope" | "shift";
export const CURVE_KEYS: CurveKey[] = ["correction", "water_high", "water_low", "outdoor_low", "outdoor_high", "slope", "shift"];
/** Meze podle způsobu: dva body + korekce, sklon a posun, body (jen korekce). */
export const MODE_KEYS: Record<CurveMode, CurveKey[]> = { two_point: ["correction", "water_high", "water_low", "outdoor_low", "outdoor_high"], slope: ["slope", "shift"], points: ["correction"] };
export type CurveMode = "two_point" | "slope" | "points";
const DEFAULTS: Record<CurveKey, number> = { correction: 0, water_high: 40, water_low: 28, outdoor_low: -20, outdoor_high: 17, slope: 1.2, shift: 0 };
/** Ikony Vi u řádků (připomínka 11); vlastní ikonu jde nastavit v editoru (icons:). */
export const CURVE_ICONS: Record<CurveKey, string> = {
  slope: "vi:curve-slope",
  shift: "vi:curve-shift",
  correction: "vi:curve-correction",
  water_high: "vi:water-temp-high",
  water_low: "vi:water-temp-low",
  outdoor_low: "vi:outdoor-temp-low",
  outdoor_high: "vi:outdoor-temp-high",
};

export interface CurveConfig {
  title?: string;
  /** false = bez názvu nad grafem. */
  show_name?: boolean;
  /** Způsob: dva body + korekce (výchozí), sklon a posun, nebo body. */
  mode?: CurveMode;
  slope?: string;
  shift?: string;
  /** Sklon a posun: požadovaná teplota místnosti (výchozí 20 °C). */
  room?: number;
  /** Body křivky (venku → voda), jen pro zobrazení. */
  points?: { out: number; water: number }[];
  outdoor_entity?: string;
  /** Teplota vody spočítaná zařízením (jinak ji spočítá karta z křivky). */
  computed_entity?: string;
  correction?: string;
  water_high?: string;
  water_low?: string;
  outdoor_low?: string;
  outdoor_high?: string;
  /** Akce šipek a krok u jednotlivých mezí. */
  /**
   * Barva čáry podle teploty vody (27. 11. 2026): od teploty „from“ (studená, modrá) přes
   * střed (žlutá, poloha mid v %) do „to“ (teplá, červená). Výchozí rozsah = spodní a horní teplota vody.
   */
  colors?: { from?: number; to?: number; cold?: string; mid?: string; hot?: string; mid_pos?: number };
  /** Šipky přes Tecomat: téma kroku odvozené z entity (výchozí ano u entit *.tc_*; false = vypnout). */
  tecomat?: boolean;
  /** Šipky: krok, vlastní akce nebo zpráva MQTT na téma (připomínka 154: Tecomat). */
  steps?: Partial<Record<CurveKey, { step?: number; up_action?: HaAction; down_action?: HaAction; up_topic?: string; down_topic?: string; payload?: string }>>;
  /** Které řádky ukázat (výchozí všechny, které mají entitu). */
  rows?: Partial<Record<CurveKey, boolean>>;
  /** Vlastní ikony řádků (výchozí ikony Vi CURVE_ICONS). */
  icons?: Partial<Record<CurveKey, string>>;
}

export interface CurveCardConfig extends ModeCardConfig, CurveConfig {
  /** Naměřené body (návrh 34, bod 12): skutečná teplota vody a období v hodinách (24, 72, 168). */
  measured_entity?: string;
  measured_hours?: number;
  /** Venkovní teplota vpravo nahoře (připomínka 153), stejné volby jako záhlaví karty Topení. */
  outdoor_header?: boolean;
  outdoor_show?: "both" | "icon" | "value";
  outdoor_label?: string | false;
  header_icons?: "color" | "plain";
}

/** Téma MQTT z pole (přijme i „topic: …“). */
export function mqttTopic(v: string | undefined): string | undefined {
  const s = (v ?? "").replace(/^\s*topic\s*:\s*/i, "").trim();
  return s || undefined;
}

/** Teplota vody podle křivky: dva body, mimo meze rovně. */
/** Teplota vody podle způsobu křivky (bez korekce). */
export function curveFn(c: Pick<CurveConfig, "mode" | "room" | "points">, v: Record<CurveKey, number>): (t: number) => number {
  if (c.mode === "slope") {
    const room = c.room ?? 20;
    return (t) => room + v.shift + v.slope * (room - t);
  }
  if (c.mode === "points") {
    const pts = (c.points ?? []).filter((q) => Number.isFinite(q?.out) && Number.isFinite(q?.water)).slice().sort((a, b) => a.out - b.out);
    if (!pts.length) return () => v.water_low;
    return (t) => {
      if (t <= pts[0].out) return pts[0].water;
      const last = pts[pts.length - 1];
      if (t >= last.out) return last.water;
      const i = pts.findIndex((q) => q.out >= t);
      const a = pts[i - 1];
      const b = pts[i];
      return a.water + ((t - a.out) * (b.water - a.water)) / (b.out - a.out);
    };
  }
  return (t) => curveAt(t, v);
}

export function curveAt(t: number, v: Record<CurveKey, number>): number {
  const { water_high: hi, water_low: lo, outdoor_low: tLo, outdoor_high: tHi } = v;
  if (tHi <= tLo || t <= tLo) return hi;
  if (t >= tHi) return lo;
  return hi + ((t - tLo) * (lo - hi)) / (tHi - tLo);
}

export interface CurveHost {
  /** Klíč pro hodnoty po stisku šipky (karta). */
  key: object;
  hass?: HomeAssistant;
  t(key: string, vars?: Record<string, string>): string;
  requestUpdate(): void;
}

/** Hodnoty po stisku šipky, než je potvrdí zařízení (graf se mění hned). */
const pending = new WeakMap<object, Partial<Record<CurveKey, { v: number; at: number }>>>();
const stepTimers = new WeakMap<object, number>();

/** Jeden časovač na hostitele, vždy na nejbližší expiraci čekající hodnoty; po ní se přeplánuje na další. */
export function schedulePendingRedraw(host: { key: object; requestUpdate(): void }): void {
  window.clearTimeout(stepTimers.get(host.key));
  const p = pending.get(host.key) ?? {};
  const ats = Object.values(p).map((x) => x.at + 5000).filter((t) => t > Date.now());
  if (!ats.length) return;
  stepTimers.set(host.key, window.setTimeout(() => {
    host.requestUpdate();
    schedulePendingRedraw(host);
  }, Math.min(...ats) - Date.now() + 50));
}

function num(hass: HomeAssistant | undefined, id: string | undefined): number | undefined {
  const n = Number(id ? hass?.states?.[id]?.state : undefined);
  return Number.isFinite(n) ? n : undefined;
}

function values(host: CurveHost, c: CurveConfig): Record<CurveKey, number> {
  const p = pending.get(host.key) ?? {};
  const out = {} as Record<CurveKey, number>;
  for (const k of CURVE_KEYS) {
    const real = num(host.hass, c[k]);
    const pv = p[k];
    if (pv && real === pv.v) delete p[k];   // potvrzená hodnota už neplatí jako čekající
    out[k] = pv && p[k] && Date.now() - pv.at < 5000 && pv.v !== real ? pv.v : real ?? DEFAULTS[k];
  }
  return out;
}

const fmt = (v: number, lang?: string) => (Math.round(v * 10) / 10).toLocaleString(lang, { maximumFractionDigits: 1 });

/**
 * Vykreslí křivku a řádky s šipkami. run = provedení vlastní akce šipky, call = volání služby HA.
 */
export function renderCurve(
  host: CurveHost,
  c: CurveConfig,
  run: (a: HaAction, entity?: string) => void,
  call: (d: string, s: string, data: Record<string, unknown>) => Promise<unknown> | void,
  /** Naměřené body venku → voda (návrh 34, bod 12; jen karta Křivka). */
  measured?: { out: number; water: number }[],
): TemplateResult {
  const lang = host.hass?.locale?.language ?? host.hass?.language;
  const v = values(host, c);
  const out = num(host.hass, c.outdoor_entity) ?? 0;
  const plc = num(host.hass, c.computed_entity);
  // Sklon a posun korekci nemá (řádek se neukazuje), zapomenutá entita proto křivku neposouvá.
  const corr = c.mode === "slope" ? 0 : v.correction;
  const mode: CurveMode = c.mode ?? "two_point";
  const f = curveFn(c, v);
  const pointsList = mode === "points" ? (c.points ?? []).filter((q) => Number.isFinite(q?.out) && Number.isFinite(q?.water)) : [];
  const xs = mode === "two_point" ? [v.outdoor_low, v.outdoor_high] : mode === "points" && pointsList.length ? pointsList.map((q) => q.out) : [-20, 20];
  const mx = measured?.length ? measured.map((q) => q.out) : [];
  const x0 = Math.floor(Math.min(...xs, ...mx, out) - 5);
  const x1 = Math.ceil(Math.max(...xs, ...mx, out) + 5);
  // Vypočtená hodnota ze zařízení nemění křivku ani polohu tečky (připomínka 178), jen text.
  const ys = [f(x0), f(x1), f(x0) + corr, f(x1) + corr, f(out) + corr, ...(measured?.length ? measured.map((q) => q.water) : [])];
  const y0 = Math.floor(Math.min(...ys) - 4);
  const y1 = Math.ceil(Math.max(...ys) + 4);
  const W = 340, H = 230, L = 36, R = 12, T = 12, B = 34;
  const X = (t: number) => L + ((t - x0) / (x1 - x0)) * (W - L - R);
  const Y = (w: number) => T + (1 - (w - y0) / (y1 - y0)) * (H - T - B);
  // Body čáry: zlomy způsobu (dva body, body) nebo hustě po kroku (sklon a posun).
  const ts = mode === "two_point" ? [x0, v.outdoor_low, v.outdoor_high, x1] : mode === "points" ? [x0, ...pointsList.map((q) => q.out).sort((a, b) => a - b), x1] : Array.from({ length: 21 }, (_, i) => x0 + ((x1 - x0) * i) / 20);
  const pts = (k: number) => ts.map((t) => `${X(t).toFixed(1)},${Y(f(t) + k).toFixed(1)}`).join(" ");
  const grid: unknown[] = [];
  for (let w = Math.ceil(y0 / 5) * 5; w <= y1; w += 5)
    grid.push(svg`<line class="cg" x1=${L} y1=${Y(w)} x2=${W - R} y2=${Y(w)}></line><text class="ct" x=${L - 6} y=${Y(w) + 4} text-anchor="end">${w}</text>`);
  for (let t = Math.ceil(x0 / 5) * 5; t <= x1; t += 5) grid.push(svg`<text class="ct" x=${X(t)} y=${H - B + 16} text-anchor="middle">${t}</text>`);
  // Tečka je vždy na čáře grafu (s korekcí), text ukáže vypočtenou hodnotu zařízení (připomínky 178, 179).
  const cur = f(out) + corr;
  const shown = plc ?? cur;
  const nowText = `${fmt(out, lang)} °C → ${fmt(shown, lang)} °C`;
  type Box = { l: number; r: number; t: number; b: number };
  const box = (x: number, y: number, text: string, anchor: "start" | "end", fs: number): Box => {
    const w = text.length * fs * 0.58;
    const l = anchor === "end" ? x - w : x;
    return { l, r: l + w, t: y - fs, b: y + 3 };
  };
  const hit = (a: Box, b: Box) => a.l < b.r + 4 && b.l < a.r + 4 && a.t < b.b + 2 && b.t < a.b + 2;
  const inside = (b: Box) => b.l >= L - 4 && b.r <= W - 1 && b.t >= 0 && b.b <= H - B - 2;
  // Čára grafu (i s korekcí) nesmí vést přes popisek (připomínka 175): kontrola po 2 px.
  const onLine = (b: Box) => {
    for (let x = b.l; x <= b.r; x += 2) {
      const tt = x0 + ((x - L) / (W - L - R)) * (x1 - x0);
      for (const k of corr ? [0, corr] : [0]) {
        const y = Y(f(tt) + k);
        if (y >= b.t - 3 && y <= b.b + 3) return true;
      }
    }
    return false;
  };
  type Cand = { x: number; y: number; anchor: "start" | "end" };
  // Horní teplota vody nad čárou, spodní pod čárou; vpravo, nebo vlevo od svislé čáry (připomínka 179).
  const limits: (Cand & { text: string; cx: number; cy: number })[] = [];
  if (mode === "two_point") {
    const placeLimit = (cx: number, cy: number, text: string, above: boolean) => {
      const dy = above ? -8 : 18;
      const opts: Cand[] = [0, 10, 20].flatMap((extra) => [
        { x: cx + 7, y: cy + (above ? dy - extra : dy + extra), anchor: "start" as const },
        { x: cx - 7, y: cy + (above ? dy - extra : dy + extra), anchor: "end" as const },
      ]);
      const ok = (q: Cand) => { const b = box(q.x, q.y, text, q.anchor, 11); return inside(b) && !onLine(b) && !limits.some((o) => hit(b, box(o.x, o.y, o.text, o.anchor, 11))); };
      const q = opts.find(ok) ?? opts.find((o) => inside(box(o.x, o.y, text, o.anchor, 11))) ?? opts[0];
      limits.push({ ...q, text, cx, cy });
    };
    placeLimit(X(v.outdoor_low), Y(v.water_high), `${fmt(v.water_high, lang)} °C`, true);
    placeLimit(X(v.outdoor_high), Y(v.water_low), `${fmt(v.water_low, lang)} °C`, false);
  }
  const limitBoxes = limits.map((q) => box(q.x, q.y, q.text, q.anchor, 11));
  const nx = X(out);
  const ny = Y(cur);
  // Hodnota vpravo od tečky; když tam není čitelná, zkusí se další místa (vlevo až nakonec).
  const cands: Cand[] = [
    { x: nx + 10, y: ny - 12, anchor: "start" },
    { x: nx + 10, y: ny + 22, anchor: "start" },
    { x: nx + 10, y: ny - 26, anchor: "start" },
    { x: nx + 10, y: ny + 36, anchor: "start" },
    { x: nx - 10, y: ny - 12, anchor: "end" },
    { x: nx - 10, y: ny + 22, anchor: "end" },
    { x: nx - 10, y: ny - 26, anchor: "end" },
    { x: nx - 10, y: ny + 36, anchor: "end" },
  ];
  const nb = (q: Cand) => box(q.x, q.y, nowText, q.anchor, 12);
  const fits = cands.filter((q) => inside(nb(q)));
  // Šedé tečky historie pod textem: vybere se místo s nejmenším počtem teček (komentář 466).
  const dots = (measured ?? []).map((q) => [X(q.out), Y(q.water)] as const);
  const dotsIn = (q: Cand) => {
    const bx = nb(q);
    return dots.filter(([x, y]) => x >= bx.l - 3 && x <= bx.r + 3 && y >= bx.t - 3 && y <= bx.b + 3).length;
  };
  const clean = (q: Cand) => !onLine(nb(q)) && !limitBoxes.some((lb) => hit(nb(q), lb));
  const byDots = (list: Cand[]) => [...list].sort((a, b2) => dotsIn(a) - dotsIn(b2))[0];
  const pick = byDots(fits.filter(clean)) ?? byDots(fits.filter((q) => !onLine(nb(q)))) ?? fits[0] ?? { x: nx + (nx > W / 2 ? -10 : 10), y: ny - 12, anchor: nx > W / 2 ? ("end" as const) : ("start" as const) };
  const nowBox = box(pick.x, pick.y, nowText, pick.anchor, 12);
  const step = (k: CurveKey, dir: 1 | -1) => curveStep(host, c, v, run, call, k, dir);
  const rows = MODE_KEYS[mode].filter((k) => c[k] && c.rows?.[k] !== false);
  const g = curveGradient(c, v, f, x0, x1);
  return html`<div class="curve" part="curve">
    <svg class="cgraph" viewBox="0 0 ${W} ${H}" role="img" aria-label=${host.t("curve.graph", { out: fmt(out, lang), water: fmt(cur, lang) })}>
      <defs><linearGradient id="cgr" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1=${Y(g.from).toFixed(1)} y2=${Y(g.to).toFixed(1)}>
        <stop offset="0" class="s1" style=${g.cold ? `stop-color:${g.cold}` : ""}></stop>
        <stop offset=${g.mid} class="s2" style=${g.midColor ? `stop-color:${g.midColor}` : ""}></stop>
        <stop offset="1" class="s3" style=${g.hot ? `stop-color:${g.hot}` : ""}></stop>
      </linearGradient></defs>
      ${grid}
      ${measured?.length ? svg`<g class="cmeas">${measured.map((q) => svg`<circle cx=${X(q.out).toFixed(1)} cy=${Y(q.water).toFixed(1)} r="2.5"></circle>`)}</g>` : nothing}
      <polyline class="cl ${corr ? "dim" : ""}" points=${pts(0)}></polyline>
      ${corr ? svg`<polyline class="cc" points=${pts(corr)}></polyline>` : nothing}
      ${mode === "two_point"
        ? [v.outdoor_low, v.outdoor_high].map((t, i) => svg`<line class="cvl" x1=${X(t)} y1=${H - B} x2=${X(t)} y2=${Y(i ? v.water_low : v.water_high)}></line>`)
        : nothing}
      ${mode === "two_point"
        ? limits.map(
            (q, i) => svg`<circle class="cp" cx=${q.cx} cy=${q.cy} r="4"></circle>${hit(limitBoxes[i], nowBox) ? nothing : svg`<text class="cv" x=${q.x} y=${q.y} text-anchor=${q.anchor}>${q.text}</text>`}`,
          )
        : mode === "points"
          ? pointsList.map((q) => svg`<circle class="cp" cx=${X(q.out)} cy=${Y(q.water)} r="4"></circle>`)
          : nothing}
      <line class="cn" x1=${X(out)} y1=${H - B} x2=${X(out)} y2=${Y(cur)}></line><line class="cn" x1=${L} y1=${Y(cur)} x2=${X(out)} y2=${Y(cur)}></line>
      <circle class="cnow" cx=${X(out)} cy=${Y(cur)} r="6.5"></circle>
      <text class="cnt" x=${pick.x} y=${pick.y} text-anchor=${pick.anchor}>${nowText}</text>
      <text class="ct" x=${(W + L) / 2} y=${H - 2} text-anchor="middle">${host.t("curve.axis_out")}</text>
    </svg>
    ${corr ? html`<p class="clegend">${host.t("curve.legend", { corr: `${corr > 0 ? "+" : ""}${fmt(corr, lang)}` })}</p>` : nothing}
    ${rows.map(
      (k) => html`<div class="crow" part="curve-row">
        <vi-icon .icon=${c.icons?.[k] || CURVE_ICONS[k]} on></vi-icon>
        <span class="cname">${host.t(`curve.${k}`)}</span>
        ${renderStepper({ onMinus: () => void step(k, -1), onPlus: () => void step(k, 1), minusLabel: host.t("curve.less", { name: host.t(`curve.${k}`) }), plusLabel: host.t("curve.more", { name: host.t(`curve.${k}`) }), value: k === "slope" ? fmt(v[k], lang) : `${fmt(v[k], lang)} °C` })}
      </div>`,
    )}
  </div>`;
}

/** Krok šipky u meze křivky (řádky karty i zjednodušená podoba). */
export async function curveStep(
  host: CurveHost,
  c: CurveConfig,
  v: Record<CurveKey, number>,
  run: (a: HaAction, entity?: string) => void,
  call: (d: string, s: string, data: Record<string, unknown>) => Promise<unknown> | void,
  k: CurveKey,
  dir: 1 | -1,
): Promise<unknown> {
  const s = c.steps?.[k];
  const by = s?.step ?? (k === "correction" ? 0.5 : k === "slope" ? 0.1 : 1);
  const at = host.hass?.states?.[c[k] ?? ""]?.attributes;
  const lim = (x: unknown, d: number) => (x === null || x === undefined || !Number.isFinite(Number(x)) ? d : Number(x));
  const next = Math.min(lim(at?.max, Infinity), Math.max(lim(at?.min, -Infinity), Math.round((v[k] + dir * by) * 100) / 100));
  const p = pending.get(host.key) ?? {};
  const mine = { v: next, at: Date.now() };
  p[k] = mine;
  pending.set(host.key, p);
  host.requestUpdate();
  // Nepotvrzená hodnota po 5 s přestane platit: překreslit na skutečnou.
  // Jeden časovač na hostitele, naplánovaný na nejbližší expiraci čekající hodnoty.
  schedulePendingRedraw(host);
  // Tecomat (připomínka 154): krok šipky = zpráva „1“ na tecomat/tc/step/<klíč>/up|down,
  // klíč je ID entity bez druhu a „tc_“ (number.tc_ekv_korekce → ekv_korekce).
  const topic = mqttTopic(dir > 0 ? s?.up_topic : s?.down_topic) ?? (s?.up_action || s?.down_action ? undefined : tecomatTopic(c[k], dir, c.tecomat));
  if (topic) return call("mqtt", "publish", { topic, payload: s?.payload ?? "1" });
  const act = dir > 0 ? s?.up_action : s?.down_action;
  if (act) return run(act, c[k]);
  if (c[k]) await call(c[k]!.startsWith("input_number.") ? "input_number" : "number", "set_value", { entity_id: c[k], value: next });
}

/** Teplota venku a teplota vody teď (zjednodušená podoba karty, návrh 33, bod 7). */
export function curveNow(host: CurveHost, c: CurveConfig): { out?: number; water: number; values: Record<CurveKey, number> } {
  const v = values(host, c);
  const out = num(host.hass, c.outdoor_entity);
  const plc = num(host.hass, c.computed_entity);
  return { out, water: plc ?? curveFn(c, v)(out ?? 0) + (c.mode === "slope" ? 0 : v.correction), values: v };
}

/** Rozsah a barvy gradientu čáry (teplota vody od – do, poloha středu 0–1). */
export function curveGradient(c: Pick<CurveConfig, "colors" | "mode">, v: Record<CurveKey, number>, f: (t: number) => number, x0: number, x1: number) {
  const k = c.colors ?? {};
  const lo = (c.mode ?? "two_point") === "two_point" ? v.water_low : Math.min(f(x0), f(x1));
  const hi = (c.mode ?? "two_point") === "two_point" ? v.water_high : Math.max(f(x0), f(x1));
  let from = Number.isFinite(k.from) ? Number(k.from) : lo;
  let to = Number.isFinite(k.to) ? Number(k.to) : hi;
  if (Math.abs(to - from) < 0.5) to = from + 1;
  if (to < from) [from, to] = [to, from];
  const mid = Math.min(0.95, Math.max(0.05, (Number.isFinite(k.mid_pos) ? Number(k.mid_pos) : 50) / 100));
  return { from, to, mid, cold: k.cold, midColor: k.mid, hot: k.hot };
}

export const curveStyles = css`
  .curve {
    display: grid;
    gap: ${tv("space-gap-small")};
  }
  .cgraph {
    width: 100%;
    height: auto;
    display: block;
  }
  .cg {
    stroke: ${tv("color-border")};
  }
  .ct {
    font-size: 10.5px;
    fill: ${tv("color-text-muted")};
  }
  .cv {
    font-size: 11px;
    fill: ${tv("color-text")};
  }
  /* Studená voda modře, střed žlutě, teplá červeně (27. 11. 2026). */
  .s1 {
    stop-color: var(--vi-curve-cold, ${tv("color-cool")});
  }
  .s2 {
    stop-color: var(--vi-curve-mid, #ffd23f);
  }
  .s3 {
    stop-color: var(--vi-curve-hot, #ff4b3a);
  }
  .cl {
    fill: none;
    stroke: url(#cgr);
    stroke-width: 3.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .cl.dim {
    stroke-width: 2;
    opacity: 0.45;
  }
  .cc {
    fill: none;
    stroke: ${tv("color-accent-3")};
    stroke-width: 3;
    stroke-dasharray: 7 4;
  }
  .cp {
    fill: ${tv("color-text")};
  }
  /* Naměřené body (návrh 34, bod 12): tlumené tečky pod čarou křivky. */
  .cmeas circle {
    fill: ${tv("color-text-muted")};
    opacity: 0.55;
  }
  /* Svislé čáry od osy X k mezím venkovní teploty (připomínka 152). */
  .cvl {
    stroke: ${tv("color-text-muted")};
    stroke-width: 1;
    opacity: 0.6;
  }
  .cn {
    stroke: var(--vi-status-ok, #3fcf7a);
    stroke-width: 1.5;
    stroke-dasharray: 4 3;
  }
  .cnow {
    fill: var(--vi-status-ok, #3fcf7a);
    stroke: ${tv("color-surface-base")};
    stroke-width: 2;
  }
  .cnt {
    font-size: 12px;
    font-weight: 700;
    fill: color-mix(in srgb, var(--vi-status-ok, #3fcf7a) var(--vi-state-text-mix, 100%), var(--vi-color-text, #f4f5f8));
  }
  .clegend {
    margin: 0;
    text-align: center;
    font-size: ${tv("font-size-small")};
    color: ${tv("color-text-muted")};
  }
  .crow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${tv("space-gap-small")};
    min-height: 52px;
    border-top: 1px solid ${tv("color-border")};
    --vi-icon-size: 24px;
  }
  .crow:first-of-type {
    border-top: 0;
  }
  .cname {
    flex: 1 1 110px;
    min-width: 0;
    font-size: ${tv("font-size-body")};
  }
  /* Na úzké kartě šipky pod název (vpravo), nic nepřeteče. */
  .crow .stepper {
    margin-left: auto;
    gap: ${tv("space-gap-small")};
  }
  /* − / + menší (připomínka 12): kreslený kruh menší, dotyková plocha zůstává 44 px. */
  .crow .stp {
    border: 6px solid transparent;
    background-clip: padding-box;
    box-shadow: inset 0 0 0 ${tv("border-width")} ${tv("color-border")};
    font-size: ${tv("font-size-body")};
  }
  .crow .stv {
    min-width: calc(${tv("size-touch")} * 1.2);
    font-size: ${tv("font-size-body")};
  }
  .clegend {
    overflow-wrap: anywhere;
  }
`;

/** Texty karty pro Vzhled → Písmo: nadpis, názvy řádků a hodnoty (připomínky 25. 11. 2026). */
export const CURVE_TEXT_SPECS: TextSpec[] = [
  { id: "name", label: "curve.ed_title", selector: ".title", sizeToken: "font-size-title", weightToken: "font-weight-title" },
  { id: "row_name", label: "entities.text_row_name", selector: ".cname", sizeToken: "font-size-body", weightToken: "font-weight-label" },
  { id: "row_value", label: "entities.text_row_value", selector: ".crow .stv", sizeToken: "font-size-value", weightToken: "font-weight-number" },
];

export class ViHeatingCurveCard extends ViModeCard {
  static getConfigElement(): HTMLElement {
    return document.createElement(CURVE_CARD_EDITOR);
  }

  static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
    const ids = Object.keys(hass?.states ?? {});
    const pick = (re: RegExp, dom: string) => ids.find((id) => id.startsWith(`${dom}.`) && re.test(id));
    return {
      outdoor_entity: pick(/venk|outdoor|outside/i, "sensor"),
      water_high: pick(/ekv.*(horni|high)|curve.*high/i, "number"),
      water_low: pick(/ekv.*(spodni|low)|curve.*low/i, "number"),
    };
  }

  protected textSpecs(): TextSpec[] {
    return CURVE_TEXT_SPECS;
  }

  private get cc(): CurveCardConfig {
    return (this.config ?? {}) as CurveCardConfig;
  }

  /** Historie venkovní a skutečné teploty vody pro naměřené body (návrh 34, bod 12). */
  private history = new HistoryLoader(() => this.requestUpdate());

  private measuredHours(): number {
    const h = Number(this.cc.measured_hours);
    return [24, 72, 168].includes(h) ? h : 72;
  }

  protected updated(changed: Map<PropertyKey, unknown>): void {
    super.updated(changed);
    const c = this.cc;
    if (c.measured_entity && c.outdoor_entity && c.layout !== "compact" && (changed.has("hass") || changed.has("config"))) {
      this.history.update(this.hass, [{ id: c.outdoor_entity }, { id: c.measured_entity }], this.measuredHours());
    }
  }

  /** Body po hodinách: venkovní teplota a voda ve stejnou chvíli. */
  private measured(): { out: number; water: number }[] | undefined {
    const c = this.cc;
    if (!c.measured_entity || !c.outdoor_entity) return undefined;
    const h = this.measuredHours();
    const outs = this.history.points(this.hass, c.outdoor_entity, h);
    const water = this.history.points(this.hass, c.measured_entity, h);
    if (!outs.length || !water.length) return undefined;
    const now = Date.now();
    const res: { out: number; water: number }[] = [];
    for (let t = now - h * 3600_000; t <= now; t += 3600_000) {
      const o = valueAt(outs, t);
      const w = valueAt(water, t);
      if (o !== undefined && w !== undefined && Number.isFinite(o) && Number.isFinite(w)) res.push({ out: o, water: w });
    }
    return res;
  }

  getCardSize(): number {
    return this.cc.layout === "compact" ? 1 : 7;
  }

  getGridOptions() {
    // Auto podle čitelnosti (připomínka 22): graf a řádky s − / + potřebují asi 360 px.
    if (this.cc.layout === "compact") return withWidth(this.cc.width, { columns: autoColumns(330, "half"), min_columns: 6, rows: "auto" }, "half");
    return withWidth(this.cc.width, { columns: autoColumns(360, "half"), min_columns: 6, rows: "auto" }, "half");
  }

  protected watchedEntities() {
    const c = this.cc;
    return [...super.watchedEntities(), c.outdoor_entity, c.computed_entity, ...CURVE_KEYS.map((k) => c[k])];
  }

  protected mainStatus() {
    return "on" as const;
  }

  private curveHost(): CurveHost {
    return { key: this, hass: this.hass, t: (k, v) => this.t(k, v), requestUpdate: () => this.requestUpdate() };
  }

  protected renderCard(): TemplateResult {
    const c = this.cc;
    // Ťuknutí a podržení (návrh 13, bod 6): Název (výchozí nic) a Venkovní teplota (výchozí podrobnosti).
    const titleText = c.title ?? c.name ?? this.t("curve.title");
    const tg = this.gestures("name", undefined, titleText);
    const og = this.gestures("value", c.outdoor_entity, this.t("heat.outdoor"), c.outdoor_entity ? () => this.moreInfoOf(c.outdoor_entity) : undefined);
    const tp = press(tg.tap, tg.hold);
    const op = press(og.tap, og.hold);
    const th = !!(tg.tap || tg.hold);
    const oh = !!(og.tap || og.hold);
    const title = c.show_name === false || c.title === "" ? nothing : html`<div class="title ${th ? "clickable" : ""}" part="title" role=${th ? "button" : nothing} tabindex=${th ? 0 : nothing} @pointerdown=${tp.down} @pointermove=${tp.move} @pointerup=${tp.up} @pointercancel=${tp.up} @click=${tp.click} @contextmenu=${tp.contextmenu} @keydown=${tp.keydown}>${titleText}</div>`;
    const show = c.outdoor_header && c.outdoor_entity ? (c.outdoor_show ?? "both") : undefined;
    const label = c.outdoor_label === false ? undefined : c.outdoor_label || this.t("heat.outdoor");
    const st = c.outdoor_entity ? this.hass?.states?.[c.outdoor_entity] : undefined;
    const n = Number(st?.state);
    if (c.layout === "compact") return this.renderCompact(title);
    const val = st && Number.isFinite(n) ? `${n.toLocaleString(this.hass?.locale?.language ?? this.hass?.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${/^°[CF]?$/.test(String(st.attributes?.unit_of_measurement ?? "°C")) ? "°" : ` ${st.attributes?.unit_of_measurement}`}` : "—";
    return html`<div class="card hcurvecard" part="card" style=${this.selBgStyle()}>
      ${show
        ? html`<div class="chead">${title}<div class="cwx ${c.header_icons === "plain" ? "plain" : ""} ${oh ? "clickable" : ""}" role=${oh ? "button" : nothing} tabindex=${oh ? 0 : nothing} @pointerdown=${op.down} @pointermove=${op.move} @pointerup=${op.up} @pointercancel=${op.up} @click=${op.click} @contextmenu=${op.contextmenu} @keydown=${op.keydown}>
            ${show !== "value" ? html`<vi-icon .icon=${"vi:outdoor-temp"} on></vi-icon>` : nothing}
            ${show !== "icon" ? html`<div><b>${val}</b>${label ? html`<span class="hlabel">${label}</span>` : nothing}</div>` : nothing}
          </div></div>`
        : title}
      ${renderCurve(this.curveHost(), c, (a, e) => this.runAction(a, e, ""), (d, s, data) => this.callService(d, s, data), this.measured())}
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  /** Zjednodušená podoba (návrh 33, bod 7): název a pod ním řádek „venku 2 °C → výstup 41 °C“ a − / + posunu křivky. */
  private renderCompact(title: unknown): TemplateResult {
    const c = this.cc;
    const host = this.curveHost();
    const lang = this.hass?.locale?.language ?? this.hass?.language;
    const now = curveNow(host, c);
    const key: CurveKey = (c.mode ?? "two_point") === "slope" ? "shift" : "correction";
    const has = !!c[key] || !!c.steps?.[key]?.up_action || !!c.steps?.[key]?.up_topic;
    const kv = now.values[key];
    // Venku a výstup jako dva celky: když se nevejdou vedle sebe, každý je na svém řádku (koment 416).
    const outText = this.t("curve.compact_out", { v: now.out === undefined ? "—" : `${fmt(now.out, lang)} °C` });
    const waterText = this.t("curve.compact_water", { v: `${fmt(now.water, lang)} °C` });
    return html`<div class="card hcurvecard ccompact" part="card" style=${this.selBgStyle()}>
      ${title}
      <div class="ccrow">
        <div class="ccnow" part="state"><span>${outText}</span><span>${waterText}</span></div>
        ${has
          ? renderStepper({
              onMinus: () => void curveStep(host, c, now.values, (a, e) => this.runAction(a, e, ""), (d, s, data) => this.callService(d, s, data), key, -1),
              onPlus: () => void curveStep(host, c, now.values, (a, e) => this.runAction(a, e, ""), (d, s, data) => this.callService(d, s, data), key, 1),
              minusLabel: this.t("curve.less", { name: this.t(`curve.${key}`) }),
              plusLabel: this.t("curve.more", { name: this.t(`curve.${key}`) }),
              value: `${kv > 0 ? "+" : ""}${fmt(kv, lang)} °C`,
            })
          : nothing}
      </div>
      ${renderConfirm(this.confirm, { cancel: this.t("confirm.cancel"), ok: this.t("confirm.ok") })}
    </div>`;
  }

  static styles = [
    ...ViModeCard.styles,
    curveStyles,
    css`
      .hcurvecard .clickable {
        cursor: pointer;
      }
      .ccrow {
        display: flex;
        align-items: center;
        gap: ${tv("space-row")};
      }
      .ccompact .title {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ccnow {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-wrap: wrap;
        column-gap: ${tv("space-row")};
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
        font-variant-numeric: tabular-nums;
      }
      .ccnow span {
        white-space: nowrap;
      }
      .ccrow .stepper {
        flex: none;
      }
      /* Úzká karta: − / + pod textem na celou šířku (jako zjednodušený Termostat). */
      @container (max-width: 300px) {
        .ccrow {
          flex-wrap: wrap;
        }
        .ccnow {
          flex-basis: 100%;
        }
        .ccrow .stepper {
          flex: 1 1 100%;
        }
      }
      .hcurvecard .title {
        margin-bottom: ${tv("space-gap-small")};
      }
      .chead {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: ${tv("space-row")};
        margin-bottom: -10px;
      }
      .chead .title {
        margin-bottom: 0;
      }
      .cwx {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: ${tv("space-gap-small")};
        --vi-icon-size: 28px;
        text-align: right;
      }
      .cwx > div {
        display: flex;
        align-items: baseline;
        gap: 6px;
      }
      .cwx b {
        display: block;
        font-size: ${tv("font-size-value")};
        font-weight: 300;
        font-variant-numeric: tabular-nums;
        line-height: 1.1;
      }
      .cwx .hlabel {
        font-size: ${tv("font-size-small")};
        color: ${tv("color-text-muted")};
      }
      .cwx.plain vi-icon {
        filter: grayscale(1) brightness(1.25);
      }
    `,
  ];
}
