// Statistiky karty Auto (návrh 44): období, relace nabíjení, tankování, spotřeba, články, místa na autě.
import { describe, expect, it } from "vitest";
import { buckets, cellDelta, drops, increments, levelHabits, logConsumption, periodOf, refuels, sessions, standbyDrain } from "../src/parts/car-stats";
import { guessCorner, guessPos } from "../src/parts/car-top";

const H = 3600_000;
const pts = (values: number[]) => values.map((mean, i) => ({ t: i * H, mean }));

describe("statistiky auta", () => {
  it("období a úseky", () => {
    const now = new Date(2026, 11, 8, 15).getTime();
    expect(buckets(periodOf("day", now))).toHaveLength(24);
    expect(buckets(periodOf("week", now))).toHaveLength(7);
    expect(periodOf("year", now).unit).toBe("month");
    expect(buckets(periodOf("custom", now, { from: "2026-12-01", to: "2026-12-05" }))).toHaveLength(5);
  });

  it("přírůstky, úbytky a nabíjecí relace", () => {
    expect(increments([{ t: 0, state: 100 }, { t: H, state: 130 }, { t: 2 * H, state: 130 }])).toEqual([{ t: H, v: 30 }]);
    expect(drops(pts([80, 70, 75, 60])).reduce((s, x) => s + x.v, 0)).toBe(25);
    const s = sessions(pts([20, 20, 40, 60, 80, 80, 79]), 70);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ from: 20, to: 80, hours: 3, dc: false });
    expect(s[0].kwh).toBeCloseTo(42);
  });

  it("tankování a spotřeba mezi nimi", () => {
    const fuel = pts([20, 90, 80, 70, 95]);
    const odo = [100, 100, 200, 300, 300].map((state, i) => ({ t: i * H, state }));
    const r = refuels(fuel, 50, odo);
    expect(r).toHaveLength(2);
    expect(r[0].litres).toBeCloseTo(35);
    expect(r[0].consumption).toBeCloseTo(5);
    const log = logConsumption([
      { id: "b", date: "2026-12-05", litres: 30, odometer: 1500 },
      { id: "a", date: "2026-12-01", litres: 40, odometer: 1000 },
    ]);
    expect(log[1].consumption).toBeCloseTo(6);
  });

  it("baterie: pásma, ztráta při stání, články", () => {
    expect(levelHabits(pts([10, 50, 90, 90]))).toEqual({ low: 25, mid: 25, high: 50 });
    expect(standbyDrain(pts(Array.from({ length: 49 }, (_, i) => 80 - i / 24)), [])).toBeCloseTo(1);
    expect(cellDelta(3.9, 3.915)).toBe(15);
    expect(cellDelta(3900, 3920)).toBe(20);
  });

  it("místo na autě z názvu", () => {
    expect(guessPos("Přední levé dveře", "door")).toBe("fl");
    expect(guessPos("rear right window")).toBe("wrr");
    expect(guessPos("Kufr")).toBe("trunk");
    expect(guessCorner("sensor.auto_tire_rl")).toBe("rl");
    expect(guessCorner("Přední pravá")).toBe("fr");
  });
});
