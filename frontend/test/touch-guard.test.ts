// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { LitElement } from "lit";
import { sliderGuard, sliderValueAt } from "../src/parts/slider";
import { DialController } from "../src/parts/dial";
import { guardScroll } from "../src/parts/hscroll";

// Posuvník a kruhový ovladač nesmí změnit hodnotu při rolování ani při nechtěném ťuknutí prstem
// (23. 11. 2026).

const rect = { left: 0, top: 0, right: 200, bottom: 40, width: 200, height: 40, x: 0, y: 0 } as DOMRect;

function pe(type: string, x: number, y: number, pointerType = "touch", el?: Element): PointerEvent {
  const e = new Event(type) as PointerEvent;
  Object.defineProperties(e, {
    clientX: { value: x },
    clientY: { value: y },
    pointerId: { value: 1 },
    pointerType: { value: pointerType },
    button: { value: 0 },
    currentTarget: { value: el },
  });
  return e;
}

function track() {
  const el = document.createElement("span");
  el.getBoundingClientRect = () => rect;
  el.setPointerCapture = () => undefined;
  return el;
}

describe("posuvník – dotyk", () => {
  const opts = (onInput = vi.fn(), onCommit = vi.fn()) => ({ min: 0, max: 100, step: 1, onInput, onCommit });

  it("hodnota podle místa, zaokrouhlená na krok; svislý roste nahoru", () => {
    expect(sliderValueAt(rect, 50, 20, { min: 0, max: 100, step: 5 })).toBe(25);
    expect(sliderValueAt(rect, -30, 20, { min: 0, max: 100, step: 1 })).toBe(0);
    expect(sliderValueAt({ ...rect, height: 200, bottom: 200 } as DOMRect, 0, 50, { min: 0, max: 100, step: 1 }, true)).toBe(75);
  });

  it("koment 405: šikmý tah, dotyk při rolování a zrušené gesto hodnotu nemění", () => {
    const o = opts();
    const g = sliderGuard({ ...o, value: 40 });
    const el = track();
    // Šikmo (víc dolů než 1/1,5 do strany) = rolování.
    g.down(pe("pointerdown", 100, 20, "touch", el));
    g.move(pe("pointermove", 112, 30, "touch", el));
    g.move(pe("pointermove", 140, 40, "touch", el));
    g.up(pe("pointerup", 140, 40, "touch", el));
    expect(o.onInput).not.toHaveBeenCalled();
    expect(o.onCommit).not.toHaveBeenCalled();
    // Zrušené tažení (prohlížeč převzal rolování): nic se neodešle, náhled zpět na 40.
    g.down(pe("pointerdown", 100, 20, "touch", el));
    g.move(pe("pointermove", 130, 21, "touch", el));
    g.cancel(pe("pointercancel", 130, 21, "touch", el));
    expect(o.onCommit).not.toHaveBeenCalled();
    expect(o.onInput).toHaveBeenLastCalledWith(40);
    // Dotyk hned po rolování stránky (zastavení) posuvník nepohne.
    const now = vi.spyOn(Date, "now").mockReturnValue(1e12);
    document.dispatchEvent(new Event("scroll"));
    const o2 = opts();
    const g2 = sliderGuard(o2);
    g2.down(pe("pointerdown", 100, 20, "touch", el));
    g2.move(pe("pointermove", 150, 20, "touch", el));
    g2.up(pe("pointerup", 150, 20, "touch", el));
    expect(o2.onCommit).not.toHaveBeenCalled();
    now.mockRestore();
  });

  it("ťuknutí prstem hodnotu nemění", () => {
    const o = opts();
    const g = sliderGuard(o);
    const el = track();
    g.down(pe("pointerdown", 150, 20, "touch", el));
    g.up(pe("pointerup", 151, 21, "touch", el));
    expect(o.onInput).not.toHaveBeenCalled();
    expect(o.onCommit).not.toHaveBeenCalled();
  });

  it("rolování (pohyb napříč dráhou) hodnotu nemění", () => {
    const o = opts();
    const g = sliderGuard(o);
    const el = track();
    g.down(pe("pointerdown", 100, 20, "touch", el));
    g.move(pe("pointermove", 103, 60, "touch", el));
    g.move(pe("pointermove", 140, 90, "touch", el));
    g.up(pe("pointerup", 140, 90, "touch", el));
    expect(o.onCommit).not.toHaveBeenCalled();
  });

  it("tažení podél dráhy hodnotu mění a po puštění odešle", () => {
    const o = opts();
    const g = sliderGuard(o);
    const el = track();
    g.down(pe("pointerdown", 100, 20, "touch", el));
    g.move(pe("pointermove", 104, 20, "touch", el));
    expect(o.onInput).not.toHaveBeenCalled();
    g.move(pe("pointermove", 120, 21, "touch", el));
    g.move(pe("pointermove", 160, 21, "touch", el));
    g.up(pe("pointerup", 160, 21, "touch", el));
    expect(o.onCommit).toHaveBeenCalledWith(80);
  });

  it("myš skočí hned jako dřív", () => {
    const o = opts();
    const g = sliderGuard(o);
    const el = track();
    g.down(pe("pointerdown", 50, 20, "mouse", el));
    g.up(pe("pointerup", 50, 20, "mouse", el));
    expect(o.onCommit).toHaveBeenCalledWith(25);
  });
});

