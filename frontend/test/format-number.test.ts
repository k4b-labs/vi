import { describe, expect, it } from "vitest";
import { fmtDecimals, noNegZero } from "../src/core/format-number";
import { stateText } from "../src/core/entity-actions";
import { valueOf } from "../src/core/value-items";

describe("zápis čísla (O251, O253)", () => {
  it("nikdy -0", () => {
    expect(Object.is(noNegZero(-0), 0)).toBe(true);
    expect(fmtDecimals(-0.4, "cs", 0)).toBe("0");
    expect(fmtDecimals(-0.04, "cs", 1)).toBe("0,0");
    expect(fmtDecimals(-0.6, "cs", 0)).toBe("-1");
    const st = { entity_id: "sensor.sit", state: "-0.0", attributes: { unit_of_measurement: "W" } } as never;
    const hass = { language: "cs", states: { "sensor.sit": st } } as never;
    expect(stateText(st, hass)).toBe("0 W");
    expect(valueOf({ entity: "sensor.sit", decimals: 0 }, hass).text).toBe("0 W");
  });
  it("celé číslo bez desetinných míst, jinak nastavený počet", () => {
    expect(fmtDecimals(0, "cs", 2, true)).toBe("0");
    expect(fmtDecimals(0.001, "cs", 2, true)).toBe("0");
    expect(fmtDecimals(2.5, "cs", 2, true)).toBe("2,50");
    expect(fmtDecimals(2.999, "cs", 2, true)).toBe("3");
    expect(fmtDecimals(2, "cs", 2)).toBe("2,00");
  });
});
