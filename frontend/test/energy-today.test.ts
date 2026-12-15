import { describe, expect, it } from "vitest";
import { integrateWh, tcOf, BATTERY_RANGES } from "../src/cards/vi-heating-card";
import { chipActive } from "../src/parts/status-chips";

describe("Návrh 19.1: energie z historie výkonu", () => {
  const h = 3.6e6;
  it("1 kW po dvě hodiny = 2000 Wh, před půlnocí se nepočítá", () => {
    const pts = [{ t: -h, v: 5000 }, { t: 0, v: 1000 }];
    expect(integrateWh(pts, 0, 2 * h)).toBeCloseTo(2000);
  });
  it("opačný směr (přetok) zvlášť", () => {
    const pts = [{ t: 0, v: 1000 }, { t: h, v: -500 }];
    expect(integrateWh(pts, 0, 2 * h, 1)).toBeCloseTo(1000);
    expect(integrateWh(pts, 0, 2 * h, -1)).toBeCloseTo(500);
  });
});

describe("Návrh 19.3: barva baterie podle nabití", () => {
  it("baterie má barvu výchozí zapnutou, jde vypnout", () => {
    expect(tcOf({ type: "battery" })).toEqual({ on: true, text: true, ranges: BATTERY_RANGES });
    expect(tcOf({ type: "battery", temp_color: { on: false } }).on).toBe(false);
    expect(tcOf({ type: "dhw" }).on).toBeUndefined();
  });
});

describe("Návrh 19.2: štítek Soběstačnost", () => {
  it("je aktivní bez entity", () => {
    expect(chipActive(undefined, { kind: "autarky" })).toBe(true);
  });
});
