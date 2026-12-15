import { describe, expect, it } from "vitest";
import { lightRgb, markShown, snapValue, stateMatches } from "../src/parts/image-marks";
import { picturePages } from "../src/cards/vi-picture-card";

describe("prvky na obrázku", () => {
  it("podmínka podle stavu", () => {
    expect(markShown(undefined, "off", NaN, false)).toBe(true);
    expect(markShown({ by: "state" }, "on", NaN, false)).toBe(true);
    expect(markShown({ by: "state" }, "off", NaN, true)).toBe(false);
    expect(markShown({ by: "state", state: "docked, idle" }, "idle", NaN, false)).toBe(true);
    expect(markShown({ by: "state" }, "unavailable", NaN, true)).toBe(false);
    expect(markShown({ by: "state" }, undefined, NaN, true)).toBe(true);
  });

  it("podmínka podle hodnoty", () => {
    expect(markShown({ by: "value", above: 10 }, "12", 12, true)).toBe(true);
    expect(markShown({ by: "value", above: 10 }, "8", 8, true)).toBe(false);
    expect(markShown({ by: "value", below: 0 }, "x", NaN, true)).toBe(false);
    expect(markShown({ by: "value" }, "8", 8, true)).toBe(true);
  });

  it("přichytávání, stavy a barva světla", () => {
    expect(snapValue(49.2, [10, 50], 1)).toBe(50);
    expect(snapValue(45, [10, 50], 1)).toBeUndefined();
    expect(stateMatches("playing")).toBe(true);
    expect(lightRgb({ rgb_color: [1, 2, 3] })).toEqual([1, 2, 3]);
    expect(lightRgb({ color_temp_kelvin: 6500 })).toEqual([215, 235, 255]);
    expect(lightRgb(undefined)).toEqual([255, 200, 110]);
  });

  it("obrázky karty: první z kořene, další z pages", () => {
    const pages = picturePages({ type: "x", image: "a", page_name: "Přízemí", pages: [{ name: "Patro" }, null as never] } as never);
    expect(pages.map((p) => p.name)).toEqual(["Přízemí", "Patro"]);
  });
});
