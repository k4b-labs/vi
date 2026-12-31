// Sdílený díl: okno popupu (krok B1, 23. 11. 2026; vzor Bubble Card, průzkum docs/vyzkum/popup.md).
// Prvek <vi-popup-window> se vloží do document.body a ukáže nativní <dialog> přes showModal():
// horní vrstva prohlížeče (nic ho nepřekryje ani neořízne), Esc a zpět zavřou, fokus zůstane v okně.
// Na úzkém okně (< size-float-sheet-below) se vysune zespodu, jinak je uprostřed. Zavření: ✕, Esc,
// klepnutí mimo (jde vypnout), stažení záhlaví dolů, tlačítko Zpět, automaticky po čase.
// Uvnitř jsou libovolné karty (HA, Vi i cizí) vytvořené přes core/create-card.ts.
// Části pro vlastní CSS: popup, popup-header, popup-title, popup-close, popup-body.
import { safeArea } from "../core/safe-area";
import { applyCardTokens, applyCustomCss, cardTokens, sanitizeCss } from "../core/card-custom";
import { textDeclarations, type TextStyle } from "../core/text-styles";
import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../core/types";
import { createCards, type CardEl } from "../core/create-card";
import { localize } from "../core/localize";
import { tv } from "../tokens/tokens";
import { define } from "../core/define";

export const POPUP_WINDOW = "vi-popup-window";

export interface PopupOptions {
  /** Jedinečné id (např. hash karty Popup); stejné id znovu neotevře druhé okno. */
  id: string;
  title?: string;
  icon?: string;
  cards: Record<string, unknown>[];
  hass?: HomeAssistant;
  /** Šířka okna uprostřed (px nebo CSS), jinak token size-popup-width. */
  width?: string;
  /** Klepnutí mimo okno ho zavře (výchozí ano). */
  closeOutside?: boolean;
  /** Zavřít samo po tolika sekundách. */
  autoClose?: number;
  /** Zavřít po jakémkoli ťuknutí do karet v okně (např. výběr scény). */
  closeOnAction?: boolean;
  /** Okno se otevřelo (akce při otevření). */
  onOpened?: () => void;
  /** Vzhled okna (24. 11. 2026): tokeny okna (platí i pro karty v něm), vlastní CSS, písmo názvu. */
  style?: Record<string, unknown>;
  css?: string;
  /** Název v záhlaví zobrazit (výchozí ano). */
  showTitle?: boolean;
  titleFont?: TextStyle;
  /** Tlačítko Zpět prohlížeče zavře okno (přidá záznam do historie); u popupu s hashem ho řeší karta. */
  history?: boolean;
  onClosed?: () => void;
}

/** Otevřená okna – dostávají aktuální hass (shareHass). */
const open = new Map<string, ViPopupWindow>();
let lastHass: HomeAssistant | undefined;

const hassListeners = new Set<(hass: HomeAssistant) => void>();

/** Odběr nového hass (rozcestník popupů hlídá stav entit pro otevření podle stavu). */
export function onSharedHass(fn: (hass: HomeAssistant) => void): void {
  hassListeners.add(fn);
}

/** Karty Vi sem posílají každý nový hass, aby karty v otevřených popupech žily. */
export function shareHass(hass: HomeAssistant | undefined): void {
  if (!hass || hass === lastHass) return;
  lastHass = hass;
  for (const w of open.values()) w.hass = hass;
  for (const fn of hassListeners) {
    try {
      fn(hass);
    } catch {
      /* odběratel nesmí rozbít karty */
    }
  }
}

/** Poslední hass od karet Vi (rozcestník popupů z něj čte konfiguraci dashboardu). */
export function currentHass(): HomeAssistant | undefined {
  return lastHass;
}

export function openPopupIds(): string[] {
  return [...open.keys()];
}

export function isPopupOpen(id: string): boolean {
  return open.has(id);
}

/** Otevře popup (nebo vrátí už otevřený se stejným id). */
export function openPopup(o: PopupOptions): ViPopupWindow {
  define(POPUP_WINDOW, ViPopupWindow);
  const prev = open.get(o.id);
  if (prev) return prev;
  const w = document.createElement(POPUP_WINDOW) as ViPopupWindow;
  w.options = o;
  w.hass = o.hass ?? lastHass;
  open.set(o.id, w);
  document.body.appendChild(w);
  return w;
}

export function closePopup(id: string): void {
  open.get(id)?.close();
}

