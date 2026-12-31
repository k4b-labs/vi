// Sdílený díl: plovoucí vrstva (rozbalovací seznam u tlačítka, později popupy).
// Používá Popover API (Chrome 114+): obsah je v horní vrstvě prohlížeče, takže ho neořízne okraj
// karty ani nepřekryjí jiné prvky (průzkum docs/vyzkum/popup.md). Klepnutí mimo a Esc zavřou
// seznam samy. Poloha se počítá v JS (anchor positioning v Chrome 119 není): pod tlačítkem,
// když se nevejde, tak nad ním; šířka podle nejdelší položky; na úzkém okně se dlouhý seznam vysune zespodu.
// Části pro vlastní CSS: float.
import { safeInsets } from "../core/safe-area";
import { html, type TemplateResult } from "lit";

/** Prohlížeč umí Popover API; jinak karta ukáže seznam postaru přímo v kartě. */
export const floatSupported = typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;

export interface FloatOptions {
  /** Id vrstvy, jedinečné v rámci karty. */
  id: string;
  label: string;
  content: TemplateResult;
  /** Vrstva se otevřela / zavřela (šipka, aria-expanded). */
  onToggle?: (open: boolean) => void;
}

interface FloatEl extends HTMLElement {
  _viClosedAt?: number;
  _viAnchor?: HTMLElement;
  _viOff?: () => void;
}

function isOpen(el: HTMLElement): boolean {
  try {
    return el.matches(":popover-open");
  } catch {
    return false;
  }
}

function px(el: HTMLElement, prop: string, fallback: number): number {
  const v = parseFloat(getComputedStyle(el).getPropertyValue(prop));
  return Number.isFinite(v) ? v : fallback;
}

/** Umístí otevřenou vrstvu k tlačítku. Exportováno kvůli testům. */
export function placeFloat(anchor: HTMLElement, el: HTMLElement): void {
  const r = anchor.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const gap = px(el, "--_gap", 6);
  const edge = px(el, "--_edge", 8);
  const safe = safeInsets();
  const minW = px(el, "--_min", 120);
  const sheetBelow = px(el, "--_sheet-below", 600);
  el.classList.remove("up", "sheet");
  el.style.maxHeight = "none";
  // Šířka podle obsahu (nejdelší položka), ne podle tlačítka (23. 11. 2026).
  el.style.width = "max-content";
  el.style.left = "0px";
  const w = Math.min(Math.max(el.offsetWidth, minW), vw - 2 * edge);
  // Pravý okraj seznamu u šipky (ta je vpravo), ale vždy celý v okně.
  const left = Math.min(Math.max(r.right - w, edge), vw - w - edge);
  el.style.width = `${w}px`;
  el.style.left = `${left}px`;
  el.style.top = "0px";
  el.style.bottom = "auto";
  const h = el.offsetHeight;
  const below = vh - r.bottom - gap - edge - safe.bottom;
  const above = r.top - gap - edge - safe.top;
  if (h <= below) {
    el.style.top = `${r.bottom + gap}px`;
  } else if (h <= above) {
    el.classList.add("up");
    el.style.top = `${r.top - gap - h}px`;
  } else if (vw < sheetBelow) {
    // Úzké okno a dlouhý seznam: spodní list přes celou šířku (styl .sheet).
    el.classList.add("sheet");
    el.style.width = "";
    el.style.left = "";
    el.style.top = "";
    el.style.bottom = "";
    el.style.maxHeight = "";
  } else if (below >= above) {
    el.style.maxHeight = `${Math.max(below, 0)}px`;
    el.style.top = `${r.bottom + gap}px`;
  } else {
    el.classList.add("up");
    el.style.maxHeight = `${Math.max(above, 0)}px`;
    el.style.top = `${edge + safe.top}px`;
  }
  // Aktivní položka vidět (posun jen uvnitř seznamu, stránka se nehne).
  const act = el.querySelector<HTMLElement>(".active");
  if (act && el.scrollHeight > el.clientHeight) {
    el.scrollTop = Math.max(act.offsetTop - (el.clientHeight - act.offsetHeight) / 2, 0);
  }
}

/** Obsah otevřené vrstvy narostl: zůstane na místě a posune se jen tolik, aby byla celá v okně. */
export function fitFloat(el: HTMLElement): void {
  if (el.classList.contains("sheet") || !el.style.top) return;
  const edge = px(el, "--_edge", 8);
  const safe = safeInsets();
  const top = parseFloat(el.style.top) || 0;
  const room = window.innerHeight - 2 * edge - safe.top - safe.bottom;
  const scroll = el.scrollTop;
  el.style.maxHeight = `${Math.max(room, 0)}px`;
  el.style.top = `${Math.max(edge + safe.top, Math.min(top, window.innerHeight - edge - safe.bottom - el.offsetHeight))}px`;
  el.scrollTop = scroll;
}

