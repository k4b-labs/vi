// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { placeFloat } from "../src/parts/floating";

function setup(anchorRect: { top: number; bottom: number; left: number; right: number }, height: number, width = 160) {
  const anchor = document.createElement("button");
  anchor.getBoundingClientRect = () =>
    ({ ...anchorRect, width: anchorRect.right - anchorRect.left, height: anchorRect.bottom - anchorRect.top, x: anchorRect.left, y: anchorRect.top }) as DOMRect;
  const el = document.createElement("div");
  Object.defineProperty(el, "offsetHeight", { get: () => height });
  Object.defineProperty(el, "offsetWidth", { get: () => width });
  document.body.append(anchor, el);
  return { anchor, el };
}

function viewport(w: number, h: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: w });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: h });
}

describe("plovoucí vrstva – umístění", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("vejde se pod tlačítko: otevře se dolů, šířka podle obsahu, pravý okraj u šipky", () => {
    viewport(1200, 800);
    const { anchor, el } = setup({ top: 100, bottom: 140, left: 300, right: 700 }, 200);
    placeFloat(anchor, el);
    expect(el.classList.contains("up")).toBe(false);
    expect(el.style.top).toBe("146px");
    expect(el.style.width).toBe("160px");
    expect(el.style.left).toBe("540px");
  });

  it("dole není místo: otevře se nahoru", () => {
    viewport(1200, 800);
    const { anchor, el } = setup({ top: 600, bottom: 640, left: 300, right: 700 }, 300);
    placeFloat(anchor, el);
    expect(el.classList.contains("up")).toBe(true);
    expect(el.style.top).toBe(`${600 - 6 - 300}px`);
  });

  it("úzké okno a dlouhý seznam: spodní list", () => {
    viewport(380, 700);
    const { anchor, el } = setup({ top: 300, bottom: 340, left: 16, right: 364 }, 900);
    placeFloat(anchor, el);
    expect(el.classList.contains("sheet")).toBe(true);
    expect(el.style.top).toBe("");
  });

  it("široké okno a dlouhý seznam: omezená výška na větší straně", () => {
    viewport(1200, 800);
    const { anchor, el } = setup({ top: 200, bottom: 240, left: 300, right: 700 }, 2000);
    placeFloat(anchor, el);
    expect(el.classList.contains("sheet")).toBe(false);
    expect(el.style.maxHeight).toBe(`${800 - 240 - 6 - 8}px`);
  });

  it("krátké položky: nejmenší šířka; u kraje celý seznam v okně", () => {
    viewport(380, 700);
    const { anchor, el } = setup({ top: 100, bottom: 140, left: 2, right: 60 }, 100, 50);
    placeFloat(anchor, el);
    expect(el.style.width).toBe("120px");
    expect(el.style.left).toBe("8px");
  });
});
