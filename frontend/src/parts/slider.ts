// Sdílený díl: velký posuvník s přechodem, tečkami předvoleb a bílým palcem.
// Používá <input type="range"> (přístupný a ovladatelný klávesnicí); hodnota se odešle po puštění.
// Dotyk (prst, pero) obsluhuje průhledná vrstva nad posuvníkem (23. 11. 2026): posuvník se
// pohne až po tažení podél dráhy, takže rolování stránky ani nechtěné ťuknutí hodnotu nezmění.
// Myš táhne a klepnutím skáče jako dřív.
// Části pro vlastní CSS: slider, slider-label, slider-value, slider-track, slider-ticks.
import { html, nothing, type TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import { scaleLabel, tOf, type NumRange } from "./dial-math";
import { press } from "./press";
import { Throttle } from "./live";
import type { SliderLook } from "../tokens/control-looks";
import { cssVar, TOKEN_DEFAULTS, type TokenName } from "../tokens/tokens";
import { haptic, hapticOn } from "../core/haptic";

const tk = (n: TokenName) => `var(${cssVar(n)}, ${TOKEN_DEFAULTS[n]})`;

/** Barevná dráha teploty studená → teplá → horká (Bazén, návrh 37: Termostat a Entity; posuvník). */
export function temperatureGradient(): string {
  return `linear-gradient(90deg, ${tk("color-cool")}, ${tk("status-warn")}, ${tk("color-heat")})`;
}

export interface SliderOptions extends NumRange {
  value: number;
  label: string;
  /** Text vpravo nad posuvníkem, např. „Středně“. */
  valueName?: string;
  /** Číslo vpravo, tučně, např. „50“. */
  valueText: string;
  /** Značka posuvníku pro písmo jeho textů (třída sl-<id>): main = hlavní, dial = posuvník ovladače. */
  id?: string;
  /** Skrýt popisek, hodnotu, nebo název předvolby nad posuvníkem (Obsah). */
  hideLabel?: boolean;
  hideValue?: boolean;
  hideValueName?: boolean;
  /** Hodnoty předvoleb pro tečky. */
  ticks: number[];
  active: boolean;
  disabled?: boolean;
  pending?: boolean;
  /** Tloušťka jen pro tento posuvník (už ověřená, např. "30px"), jinak token size-slider. */
  size?: string;
  /** Během tažení: náhled hodnoty. */
  onInput: (value: number) => void;
  /** Po puštění odeslat do HA; během tažení se volá také (live = true), pokud není `live: false`. */
  onCommit: (value: number, live?: boolean) => void;
  /** Posílat už během tažení: výchozí ano, číslo = jak často v ms, false u motorů a mechaniky. */
  live?: boolean | number;
  /** Tažení zrušil prohlížeč (rolování stránky): nic se neodešle; bez obsluhy se náhled vrátí na value. */
  onCancel?: () => void;
  /** Ťuknutí a podržení popisku nad posuvníkem (na dráze se táhne). */
  onLabelTap?: () => void;
  onLabelHold?: () => void;
  /** Vzhled (tokens/control-looks.ts); bez něj výchozí Vi. */
  look?: SliderLook;
  /** Barevná dráha (barva, teplota barvy světla) místo výplně. */
  gradient?: string;
  /** Svislý posuvník (22. 11. 2026): dráha otočená o 90°, popisek a hodnota pod ní. */
  vertical?: boolean;
  /** Svislý posuvník roste dolů (Rolety otočené: zavření shora, návrh 29). */
  down?: boolean;
  /** Výplň jako roleta (návrh 29, bod 2): zakrytá je část nad palcem (otevřeno = prázdné okno); slats = kreslené lamely. */
  blind?: "solid" | "slats";
  /** Vlastní tokeny jen pro tento posuvník (už ověřené), jako proměnné CSS. */
  vars?: Record<string, string>;
}

/** O kolik pixelů se musí prst posunout podél dráhy, než se posuvník začne táhnout. */
export const TOUCH_SLOP = 8;

interface Gesture {
  /** Hmatová odezva při změně hodnoty (token haptic). */
  hap?: boolean;
  id: number;
  x: number;
  y: number;
  drag: boolean;
  v?: number;
  /** Čas dotyku (ms) a jestli prst začal na palci (svislý posuvník, koment 407). */
  t?: number;
  grab?: boolean;
  /** Hodnota před tažením a průběžné odesílání. */
  from?: number;
  sent?: Throttle;
}

/** Svislý posuvník (koment 407): přes dráhu se roluje stránka; táhne se jen z palce, nebo po podržení. */
export const HOLD_MS = 300;
/** Jak blízko palce (px) musí prst začít, aby svislý posuvník táhl hned. */
export const GRAB_PX = 28;
const gestures = new WeakMap<Element, Gesture>();

/**
 * Ochrana proti posunu při rolování stránky (koment 405, pravidlo pro všechny posuvníky):
 * - prst musí jít zřetelně podél dráhy (víc než 1,5× víc podél než napříč), šikmý tah = rolování,
 * - dotyk během rolování a chvíli po něm (zastavení dojíždějící stránky) posuvník nepohne,
 * - když se stránka začne rolovat během dotyku, gesto se zruší; zrušené gesto (pointercancel) nic neodešle.
 */
export const SCROLL_QUIET_MS = 450;
let lastScroll = 0;
if (typeof document !== "undefined")
  document.addEventListener(
    "scroll",
    () => {
      lastScroll = Date.now();
    },
    { capture: true, passive: true },
  );

/** Rolovala se stránka v posledních `ms`? (Posuvníky i vodorovné pásy, parts/hscroll.ts.) */
export function pageScrolledWithin(ms: number): boolean {
  return Date.now() - lastScroll < ms;
}

/**
 * Nejvyšší hodnota, kterou prohlížeč u posuvníku dovolí: krok 33,333… (ventilátor se třemi rychlostmi) by
 * z 3 × krok vyšel o setinu nad 100 a prst by zůstal na 67 % (Rekuperace, komentář 634).
 */
export function nativeMax(o: NumRange): number {
  const step = o.step > 0 ? o.step : 1;
  const top = o.min + Math.round((o.max - o.min) / step) * step;
  // Prohlížeč dělí (max − min) krokem a zaokrouhluje dolů, proto malá rezerva navíc.
  return Math.abs(top - o.max) < step * 1e-3 ? +(o.max + step * 1e-6).toFixed(9) : o.max;
}

/** Hodnota v místě prstu: podél dráhy, zaokrouhlená na krok (svislý posuvník roste nahoru). */
export function sliderValueAt(rect: DOMRect, x: number, y: number, o: NumRange, vertical = false, down = false): number {
  let f = vertical ? (down ? y - rect.top : rect.bottom - y) / (rect.height || 1) : (x - rect.left) / (rect.width || 1);
  f = Math.min(Math.max(f, 0), 1);
  const step = o.step > 0 ? o.step : 1;
  const v = o.min + Math.round((f * (o.max - o.min)) / step) * step;
  return Math.min(Math.max(+v.toFixed(6), o.min), o.max);
}

/** Obsluha dotykové vrstvy posuvníku. Exportováno kvůli testům. */
export function sliderGuard(o: Pick<SliderOptions, "min" | "max" | "step" | "disabled" | "onInput" | "onCommit" | "onCancel" | "vertical" | "down" | "live"> & { value?: number }) {
  const at = (el: Element, e: PointerEvent) => sliderValueAt(el.getBoundingClientRect(), e.clientX, e.clientY, o, o.vertical, o.down && o.vertical);
  const start = (el: Element, e: PointerEvent, g: Gesture) => {
    g.drag = true;
    g.hap = hapticOn(el);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* tažení funguje i bez zachycení */
    }
    g.v = at(el, e);
    o.onInput(g.v);
  };
  const canDrag = (g: Gesture) => !!g.grab || Date.now() - (g.t ?? 0) >= HOLD_MS;
  return {
    /** Svislý posuvník: pro tah z palce nebo po podržení zastaví rolování stránky (posluchač není pasivní). */
    touchmove: (e: TouchEvent) => {
      if (!o.vertical) return;
      const g = gestures.get(e.currentTarget as Element);
      if (g && (g.drag || canDrag(g)) && e.cancelable) e.preventDefault();
    },
    down: (e: PointerEvent) => {
      if (o.disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
      // Stránka se ještě roluje (nebo právě dojela): tento dotyk ji jen zastavuje.
      if (e.pointerType !== "mouse" && Date.now() - lastScroll < SCROLL_QUIET_MS) return;
      const el = e.currentTarget as Element;
      const g: Gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false, t: Date.now(), from: o.value };
      if (o.vertical && e.pointerType !== "mouse" && o.value !== undefined) {
        const r = el.getBoundingClientRect();
        const span = (o.max - o.min) || 1;
        g.grab = (Math.abs(at(el, e) - o.value) / span) * r.height <= GRAB_PX;
      }
      gestures.set(el, g);
      if (e.pointerType === "mouse") {
        (el.previousElementSibling as HTMLElement | null)?.focus?.({ preventScroll: true });
        start(el, e, g);
      }
    },
    move: (e: PointerEvent) => {
      const el = e.currentTarget as Element;
      const g = gestures.get(el);
      if (!g || g.id !== e.pointerId) return;
      if (g.drag) {
        const prev = g.v;
        g.v = at(el, e);
        if (g.hap && g.v !== prev) haptic("selection");
        o.onInput(g.v);
        if (o.live !== false) {
          g.sent ??= new Throttle(typeof o.live === "number" ? o.live : undefined);
          const v = g.v;
          g.sent.run(() => {
            o.onCommit(v, true);
            // Karta po odeslání zahodí náhled: palec musí zůstat pod prstem.
            o.onInput(v);
          });
        }
        return;
      }
      const dx = Math.abs(e.clientX - g.x);
      const dy = Math.abs(e.clientY - g.y);
      const along = o.vertical ? dy : dx;
      const across = o.vertical ? dx : dy;
      if (Date.now() - lastScroll < 100) gestures.delete(el); // stránka se během dotyku roluje
      else if (o.vertical && e.pointerType !== "mouse") {
        // Svislý tah je i rolování stránky: táhne jen prst z palce nebo po podržení.
        if (along < TOUCH_SLOP && across < TOUCH_SLOP) return;
        if (canDrag(g) && along > across) start(el, e, g);
        else gestures.delete(el);
      }
      else if (along >= TOUCH_SLOP && along > across * 1.5) start(el, e, g);
      else if (across >= TOUCH_SLOP / 2 && across * 1.5 >= along) gestures.delete(el); // rolování stránky
    },
    up: (e: PointerEvent) => {
      const el = e.currentTarget as Element;
      const g = gestures.get(el);
      if (!g || g.id !== e.pointerId) return;
      gestures.delete(el);
      g.sent?.stop();
      // Ťuknutí bez tažení hodnotu nemění.
      const v = g.v;
      if (g.drag && v !== undefined) {
        if (g.sent) g.sent.finish(() => o.onCommit(v));
        else o.onCommit(v);
      }
    },
    /** Prohlížeč gesto převzal (rolování): nic neodeslat, náhled vrátit na skutečnou hodnotu. */
    cancel: (e: PointerEvent) => {
      const el = e.currentTarget as Element;
      const g = gestures.get(el);
      if (!g || g.id !== e.pointerId) return;
      gestures.delete(el);
      g.sent?.stop();
      if (!g.drag) return;
      // Něco už odešlo: vrátit hodnotu před tažením.
      if (g.sent?.used && g.from !== undefined) o.onCommit(g.from);
      if (o.onCancel) o.onCancel();
      else if (o.value !== undefined) o.onInput(o.value);
    },
  };
}

