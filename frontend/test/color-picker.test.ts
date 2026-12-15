import { describe, expect, it } from "vitest";
import { formatColor, hsvToRgb, parseColor, rgbToHsv } from "../src/editor/color-picker";

describe("výběr barvy Vi", () => {
  it("čte HEX, RGB i RGBA", () => {
    expect(parseColor("#f80")).toEqual({ r: 255, g: 136, b: 0, a: 1 });
    expect(parseColor("#ff880080")).toEqual({ r: 255, g: 136, b: 0, a: 0.5 });
    expect(parseColor("rgb(1, 2, 3)")).toEqual({ r: 1, g: 2, b: 3, a: 1 });
    expect(parseColor("rgba(255,136,0,0.4)")).toEqual({ r: 255, g: 136, b: 0, a: 0.4 });
    expect(parseColor("rgb(255 136 0 / 40%)")).toEqual({ r: 255, g: 136, b: 0, a: 0.4 });
    expect(parseColor("var(--x)")).toBeUndefined();
  });
  it("zapíše ve zvoleném tvaru", () => {
    const c = { r: 255, g: 136, b: 0, a: 0.5 };
    expect(formatColor(c, "hex")).toBe("#ff880080");
    expect(formatColor({ ...c, a: 1 }, "hex")).toBe("#ff8800");
    expect(formatColor(c, "rgb")).toBe("rgb(255, 136, 0)");
    expect(formatColor(c, "rgba")).toBe("rgba(255, 136, 0, 0.5)");
  });
  it("převod HSV tam a zpět", () => {
    const hsv = rgbToHsv({ r: 53, g: 198, b: 255, a: 1 });
    expect(hsvToRgb(hsv.h, hsv.s, hsv.v)).toEqual({ r: 53, g: 198, b: 255 });
  });
});
