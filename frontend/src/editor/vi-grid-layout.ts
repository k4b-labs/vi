// Sdílený díl editoru: kreslení rozmístění buněk (koment O137, mřížka kamer). Buňka se chytí a přesune (na jiné
// buňce si vymění místo), okraj nebo roh mění velikost; vše drží na mřížce 12 sloupců (core/grid-layout.ts).
// Prstem se buňka nejdřív vybere ťuknutím, aby šel editor nad schématem dál rolovat. Klávesnice: šipky
// přesunou, Shift + šipky mění velikost. Událost "layout-change" { boxes }.
import { LitElement, css, html, nothing, svg } from "lit";
import { property, state } from "lit/decorators.js";
import { GRID_COLS, gridDrop, gridFraction, gridMove, gridOrder, gridResize, gridRows, gridTemplates, type GridBox } from "../core/grid-layout";
import { tv } from "../tokens/tokens";

const EDGES = ["n", "e", "s", "w", "ne", "se", "sw", "nw"];
/** Volné řádky pod schématem: kam zvětšit nebo odložit buňku. */
const SPARE = 2;

interface Drag {
  i: number;
  edge: string;
  id: number;
  sx: number;
  sy: number;
  dx: number;
  dy: number;
  moved: boolean;
  to?: { box: GridBox; swap: number };
}

export class ViGridLayout extends LitElement {
  @property({ attribute: false }) items: { name: string; image?: string }[] = [];
  @property({ attribute: false }) boxes: GridBox[] = [];
  /** Poměr stran obrazu (šířka / výška). */
  @property({ type: Number }) ratio = 16 / 9;
  @property({ attribute: false }) texts = { label: "", templates: "" };
  @state() private sel = -1;
  @state() private drag?: Drag;
  /** Rozmístění při změně velikosti (do puštění). */
  @state() private live?: GridBox[];

  private emit(boxes: GridBox[]): void {
    if (JSON.stringify(boxes) === JSON.stringify(this.boxes)) return;
    this.boxes = boxes;
    this.dispatchEvent(new CustomEvent("layout-change", { detail: { boxes }, bubbles: true, composed: true }));
  }

  /** Bod obrazovky → políčka schématu (s desetinami). */
  private unit(e: PointerEvent): [number, number] {
    const r = this.renderRoot.querySelector(".stage")!.getBoundingClientRect();
    const u = r.width / GRID_COLS;
    return [(e.clientX - r.left) / u, (e.clientY - r.top) / (u / this.ratio)];
  }