export function renderSlider(o: SliderOptions): TemplateResult {
  const ticks = o.ticks.map((v) => tOf(v, o)).filter((f) => f > 0.02 && f < 0.98);
  const lp = press(o.onLabelTap, o.onLabelHold);
  const guard = sliderGuard(o);
  const clickable = !!(o.onLabelTap || o.onLabelHold);
  const l = o.look;
  const looks = l
    ? `fill-${l.fill} thumb-${l.thumb} ticks-${l.ticks} label-${l.label} ${l.segments > 1 ? "seg" : ""} ${l.glass ? "glass" : ""} ${l.numbers ? "" : "no-nums"} ${l.value ? "" : "no-value"}`
    : "";
  const inside = l?.label === "inside" && !o.vertical;
  const st = l?.style ?? "vi";
  const t = tOf(o.value, o);
  const style = [
    o.size ? `--vi-size-slider: ${o.size}` : "",
    l && l.segments > 1 ? `--_seg: ${l.segments}` : "",
    o.gradient ? `--vi-slider-gradient: ${o.gradient}` : "",
    ...Object.entries(o.vars ?? {}).map(([k, v]) => `--vi-${k}: ${v}`),
  ]
    .filter(Boolean)
    .join("; ");
  return html`
    <div class="slider ${o.id ? `sl-${o.id}` : ""} st-${st} ${o.vertical ? "vertical" : ""} ${o.vertical && o.down ? "down" : ""} ${o.blind ? `blind ${o.vertical && o.down ? "" : "bend"} ${o.blind === "slats" ? "slats" : ""}` : ""} ${o.active ? "" : "off"} ${o.pending ? "pending" : ""} ${looks} ${o.gradient ? "has-grad" : ""}" part="slider" style=${style}>
      ${inside || o.vertical ? nothing : srow()}
      ${o.vertical ? html`<div class="vbox">${trackEl()}</div>${srow()}` : trackEl()}
    </div>
  `;

  /** Kresba stylu (pravítko, rádio, měřák, LED, tečky); styl Vi kreslí jen dráha. */
  function styleParts() {
    switch (st) {
      case "ruler":
        return html`${scale(41, 4, true)}<i class="marker"></i>`;
      case "radio":
        return html`${scale(41, 10, false)}${nums([0, 0.25, 0.5, 0.75, 1], false)}<i class="needle"></i>`;
      case "gauge":
        return html`<div class="zone"></div><i class="needle"></i>`;
      case "fine":
        return html`${scale(101, 10, true)}<i class="marker"></i>`;
      case "numbers":
        return html`${scale(41, 8, true)}${nums([0, 0.2, 0.4, 0.6, 0.8, 1], true)}<i class="marker"></i>`;
      case "duo": {
        const n = 15;
        const lit = Math.round(t * (n - 1));
        return html`<div class="blocks">${Array.from({ length: n }, (_, i) => html`<i class=${i <= lit ? "lit" : ""}></i>`)}</div>`;
      }
      case "bars": {
        const n = 16;
        const lit = Math.round(t * n);
        return html`<div class="blocks">
          ${Array.from({ length: n }, (_, i) => html`<i class=${i < lit ? "lit" : ""} style="--h: ${(0.25 + (0.75 * i) / (n - 1)).toFixed(3)}"></i>`)}
        </div>`;
      }
      case "segments":
      case "dots": {
        const n = l && l.segments > 1 ? l.segments : st === "dots" ? 16 : 12;
        const lit = Math.round(t * n);
        return html`<div class="blocks">${Array.from({ length: n }, (_, i) => html`<i class=${i < lit ? "lit" : ""}></i>`)}</div>`;
      }
      default:
        return nothing;
    }
  }

  /** Dráha s neviditelným posuvníkem (u svislého otočená celá, takže táhne a ovládá se stejně). */
  function trackEl() {
    return html`
      <div class="strack" part="slider-track" style="--p: ${tOf(o.value, o)}">
        ${inside ? srow() : nothing}
        ${styleParts()}
        <div class="ticks" part="slider-ticks">
          ${ticks.map((f) => html`<i class="tick" style="--f: ${f}"></i>`)}
        </div>
        <input
          type="range"
          min=${o.min}
          max=${nativeMax(o)}
          step=${o.step}
          .value=${String(o.value)}
          aria-label=${o.label}
          aria-valuetext=${o.valueName ? `${o.valueName}, ${o.valueText}` : o.valueText}
          ?disabled=${o.disabled}
          @input=${(e: Event) => o.onInput(+(e.target as HTMLInputElement).value)}
          @change=${(e: Event) => o.onCommit(+(e.target as HTMLInputElement).value)}
        />
        ${o.disabled
          ? nothing
          : html`<span
              class="sguard"
              aria-hidden="true"
              @pointerdown=${guard.down}
              @pointermove=${guard.move}
              @pointerup=${guard.up}
              @pointercancel=${guard.cancel}
              @touchmove=${{ handleEvent: guard.touchmove, passive: false }}
            ></span>`}
      </div>
    `;
  }

  /** Stupnice: n čárek, každá „every“-tá dlouhá; lit = rozsvícené po hodnotu. Čárky i čísla sdílejí polohy. */
  function scale(n: number, every: number, lit: boolean) {
    return html`<div class="scale">
      ${Array.from({ length: n }, (_, i) => {
        const f = i / (n - 1);
        return html`<i class="${i % every === 0 ? "big" : ""} ${lit && f <= t + 1e-6 ? "on" : ""}" style="left: ${(f * 100).toFixed(2)}%"></i>`;
      })}
    </div>`;
  }

  /** Čísla přesně pod dlouhými čárkami stupnice. */
  function nums(fs: number[], lit: boolean) {
    return html`<div class="nums">
      ${fs.map((f) => html`<span class=${lit && f <= t + 1e-6 ? "on" : ""} style="left: ${f * 100}%">${scaleLabel(o.min + f * (o.max - o.min))}</span>`)}
    </div>`;
  }

  /** Popisek a hodnota (nad posuvníkem, nebo v dráze). */
  function srow() {
    const name = o.valueName && !o.hideValueName ? o.valueName : "";
    const value = o.hideValue ? "" : o.valueText;
    if (o.hideLabel && !name && !value) return nothing;
    return html`<div
        class="srow ${clickable ? "clickable" : ""}"
        role=${clickable ? "button" : nothing}
        tabindex=${clickable ? 0 : nothing}
        @pointerdown=${lp.down}
        @pointermove=${lp.move}
        @pointerup=${lp.up}
        @pointercancel=${lp.up}
        @click=${lp.click}
        @contextmenu=${lp.contextmenu}
        @keydown=${clickable ? lp.keydown : nothing}
      >
        <span class="slabel" part="slider-label">${o.hideLabel ? nothing : o.label}</span>
        <span class="sval" part="slider-value"
          >${name ? html`<span class="vn">${name}</span>${value ? " · " : ""}` : nothing}${value ? html`<b>${value}</b>` : nothing}</span
        >
      </div>`;
  }
}

