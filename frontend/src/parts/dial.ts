// Sdílený díl: kruhový ovladač (oblouk 200°, bílý kruh s hodnotou a obíhajícím ukazatelem).
// Ovládání myší, dotykem i klávesnicí; hodnota se odešle až po puštění (onCommit).
// Části pro vlastní CSS: dial, dial-track, dial-value, dial-knob, dial-disc, dial-pointer,
// dial-number, dial-unit, dial-caption, dial-ends.
import { Throttle } from "./live";
import { press } from "./press";
import { TOUCH_SLOP } from "./slider";
import { BEVEL_KINDS, bevel, bevelTop, type BevelKind } from "./bevel";
import { html, nothing, svg, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from "lit";
import { bandColor, type DialLook } from "../tokens/control-looks";
import { haptic, hapticOn } from "../core/haptic";
import {
  A0,
  CX,
  CY,
  DEAD_R,
  DISC_R,
  KD,
  R,
  RR,
  useRadius,
  angleOf,
  arcPath,
  arcBetween,
  pol,
  scaleLabel,
  useArc,
  snap,
  tFromPoint,
  tOf,
  valueOf,
  type NumRange,
} from "./dial-math";

export interface DialOptions extends NumRange {
  /** Ťuknutí a podržení středu ovladače (tam se netáhne). */
  onCenterTap?: () => void;
  onCenterHold?: () => void;
  value: number;
  /** Vypnuto: oblouk šedý, v kruhu offText. */
  active: boolean;
  offText: string;
  unit: string;
  caption: string;
  label: string;
  minLabel: string;
  maxLabel: string;
  minIcon: string;
  maxIcon: string;
  disabled?: boolean;
  /** Probíhá čekání na potvrzení z HA (jemné pulzování). */
  pending?: boolean;
  /** Tloušťka oblouku jen pro tento ovladač (8–40, už ověřená), jinak token size-dial-stroke. */
  stroke?: string;
  /** Vzhled oblouku a středu (tokens/control-looks.ts); bez něj výchozí Vi. */
  look?: DialLook;
  /** Rozsah od–do se dvěma jezdci (termostat v režimu topení i chlazení). */
  range?: [number, number];
  /** Vlastní text čísla uprostřed (např. „20–24“). */
  valueText?: string;
  /** Značka druhé hodnoty na oblouku (např. aktuální teplota u termostatu). */
  marker?: number;
  /** Druhý (vnitřní) oblouk jen pro zobrazení: vlastní hodnota, rozsah a vzhled (24. 11. 2026). */
  second?: DialSecond;
}

export interface DialSecond extends NumRange {
  value: number;
  look: DialLook;
  /** Velikost vůči hlavnímu oblouku (0,5–0,9). */
  scale: number;
  /** Tloušťka oblouku v jednotkách hlavní kresby. */
  stroke: number;
  /** Vlastní barva výplně (u výplně custom). */
  color?: string;
  label?: string;
}

/** Ovládání tažením a klávesnicí. Karta mu dá rozsah a dostane náhled a potvrzenou hodnotu. */
export class DialController implements ReactiveController {
  /** Hodnota během tažení (jinak undefined). */
  dragValue?: number;
  /** U rozsahu: který jezdec se táhne (0 = od, 1 = do). */
  dragWhich: 0 | 1 = 1;
  private pointerId?: number;
  /** Dotyk: začátek, dokud se prst nepohne o TOUCH_SLOP (ťuknutí ani rolování hodnotu nemění). */
  private touchStart?: { x: number; y: number };
  /** Hodnota (u rozsahu obě) před tažením: přerušené tažení ji vrátí. */
  private from?: { value: number; pair?: [number, number] };

  constructor(
    private host: ReactiveControllerHost,
    private range: () => (NumRange & { value: number; disabled?: boolean; arc?: number; pair?: [number, number] }) | undefined,
    private commit: (value: number) => void,
    /** Rozsah od–do: odeslat jeden z jezdců. */
    private commitPair?: (which: 0 | 1, value: number) => void,
    /** Posílat už během tažení (koment 602). */
    private live?: () => number | false,
  ) {
    host.addController(this);
  }

  private sent?: Throttle;

  private send(v: number): void {
    const p = this.range()?.pair;
    if (p && this.commitPair) this.commitPair(this.dragWhich, this.dragWhich === 0 ? Math.min(v, p[1]) : Math.max(v, p[0]));
    else this.commit(v);
  }

  hostConnected(): void {}

  private valueAt(e: PointerEvent): number | undefined {
    const r = this.range();
    const el = e.currentTarget as Element;
    if (!r) return undefined;
    useArc(r.arc);
    const box = el.getBoundingClientRect();
    const k = 200 / (box.width || 200);
    return valueOf(tFromPoint((e.clientX - box.left) * k - CX, (e.clientY - box.top) * k - CY), r);
  }

  onPointerDown = (e: PointerEvent): void => {
    const r = this.range();
    if (!r || r.disabled) return;
    const el = e.currentTarget as Element;
    const box = el.getBoundingClientRect();
    const k = 200 / (box.width || 200);
    if (Math.hypot((e.clientX - box.left) * k - CX, (e.clientY - box.top) * k - CY) < DEAD_R) return;
    this.pointerId = e.pointerId;
    this.from = { value: r.value, pair: r.pair && [...r.pair] };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // starší prohlížeče: tažení funguje i bez zachycení
    }
    e.preventDefault();
    // Prst: ťuknutí nic nemění; tažení do strany ovládá, tažení nahoru/dolů roluje stránku
    // (touch-action: pan-y). Za knoflík (vrstva .grab) jde táhnout hned (23. 11. 2026).
    const onGrab = (e.target as Element | null)?.classList?.contains("grab");
    if (e.pointerType !== "mouse" && !onGrab) {
      this.touchStart = { x: e.clientX, y: e.clientY };
      return;
    }
    this.touchStart = undefined;
    this.dragValue = this.valueAt(e);
    this.pickNearest();
    this.host.requestUpdate();
  };

  /**
   * Prst na jezdci (.grab): stránka nesmí převzít svislý pohyb, jinak se tažení po chvíli zastaví a
   * roluje stránka (komentář 191). touch-action na prvku SVG Chrome nečte, proto preventDefault.
   */
  onTouchStart = (e: TouchEvent): void => {
    if ((e.target as Element | null)?.classList?.contains("grab")) e.preventDefault();
  };

  /** Tažení už běží (jezdec nebo potvrzené vodorovné tažení): bez rolování stránky. */
  onTouchMove = (e: TouchEvent): void => {
    if (this.pointerId !== undefined && !this.touchStart && e.cancelable) e.preventDefault();
  };

  /** U rozsahu vybere jezdec, který je blíž místu dotyku. */
  private pickNearest(): void {
    const p = this.range()?.pair;
    if (!p || this.dragValue === undefined) return;
    this.dragWhich = Math.abs(this.dragValue - p[0]) <= Math.abs(this.dragValue - p[1]) ? 0 : 1;
  }

  /** Hmatová odezva při změně hodnoty (token haptic). */
  private hap = false;

  onPointerMove = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    const s = this.touchStart;
    if (s) {
      const dx = Math.abs(e.clientX - s.x);
      const dy = Math.abs(e.clientY - s.y);
      if (Math.max(dx, dy) < TOUCH_SLOP) return;
      this.touchStart = undefined;
      if (dy >= dx) {
        // rolování stránky – ovladač pustí
        this.pointerId = undefined;
        return;
      }
    }
    const first = this.dragValue === undefined;
    const prev = this.dragValue;
    this.dragValue = this.valueAt(e);
    if (first) this.hap = hapticOn(e.currentTarget as Element);
    else if (this.hap && this.dragValue !== prev) haptic("selection");
    if (first) this.pickNearest();
    const v = this.dragValue;
    const ms = this.live?.();
    if (v !== undefined && ms) (this.sent ??= new Throttle(ms)).run(() => this.send(v));
    this.host.requestUpdate();
  };

  onPointerEnd = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    this.pointerId = undefined;
    this.touchStart = undefined;
    const v = this.dragValue;
    this.dragValue = undefined;
    const sent = this.sent;
    this.sent = undefined;
    sent?.stop();
    if (v !== undefined) {
      if (sent) sent.finish(() => this.send(v));
      else this.send(v);
    }
    this.host.requestUpdate();
  };

  /** Tažení přerušil telefon (gesto Zpět, lišta oznámení, dlaň): nic neodeslat, stejně jako posuvník. */
  onPointerCancel = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    const sent = this.sent;
    sent?.stop();
    this.pointerId = undefined;
    this.touchStart = undefined;
    this.dragValue = undefined;
    this.sent = undefined;
    // Něco už odešlo během tažení: vrátit hodnotu před tažením.
    const back = this.from?.pair ? this.from.pair[this.dragWhich] : this.from?.value;
    if (sent?.used && back !== undefined) this.send(back);
    this.host.requestUpdate();
  };

  onKeyDown = (e: KeyboardEvent): void => {
    const r = this.range();
    if (!r || r.disabled) return;
    const big = (r.max - r.min) / 10;
    const deltas: Record<string, number> = {
      ArrowRight: r.step,
      ArrowUp: r.step,
      ArrowLeft: -r.step,
      ArrowDown: -r.step,
      PageUp: big,
      PageDown: -big,
    };
    let v: number;
    if (e.key in deltas) v = snap(r.value + deltas[e.key], r.min, r.max, r.step);
    else if (e.key === "Home") v = r.min;
    else if (e.key === "End") v = r.max;
    else return;
    e.preventDefault();
    this.commit(v);
  };
}

