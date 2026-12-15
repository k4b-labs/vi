import { describe, expect, it } from "vitest";
import { pieceRuns } from "../src/parts/heat-schema";

describe("Energie: společné úseky jedna čára", () => {
  it("společný úsek se kreslí jednou a dělí se tam, kde se mění součet", () => {
    const drawn = new Set<string>();
    const sum = (k: string) => (k.startsWith("0,0|") || k.startsWith("10,0|") ? 3 : 1);
    const a = pieceRuns([[0, 0], [80, 0]], drawn, sum);
    expect(a.map((r) => r.v)).toEqual([3, 1]);
    const b = pieceRuns([[0, 0], [80, 0], [80, 40]], drawn, sum);
    expect(b.length).toBe(1);
    expect(b[0].d.startsWith("M80 0")).toBe(true);
  });
});
