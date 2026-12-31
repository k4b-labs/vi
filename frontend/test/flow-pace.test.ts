// Změna rychlosti čáry nesmí poskočit (koment O404).
import { describe, expect, it } from "vitest";
import { FLOW_HOLD, easeStep, holdRates, paceNow } from "../src/core/flow-pace";
import { flowSpeed } from "../src/core/net-map";

const cycle = (v: number) => Number((15 / flowSpeed(v)).toFixed(3)) * 1000;
const phase = (t: number, v: number) => (t / cycle(v)) % 1;

describe("plynulá změna rychlosti", () => {
  it("rozjezd a brzdění po krocích, drobný výkyv nic nemění", () => {
    expect([easeStep(undefined, 7), easeStep(5, 6), easeStep(5, 4), easeStep(5, 9), easeStep(5, 0)]).toEqual([7, 5, 5, 6, 4]);
  });
  it("krátká pauza v provozu čáru nezastaví, delší ano; součty a texty zůstanou", () => {
    const alive = new Map<string, number>();
    holdRates(new Map([["a", { down: 5e5, up: 0 }]]), alive, 0);
    const zero = new Map<string, { down: number; up: number; sum?: boolean }>([["a", { down: 0, up: 0 }], ["b", { down: 0, up: 0 }], ["s", { down: 0, up: 0, sum: true }]]);
    const held = holdRates(zero, alive, 10_000);
    expect([held.get("a")!.down, held.get("b")!.down, held.get("s")!.down, zero.get("a")!.down]).toEqual([1, 0, 0, 0]);
    expect(holdRates(zero, alive, FLOW_HOLD + 1).get("a")!.down).toBe(0);
  });
  it("nová čára a stejná rychlost platí hned", () => {
    expect(paceNow(undefined, 5, cycle, 1234)).toEqual({ v: 5 });
    expect(paceNow(5, 5, cycle, 1234)).toEqual({ v: 5 });
  });
  it.each([[4, 5], [5, 4], [0, 1], [2, 9], [12, 0]])("%i → %i přejde do pár sekund a v tu chvíli se vzory kryjí", (a, b) => {
    for (const start of [0.5, 98_765.4, 8.64e7 + 333]) {
      let t = start;
      let p = paceNow(a, b, cycle, t);
      let n = 0;
      while (p.v !== b && n++ < 5) p = paceNow(a, b, cycle, (t += p.wait! + 3));
      expect(p.v).toBe(b);
      expect(t - start).toBeLessThan(6000);
      const d = Math.abs(phase(t, a) - phase(t, b));
      expect(Math.min(d, 1 - d) * 15).toBeLessThan(3.1);
    }
  });
});
