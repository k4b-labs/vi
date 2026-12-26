// Sdílený díl: kurzor grafu – při přejetí prstem nebo myší po grafu svislá čára a bublina s časem a hodnotami
// (komenty 451, 452, 462; chování a vzhled bubliny z karty Graf, která sdílí CSS bubliny cursorTipStyles).
// Prst: hodnota se ukáže až po vodorovném tahu (ťuknutí dál otevře podrobnosti), po zvednutí prstu zmizí za 2,5 s.
// Myš: hodnota se ukazuje při najetí. Nový díl: karta Graf má kurzor svázaný s přiblížením a posunem.
import { css, html, nothing, type TemplateResult } from "lit";
import type { Point } from "../core/history";
import { valueAt } from "../core/series";
import { tv } from "../tokens/tokens";

export interface CursorRow {
  name: string;
  color?: string;
  points: Point[];
  fmt: (v: number) => string;
}

export class GraphCursor {
  /** Čas kurzoru (ms), nebo undefined = skrytý. */
  t?: number;
  /** Který z malých grafů karty kurzor ukazuje (koment O206); jeden graf klíč nepotřebuje. */
  key?: string;
  private timer?: number;
  private down = false;
  private moved = false;
  private x0 = 0;

  constructor(private update: () => void) {}

  private show(t: number, key?: string): void {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = undefined;
    this.t = t;
    this.key = key;
    this.update();
  }

  hide(delay = 0): void {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.t = undefined;
      this.update();
    }, delay);
  }

  /** Byl to tah (ne ťuknutí)? Ťuknutí po tahu se má ignorovat. */
  consumeClick(): boolean {
    const m = this.moved;
    this.moved = false;
    return m;
  }

  /** Obsluha ukazatele nad plochou grafu (od–do = čas levého a pravého okraje). */
  handlers(from: number, to: number, key?: string) {
    const at = (e: PointerEvent) => {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
      return Math.min(Date.now(), from + f * (to - from));
    };
    return {
      down: (e: PointerEvent) => {
        this.down = true;
        this.moved = false;
        this.x0 = e.clientX;
        if (e.pointerType === "mouse") this.show(at(e), key);
      },
      move: (e: PointerEvent) => {
        if (this.down && Math.abs(e.clientX - this.x0) > 8) this.moved = true;
        if (e.pointerType === "mouse" || (this.down && this.moved)) this.show(at(e), key);
      },
      up: (e: PointerEvent) => {
        this.down = false;
        if (e.pointerType !== "mouse") this.hide(2500);
      },
      cancel: () => {
        this.down = false;
        this.hide(0);
      },
      leave: (e: PointerEvent) => {
        if (e.pointerType === "mouse") this.hide(0);
      },
    };
  }

  /** Čára a bublina (vložit do obalu grafu s position: relative). */
  render(from: number, to: number, rows: CursorRow[], timeText: (t: number) => string): TemplateResult | typeof nothing {
    const t = this.t;
    if (t === undefined || to <= from) return nothing;
    const pct = Math.min(100, Math.max(0, ((t - from) / (to - from)) * 100));
    const single = rows.length === 1;
    return html`<span class="gcur" style=${`left: ${pct}%`} aria-hidden="true"></span>
      <div class="ctip ${pct > 55 ? "left" : ""}" style=${`left: ${pct}%`} role="status">
        <b>${timeText(t)}</b>
        ${rows.map((r) => {
          const v = valueAt(r.points, t);
          return html`<span class="tr">${single ? nothing : html`<i style=${`background: ${r.color ?? "currentColor"}`}></i>`}${r.name} <b>${v === undefined ? "—" : r.fmt(v)}</b></span>`;
        })}
      </div>`;
  }
}

/** Čas v bublině: hodiny a minuty, u starších než den i datum. */
export function cursorTime(t: number, lang?: string): string {
  try {
    const d = new Date(t);
    const old = Date.now() - t > 20 * 3600_000;
    return d.toLocaleString(lang, old ? { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" } : { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

/** Bublina kurzoru (sdílí ji i karta Graf) a svislá čára. */
export const cursorTipStyles = css`
  .ctip {
    position: absolute;
    top: 0;
    z-index: 2;
    display: grid;
    gap: 2px;
    min-width: 8em;
    max-width: 70%;
    padding: ${tv("space-panel-gap")} ${tv("space-panel")};
    transform: translateX(${tv("space-panel")});
    border-radius: ${tv("radius-panel")};
    background: ${tv("color-surface-base")};
    border: ${tv("border-width")} solid ${tv("color-border")};
    box-shadow: ${tv("shadow-card")};
    font-size: ${tv("font-size-small")};
    color: ${tv("color-text-muted")};
    pointer-events: none;
  }
  .ctip.left {
    transform: translateX(calc(-100% - ${tv("space-panel")}));
  }
  .ctip > b {
    color: ${tv("color-text")};
  }
  .ctip .tr {
    display: flex;
    align-items: center;
    gap: ${tv("space-panel-gap")};
    white-space: nowrap;
  }
  .ctip .tr b {
    margin-left: auto;
    padding-left: ${tv("space-panel-gap")};
    color: ${tv("color-text")};
  }
  .ctip i {
    flex: none;
    width: ${tv("size-dot")};
    height: ${tv("size-dot")};
    border-radius: 50%;
  }
  .gcur {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 0;
    border-left: ${tv("border-width")} dashed ${tv("color-text-muted")};
    pointer-events: none;
    z-index: 1;
  }
  .gcurz {
    touch-action: pan-y;
    cursor: crosshair;
  }
`;
