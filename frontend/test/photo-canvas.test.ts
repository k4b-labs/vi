import { describe, expect, it } from "vitest";
import { canvasRatio, fitPhoto, moveArea, photoArea, type CanvasBox, type CanvasItem } from "../src/parts/photo-canvas";

const move = (it: CanvasItem, b: CanvasBox): CanvasItem => ({ ...it, x: ((it.x - b.x0) / (b.x1 - b.x0)) * 100, y: ((it.y - b.y0) / (b.y1 - b.y0)) * 100, hh: (it.hh ?? 0) * ((b.x1 - b.x0) / (b.y1 - b.y0)) });

describe("plátno kolem fotky (O265)", () => {
  it("prvky uvnitř fotky nic nemění", () => {
    expect(fitPhoto(undefined, [{ x: 50, y: 50, hw: 10, hh: 5 }, { x: 0, y: 100 }])).toBeUndefined();
  });

  it("pilulka za okrajem plátno zvětší, celá se vejde a další úprava už nic nemění", () => {
    const it0 = { x: -10, y: 20, hw: 9, hh: 5 };
    const b = fitPhoto(undefined, [it0])!;
    expect(b.x0).toBeLessThan(-19);
    expect([b.x1, b.y0, b.y1]).toEqual([100, 0, 100]);
    const a = moveArea(undefined, b)!;
    const m = move(it0, b);
    expect(m.x - 9).toBeGreaterThan(1.5);
    expect(fitPhoto(a, [m])).toBeUndefined();
    expect(canvasRatio(0.6, a)).toBeCloseTo(60 / (b.x1 - b.x0), 2);
  });

  it("vrácení pilulky dovnitř plátno zmenší zpět na fotku", () => {
    const b0 = fitPhoto(undefined, [{ x: 50, y: -15, hw: 9, hh: 5 }])!;
    const a = moveArea(undefined, b0)!;
    const b = fitPhoto(a, [{ x: 50, y: 60, hw: 9, hh: 5 }])!;
    expect(moveArea(a, b)).toBeUndefined();
  });

  it("neplatná poloha fotky se nepoužije", () => {
    expect(photoArea([0, 0, 0, 100])).toBeUndefined();
    expect(photoArea("x")).toBeUndefined();
    expect(photoArea([10, 0, 90, 100])).toEqual([10, 0, 90, 100]);
  });
});