/** Průhledný kruh přes střed ovladače: ťuknutí a podržení (střed je mrtvá zóna tažení). */
function centerHit(o: DialOptions) {
  const cp = press(o.onCenterTap, o.onCenterHold);
  return svg`<circle
    class="hit"
    cx=${CX}
    cy=${CY}
    r=${o.second ? 40 : DISC_R}
    fill="transparent"
    @pointerdown=${cp.down}
    @pointermove=${cp.move}
    @pointerup=${cp.up}
    @pointercancel=${cp.up}
    @click=${cp.click}
    @contextmenu=${cp.contextmenu}
  ></circle>`;
}

/** Přechody oblouku a knoflíků; předpona id odliší druhý oblouk od hlavního. */
function arcDefs(fill: string, p: string) {
  return svg`<defs>
    <linearGradient id=${`${p}dial-grad`} gradientUnits="userSpaceOnUse" x1="22" y1="0" x2="178" y2="0">${gradStops(fill)}</linearGradient>
    <linearGradient id=${`${p}knob-metal`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" class="km-1"></stop>
      <stop offset="0.3" class="km-2"></stop>
      <stop offset="0.5" class="km-1"></stop>
      <stop offset="0.75" class="km-2"></stop>
      <stop offset="1" class="km-1"></stop>
    </linearGradient>
  </defs>`;
}

/**
 * Kolik místa styl oblouku zabírá dovnitř a ven od svého poloměru (ozdoby, čísla, jezdec) při měřítku 1.
 * Tloušťka dráhy se přičte zvlášť (polovina na každou stranu). Podle toho se rozdělí místo mezi hlavní
 * oblouk, druhý oblouk a střed, aby se nic nepřekrývalo (24. 11. 2026).
 */
export function styleBand(style: string, knob: string): [number, number] {
  const k = knob === "line" ? 19 : knob === "none" ? 0 : knob === "dot" ? 5 : knob === "ring" ? 8 : 9;
  const deco: Record<string, [number, number]> = {
    ruler: [10, 16],
    radio: [16, 14],
    gauge: [0, 12],
    fine: [8, 8],
    numbers: [4, 22],
    duo: [5, 5],
    bars: [8, 16],
    dots: [5, 5],
    neumorph: [12, 12],
    metal: [12, 12],
  };
  const [i, o] = deco[style] ?? [0, 0];
  // Styly s vlastní kresbou nemají jezdec; ostatní ano.
  return style in deco ? [i, o] : [k, k];
}

