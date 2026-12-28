// @vitest-environment happy-dom
// Komenty O354 (měsíc přetažením do strany) a O358 (osa grafu nejde pod nulu, když nic záporného není).
import { describe, expect, it, vi } from "vitest";
import { swipePages } from "../src/parts/hscroll";
import { chartRange } from "../src/parts/chart";
import { graphRange } from "../src/parts/graph";
import { separate, type PartGeometry } from "../src/parts/heat-schema";

const S = (...v: number[]) => [{ points: v.map((x, t) => ({ t, v: x, s: "" })) }];

describe("osa grafu a nula (O358)", () => {
  for (const [name, range] of [["chartRange", chartRange], ["graphRange", graphRange]] as const)
    it(name, () => {
      const r = (v: number[], o = {}) => range(S(...v) as never, o);
      expect(r([0, 100])[0]).toBe(0);
      expect(r([2, 100])[0]).toBe(0);
      expect(r([0, 0])).toEqual([0, 1]);
      expect(r([0, -100])[1]).toBe(0);
      // Skutečně záporné hodnoty a hodnoty daleko od nuly beze změny.
      expect(r([-5, 100])[0]).toBeLessThan(-5);
      expect(r([20, 30])[0]).toBeGreaterThan(15);
      expect(r([0, 100], { min: -10 })[0]).toBe(-10);
    });
});

describe("přetažení měsíce (O354)", () => {
  const setup = () => {
    const step = vi.fn();
    const t = document.createElement("div");
    Object.defineProperty(t, "clientWidth", { value: 340 });
    const s = swipePages(step);
    const ev = (x: number, y = 0, type = "touch", id = 1) => ({ currentTarget: t, pointerId: id, pointerType: type, clientX: x, clientY: y }) as unknown as PointerEvent;
    const drag = (to: number, y = 0, type = "touch") => {
      s.down(ev(200, 0, type));
      s.move(ev(200 + Math.sign(to) * 12, y, type));
      s.move(ev(200 + to, y, type));
      s.up(ev(200 + to, y, type));
    };
    return { step, t, s, ev, drag };
  };
  it("doleva další, doprava předchozí", () => {
    const { step, drag, t } = setup();
    drag(-150);
    drag(150);
    expect(step.mock.calls).toEqual([[1], [-1]]);
    expect(t.style.transform).toBe("");
  });
  it("krátký tah, šikmý tah a myš nic nepřepnou", () => {
    const { step, drag } = setup();
    drag(-50);
    drag(-150, 40);
    drag(-150, 0, "mouse");
    expect(step).not.toHaveBeenCalled();
  });
  it("po rolování stránky a s druhým prstem nic, po tažení se neklikne na den", () => {
    const { step, drag, s, ev, t } = setup();
    drag(-150);
    const click = { currentTarget: t, stopPropagation: vi.fn(), preventDefault: vi.fn() } as unknown as Event;
    s.click.handleEvent(click);
    s.click.handleEvent(click);
    expect(click.stopPropagation).toHaveBeenCalledTimes(1);
    s.down(ev(200));
    s.down(ev(100, 0, "touch", 2));
    s.move(ev(20));
    s.up(ev(20));
    document.dispatchEvent(new Event("scroll"));
    drag(-150);
    expect(step).toHaveBeenCalledTimes(1);
  });
});

describe("štítek těsně u dlaždice (O359)", () => {
  it("počítá se jen viditelná část štítku, překryv se dál rozestoupí", () => {
    const at = (y: number) => {
      const geo = [
        { id: "hp", type: "source", x: 31, y: 130, w: 150, h: 180, nodes: [] },
        { id: "l", type: "label", x: 20, y, w: 170, h: 51, dx: 10, dy: 10, nodes: [] },
      ] as unknown as PartGeometry[];
      separate(geo, true);
      expect([geo[0].x, geo[0].y]).toEqual([31, 130]);
      return geo[1].y;
    };
    expect(at(85)).toBe(85);
    expect(at(89)).toBe(89);
    // Překryv: uhne štítek (těsně nad dlaždici), dlaždice zůstane.
    expect(at(95)).toBe(85);
  });
});
