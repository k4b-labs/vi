// Sdílený díl: výběr barvy Vi (24. 11. 2026). Výběr barvy prohlížeče vypadá na každém
// zařízení jinak a neumí průhlednost, proto vlastní: čtvereček s barvou, po ťuknutí plovoucí okno
// s plochou barev (sytost a jas), pruhem odstínu, pruhem průhlednosti a kódem barvy.
// Kód jde psát a přepnout HEX / RGB / RGBA. Okno je plovoucí vrstva (parts/floating.ts).
// Událost value-changed { value } chodí už při tažení, aby se náhled měnil hned.
import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { localize } from "../core/localize";
import { renderFloat, toggleFloat, floatSupported } from "../parts/floating";
import { tv } from "../tokens/tokens";

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}
export type ColorFormat = "hex" | "rgb" | "rgba";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Rozpozná #rgb, #rgba, #rrggbb, #rrggbbaa, rgb() a rgba() (čárky i mezery, průhlednost i v %). */
export function parseColor(v: string | undefined): Rgba | undefined {
  const s = (v ?? "").trim().toLowerCase();
  let m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join("");
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? round2(n(6) / 255) : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(s);
  if (m) {
    const c = (x: string) => clamp(Math.round(+x), 0, 255);
    const a = m[4] === undefined ? 1 : clamp(m[5] ? +m[4] / 100 : +m[4], 0, 1);
    return { r: c(m[1]), g: c(m[2]), b: c(m[3]), a: round2(a) };
  }
  return undefined;
}

const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");

