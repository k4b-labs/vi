// Sdílený díl: rozpozná ťuknutí a podržení (asi půl sekundy bez pohybu). Po podržení se
// následné klepnutí nepočítá; telefon krátce zavibruje, když to prohlížeč umí. Stav se drží na
// prvku (ne v uzávěru), takže přežije i překreslení karty během držení.
// Použití v šabloně: ${pressAttrs(...)} nejde, proto vrací obsluhy pro @pointerdown atd.
import { haptic } from "../core/haptic";

const HOLD_MS = 500;
const MOVE_PX = 10;
/** Pruh u dolního okraje obrazovky, kde začíná systémové gesto telefonu (domů, všechny aplikace). */
const EDGE_PX = 32;

/** Dotyk od dolního okraje je nejspíš gesto telefonu: podržení se nespustí, ťuknutí platí dál (koment O249). */
export const fromSystemEdge = (e: PointerEvent): boolean => e.pointerType === "touch" && window.innerHeight - e.clientY < EDGE_PX;

interface PressState {
  timer?: number;
  /** Zruší hlídání okna po dobu držení. */
  off?: () => void;
  held: boolean;
  x: number;
  y: number;
}

const states = new WeakMap<EventTarget, PressState>();
const stateOf = (el: EventTarget): PressState => {
  let s = states.get(el);
  if (!s) states.set(el, (s = { held: false, x: 0, y: 0 }));
  return s;
};
const clear = (s: PressState) => {
  if (s.timer !== undefined) clearTimeout(s.timer);
  s.timer = undefined;
  s.off?.();
  s.off = undefined;
};
/**
 * Pohyb, puštění a zrušení se po dobu držení hlídají na celém okně: prvek nemusí mít svou obsluhu pohybu,
 * může se mezitím překreslit, nebo dotyk převezme systém a stránka přijde o zaměření (koment O249).
 */
const watch = (s: PressState, id: number) => {
  const stop = () => clear(s);
  const end = (e: PointerEvent) => e.pointerId === id && clear(s);
  const move = (e: PointerEvent) => e.pointerId === id && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_PX && clear(s);
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", end, true);
  window.addEventListener("pointercancel", end, true);
  window.addEventListener("blur", stop);
  document.addEventListener("visibilitychange", stop);
  s.off = () => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", end, true);
    window.removeEventListener("pointercancel", end, true);
    window.removeEventListener("blur", stop);
    document.removeEventListener("visibilitychange", stop);
  };
};

export interface PressHandlers {
  down: (e: PointerEvent) => void;
  move: (e: PointerEvent) => void;
  up: (e: PointerEvent) => void;
  click: (e: Event) => void;
  contextmenu: (e: Event) => void;
  keydown: (e: KeyboardEvent) => void;
}

/** Obsluhy ťuknutí (onTap) a podržení (onHold). Bez onHold se chová jako obyčejné klepnutí. */
export function press(onTap?: () => void, onHold?: () => void): PressHandlers {
  return {
    down: (e) => {
      if (!onHold || e.button !== 0 || !e.currentTarget) return;
      const s = stateOf(e.currentTarget);
      s.held = false;
      s.x = e.clientX;
      s.y = e.clientY;
      clear(s);
      if (fromSystemEdge(e)) return;
      watch(s, e.pointerId);
      s.timer = window.setTimeout(() => {
        clear(s);
        s.held = true;
        try {
          haptic("medium");
        } catch {
          /* bez vibrace */
        }
        onHold();
      }, HOLD_MS);
    },
    move: (e) => {
      if (!e.currentTarget) return;
      const s = states.get(e.currentTarget);
      if (s?.timer !== undefined && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_PX) clear(s);
    },
    up: (e) => {
      const s = e.currentTarget ? states.get(e.currentTarget) : undefined;
      if (s) clear(s);
    },
    click: (e) => {
      const s = e.currentTarget ? states.get(e.currentTarget) : undefined;
      if (s?.held) {
        s.held = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      onTap?.();
    },
    // Dlouhé podržení na dotyku by jinak otevřelo kontextovou nabídku prohlížeče.
    contextmenu: (e) => {
      if (onHold) e.preventDefault();
    },
    // Klávesnice: Enter nebo mezera = ťuknutí, Shift+Enter nebo klávesa nabídky = podržení.
    keydown: (e) => {
      // Klávesa na vnořeném tlačítku (vypínač v dlaždici) patří jemu, ne celé ploše.
      const from = e.composedPath?.()[0] ?? e.target;
      const inner = from instanceof Element ? from.closest('button,a[href],input,select,textarea,[role="button"],[role="switch"],[role="slider"]') : null;
      if (inner && inner !== e.currentTarget && e.currentTarget instanceof Element && e.currentTarget.contains(inner)) return;
      if (onHold && ((e.key === "Enter" && e.shiftKey) || e.key === "ContextMenu")) {
        e.preventDefault();
        onHold();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onTap?.();
      }
    },
  };
}