describe("kruhový ovladač – dotyk", () => {
  function dial(live?: number) {
    const commit = vi.fn();
    const host = { addController: () => undefined, requestUpdate: () => undefined } as unknown as LitElement;
    const c = new DialController(host, () => ({ min: 0, max: 100, step: 1, value: 50 }), commit, undefined, () => live ?? false);
    const el = document.createElement("div");
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0 }) as DOMRect;
    el.setPointerCapture = () => undefined;
    return { c, commit, el };
  }

  it("ťuknutí prstem na oblouk hodnotu nemění", () => {
    const { c, commit, el } = dial();
    c.onPointerDown(pe("pointerdown", 20, 100, "touch", el));
    c.onPointerEnd(pe("pointerup", 21, 100, "touch", el));
    expect(commit).not.toHaveBeenCalled();
  });

  it("tažení prstem do strany hodnotu mění", () => {
    const { c, commit, el } = dial();
    c.onPointerDown(pe("pointerdown", 60, 30, "touch", el));
    c.onPointerMove(pe("pointermove", 100, 25, "touch", el));
    c.onPointerEnd(pe("pointerup", 100, 25, "touch", el));
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("přerušené tažení nic neodešle a ukáže zase skutečnou hodnotu", () => {
    const { c, commit, el } = dial();
    c.onPointerDown(pe("pointerdown", 60, 30, "touch", el));
    c.onPointerMove(pe("pointermove", 100, 25, "touch", el));
    expect(c.dragValue).toBeDefined();
    c.onPointerCancel(pe("pointercancel", 0, 0, "touch", el));
    expect(commit).not.toHaveBeenCalled();
    expect(c.dragValue).toBeUndefined();
  });

  it("přerušené tažení s odesíláním během tažení vrátí původní hodnotu", () => {
    const { c, commit, el } = dial(50);
    c.onPointerDown(pe("pointerdown", 60, 30, "touch", el));
    c.onPointerMove(pe("pointermove", 120, 25, "touch", el));
    expect(commit).toHaveBeenCalledTimes(1);
    c.onPointerCancel(pe("pointercancel", 0, 0, "touch", el));
    expect(commit).toHaveBeenCalledTimes(2);
    expect(commit).toHaveBeenLastCalledWith(50);
  });

  it("přerušené tažení rozsahu vrátí jen tažený jezdec", () => {
    const pair = vi.fn();
    const host = { addController: () => undefined, requestUpdate: () => undefined } as unknown as LitElement;
    const c = new DialController(host, () => ({ min: 0, max: 100, step: 1, value: 20, pair: [20, 80] }), vi.fn(), pair, () => 50);
    const { el } = dial();
    c.onPointerDown(pe("pointerdown", 140, 30, "touch", el));
    c.onPointerMove(pe("pointermove", 160, 35, "touch", el));
    const which = c.dragWhich;
    c.onPointerCancel(pe("pointercancel", 0, 0, "touch", el));
    expect(pair).toHaveBeenLastCalledWith(which, [20, 80][which]);
  });

  it("rolování prstem nahoru a dolů hodnotu nemění", () => {
    const { c, commit, el } = dial();
    c.onPointerDown(pe("pointerdown", 60, 30, "touch", el));
    c.onPointerMove(pe("pointermove", 64, 90, "touch", el));
    c.onPointerMove(pe("pointermove", 100, 140, "touch", el));
    c.onPointerEnd(pe("pointerup", 100, 140, "touch", el));
    expect(commit).not.toHaveBeenCalled();
  });

  it("za knoflík jde táhnout hned, i svisle", () => {
    const { c, commit, el } = dial();
    const grab = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    grab.classList.add("grab");
    const down = pe("pointerdown", 20, 100, "touch", el);
    Object.defineProperty(down, "target", { value: grab });
    c.onPointerDown(down);
    c.onPointerMove(pe("pointermove", 22, 60, "touch", el));
    c.onPointerEnd(pe("pointerup", 22, 60, "touch", el));
    expect(commit).toHaveBeenCalledTimes(1);
  });
});

describe("vodorovný pás – dotyk (koment 612)", () => {
  function strip() {
    const el = document.createElement("div");
    Object.defineProperties(el, { scrollWidth: { value: 600 }, clientWidth: { value: 200 } });
    el.setPointerCapture = () => undefined;
    el.scrollTo = () => undefined;
    guardScroll(el);
    return el;
  }

  it("šikmý tah (rolování stránky) pásem nepohne, vodorovný ano", () => {
    const el = strip();
    expect(el.style.touchAction).toContain("pan-y");
    el.dispatchEvent(pe("pointerdown", 150, 20));
    el.dispatchEvent(pe("pointermove", 138, 30));
    el.dispatchEvent(pe("pointermove", 80, 40));
    expect(el.scrollLeft).toBe(0);
    el.dispatchEvent(pe("pointerdown", 150, 20));
    el.dispatchEvent(pe("pointermove", 130, 21));
    el.dispatchEvent(pe("pointermove", 90, 21));
    expect(el.scrollLeft).toBe(40);
    el.dispatchEvent(pe("pointerup", 90, 21));
    // Ťuknutí po tažení se nepropíše na tlačítko.
    const click = new Event("click", { cancelable: true });
    el.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });
});