/** Rozložení s druhým obloukem: poloměr a měřítko druhého oblouku a poloměr středu. */
export function dialBands(mainStyle: string, mainKnob: string, mainStroke: number, second: { style: string; knob: string; stroke: number }, mainTicks = false): { r2: number; k2: number; disc: number } {
  const GAP = 4;
  const mIn = Math.max(styleBand(mainStyle, mainKnob)[0], mainTicks ? 24 : 0);
  const mainInner = R - Math.max(mainStroke / 2, mIn);
  for (const k2 of [0.8, 0.65, 0.5]) {
    const [sIn, sOut] = styleBand(second.style, second.knob);
    const r2 = mainInner - GAP - Math.max(second.stroke / 2, sOut * k2);
    const disc = r2 - Math.max(second.stroke / 2, sIn * k2) - GAP;
    if (disc >= 34 || k2 === 0.5) return { r2, k2, disc: Math.max(26, disc) };
  }
  return { r2: mainInner - 12, k2: 0.5, disc: 30 };
}

/** Ručička měřáku: odkud začíná (0 = ze středu). S druhým obloukem začíná u svého pásma, aby nepřekřížila druhý oblouk ani číslo. */
let NEEDLE_IN = 0;
const needleIn = () => (KD < 1 ? RR - 24 * KD : NEEDLE_IN);

/** Druhý oblouk: samostatná kresba přes hlavní (zmenšená, vystředěná), jen zobrazení hodnoty. */
function renderSecond(s: DialSecond, o: DialOptions, band: { r2: number; k2: number }) {
  useRadius(band.r2, band.k2);
  try {
    return secondSvg(s, o);
  } finally {
    useRadius();
  }
}

function secondSvg(s: DialSecond, o: DialOptions) {
  const l = s.look;
  const t = tOf(s.value, s);
  const fill = l.fill ?? "gradient";
  const seg = l.segments > 1 ? l.segments : 0;
  const dash = seg ? `${(100 / seg - 1.6).toFixed(2)} 1.6` : "";
  const style = l.style ?? "vi";
  const arc = styledArc(style, t, { ...o, min: s.min, max: s.max }, "a2-");
  const [kx, ky] = pol(angleOf(t));
  const vars = [`--_kd: ${KD}`, `--vi-size-dial-stroke: ${s.stroke}`, s.color ? `--vi-dial-fill-color: ${s.color}` : ""].filter(Boolean).join("; ");
  return html`<svg
    class="dial arc2 st-${style} fill-${fill} cap-${l.cap} thumb-${l.knob} ${o.active ? "" : "off"}"
    part="dial-second"
    viewBox="0 0 200 ${o.look?.arc === 270 ? 186 : 168}"
    style=${vars}
    role="img"
    aria-label=${s.label ?? ""}
  >
    ${arcDefs(fill, "a2-")}
    ${arc ??
    svg`<path class="track" d=${arcPath(1)} pathLength="100" stroke-dasharray=${dash || nothing}></path>
      <path class="val" d=${arcPath(t)} stroke=${fill === "solid" || fill === "custom" ? nothing : "url(#a2-dial-grad)"} pathLength=${seg ? (100 * Math.max(t, 0.0005)).toFixed(3) : nothing} stroke-dasharray=${dash || nothing}></path>`}
    ${arc || l.knob === "none"
      ? ""
      : l.knob === "line"
        ? svg`<line class="knob kline" x1=${pol(angleOf(t), RR - 19 * KD)[0].toFixed(2)} y1=${pol(angleOf(t), RR - 19 * KD)[1].toFixed(2)} x2=${pol(angleOf(t), RR + 19 * KD)[0].toFixed(2)} y2=${pol(angleOf(t), RR + 19 * KD)[1].toFixed(2)}></line>`
        : svg`<circle class="knob" r=${(6 * KD).toFixed(2)} cx=${kx.toFixed(2)} cy=${ky.toFixed(2)}></circle>`}
  </svg>`;
}

/** Barevné zastávky oblouku podle výplně (duha a termostat mají vlastní, plná barva žádné). */
function gradStops(fill: string) {
  if (fill === "rainbow")
    return [1, 2, 3, 4, 5, 6, 7].map((i) => svg`<stop offset=${(i - 1) / 6} class="rb-${i}"></stop>`);
  if (fill === "hue") return [1, 2, 3, 4, 5, 6, 7].map((i) => svg`<stop offset=${(i - 1) / 6} class="hu-${i}"></stop>`);
  // Světlo: od bílé k barvě světla (karta Světlo, předloha Reference 2).
  if (fill === "lamp") return [svg`<stop offset="0" class="lp-1"></stop>`, svg`<stop offset="1" class="lp-2"></stop>`];
  if (fill === "ct")
    return [svg`<stop offset="0" class="ct-1"></stop>`, svg`<stop offset="0.5" class="ct-2"></stop>`, svg`<stop offset="1" class="ct-3"></stop>`];
  if (fill === "thermo")
    return [
      svg`<stop offset="0" class="th-1"></stop>`,
      svg`<stop offset="0.45" class="th-2"></stop>`,
      svg`<stop offset="0.75" class="th-3"></stop>`,
      svg`<stop offset="1" class="th-4"></stop>`,
    ];
  return [svg`<stop offset="0" class="stop-1"></stop>`, svg`<stop offset="0.55" class="stop-2"></stop>`, svg`<stop offset="1" class="stop-3"></stop>`];
}

/**
 * Ukazatel na knoflíku. Každý knoflík má „pás“ (vnitřní a vnější poloměr), po kterém ukazatel
 * jede: u zapuštěného prstence je to drážka, u knoflíku s rámečkem horní plocha. Tvar ukazatele
 * se do pásu vystředí a zmenší, aby nikdy nepřečníval (22. 11. 2026).
 */