/** Svislý posuvník, který vyplní výšku sousedního obsahu (komenty 417, 418): dráha je dlouhá jako místo,
 *  které dostane .vbox z rozložení (Termostat .vfill, svislý posuvník vedle předvoleb). Délku zapíše do
 *  --vi-slider-length na .vbox (jednotky cqh v Chrome pro tento případ vrací 0). */
const VFIT = ".vfill > .slider.vertical > .vbox, .vlayout:has(> .slider.vertical:first-child + .body > .presets:only-child) > .slider.vertical > .vbox";

export class VFitController {
  private ro = typeof ResizeObserver === "function" ? new ResizeObserver((es) => es.forEach((e) => this.fit(e.target as HTMLElement))) : undefined;
  private seen = new WeakSet<Element>();

  constructor(private host: { addController(c: object): void; renderRoot: ParentNode }) {
    host.addController(this);
  }

  hostUpdated(): void {
    let els: HTMLElement[];
    try {
      els = [...this.host.renderRoot.querySelectorAll<HTMLElement>(VFIT)];
    } catch {
      return; // prohlížeč bez :has – posuvník má svou výchozí délku
    }
    els.forEach((el) => {
      if (!this.ro || this.seen.has(el)) return;
      this.seen.add(el);
      this.ro.observe(el);
    });
  }