export class ViPopupWindow extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private cards: CardEl[] = [];
  @state() private sheet = false;
  options: PopupOptions = { id: "", cards: [] };
  private closed = false;
  private timer?: number;
  private drag?: { id: number; y: number; dy: number };
  private pushed = false;

  connectedCallback(): void {
    super.connectedCallback();
    // Spodní list, nebo okno uprostřed – rozhodne se hned, aby se animace nepřepínala.
    let below = 600;
    try {
      const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--vi-size-float-sheet-below"));
      if (Number.isFinite(v)) below = v;
    } catch {
      /* výchozí */
    }
    this.sheet = window.innerWidth < below;
    void createCards(this.options.cards ?? []).then((els) => {
      for (const el of els) if (this.hass) el.hass = this.hass;
      this.cards = els;
    });
    if (this.options.history) {
      try {
        history.pushState({ ...(history.state ?? {}), viPopup: this.options.id }, "", location.href);
        this.pushed = true;
      } catch {
        /* bez historie */
      }
    }
    window.addEventListener("popstate", this.onPop);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("popstate", this.onPop);
    window.clearTimeout(this.timer);
    open.delete(this.options.id);
  }

  private onPop = () => {
    if ((history.state as { viPopup?: string } | null)?.viPopup === this.options.id) return;
    this.pushed = false;
    this.close();
  };

  protected updated(changed: PropertyValues): void {
    if (changed.has("hass")) for (const el of this.cards) el.hass = this.hass;
    // Koment O71: styly jen při změně (dřív při každé změně stavu v HA – okno na telefonu problikávalo).
    const key = JSON.stringify([this.options.style ?? null, this.options.css ?? ""]);
    if (key !== this.styleKey) {
      this.styleKey = key;
      this.tokenProps = applyCardTokens(this, cardTokens(this.options.style), this.tokenProps);
      applyCustomCss(this.renderRoot as ShadowRoot, sanitizeCss(this.options.css));
    }
  }

  protected firstUpdated(): void {
    const dlg = this.dialog();
    if (!dlg) return;
    try {
      dlg.showModal();
    } catch {
      dlg.setAttribute("open", "");
    }
    const s = this.options.autoClose;
    if (typeof s === "number" && s > 0) this.timer = window.setTimeout(() => this.close(), s * 1000);
    this.options.onOpened?.();
  }

  private dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector("dialog");
  }

  /** Zavře okno (s animací) a odebere ho ze stránky. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    window.clearTimeout(this.timer);
    open.delete(this.options.id);
    if (this.pushed) {
      this.pushed = false;
      try {
        history.back();
      } catch {
        /* nic */
      }
    }
    const dlg = this.dialog();
    const done = () => {
      try {
        dlg?.close();
      } catch {
        /* nic */
      }
      this.remove();
      this.options.onClosed?.();
    };
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!dlg || reduce) return done();
    // Spodní list odjede dolů od místa, kam ho prst stáhl (koment O71: dřív skočil zpět a zmizel).
    if (this.sheet) {
      dlg.classList.remove("dragging");
      dlg.classList.add("leaving");
      dlg.style.transform = "translateY(100%)";
    } else dlg.classList.add("closing");
    window.setTimeout(done, 200);
  }

  private onCancel = (e: Event) => {
    e.preventDefault();
    this.close();
  };

  /** Klepnutí na zatemnění (mimo okno): cílem je samotný dialog. */
  private onClick = (e: MouseEvent) => {
    if (this.options.closeOutside === false || e.target !== this.dialog()) return;
    const r = this.dialog()!.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) this.close();
  };

  /** Zavřít po akci: po puštění prstu v kartách (posuvník se mezitím odešle). */
  private onBodyUp = () => {
    if (!this.options.closeOnAction) return;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.close(), 400);
  };

  // Stažení záhlaví dolů zavře okno (jako u Bubble Card).
  private onDown = (e: PointerEvent) => {
    if ((e.target as Element).closest("button")) return;
    this.drag = { id: e.pointerId, y: e.clientY, dy: 0 };
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      /* nic */
    }
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    d.dy = Math.max(0, e.clientY - d.y);
    const dlg = this.dialog();
    if (!dlg) return;
    // Bez přechodu během tažení: okno jde přímo za prstem (koment O61, 21. 12. 2026).
    dlg.classList.add("dragging");
    dlg.style.transform = d.dy ? `translateY(${d.dy}px)` : "";
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = undefined;
    const dlg = this.dialog();
    if (d.dy > 80) return this.close();
    if (dlg) {
      dlg.classList.remove("dragging");
      dlg.style.transform = "";
    }
  };

  private tokenProps: string[] = [];
  private styleKey?: string;

  render(): TemplateResult {
    const o = this.options;
    const titleCss = textDeclarations(o.titleFont);
    const t = (k: string) => localize(this.hass, k);
    const w = o.width ? (/^\d+$/.test(o.width) ? `${o.width}px` : o.width) : "";
    return html`<dialog
      class=${this.sheet ? "sheet" : "center"}
      part="popup"
      aria-label=${o.title || t("popup.name")}
      style=${w ? `--_w: ${w}` : ""}
      @cancel=${this.onCancel}
      @click=${this.onClick}
    >
      <div class="head" part="popup-header" @pointerdown=${this.onDown} @pointermove=${this.onMove} @pointerup=${this.onUp} @pointercancel=${this.onUp}>
        <span class="grip" aria-hidden="true"></span>
        ${o.icon ? html`<vi-icon class="hicon" .icon=${o.icon} still></vi-icon>` : nothing}
        <span class="title" part="popup-title">${o.showTitle === false ? "" : (o.title ?? "")}</span>
        ${titleCss ? html`<style .textContent=${`.title { ${titleCss} }`}></style>` : nothing}
        <button type="button" class="x" part="popup-close" aria-label=${t("popup.close")} @click=${() => this.close()}>✕</button>
      </div>
      <div class="body" part="popup-body" @pointerup=${this.onBodyUp}>${this.cards.map((el) => html`<div class="slot">${el}</div>`)}</div>
    </dialog>`;
  }

  static styles = css`
    :host {
      display: contents;
    }
    dialog {
      --_w: ${tv("size-popup-width")};
      --_edge: ${tv("space-float-edge")};
      box-sizing: border-box;
      width: min(calc(100vw - 2 * var(--_edge)), var(--_w));
      max-width: none;
      /* Vysoké okno nesmí pod stavovou lištu telefonu (koment O366). */
      inset-block: ${safeArea("top")} ${safeArea("bottom")};
      max-height: calc(100vh - 2 * var(--_edge) - ${safeArea("top")} - ${safeArea("bottom")});
      padding: 0;
      border: ${tv("border-width")} solid ${tv("color-border")};
      border-radius: ${tv("radius-card")};
      background:
        linear-gradient(160deg, ${tv("color-surface-1")}, ${tv("color-surface-3")}),
        linear-gradient(${tv("color-low-base")}, ${tv("color-low-base")}),
        ${tv("color-surface-base")};
      color: ${tv("color-text")};
      --_on-surface: ${tv("color-text")};
      font-family: ${tv("font-body")};
      box-shadow: ${tv("shadow-card")};
      overflow: hidden;
      transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
    }
    dialog[open] {
      display: flex;
      flex-direction: column;
      animation: vi-pop-in ${tv("motion-base")} ${tv("motion-ease")};
    }
    dialog.sheet {
      inset-block: 0;
      width: 100vw;
      max-height: ${tv("size-popup-sheet-max")};
      margin: auto 0 0;
      border-bottom: 0;
      border-radius: ${tv("radius-card")} ${tv("radius-card")} 0 0;
    }
    dialog.sheet[open] {
      animation-name: vi-pop-sheet;
    }
    dialog.dragging {
      transition: none;
    }
    dialog.leaving {
      animation: none;
      transition: transform ${tv("motion-fast")} ${tv("motion-ease")};
    }
    dialog.closing {
      opacity: 0;
      transition: opacity ${tv("motion-fast")} ${tv("motion-ease")};
    }
    /* Bez podbarvení stránky (koment O49): vyskočí jen okno; klepnutí mimo ho dál zavře. */
    dialog::backdrop {
      background: transparent;
    }
    .head {
      position: relative;
      touch-action: none;
      display: flex;
      align-items: center;
      gap: ${tv("space-row")};
      min-height: ${tv("size-touch")};
      padding: ${tv("space-panel")} ${tv("space-panel")} 0 ${tv("space-card")};
      touch-action: none;
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
    }
    .grip {
      position: absolute;
      top: ${tv("space-panel")};
      left: 50%;
      width: ${tv("size-popup-grip")};
      height: ${tv("size-tick")};
      border-radius: ${tv("size-tick")};
      background: ${tv("color-text-muted")};
      opacity: 0.5;
      transform: translateX(-50%);
    }
    dialog.center .grip {
      display: none;
    }
    .hicon {
      --vi-icon-size: ${tv("size-button-icon")};
    }
    .title {
      flex: 1;
      min-width: 0;
      font-size: ${tv("font-size-title")};
      font-weight: ${tv("font-weight-title")};
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .x {
      flex: none;
      width: ${tv("size-touch")};
      height: ${tv("size-touch")};
      border: 0;
      border-radius: 50%;
      background: ${tv("color-control")};
      color: ${tv("color-text")};
      font: inherit;
      cursor: pointer;
    }
    .x:focus-visible {
      outline: ${tv("focus-width")} solid ${tv("color-light")};
      outline-offset: ${tv("focus-offset")};
    }
    .body {
      display: grid;
      gap: ${tv("space-panel")};
      padding: ${tv("space-panel")};
      overflow: auto;
      overscroll-behavior: contain;
    }
    @keyframes vi-pop-in {
      from {
        opacity: 0;
        transform: scale(0.96);
      }
    }
    @keyframes vi-pop-sheet {
      from {
        transform: translateY(100%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      dialog[open],
      dialog.sheet[open] {
        animation: none;
      }
      dialog {
        transition: none;
      }
    }
  `;
}
