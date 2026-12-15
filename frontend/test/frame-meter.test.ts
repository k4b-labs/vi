import { describe, expect, it } from "vitest";
import { statsFromTimestamps } from "../src/core/frame-meter";

describe("měřič plynulosti", () => {
  it("60 snímků za sekundu bez zaseknutí", () => {
    const stamps = Array.from({ length: 61 }, (_, i) => i * (1000 / 60));
    const s = statsFromTimestamps(stamps);
    expect(s.fps).toBe(60);
    expect(s.jankPct).toBe(0);
    expect(s.frames).toBe(60);
  });

  it("pozná zaseknuté snímky a nejhorší snímek", () => {
    // 18 snímků po 16,7 ms a 2 snímky po 100 ms
    const deltas = [...Array(18).fill(1000 / 60), 100, 100];
    const stamps = deltas.reduce<number[]>((acc, d) => [...acc, acc[acc.length - 1] + d], [0]);
    const s = statsFromTimestamps(stamps);
    expect(s.worstMs).toBe(100);
    expect(s.jankPct).toBe(10);
    expect(s.fps).toBe(40); // 20 snímků za 300 + 200 ms
  });

  it("málo dat nevyhodí chybu", () => {
    expect(statsFromTimestamps([5]).fps).toBe(0);
  });
});