function pointerShape(kind: string, discR: number, band: [number, number]) {
  const [a, b] = band;
  const w = b - a;
  const c = (a + b) / 2;
  const x = (v: number) => (CX + v).toFixed(2);
  const bar = (len: number, cls = "") =>
    svg`<rect class=${cls} x=${x(c - len / 2)} y=${CY - 1.5} width=${len.toFixed(2)} height="3" rx="1.5"></rect>`;
  switch (kind) {
    case "dimple":
      return svg`<circle class="p-dimple" cx=${x(c)} cy=${CY} r=${Math.min(6.5, w / 2 - 0.5).toFixed(2)}></circle>`;
    case "led":
      return svg`<circle class="p-led" cx=${x(c)} cy=${CY} r=${Math.min(3.5, w * 0.3).toFixed(2)}></circle>`;
    case "redline":
      return bar(Math.min(13, w * 0.95), "p-red");
    case "dot":
      return svg`<circle cx=${x(c)} cy=${CY} r=${Math.min(4, w * 0.3).toFixed(2)}></circle>`;
    case "line":
      return bar(Math.min(11, w * 0.85));
    case "outer":
      return svg`<path d="M ${x(discR + 4)} ${CY} l 8 -5 l 0 10 z"></path>`;
    case "none":
      return nothing;
    default: {
      // Trojúhélník: špička ven.
      const len = Math.min(7, w * 0.8);
      const h = len * 0.64;
      return svg`<path d="M ${x(c + len / 2)} ${CY} l ${(-len).toFixed(2)} ${(-h).toFixed(2)} l 0 ${(2 * h).toFixed(2)} z"></path>`;
    }
  }
}

/** Stupnice uvnitř oblouku (vzhled Hodinky, Termostat). */
function scaleTicks() {
  return Array.from({ length: 21 }, (_, i) => {
    const a = angleOf(i / 20);
    const [x1, y1] = pol(a, RR - 17 * KD);
    const [x2, y2] = pol(a, RR - (i % 5 === 0 ? 24 : 21) * KD);
    return svg`<line class="scale" x1=${x1.toFixed(2)} y1=${y1.toFixed(2)} x2=${x2.toFixed(2)} y2=${y2.toFixed(2)}></line>`;
  });
}

/**
 * Stupnice kolem knoflíku (24. 11. 2026): Hi-Fi (dílky kolem, velké přesahují na obě strany) a Paprsky
 * (dílky vycházejí od knoflíku, velké jsou delší ven). Velké dílky po 10 % rozsahu (11 i s nulou), mezi nimi
 * 4 malé; čísla u velkých (Čísla: Ukázat / Skrýt). Nahrazuje oblouk; hodnotu ukazuje ryska knoflíku a rozsvícené
 * dílky. S pásmy barev mají dílky barvu svého pásma.
 */
function scaleRing(kind: string, t: number, o: DialOptions, discR: number) {
  const l = o.look;
  const inner = discR + 8;
  const out = [];
  for (let i = 0; i <= 50; i++) {
    const f = i / 50;
    const big = i % 5 === 0;
    const a = angleOf(f);
    const r0 = kind === "rays" ? inner : big ? inner : inner + 3;
    const r1 = kind === "rays" ? inner + (big ? 14 : 8) : big ? inner + 15 : inner + 11;
    const [x1, y1] = pol(a, r0);
    const [x2, y2] = pol(a, r1);
    const color = l?.fill === "bands" && l.bands.length ? bandColor(l.bands, f) : undefined;
    out.push(svg`<line class="hf ${big ? "big" : ""} ${f <= t + 1e-6 ? "on" : ""}" x1=${x1.toFixed(2)} y1=${y1.toFixed(2)} x2=${x2.toFixed(2)} y2=${y2.toFixed(2)} style=${color ? `stroke: ${color}` : nothing}></line>`);
    if (big && l?.numbers !== false) {
      const [tx, ty] = pol(a, inner + 24);
      out.push(svg`<text class="hn ${f <= t + 1e-6 ? "on" : ""}" x=${tx.toFixed(1)} y=${(ty + 3.5).toFixed(1)}>${scaleLabel(o.min + f * (o.max - o.min))}</text>`);
    }
  }
  return out;
}

/** Oblouk v barvách pásem (výplň „Pásma barev“): do hodnoty plně, za ní tlumeně. */
function bandArc(bands: [number, string][], t: number) {
  let from = 0;
  const out = [];
  for (const [to, color] of bands) {
    if (to <= from) continue;
    const lit = Math.min(to, Math.max(from, t));
    if (lit > from) out.push(svg`<path class="band on" d=${arcBetween(from, lit)} style=${`stroke: ${color}`}></path>`);
    if (to > lit) out.push(svg`<path class="band" d=${arcBetween(Math.max(from, lit), to)} style=${`stroke: ${color}`}></path>`);
    from = to;
  }
  return out;
}

/** Body na oblouku pro n dílků (0–1). */
const steps = (n: number) => Array.from({ length: n }, (_, i) => i / (n - 1));

