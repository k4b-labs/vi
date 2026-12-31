// Sdílený díl: ochrana vodorovně posuvných pásů proti nechtěnému posunutí (koment 612, stejné
// pravidlo jako u posuvníků, parts/slider.ts). Svisle roluje stránku prohlížeč (touch-action), do strany
// se pás posune jen po zřetelném vodorovném tahu a ne hned po rolování stránky. Myš beze změny.
import { TOUCH_SLOP, pageScrolledWithin } from "./slider";

/** Všechny vodorovně posuvné pásy na kartách. Nový pás sem přidat. */
export const HSCROLL = ".wx-track, .cgrid.row, .stage-wrap.scroll, .presets, .nm-filters";

const guarded = new WeakSet<HTMLElement>();

export function guardScrollers(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(HSCROLL).forEach(guardScroll);
}

export function guardScroll(el: HTMLElement): void {
  if (guarded.has(el)) return;
  guarded.add(el);
  el.style.touchAction = "pan-y pinch-zoom";
  let g: { id: number; x: number; y: number; left: number; drag: boolean; snap: boolean; px: number; pt: number; v: number } | undefined;
  let swallow = false;
  let restore: number | undefined;

  const go = (left: number) => {
    const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo?.({ left, behavior: still ? "auto" : "smooth" });
    window.clearTimeout(restore);
    restore = window.setTimeout(() => (el.style.scrollSnapType = ""), 450);
  };

  el.addEventListener("pointerdown", (e) => {
    swallow = false;
    g = undefined;
    if (e.pointerType === "mouse" || el.classList.contains("editing") || pageScrolledWithin(450)) return;
    if (el.scrollWidth - el.clientWidth <= 1) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, left: el.scrollLeft, drag: false, snap: false, px: e.clientX, pt: e.timeStamp, v: 0 };
  });
  el.addEventListener("pointermove", (e) => {
    if (!g || g.id !== e.pointerId) return;
    if (!g.drag) {
      const dx = Math.abs(e.clientX - g.x);
      const dy = Math.abs(e.clientY - g.y);
      if (pageScrolledWithin(100)) g = undefined;
      else if (dx >= TOUCH_SLOP && dx > dy * 1.5) {
        g.drag = true;
        g.x = e.clientX; // bez poskočení o práh
        g.snap = getComputedStyle(el).scrollSnapType.includes("mandatory");
        el.style.scrollSnapType = "none";
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* tažení funguje i bez zachycení */
        }
      } else if (dy >= TOUCH_SLOP / 2 && dy * 1.5 >= dx) g = undefined;
      return;
    }
    el.scrollLeft = g.left - (e.clientX - g.x);
    const dt = e.timeStamp - g.pt;
    if (dt > 0) g.v = (e.clientX - g.px) / dt;
    g.px = e.clientX;
    g.pt = e.timeStamp;
  });
  el.addEventListener("pointerup", (e) => {
    if (!g || g.id !== e.pointerId) return;
    const { drag, snap, v } = g;
    g = undefined;
    if (!drag) return;
    swallow = true;
    // Švih: pás dojede podle rychlosti a zastaví na celém sloupci.
    const max = el.scrollWidth - el.clientWidth;
    let left = Math.min(max, Math.max(0, el.scrollLeft - v * 180));
    if (snap) {
      const items = [...el.children] as HTMLElement[];
      const first = items[0]?.offsetLeft ?? 0;
      const stops = [...items.map((i) => Math.min(max, i.offsetLeft - first)), max];
      left = stops.reduce((best, s) => (Math.abs(s - left) < Math.abs(best - left) ? s : best), 0);
    }
    go(left);
  });
  // Prohlížeč gesto převzal (rolování stránky): pás se vrátí, kde byl.
  el.addEventListener("pointercancel", (e) => {
    if (!g || g.id !== e.pointerId) return;
    const { drag, left } = g;
    g = undefined;
    if (drag) go(left);
  });
  // Po tažení neklikat na den, kameru ani předvolbu.
  el.addEventListener(
    "click",
    (e) => {
      if (!swallow) return;
      swallow = false;
      e.stopPropagation();
      e.preventDefault();
    },
    true,
  );
}

/** Jak daleko (podíl šířky, nejméně px) musí prst dojet, aby se stránka přepnula; kratší tah se vrátí. */
export const SWIPE_PART = 0.22;
export const SWIPE_MIN = 56;
const swipes = new WeakMap<HTMLElement, { id: number; x: number; y: number; dx: number; drag: boolean }>();
const swiped = new WeakSet<HTMLElement>();

/**
 * Přepnutí stránky přetažením do strany (měsíc v Kalendáři, koment O354). Stejná ochrana jako u pásů: jen prst
 * nebo pero, zřetelně vodorovný tah, ne při rolování stránky; po tažení se neklikne na den pod prstem.
 * Prvek potřebuje touch-action: pan-y. `onStep`: 1 = další (tah doleva), -1 = předchozí.
 */
export function swipePages(onStep: (n: 1 | -1) => void) {
  const el = (e: Event) => e.currentTarget as HTMLElement;
  const still = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const slide = (t: HTMLElement, from: number) => {
    t.style.transform = "";
    if (!still()) t.animate?.([{ transform: `translateX(${from}px)` }, { transform: "none" }], { duration: 180, easing: "ease-out" });
  };
  const cancel = (e: PointerEvent) => {
    const g = swipes.get(el(e));
    if (!g || g.id !== e.pointerId) return;
    swipes.delete(el(e));
    if (g.drag) slide(el(e), g.dx);
  };
  return {
    down: (e: PointerEvent) => {
      const t = el(e);
      swiped.delete(t);
      // Druhý prst (přiblížení stránky) tah zruší.
      const g = swipes.get(t);
      if (g) {
        swipes.delete(t);
        if (g.drag) slide(t, g.dx);
        return;
      }
      if (e.pointerType === "mouse" || pageScrolledWithin(450)) return;
      swipes.set(t, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, drag: false });
    },
    move: (e: PointerEvent) => {
      const t = el(e);
      const g = swipes.get(t);
      if (!g || g.id !== e.pointerId) return;
      if (!g.drag) {
        const dx = Math.abs(e.clientX - g.x);
        const dy = Math.abs(e.clientY - g.y);
        if (pageScrolledWithin(100)) swipes.delete(t);
        else if (dx >= TOUCH_SLOP && dx > dy * 1.5) {
          g.drag = true;
          g.x = e.clientX; // bez poskočení o práh
          try {
            t.setPointerCapture(e.pointerId);
          } catch {
            /* tažení funguje i bez zachycení */
          }
        } else if (dy >= TOUCH_SLOP / 2 && dy * 1.5 >= dx) swipes.delete(t);
        return;
      }
      g.dx = e.clientX - g.x;
      if (!still()) t.style.transform = `translateX(${Math.round(g.dx)}px)`;
    },
    up: (e: PointerEvent) => {
      const t = el(e);
      const g = swipes.get(t);
      if (!g || g.id !== e.pointerId) return;
      if (!g.drag) {
        swipes.delete(t);
        return;
      }
      swiped.add(t);
      if (Math.abs(g.dx) < Math.max(SWIPE_MIN, t.clientWidth * SWIPE_PART)) return cancel(e);
      swipes.delete(t);
      const n = g.dx < 0 ? 1 : -1;
      onStep(n);
      slide(t, n * t.clientWidth * 0.4);
    },
    cancel,
    click: {
      capture: true,
      handleEvent: (e: Event) => {
        if (!swiped.delete(el(e))) return;
        e.stopPropagation();
        e.preventDefault();
      },
    },
  };
}