function findFloat(anchor: HTMLElement, id: string): FloatEl | null {
  const root = anchor.getRootNode() as Document | ShadowRoot;
  return (root.getElementById?.(id) as FloatEl | null) ?? null;
}

/** Otevře nebo zavře vrstvu u tlačítka. */
export function toggleFloat(anchor: HTMLElement, id: string): void {
  const el = findFloat(anchor, id);
  if (!el) return;
  try {
    if (isOpen(el)) {
      el.hidePopover();
      return;
    }
    // Klepnutí na tlačítko zavřelo seznam jako „klepnutí mimo“ – neotvírat ho hned znovu.
    if (el._viClosedAt && Date.now() - el._viClosedAt < 300 && el._viAnchor === anchor) return;
    el._viAnchor = anchor;
    el.showPopover();
    placeFloat(anchor, el);
    const first = el.querySelector<HTMLElement>(".active") ?? el.querySelector<HTMLElement>("button");
    first?.focus({ preventScroll: true });
  } catch {
    /* bez Popover API nic */
  }
}

/** Zavřelo vrstvu právě toto klepnutí (klepnutí mimo)? Pak už nemá nic otevírat. */
export function justClosed(host: HTMLElement, id: string): boolean {
  const at = (host.shadowRoot ?? host).querySelector<FloatEl>(`#${id}`)?._viClosedAt;
  return !!at && Date.now() - at < 300;
}

/** Zavře vrstvu a vrátí fokus na tlačítko. */
export function closeFloat(host: HTMLElement, id: string): void {
  const el = (host.shadowRoot ?? host).querySelector<FloatEl>(`#${id}`);
  if (!el) return;
  try {
    if (isOpen(el)) el.hidePopover();
  } catch {
    /* nic */
  }
  el._viAnchor?.focus?.({ preventScroll: true });
}

function onBeforeToggle(e: Event): void {
  const el = e.currentTarget as FloatEl;
  if ((e as Event & { newState?: string }).newState === "closed") el._viClosedAt = Date.now();
}

function onToggleFactory(o: FloatOptions) {
  return (e: Event) => {
    const el = e.currentTarget as FloatEl;
    const open = (e as Event & { newState?: string }).newState === "open";
    el._viOff?.();
    el._viOff = undefined;
    if (open) {
      // Posun stránky nebo změna velikosti okna seznam zavře (jinak by „ujel“ od tlačítka).
      // Na telefonu mění výšku okna i schovávání adresního řádku – zavírat jen při změně šířky.
      const w0 = window.innerWidth;
      const close = (ev: Event) => {
        // Vrstva zmizela ze stránky otevřená (událost toggle nepřijde): uklidit posluchače.
        if (!el.isConnected) {
          el._viOff?.();
          el._viOff = undefined;
          return;
        }
        if (ev.type === "scroll" && ev.composedPath().includes(el)) return;
        if (ev.type === "resize" && window.innerWidth === w0) return;
        try {
          el.hidePopover();
        } catch {
          /* nic */
        }
      };
      window.addEventListener("scroll", close, { capture: true, passive: true });
      window.addEventListener("resize", close, { passive: true });
      el._viOff = () => {
        window.removeEventListener("scroll", close, { capture: true });
        window.removeEventListener("resize", close);
      };
    }
    o.onToggle?.(open);
  };
}

/** Šipky nahoru / dolů přesouvají fokus mezi položkami. */
function onKey(e: KeyboardEvent): void {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const el = e.currentTarget as HTMLElement;
  const items = [...el.querySelectorAll<HTMLElement>("button:not([disabled])")];
  if (!items.length) return;
  const root = el.getRootNode() as ShadowRoot | Document;
  const i = items.indexOf(root.activeElement as HTMLElement);
  const n = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
  items[n].focus({ preventScroll: false });
  e.preventDefault();
}

export function renderFloat(o: FloatOptions): TemplateResult {
  return html`<div
    id=${o.id}
    class="float"
    part="float"
    popover="auto"
    role="dialog"
    aria-label=${o.label}
    @beforetoggle=${onBeforeToggle}
    @toggle=${onToggleFactory(o)}
    @keydown=${onKey}
  >
    ${o.content}
  </div>`;
}