  hostDisconnected(): void {
    this.ro?.disconnect();
    this.seen = new WeakSet();
  }

  private fit(el: HTMLElement): void {
    const h = Math.round(el.getBoundingClientRect().height);
    if (h > 0 && el.style.getPropertyValue("--vi-slider-length") !== `${h}px`) el.style.setProperty("--vi-slider-length", `${h}px`);
  }
}

export interface PlainRange extends NumRange {
  value: number;
  label?: string;
  id?: string;
  /** Třída a styl samotného <input> (vzhled dráhy a palce si drží karta). */
  cls?: string;
  style?: string;
  list?: string;
  disabled?: boolean;
  /** Během tažení (input = posuvník, třeba pro vyplnění dráhy). */
  onInput?: (v: number, input: HTMLInputElement) => void;
  /** Po puštění. */
  onCommit: (v: number) => void;
}

/**
 * Obyčejný posuvník (skladba, hlasitost, řádek Topení, Nastavení Vi) se stejnou ochranou jako velký: prst ho při
 * rolování stránky nepohne. Jediné místo mimo velký posuvník, kde smí být <input type="range">; hlídá test vi-rules.
 */
export function plainRange(o: PlainRange): TemplateResult {
  let input: HTMLInputElement | undefined;
  const show = (v: number) => {
    if (!input) return;
    input.value = String(v);
    o.onInput?.(v, input);
  };
  const guard = sliderGuard({ min: o.min, max: o.max, step: o.step, disabled: o.disabled, value: o.value, live: false, onInput: show, onCommit: (v) => o.onCommit(v) });
  const on = (fn: (e: PointerEvent) => void) => (e: PointerEvent) => {
    input = (e.currentTarget as Element).previousElementSibling as HTMLInputElement;
    fn(e);
  };
  return html`<span class="prange" style="position:relative;display:flex;align-items:center;flex:1;min-width:0;width:100%"
    ><input
      type="range"
      id=${o.id ?? nothing}
      class=${o.cls ?? nothing}
      style=${`width:100%;min-width:0;${o.style ?? ""}`}
      min=${o.min}
      max=${o.max}
      step=${o.step}
      list=${o.list ?? nothing}
      .value=${live(String(o.value))}
      aria-label=${o.label ?? nothing}
      ?disabled=${o.disabled ?? false}
      @input=${(e: Event) => o.onInput?.(Number((e.target as HTMLInputElement).value), e.target as HTMLInputElement)}
      @change=${(e: Event) => o.onCommit(Number((e.target as HTMLInputElement).value))}
    />${o.disabled
      ? nothing
      : html`<span
          aria-hidden="true"
          style="position:absolute;inset:0;cursor:pointer;touch-action:pan-y;-webkit-tap-highlight-color:transparent"
          @pointerdown=${on(guard.down)}
          @pointermove=${on(guard.move)}
          @pointerup=${on(guard.up)}
          @pointercancel=${on(guard.cancel)}
        ></span>`}</span
  >`;
}
