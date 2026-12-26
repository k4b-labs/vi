// @vitest-environment happy-dom
// Koment O249: gesto telefonu od dolního okraje (domů, všechny aplikace) nesmí otevřít podrobnosti entity.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { press } from "../src/parts/press";

const ev = (type: string, x: number, y: number, pointerId = 1) => Object.assign(new Event(type, { bubbles: true, composed: true }), { clientX: x, clientY: y, pointerId, pointerType: "touch", button: 0 });

describe("podržení a gesto telefonu", () => {
  let el: HTMLElement;
  const hold = vi.fn();
  const tap = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    hold.mockClear();
    tap.mockClear();
    el = document.createElement("div");
    const p = press(tap, hold);
    // Jako pilulka ve schématu: bez vlastní obsluhy pohybu a zrušení.
    el.addEventListener("pointerdown", p.down as EventListener);
    el.addEventListener("click", p.click);
    document.body.append(el);
  });
  afterEach(() => {
    el.remove();
    vi.useRealTimers();
  });
  const wait = () => vi.advanceTimersByTime(700);

  it("klidné podržení funguje", () => {
    el.dispatchEvent(ev("pointerdown", 50, 100));
    window.dispatchEvent(ev("pointermove", 53, 104));
    wait();
    expect(hold).toHaveBeenCalledTimes(1);
  });
  it("tažení, puštění, zrušení a ztráta zaměření podržení zruší", () => {
    for (const stop of [ev("pointermove", 50, 60), ev("pointerup", 50, 100), ev("pointercancel", 50, 100), new Event("blur")]) {
      el.dispatchEvent(ev("pointerdown", 50, 100));
      window.dispatchEvent(stop);
      wait();
    }
    expect(hold).not.toHaveBeenCalled();
  });
  it("jiný prst podržení neruší", () => {
    el.dispatchEvent(ev("pointerdown", 50, 100));
    window.dispatchEvent(ev("pointermove", 50, 10, 2));
    wait();
    expect(hold).toHaveBeenCalledTimes(1);
  });
  it("dotyk od dolního okraje: podržení ne, ťuknutí ano", () => {
    el.dispatchEvent(ev("pointerdown", 50, window.innerHeight - 10));
    wait();
    el.dispatchEvent(new Event("click"));
    expect(hold).not.toHaveBeenCalled();
    expect(tap).toHaveBeenCalledTimes(1);
  });
});