/** Oblouk podle stylu: Pravítko, Rádio, Měřák, LED segmenty, Tečky (Vi kreslí dráhu a výplň). */
function styledArc(style: string, t: number, o: DialOptions, p = "") {
  const [nx, ny] = pol(angleOf(t), RR + 12 * KD);
  switch (style) {
    case "ruler":
      return steps(41).map((f, i) => {
        const big = i % 5 === 0;
        // Všechny čárky začínají na stejném vnitřním okraji; dlouhé jsou delší jen ven.
        const [x1, y1] = pol(angleOf(f), RR - 10 * KD);
        const [x2, y2] = pol(angleOf(f), RR + (big ? 16 : 6) * KD);
        return svg`<line class="rt ${f <= t + 1e-6 ? "on" : ""} ${big ? "big" : ""}" x1=${x1.toFixed(2)} y1=${y1.toFixed(2)} x2=${x2.toFixed(2)} y2=${y2.toFixed(2)}></line>`;
      });
    case "radio": {
      const ticks = steps(21).map((f, i) => {
        const [x1, y1] = pol(angleOf(f), RR + 4 * KD);
        const [x2, y2] = pol(angleOf(f), RR + (i % 5 === 0 ? 14 : 9) * KD);
        return svg`<line class="rt" x1=${x1.toFixed(2)} y1=${y1.toFixed(2)} x2=${x2.toFixed(2)} y2=${y2.toFixed(2)}></line>`;
      });
      const nums = [0, 0.25, 0.5, 0.75, 1].map((f) => {
        const v = o.min + f * (o.max - o.min);
        const [x, y] = pol(angleOf(f), RR - 9 * KD);
        return svg`<text class="rn" x=${x.toFixed(1)} y=${(y + 3).toFixed(1)}>${Number.isInteger(v) ? v : v.toFixed(1)}</text>`;
      });
      // Ryska: stejně velká jako dlouhá čárka stupnice, jen zvýrazněná.
      const [rx1, ry1] = pol(angleOf(t), RR + 4 * KD);
      const [rx2, ry2] = pol(angleOf(t), RR + 14 * KD);
      return svg`<path class="rband" d=${arcPath(1)}></path>${ticks}${nums}
        <line class="rneedle" x1=${rx1.toFixed(2)} y1=${ry1.toFixed(2)} x2=${rx2.toFixed(2)} y2=${ry2.toFixed(2)}></line>`;
    }
    case "gauge":
      return svg`<path class="gzone" d=${arcPath(1)} stroke=${`url(#${p}dial-grad)`}></path>
        <line class="gneedle" x1=${needleIn() ? pol(angleOf(t), needleIn())[0].toFixed(2) : CX} y1=${needleIn() ? pol(angleOf(t), needleIn())[1].toFixed(2) : CY} x2=${nx.toFixed(2)} y2=${ny.toFixed(2)}></line>`;
    case "segments":
      return steps(20).map((f, i, a) => {
        const a0 = angleOf(f - (i ? 0 : 0)) ;
        const a1 = angleOf(Math.min(1, f + 1 / (a.length - 1)) - 0.012);
        if (i === a.length - 1) return svg``;
        const [x0, y0] = pol(a0);
        const [x1, y1] = pol(a1);
        return svg`<path class="seg ${f + 0.5 / (a.length - 1) <= t ? "on" : ""}" d="M${x0.toFixed(2)} ${y0.toFixed(2)} A${RR} ${RR} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}"></path>`;
      });
    case "fine":
      return steps(61).map((f, i) => {
        const big = i % 10 === 0;
        const [x1, y1] = pol(angleOf(f), RR - (big ? 8 : 5) * KD);
        const [x2, y2] = pol(angleOf(f), RR + (big ? 8 : 5) * KD);
        return svg`<line class="ft ${f <= t + 1e-6 ? "on" : ""} ${big ? "big" : ""}" x1=${x1.toFixed(2)} y1=${y1.toFixed(2)} x2=${x2.toFixed(2)} y2=${y2.toFixed(2)}></line>`;
      });
    case "numbers": {
      const ticks = steps(41).map((f, i) => {
        const [x1, y1] = pol(angleOf(f), RR - 4 * KD);
        const [x2, y2] = pol(angleOf(f), RR + (i % 8 === 0 ? 6 : 3) * KD);
        return svg`<line class="ft ${f <= t + 1e-6 ? "on" : ""}" x1=${x1.toFixed(2)} y1=${y1.toFixed(2)} x2=${x2.toFixed(2)} y2=${y2.toFixed(2)}></line>`;
      });
      const nums = steps(6).map((f) => {
        const [x, y] = pol(angleOf(f), RR + 15 * KD);
        return svg`<text class="nn ${f <= t + 1e-6 ? "on" : ""}" x=${x.toFixed(1)} y=${(y + 3.5).toFixed(1)}>${scaleLabel(o.min + f * (o.max - o.min))}</text>`;
      });
      const [mx, my] = pol(angleOf(t));
      return svg`${ticks}${nums}<circle class="nmark" cx=${mx.toFixed(2)} cy=${my.toFixed(2)} r=${(5 * KD).toFixed(2)}></circle>`;
    }
    case "duo":
      return steps(25).map((f, i) => {
        const [x, y] = pol(angleOf(f));
        return svg`<circle class="duo ${i % 2 ? "small" : ""} ${f <= t + 1e-6 ? "on" : ""}" cx=${x.toFixed(2)} cy=${y.toFixed(2)} r=${((i % 2 ? 2.5 : 4.5) * KD).toFixed(2)}></circle>`;
      });
    case "bars":
      return steps(24).map((f) => {
        const [x1, y1] = pol(angleOf(f), RR - 8 * KD);
        const [x2, y2] = pol(angleOf(f), RR - 6 * KD + 22 * KD * (0.15 + 0.85 * f));
        return svg`<line class="bar ${f <= t + 1e-6 ? "on" : ""}" x1=${x1.toFixed(2)} y1=${y1.toFixed(2)} x2=${x2.toFixed(2)} y2=${y2.toFixed(2)}></line>`;
      });
    case "neumorph": {
      const [kx, ky] = pol(angleOf(t));
      return svg`<path class="neu-groove" d=${arcPath(1)}></path>
        <path class="neu-val" d=${arcPath(t)}></path>
        <circle class="neu-knob" cx=${kx.toFixed(2)} cy=${ky.toFixed(2)} r=${(12 * KD).toFixed(2)}></circle>`;
    }
    case "metal": {
      const [kx, ky] = pol(angleOf(t));
      return svg`<path class="track" d=${arcPath(1)}></path>
        <path class="val" d=${arcPath(t)} stroke=${o.look?.fill === "solid" || o.look?.fill === "custom" ? nothing : `url(#${p}dial-grad)`}></path>
        <circle class="mknob" cx=${kx.toFixed(2)} cy=${ky.toFixed(2)} r=${(12 * KD).toFixed(2)} fill=${`url(#${p}knob-metal)`}></circle>`;
    }
    case "dots":
      return steps(24).map((f) => {
        const [x, y] = pol(angleOf(f));
        return svg`<circle class="dt ${f <= t + 1e-6 ? "on" : ""}" cx=${x.toFixed(2)} cy=${y.toFixed(2)} r=${(5 * KD).toFixed(2)}></circle>`;
      });
    default:
      return undefined;
  }
}

/** Kartáčovaný kov: kruhový lesk z klínů s plynule se měnící průhledností (SVG nemá kuželový přechod). */
function brushed(r: number, dark = false, lobes = 2, cls = "") {
  const n = lobes > 2 ? 144 : 72;
  const wedges = Array.from({ length: n }, (_, i) => {
    const a0 = (i / n) * 2 * Math.PI;
    const a1 = ((i + 1.08) / n) * 2 * Math.PI;
    const op = Math.pow(0.5 + 0.5 * Math.cos(lobes * (a0 + 0.6)), 2) * 0.85 + 0.05;
    const p0 = `${(CX + r * Math.cos(a0)).toFixed(2)} ${(CY + r * Math.sin(a0)).toFixed(2)}`;
    const p1 = `${(CX + r * Math.cos(a1)).toFixed(2)} ${(CY + r * Math.sin(a1)).toFixed(2)}`;
    return svg`<path d="M${CX} ${CY} L${p0} A${r} ${r} 0 0 1 ${p1} Z" style="opacity: ${op.toFixed(2)}"></path>`;
  });
  return svg`<circle class="disc ${dark ? "kn-bdark" : "kn-bbase"} ${cls}" cx=${CX} cy=${CY} r=${r}></circle>
    <g class=${dark ? "kn-wdark" : "kn-w"}>${wedges}</g>
    <circle class="kn-rim" cx=${CX} cy=${CY} r=${r - 0.75}></circle>`;
}

/** Pás, po kterém jede ukazatel (vnitřní a vnější poloměr): horní plocha knoflíku, u prstence drážka. */
export function knobBand(style: string, r: number): [number, number] {
  if (style === "ring-sunken") return [r * 0.6 + 1.5, r * 0.9 - 1.5];
  let top = r;
  if (BEVEL_KINDS.includes(style)) top = bevelTop(style, r);
  else if (style === "bezel") top = r * 0.74;
  else if (style === "studio" || style === "gold" || style === "radio") top = r - 8;
  else if (style === "metal") top = r - 5;
  return [top - 16, top - 3];
}

/** Výchozí ukazatel knoflíku (když ho uživatel nezměnil). */
export const KNOB_POINTER: Record<string, string> = {
  radio: "line",
  metal: "line",
  display: "none",
  brushed: "dot",
  bezel: "line",
  raised: "line",
  sunken: "line",
  "ring-sunken": "line",
  studio: "line",
  gold: "line",
  neumorph: "dimple",
  alu: "line",
  none: "none",
};

/** Knoflík ve středu: bílý disk, rádiový, kovový, plochý, čočka, displej a knoflíky podle předloh. */
function knob(style: string, r: number) {
  const top = knobBand(style, r)[1] + 3;
  // Vystouplý a zapuštěný kruh nebo prstenec na desce (ostré hrany, světlo zleva shora).
  if (BEVEL_KINDS.includes(style)) return bevel(style as BevelKind, CX, CY, r, "kb");
  switch (style) {
    case "none":
      // Bez knoflíku: jen hodnota uprostřed oblouku.
      return svg``;
    case "brushed":
      return brushed(r);
    case "alu":
      // Broušený hliník (24. 11. 2026): šest lesků kolem dokola, odlesk vlevo nahoře, stín pod knoflíkem.
      return svg`${brushed(r, false, 6, "kn-alu")}<circle class="kn-alu-hl" cx=${CX - r * 0.3} cy=${CY - r * 0.36} r=${r * 0.55}></circle>`;
    case "bezel":
      // Kovový kruh lehce nad bílým: stín pod ním.
      return svg`<circle class="disc kn-bezel" cx=${CX} cy=${CY} r=${r}></circle>
        <circle class="kn-lift" cx=${CX} cy=${CY} r=${top}></circle>${brushed(top)}`;
    case "studio":
      return svg`<circle class="disc kn-metal" cx=${CX} cy=${CY} r=${r}></circle>
        <circle class="kn-darktop" cx=${CX} cy=${CY} r=${top}></circle>
        <circle class="kn-ring" cx=${CX} cy=${CY} r=${top - 4}></circle>`;
    case "gold":
      return svg`<circle class="disc kn-gold" cx=${CX} cy=${CY} r=${r}></circle>${brushed(top, true)}`;
    case "neumorph":
      return svg`<circle class="disc kn-neu" cx=${CX} cy=${CY} r=${r}></circle>`;
    case "radio":
      return svg`<circle class="disc kn-ridge" cx=${CX} cy=${CY} r=${r}></circle>
        <circle class="disc kn-cap" cx=${CX} cy=${CY} r=${r - 8}></circle>`;
    case "metal":
      // Kartáčovaný kov se sraženou hranou po obvodu (světlo nahoře, stín dole).
      return svg`<circle class="disc kn-chamfer" cx=${CX} cy=${CY} r=${r} fill="url(#knob-chamfer)"></circle>
        ${brushed(r - 5)}
        <circle class="kn-edge" cx=${CX} cy=${CY} r=${r - 5}></circle>`;
    case "display":
      return svg`<rect class="disc kn-display" x=${CX - r * 0.95} y=${CY - r * 0.62} width=${r * 1.9} height=${r * 1.24} rx="10"></rect>`;
    default:
      return undefined;
  }
}

/**
 * Popisky konců těsně pod konci oblouku (24. 11. 2026: ani přes oblouk, ani daleko dole).
 * Spodní okraj konce oblouku (střed konce + půl tloušťky, nebo knoflík) + malá mezera, ve viewBoxu;
 * záporný horní okraj v % šířky (svg má šířku kontejneru, 200 jednotek), vodorovně pod středem konce.
 */
function endsPlace(o: DialOptions, lookStroke: number, knobR: number): string {
  const vbh = o.look?.arc === 270 ? 186 : 168;
  const stroke = o.stroke ? parseFloat(o.stroke) || lookStroke : lookStroke;
  const [ex, ey] = pol(A0, R);
  const bottom = ey + Math.max(stroke / 2, knobR) + 5;
  const up = Math.max(0, vbh - bottom);
  // Popisek má šířku 24 % a střed pod koncem oblouku (ex / 200).
  const pad = Math.max(0, (ex / 200) * 100 - 12);
  return `margin-top: ${(-(up / 200) * 100).toFixed(2)}%; padding: 0 ${pad.toFixed(2)}%`;
}

export function renderDial(o: DialOptions, c: DialController): TemplateResult {
  useArc(o.look?.arc);
  const value = c.dragValue ?? o.value;
  // Rozsah od–do: tažený jezdec bere hodnotu z tažení, druhý zůstává.
  const pair: [number, number] | undefined = o.range
    ? [c.dragValue !== undefined && c.dragWhich === 0 ? Math.min(c.dragValue, o.range[1]) : o.range[0], c.dragValue !== undefined && c.dragWhich === 1 ? Math.max(c.dragValue, o.range[0]) : o.range[1]]
    : undefined;
  const t = pair ? tOf(pair[1], o) : tOf(value, o);
  const [kx, ky] = pol(angleOf(t));
  const num = !o.active ? o.offText : pair ? `${pair[0]}–${pair[1]}` : (o.valueText ?? String(value));
  const l = o.look;
  const fill = l?.fill ?? "gradient";
  const d = l?.disc;
  // S druhým obloukem dostane každý oblouk své pásmo a střed se zmenší (nic se nepřekrývá).
  const band = o.second
    ? dialBands(l?.style ?? "vi", l?.knob ?? "circle", o.stroke ? parseFloat(o.stroke) || (l?.stroke ?? 30) : (l?.stroke ?? 30), {
        style: o.second.look.style,
        knob: o.second.look.knob,
        stroke: o.second.stroke,
      }, l?.scale === "ticks")
    : undefined;
  const discR = band ? Math.min(band.disc, DISC_R * (d?.scale ?? 1)) : DISC_R * (d?.scale ?? 1);
  // Číslo se zmenší s menším středem a u delšího textu (rozsah „20–24“), aby se vešlo do kruhu.
  const numText = !o.active ? o.offText : o.range ? `${o.range[0]}–${o.range[1]}` : (o.valueText ?? String(o.value));
  const numScale = Math.min(1, Math.max(0.55, discR / DISC_R), numText.length > 4 ? Math.max(0.5, 4.2 / numText.length) : 1);
  // Dílky oblouku: délka cesty se normalizuje (pathLength), aby dílky výplně seděly na dráhu.
  const seg = l && l.segments > 1 ? l.segments : 0;
  const dash = seg ? `${(100 / seg - 1.6).toFixed(2)} 1.6` : "";
  const classes = l
    ? `fill-${fill} cap-${l.cap} thumb-${l.knob} disc-${d!.fill} ${d!.mono ? "mono" : ""} ${d!.relief ? "relief" : ""} ${l.numbers ? "" : "no-nums"}`
    : "";
  const knobR = l?.knob === "dot" ? 5 : l?.knob === "ring" ? 8 : 9;
  const showCaption = o.caption && o.active && (d?.caption ?? true);
  const style = l?.style ?? "vi";
  const kstyle = d?.style ?? "white";
  // Knoflíky mají svůj ukazatel (ryska u rádia a plochého, tečka u kovového), pokud ho uživatel nezměnil.
  // „Podle knoflíku“ (auto) = výchozí ukazatel knoflíku; jinak to, co uživatel vybral (i trojúhelník).
  const pointer = !d?.pointer || d.pointer === "auto" ? (KNOB_POINTER[kstyle] ?? "triangle") : d.pointer;
  const knobSvg = knob(kstyle, discR);
  NEEDLE_IN = band ? R - 22 : 0;
  const arc = styledArc(style, t, o);
  NEEDLE_IN = 0;
  // Stupnice Hi-Fi a Paprsky nahrazují oblouk (hodnotu ukazuje ryska knoflíku).
  const ringScale = !pair && (l?.scale === "hifi" || l?.scale === "rays");
  const endsStyle = endsPlace(o, l?.stroke ?? 30, knobR);
  return html`
    <div class="dialwrap arc-${o.look?.arc === 270 ? 270 : 200}" part="dial-wrap" style=${o.stroke ? `--vi-size-dial-stroke: ${o.stroke}` : ""}>
      <div class="dbox">
      <svg
        class="dial st-${style} knob-${kstyle} ${o.active ? "" : "off"} ${o.pending ? "pending" : ""} ${classes}"
        part="dial"
        viewBox="0 0 200 ${o.look?.arc === 270 ? 186 : 168}"
        role="slider"
        tabindex=${o.disabled ? -1 : 0}
        aria-label=${o.label}
        aria-valuemin=${o.min}
        aria-valuemax=${o.max}
        aria-valuenow=${value}
        aria-valuetext=${o.active ? `${value} ${o.unit}`.trim() : o.offText}
        aria-disabled=${o.disabled ? "true" : "false"}
        @pointerdown=${c.onPointerDown}
        @pointermove=${c.onPointerMove}
        @pointerup=${c.onPointerEnd}
        @pointercancel=${c.onPointerCancel}
        @touchstart=${c.onTouchStart}
        @touchmove=${c.onTouchMove}
        @keydown=${c.onKeyDown}
      >
        ${svg`
          <defs>
            <linearGradient id="dial-grad" gradientUnits="userSpaceOnUse" x1="22" y1="0" x2="178" y2="0">${gradStops(fill)}</linearGradient>
            <linearGradient id="knob-metal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" class="km-1"></stop>
              <stop offset="0.3" class="km-2"></stop>
              <stop offset="0.5" class="km-1"></stop>
              <stop offset="0.75" class="km-2"></stop>
              <stop offset="1" class="km-1"></stop>
            </linearGradient>
            <linearGradient id="knob-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" class="kg-1"></stop>
              <stop offset="0.5" class="kg-2"></stop>
              <stop offset="1" class="kg-1"></stop>
            </linearGradient>
            <linearGradient id="knob-chamfer" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0" class="km-1"></stop>
              <stop offset="0.55" class="km-2"></stop>
              <stop offset="1" class="km-3"></stop>
            </linearGradient>
            <radialGradient id="disc-relief" cx="0.4" cy="0.3" r="0.8">
              <stop offset="0" class="relief-1"></stop>
              <stop offset="1" class="relief-2"></stop>
            </radialGradient>
          </defs>
          ${pair
            ? svg`<path class="track" part="dial-track" d=${arcPath(1)}></path>
                <path class="val" part="dial-value" d=${arcBetween(tOf(pair[0], o), tOf(pair[1], o))} stroke=${fill === "solid" || fill === "custom" ? nothing : "url(#dial-grad)"}></path>
                ${[pair[0], pair[1]].map((v) => {
                  const [x, y] = pol(angleOf(tOf(v, o)));
                  return svg`<circle class="knob" part="dial-knob" r=${knobR} cx=${x.toFixed(2)} cy=${y.toFixed(2)}></circle>`;
                })}`
            : nothing}
          ${pair ? nothing : ringScale ? scaleRing(l!.scale, t, o, discR) : fill === "bands" && l?.bands.length && !arc ? bandArc(l.bands, t) : arc ??
          svg`<path class="track" part="dial-track" d=${arcPath(1)} pathLength="100" stroke-dasharray=${dash || nothing}></path>
            <path
              class="val"
              part="dial-value"
              d=${arcPath(t)}
              stroke=${fill === "solid" || fill === "custom" ? nothing : "url(#dial-grad)"}
              pathLength=${seg ? (100 * Math.max(t, 0.0005)).toFixed(3) : nothing}
              stroke-dasharray=${dash || nothing}
            ></path>`}
          ${l?.scale === "ticks" ? scaleTicks() : ""}
          ${o.marker !== undefined && Number.isFinite(o.marker)
            ? svg`<circle class="dmark" part="dial-marker" cx=${pol(angleOf(tOf(o.marker, o)))[0].toFixed(2)} cy=${pol(angleOf(tOf(o.marker, o)))[1].toFixed(2)} r="4.5"></circle>`
            : ""}
          ${l?.knob === "none" || arc || pair || ringScale
            ? ""
            : l?.knob === "line"
              ? // Čárka napříč obloukem v místě hodnoty (23. 11. 2026).
                svg`<line class="knob kline" part="dial-knob" x1=${pol(angleOf(t), R - 19)[0].toFixed(2)} y1=${pol(angleOf(t), R - 19)[1].toFixed(2)} x2=${pol(angleOf(t), R + 19)[0].toFixed(2)} y2=${pol(angleOf(t), R + 19)[1].toFixed(2)}></line>`
              : svg`<circle class="knob" part="dial-knob" r=${knobR} cx=${kx.toFixed(2)} cy=${ky.toFixed(2)}></circle>`}
          ${knobSvg ??
          (d?.fill === "value"
            ? svg`<circle class="disc vbase" cx=${CX} cy=${CY} r=${discR}></circle>
                <circle class="disc vtop" cx=${CX} cy=${CY} r=${discR} style="opacity: ${t.toFixed(3)}"></circle>`
            : svg`<circle class="disc" part="dial-disc" cx=${CX} cy=${CY} r=${discR}></circle>`)}
          ${d?.relief ? svg`<circle class="relief-hl" cx=${CX} cy=${CY} r=${discR - 3} fill="url(#disc-relief)"></circle>` : ""}
          <g class="pointer" part="dial-pointer" style="transform: rotate(${angleOf(t).toFixed(1)}deg)">${pointerShape(pointer, discR, knobBand(kstyle, discR))}</g>
          <g transform=${numScale < 1 ? `translate(${CX} ${CY}) scale(${numScale.toFixed(3)}) translate(${-CX} ${-CY})` : nothing}>
          <text class="num" part="dial-number" x=${CX} y=${showCaption ? 105 : 111}>
            <tspan class="n">${num}</tspan>${o.active && o.unit && (d?.unit ?? true) ? svg`<tspan class="u" part="dial-unit" dx="2">${o.unit}</tspan>` : ""}
          </text>
          ${showCaption ? svg`<text class="cap" part="dial-caption" x=${CX} y="130">${o.caption}</text>` : ""}
          </g>
          ${o.onCenterTap || o.onCenterHold ? centerHit(o) : ""}
          ${o.disabled ? "" : svg`<circle class="grab" cx=${kx.toFixed(2)} cy=${ky.toFixed(2)} r="22" fill="transparent"></circle>`}
        `}
      </svg>
      ${o.second && band ? renderSecond(o.second, o, band) : nothing}
      </div>
      ${(l && !l.ends) || ringScale
        ? nothing
        : html`<div class="ends" part="dial-ends" aria-hidden="true" style=${endsStyle}>
            <span><vi-icon .icon=${o.minIcon}></vi-icon>${o.minLabel}</span>
            <span><vi-icon .icon=${o.maxIcon}></vi-icon>${o.maxLabel}</span>
          </div>`}
    </div>
  `;
}
