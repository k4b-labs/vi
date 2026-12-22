import { describe, expect, it } from "vitest";
import { GRID_COLS, GRID_MIN, gridBox, gridBoxes, gridDrop, gridFraction, gridMove, gridResize, gridRows, gridSettle, gridTemplates, type GridBox } from "../src/core/grid-layout";
import { placedCameras } from "../src/parts/camera-grid";

const b = (x: number, y: number, w: number, h = w): GridBox => ({ x, y, w, h });
const clash = (l: GridBox[]) => l.some((p, i) => l.some((q, j) => j > i && p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h));
const ok = (l: GridBox[]) => !clash(l) && l.every((p) => p.x >= 0 && p.y >= 0 && p.x + p.w <= GRID_COLS && p.w >= GRID_MIN && p.h >= GRID_MIN);

describe("rozmístění mřížky (koment O137)", () => {
  it("hotová rozmístění: správný počet, bez překryvů a děr, i příklady z komentu", () => {
    for (let n = 1; n <= 16; n++)
      for (const t of gridTemplates(n)) {
        expect(t.length).toBe(n);
        expect(ok(t)).toBe(true);
        expect(t.reduce((s, x) => s + x.w * x.h, 0)).toBe(gridRows(t) * GRID_COLS);
      }
    expect(gridTemplates(0)).toEqual([]);
    expect(gridTemplates(3)).toContainEqual([b(0, 0, 6), b(6, 0, 6), b(0, 6, 12)]);
    expect(gridTemplates(4)).toContainEqual([b(0, 0, 4), b(4, 0, 4), b(8, 0, 4), b(0, 4, 12)]);
    expect(gridTemplates(3)).toContainEqual([b(0, 0, 4), b(4, 0, 8), b(0, 4, 4)]);
    expect(gridTemplates(5)).toContainEqual([b(0, 0, 6), b(6, 0, 6), b(0, 6, 4), b(4, 6, 4), b(8, 6, 4)]);
  });
  it("nesmysl v YAML nevadí, nová kamera si najde volné místo", () => {
    expect(gridBox({ x: 11, y: -3, w: 40, h: 0 })).toEqual(b(0, 0, 12, 2));
    for (const x of [null, "a", { x: 1 }, { x: 0, y: 0, w: null, h: 1 }, { x: "q", y: 0, w: 1, h: 1 }]) expect(gridBox(x)).toBeUndefined();
    expect(gridBoxes([b(0, 0, 8), undefined, undefined, b(8, 0, 4)])[3]).toEqual(b(8, 0, 4));
    expect(gridBoxes([b(0, 0, 8), b(8, 0, 4), undefined])[2]).toEqual(b(8, 4, 4));
    expect(gridBoxes([undefined, undefined])).toEqual([b(0, 0, 6), b(6, 0, 6)]);
    expect(ok(gridBoxes([b(0, 0, 6), b(0, 0, 6), b(2, 3, 9), undefined]))).toBe(true);
  });
  it("přesun: na jinou buňku výměna, do volného místa zmenšení, jinak beze změny", () => {
    const l = [b(0, 0, 8), b(0, 8, 6), b(6, 8, 6)];
    const to = gridMove(l, 1, 6, 0, 10, 1)!;
    expect(to).toEqual({ box: b(8, expect.any(Number) as unknown as number, 4), swap: -1 });
    expect(gridDrop(l, 1, to)[1]).toEqual(b(8, 0, 4));
    const sw = gridMove(l, 2, 1, 1, 3, 3)!;
    expect(sw.swap).toBe(0);
    expect(gridDrop(l, 2, sw)).toEqual([b(6, 8, 6), b(0, 8, 6), b(0, 0, 8)]);
  });
  it("změna velikosti: soused vedle se zúží, ostatní uhnou dolů, zpět nahoru se dosunou", () => {
    const l = [b(0, 0, 6), b(6, 0, 6), b(0, 6, 6), b(6, 6, 6)];
    expect(gridResize(l, 0, "e", 8, 0)).toEqual([b(0, 0, 8, 6), b(8, 0, 4, 6), b(0, 6, 6), b(6, 6, 6)]);
    expect(gridResize(l, 0, "se", 8, 8)).toEqual([b(0, 0, 8), b(8, 0, 4), b(0, 8, 6), b(8, 4, 4)]);
    expect(gridResize(l, 0, "se", 12, 12)[0]).toEqual(b(0, 0, 12));
    expect(gridResize([b(0, 0, 12), b(0, 12, 6)], 0, "s", 0, 6)).toEqual([b(0, 0, 12, 6), b(0, 6, 6)]);
    expect(gridResize(l, 2, "n", 0, 4)).toEqual([b(0, 0, 6, 4), b(6, 0, 6), b(0, 4, 6, 8), b(6, 6, 6)]);
    expect(gridResize(l, 2, "n", 0, 0)).toBe(l);
  });
  it("náhodné úpravy nikdy nepřekryjí buňky ani nevyjdou z mřížky", () => {
    let seed = 7;
    const r = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    let l = gridTemplates(6)[0];
    for (let k = 0; k < 3000; k++) {
      const i = r(6);
      const x = r(14) - 1;
      const y = r(24) - 1;
      const to = k % 2 ? gridMove(l, i, x, y, r(12), y) : undefined;
      l = k % 2 ? (to ? gridDrop(l, i, to) : l) : gridResize(l, i, ["n", "e", "s", "w", "ne", "se", "sw", "nw"][r(8)], x, y);
      expect(ok(l)).toBe(true);
      expect(gridSettle(l)).toEqual(l);
    }
  });
  it("zlomek šířky a pořadí kamer shora a zleva", () => {
    expect([12, 8, 6, 5, 4, 2].map(gridFraction)).toEqual(["1", "2/3", "1/2", "5/12", "1/3", "1/6"]);
    const cams = [{ entity: "camera.a", cell: b(0, 4, 12) }, { entity: "camera.b", cell: b(4, 0, 4) }, { entity: "camera.c", cell: b(0, 0, 4) }];
    expect(placedCameras(cams, "custom").map((x) => x.entity)).toEqual(["camera.c", "camera.b", "camera.a"]);
    expect(placedCameras(cams, 2)).toBe(cams);
  });
});