  private down(e: PointerEvent, i: number): void {
    if (e.button) return;
    const picked = this.sel === i;
    this.sel = i;
    if (e.pointerType === "touch" && !picked) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    this.drag = { i, edge: (e.target as HTMLElement).dataset.e ?? "", id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, moved: false };
  }

  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    const [ux, uy] = this.unit(e);
    if (d.edge) {
      this.live = gridResize(this.boxes, d.i, d.edge, ux, uy);
      this.drag = { ...d, moved: true };
      return;
    }
    const u = this.renderRoot.querySelector(".stage")!.getBoundingClientRect().width / GRID_COLS;
    const b = this.boxes[d.i];
    const to = gridMove(this.boxes, d.i, Math.round(b.x + dx / u), Math.round(b.y + dy / (u / this.ratio)), Math.floor(ux), Math.floor(uy));
    this.drag = { ...d, dx, dy, moved: true, to };
  }

  private up(e: PointerEvent, ok = true): void {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const next = d.edge ? this.live : d.to && gridDrop(this.boxes, d.i, d.to);
    this.drag = undefined;
    this.live = undefined;
    if (ok && d.moved && next) this.emit(next);
  }

  private key(e: KeyboardEvent, i: number): void {
    const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!v) return;
    e.preventDefault();
    this.sel = i;
    const [dx, dy] = v;
    const b = this.boxes[i];
    if (e.shiftKey) return this.emit(gridResize(this.boxes, i, dx ? "e" : "s", b.x + b.w + dx, b.y + b.h + dy));
    // Políčko hned za okrajem ve směru šipky: soused = výměna, volno = posun.
    const px = dx > 0 ? b.x + b.w : dx < 0 ? b.x - 1 : b.x;
    const py = dy > 0 ? b.y + b.h : dy < 0 ? b.y - 1 : b.y;
    if (px < 0 || px >= GRID_COLS || py < 0) return;
    const to = gridMove(this.boxes, i, b.x + dx, b.y + dy, px, py);
    if (to) this.emit(gridDrop(this.boxes, i, to));
  }

  /** Hotové rozmístění: kamery se rozdělí podle nynějšího pořadí (shora, zleva). */
  private use(tpl: GridBox[]): void {
    const out = [...this.boxes];
    gridOrder(this.boxes).forEach((i, k) => (out[i] = { ...tpl[k] }));
    this.emit(out);
  }

  render() {
    const boxes = this.live ?? this.boxes;
    const total = gridRows(boxes) + SPARE;
    const at = (b: GridBox) => `left:${(b.x / GRID_COLS) * 100}%;top:${(b.y / total) * 100}%;width:${(b.w / GRID_COLS) * 100}%;height:${(b.h / total) * 100}%;`;
    const d = this.drag;
    const flying = d?.moved && !d.edge ? d : undefined;
    const now = JSON.stringify(gridOrder(boxes).map((i) => boxes[i]));
    const tpls = gridTemplates(boxes.length);
    return html`${tpls.length > 1
        ? html`<span class="label">${this.texts.templates}</span>
            <div class="tpls" role="group" aria-label=${this.texts.templates}>
              ${tpls.map((t, k) => {
                const h = gridRows(t);
                return html`<button type="button" class="tpl ${JSON.stringify(t) === now ? "on" : ""}" aria-pressed=${JSON.stringify(t) === now ? "true" : "false"} aria-label="${this.texts.templates} ${k + 1}" @click=${() => this.use(t)}>
                  <svg viewBox="0 0 48 ${(h * 4) / this.ratio}" aria-hidden="true">${t.map((b) => svg`<rect x=${b.x * 4 + 0.75} y=${(b.y * 4) / this.ratio + 0.75} width=${b.w * 4 - 1.5} height=${(b.h * 4) / this.ratio - 1.5} rx="1.5"></rect>`)}</svg>
                </button>`;
              })}
            </div>`
        : nothing}
      <span class="label">${this.texts.label}</span>
      <div class="stage ${d?.moved ? "busy" : ""}" role="group" aria-label=${this.texts.label} style="aspect-ratio:${GRID_COLS * this.ratio} / ${total};--_rows:${total}">
        ${flying?.to && flying.to.swap < 0 ? html`<div class="ghost" style=${at(flying.to.box)}></div>` : nothing}
        ${boxes.map((b, i) => {
          const it = this.items[i];
          if (!it) return nothing;
          const fly = flying?.i === i ? `transform:translate(${flying.dx}px,${flying.dy}px);` : "";
          return html`<div
            class="cell ${this.sel === i ? "sel" : ""} ${fly ? "fly" : ""} ${flying?.to?.swap === i ? "swap" : ""}"
            style="${at(b)}${fly}"
            role="button"
            tabindex="0"
            aria-label="${it.name}, ${gridFraction(b.w)}"
            @pointerdown=${(e: PointerEvent) => this.down(e, i)}
            @pointermove=${(e: PointerEvent) => this.move(e)}
            @pointerup=${(e: PointerEvent) => this.up(e)}
            @pointercancel=${(e: PointerEvent) => this.up(e, false)}
            @keydown=${(e: KeyboardEvent) => this.key(e, i)}
          >
            <div class="in">${it.image ? html`<img src=${it.image} alt="" draggable="false" />` : nothing}<span class="nm">${it.name}</span><span class="sz">${gridFraction(b.w)}</span></div>
            ${EDGES.map((k) => html`<i class="h ${k}" data-e=${k}></i>`)}
          </div>`;
        })}
      </div>`;
  }

  static styles = css`
    :host {
      display: block;
    }
    .label {
      display: block;
      margin-bottom: ${tv("space-gap-small")};
      font-weight: ${tv("font-weight-label")};
    }
    .tpls {
      display: flex;
      flex-wrap: wrap;
      gap: ${tv("space-gap-small")};
      margin-bottom: ${tv("space-section")};
    }
    .tpl {
      display: grid;
      place-items: center;
      width: calc(${tv("size-touch")} * 1.35);
      min-height: ${tv("size-touch")};
      padding: ${tv("space-gap-small")};
      border: ${tv("border-width")} solid var(--_line);
      border-radius: ${tv("radius-row")};
      background: var(--_field);
      cursor: pointer;
    }
    .tpl.on {
      border-color: var(--_accent);
    }
    .tpl svg {
      width: 100%;
      max-height: calc(${tv("size-touch")} * 0.9);
      fill: color-mix(in srgb, var(--_text) 55%, transparent);
    }
    .tpl.on svg {
      fill: var(--_accent);
    }
    .stage {
      position: relative;
      width: 100%;
      border-radius: ${tv("radius-row")};
      outline: ${tv("border-width")} dashed var(--_line);
      background-image: linear-gradient(90deg, var(--_line) 1px, transparent 1px), linear-gradient(var(--_line) 1px, transparent 1px);
      background-size: calc(100% / 12) calc(100% / var(--_rows));
    }
    .cell,
    .ghost {
      position: absolute;
      box-sizing: border-box;
      padding: 2px;
    }
    .ghost::before {
      content: "";
      display: block;
      height: 100%;
      box-sizing: border-box;
      border: 2px dashed var(--_accent);
      border-radius: ${tv("radius-tile-small")};
    }
    .cell {
      cursor: move;
      outline: none;
      user-select: none;
      -webkit-user-select: none;
      touch-action: pan-y;
      -webkit-tap-highlight-color: transparent;
    }
    /* Prstem jde táhnout jen vybraná buňka, jinde se editor roluje. */
    .cell.sel {
      touch-action: none;
      z-index: 1;
    }
    .cell.fly {
      z-index: 2;
      opacity: 0.8;
    }
    .in {
      position: relative;
      height: 100%;
      box-sizing: border-box;
      overflow: hidden;
      border: 2px solid var(--_line);
      border-radius: ${tv("radius-tile-small")};
      background: var(--_field);
    }
    .cell.sel .in,
    .cell.swap .in,
    .cell:focus-visible .in {
      border-color: var(--_accent);
    }
    .cell.swap .in {
      box-shadow: inset 0 0 0 3px var(--_accent);
    }
    .in img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
    }
    .nm,
    .sz {
      position: absolute;
      left: 3px;
      max-width: calc(100% - 6px);
      box-sizing: border-box;
      padding: 0 4px;
      border-radius: ${tv("radius-tile-small")};
      background: color-mix(in srgb, ${tv("color-surface-base")} 78%, transparent);
      color: ${tv("color-text")};
      font-size: ${tv("font-size-small")};
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      pointer-events: none;
    }
    .nm {
      top: 3px;
    }
    .sz {
      left: auto;
      right: 3px;
      bottom: 3px;
    }
    /* Úchyty leží uvnitř buňky, do sousední nepřesahují. */
    .h {
      position: absolute;
    }
    .n,
    .s {
      left: 0;
      right: 0;
      height: min(12px, 25%);
      cursor: ns-resize;
    }
    .e,
    .w {
      top: 0;
      bottom: 0;
      width: min(12px, 25%);
      cursor: ew-resize;
    }
    .n,
    .ne,
    .nw {
      top: 0;
    }
    .s,
    .se,
    .sw {
      bottom: 0;
    }
    .e,
    .ne,
    .se {
      right: 0;
    }
    .w,
    .nw,
    .sw {
      left: 0;
    }
    .ne,
    .nw,
    .se,
    .sw {
      width: min(20px, 33%);
      height: min(20px, 33%);
    }
    .ne,
    .sw {
      cursor: nesw-resize;
    }
    .nw,
    .se {
      cursor: nwse-resize;
    }
    .cell.sel :is(.ne, .nw, .se, .sw)::after {
      content: "";
      position: absolute;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--_accent);
      box-shadow: 0 0 0 2px ${tv("color-light")};
    }
    .cell.sel :is(.ne, .nw)::after {
      top: 0;
    }
    .cell.sel :is(.se, .sw)::after {
      bottom: 0;
    }
    .cell.sel :is(.ne, .se)::after {
      right: 0;
    }
    .cell.sel :is(.nw, .sw)::after {
      left: 0;
    }
  `;
}