/** Zápis barvy ve zvoleném tvaru; HEX s průhledností jako #rrggbbaa. */
export function formatColor(c: Rgba, f: ColorFormat): string {
  if (f === "rgb") return `rgb(${c.r}, ${c.g}, ${c.b})`;
  if (f === "rgba") return `rgba(${c.r}, ${c.g}, ${c.b}, ${round2(c.a)})`;
  return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${c.a < 1 ? hex2(c.a * 255) : ""}`;
}

export function rgbToHsv({ r, g, b }: Rgba): { h: number; s: number; v: number } {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const d = max - Math.min(R, G, B);
  let h = 0;
  if (d) h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return { r: f(5), g: f(3), b: f(1) };
}

type Drag = "area" | "hue" | "alpha";

export class ViColorPicker extends LitElement {
  static properties = {
    value: { type: String },
    label: { type: String },
    preview: { type: String },
    _h: { state: true },
    _s: { state: true },
    _v: { state: true },
    _a: { state: true },
    _fmt: { state: true },
    _code: { state: true },
  };

  /** Barva (kód); prázdná nebo nečitelná = bílá. */
  value = "";
  label = "";
  /** Náhled, když barva není zadaná (výchozí hodnota, třeba „podle stavu“ = barva akcentu; připomínka 114). */
  preview = "";
  private _h = 0;
  private _s = 0;
  private _v = 1;
  private _a = 1;
  private _fmt: ColorFormat = "hex";
  /** Text v poli kódu (může být rozepsaný). */
  private _code = "";
  /** Naposledy odeslaná hodnota – když se vrátí jako value, barvu znovu nečíst (odstín šedé by se ztratil). */
  private _sent?: string;
  private _drag?: Drag;
  private _raf = 0;

  private t(k: string): string {
    return localize(undefined, `editor.${k}`);
  }

  protected willUpdate(ch: PropertyValues): void {
    if (ch.has("value") && this.value !== this._sent) this.readValue();
  }

  private readValue(): void {
    const c = parseColor(this.value) ?? { r: 255, g: 255, b: 255, a: 1 };
    const hsv = rgbToHsv(c);
    if (hsv.s > 0 && hsv.v > 0) this._h = hsv.h;
    this._s = hsv.s;
    this._v = hsv.v;
    this._a = c.a;
    const v = (this.value ?? "").trim().toLowerCase();
    this._fmt = v.startsWith("rgba") ? "rgba" : v.startsWith("rgb") ? "rgb" : c.a < 1 && !v.startsWith("#") ? "rgba" : "hex";
    this._code = parseColor(this.value) ? this.value.trim() : formatColor(c, this._fmt);
  }

  private get rgba(): Rgba {
    return { ...hsvToRgb(this._h, this._s, this._v), a: round2(this._a) };
  }

  /** Odeslat barvu (při tažení nejvýš jednou za snímek). */
  private emit(text?: string): void {
    const out = text ?? formatColor(this.rgba, this._fmt);
    if (text === undefined) this._code = out;
    this._sent = out;
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => this.dispatchEvent(new CustomEvent("value-changed", { detail: { value: out }, bubbles: true, composed: true })));
  }

  private pick(kind: Drag, e: PointerEvent): void {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / (r.width || 1), 0, 1);
    const y = clamp((e.clientY - r.top) / (r.height || 1), 0, 1);
    if (kind === "area") {
      this._s = x;
      this._v = 1 - y;
    } else if (kind === "hue") this._h = x * 360;
    else this._a = x;
    this.emit();
  }

  private down(kind: Drag) {
    return (e: PointerEvent) => {
      this._drag = kind;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      this.pick(kind, e);
      e.preventDefault();
    };
  }

  private move(kind: Drag) {
    return (e: PointerEvent) => {
      if (this._drag === kind) this.pick(kind, e);
    };
  }

  private up = () => (this._drag = undefined);

  /** Šipky na ploše a pruzích (Shift = větší krok). */
  private key(kind: Drag) {
    return (e: KeyboardEvent) => {
      const step = e.shiftKey ? 0.1 : 0.01;
      const dx = e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0;
      const dy = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
      if (!dx && !dy) return;
      e.preventDefault();
      e.stopPropagation();
      if (kind === "area") {
        this._s = clamp(this._s + dx, 0, 1);
        this._v = clamp(this._v + dy, 0, 1);
      } else if (kind === "hue") this._h = clamp(this._h + (dx + dy) * 360, 0, 360);
      else this._a = clamp(this._a + dx + dy, 0, 1);
      this.emit();
    };
  }

  private typed(e: Event): void {
    const text = (e.target as HTMLInputElement).value;
    this._code = text;
    const c = parseColor(text);
    if (!c) return;
    const hsv = rgbToHsv(c);
    if (hsv.s > 0 && hsv.v > 0) this._h = hsv.h;
    this._s = hsv.s;
    this._v = hsv.v;
    this._a = c.a;
    this.emit(text.trim());
  }

  private setFormat(f: ColorFormat): void {
    this._fmt = f;
    if (f === "rgb") this._a = 1;
    this.emit();
  }

  private open(e: Event): void {
    if (!floatSupported) return;
    this.readValue();
    toggleFloat(e.currentTarget as HTMLElement, "cp");
  }

  protected render() {
    const c = this.rgba;
    const solid = `rgb(${c.r}, ${c.g}, ${c.b})`;
    const now = `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a})`;
    const hue = `hsl(${Math.round(this._h)}, 100%, 50%)`;
    const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
    const label = this.label || this.t("color_pick");
    return html`
      <button type="button" class="swatch" aria-label=${label} aria-haspopup="dialog" @click=${this.open}>
        <span style="--_c:${!this.value && this.preview ? this.preview : now}"></span>
      </button>
      ${floatSupported
        ? renderFloat({
            id: "cp",
            label,
            content: html`<div class="cp">
              <div
                class="area"
                role="slider"
                tabindex="0"
                aria-label=${this.t("color_area")}
                aria-valuetext=${`${pct(this._s)}, ${pct(this._v)}`}
                style="background-color:${hue}"
                @pointerdown=${this.down("area")}
                @pointermove=${this.move("area")}
                @pointerup=${this.up}
                @pointercancel=${this.up}
                @keydown=${this.key("area")}
              >
                <i class="thumb" style="left:${pct(this._s)};top:${pct(1 - this._v)};background:${solid}"></i>
              </div>
              <div
                class="bar hue"
                role="slider"
                tabindex="0"
                aria-label=${this.t("color_hue")}
                aria-valuemin="0"
                aria-valuemax="360"
                aria-valuenow=${Math.round(this._h)}
                @pointerdown=${this.down("hue")}
                @pointermove=${this.move("hue")}
                @pointerup=${this.up}
                @pointercancel=${this.up}
                @keydown=${this.key("hue")}
              >
                <i class="thumb" style="left:${pct(this._h / 360)};background:${hue}"></i>
              </div>
              ${this._fmt === "rgb"
                ? nothing
                : html`<div
                    class="bar alpha"
                    role="slider"
                    tabindex="0"
                    aria-label=${this.t("color_alpha")}
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow=${Math.round(this._a * 100)}
                    @pointerdown=${this.down("alpha")}
                    @pointermove=${this.move("alpha")}
                    @pointerup=${this.up}
                    @pointercancel=${this.up}
                    @keydown=${this.key("alpha")}
                  >
                    <b style="background:linear-gradient(to right, rgba(${c.r}, ${c.g}, ${c.b}, 0), ${solid})"></b>
                    <i class="thumb" style="left:${pct(this._a)};background:${now}"></i>
                  </div>`}
              <div class="seg" role="radiogroup" aria-label=${this.t("color_code")}>
                ${(["hex", "rgb", "rgba"] as const).map(
                  (f) => html`<button type="button" role="radio" aria-checked=${f === this._fmt ? "true" : "false"} @click=${() => this.setFormat(f)}>${f.toUpperCase()}</button>`,
                )}
              </div>
              <div class="code">
                <span class="now"><span style="--_c:${now}"></span></span>
                <input type="text" spellcheck="false" aria-label=${this.t("color_code")} .value=${this._code} @input=${this.typed} />
              </div>
            </div>`,
          })
        : nothing}
    `;
  }

  static styles = css`
    :host {
      display: inline-flex;
      flex: none;
      --_line: var(--vi-color-field-line, ${tv("color-border")});
      --_checker: conic-gradient(${tv("color-border")} 25%, transparent 0 50%, ${tv("color-border")} 0 75%, transparent 0) 0 0 / 10px 10px;
    }
    .swatch,
    .now {
      width: ${tv("size-touch")};
      height: ${tv("size-touch")};
      padding: ${tv("space-panel-gap")};
      box-sizing: border-box;
      border-radius: ${tv("radius-row")};
      border: ${tv("border-width")} solid var(--_line);
      background: var(--vi-color-field, transparent);
      cursor: pointer;
      display: inline-flex;
      flex: none;
    }
    .swatch span,
    .now span {
      flex: 1;
      border-radius: calc(${tv("radius-row")} / 2);
      box-shadow: inset 0 0 0 ${tv("border-width")} var(--_line);
      background:
        linear-gradient(var(--_c, transparent), var(--_c, transparent)),
        var(--_checker);
    }
    .swatch:focus-visible,
    [role="slider"]:focus-visible,
    .seg button:focus-visible,
    input:focus-visible {
      outline: 2px solid ${tv("color-accent-1")};
      outline-offset: 2px;
    }
    .float {
      --_gap: ${tv("space-float-gap")};
      --_edge: ${tv("space-float-edge")};
      --_min: ${tv("size-float-min")};
      --_sheet-below: 0px;
      position: fixed;
      inset: auto;
      margin: 0;
      /* Okraj aspoň půl tečky navíc, aby se tečky u kraje neořízly (24. 11. 2026). */
      padding: calc(${tv("space-panel")} + ${tv("size-color-bar")} / 2 + 2px);
      box-sizing: border-box;
      max-width: calc(100vw - 2 * var(--_edge));
      overflow: auto;
      overscroll-behavior: contain;
      border-radius: ${tv("radius-row")};
      border: ${tv("border-width")} solid ${tv("color-border")};
      background:
        linear-gradient(160deg, ${tv("color-surface-1")}, ${tv("color-surface-3")}),
        ${tv("color-low-base")};
      color: ${tv("color-text")};
      font-family: ${tv("font-body")};
      box-shadow: ${tv("shadow-card")};
    }
    .float::backdrop {
      background: transparent;
    }
    .cp {
      display: grid;
      gap: ${tv("space-panel")};
      width: ${tv("size-color-area")};
    }
    .area {
      position: relative;
      height: calc(${tv("size-color-area")} * 0.62);
      border-radius: ${tv("radius-row")};
      background-image: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, rgba(255, 255, 255, 0));
      touch-action: none;
      cursor: crosshair;
    }
    .bar {
      position: relative;
      height: ${tv("size-color-bar")};
      border-radius: ${tv("size-color-bar")};
      touch-action: none;
      cursor: pointer;
    }
    .hue {
      background: linear-gradient(to right, #f00, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00);
    }
    .alpha {
      background: var(--_checker);
    }
    .alpha b {
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }
    .thumb {
      position: absolute;
      top: 50%;
      width: ${tv("size-color-bar")};
      height: ${tv("size-color-bar")};
      box-sizing: border-box;
      border-radius: 50%;
      border: 3px solid var(--vi-color-picker-thumb, #fff);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45), 0 1px 4px rgba(0, 0, 0, 0.5);
      transform: translate(-50%, -50%);
      pointer-events: none;
    }
    .area .thumb {
      transform: translate(-50%, -50%);
    }
    .seg {
      display: flex;
      gap: ${tv("space-panel-gap")};
    }
    .seg button {
      flex: 1;
      min-height: ${tv("size-touch")};
      border-radius: ${tv("radius-row")};
      border: ${tv("border-width")} solid var(--_line);
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .seg button[aria-checked="true"] {
      background: var(--_accent, ${tv("color-accent-1")});
      border-color: var(--_accent, ${tv("color-accent-1")});
      color: var(--vi-color-field-on-accent, var(--text-primary-color, ${tv("color-light")}));
      font-weight: ${tv("font-weight-label")};
    }
    .code {
      display: flex;
      gap: ${tv("space-panel-gap")};
      align-items: center;
    }
    .code input {
      flex: 1;
      min-width: 0;
      min-height: ${tv("size-touch")};
      box-sizing: border-box;
      padding: 0 ${tv("space-panel")};
      border-radius: ${tv("radius-row")};
      border: ${tv("border-width")} solid var(--_line);
      background: transparent;
      color: inherit;
      font-family: ${tv("font-mono")};
      font-size: ${tv("font-size-small")};
    }
  `;
}
