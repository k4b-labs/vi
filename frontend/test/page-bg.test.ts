import { describe, expect, it } from "vitest";
import { isLocalUrl, pageBackground } from "../src/tokens/page-bg";

describe("pozadí dashboardu", () => {
  it("bez volby se pozadí HA nemění", () => {
    expect(pageBackground({})).toBeUndefined();
    expect(pageBackground({ "page-bg": "none" })).toBeUndefined();
  });
  it("obrázek jen z HA, ne z internetu", () => {
    expect(isLocalUrl('url("/local/a.jpg")')).toBe(true);
    expect(isLocalUrl('url("https://x.cz/a.jpg")')).toBe(false);
    expect(isLocalUrl("url(//x.cz/a.jpg)")).toBe(false);
    expect(pageBackground({ "page-bg": 'url("https://x.cz/a.jpg")' })).toBeUndefined();
    expect(pageBackground({ "page-bg": 'url("/local/a.jpg")' })).toContain("cover");
  });
  it("ztmavení přidá vrstvu", () => {
    expect(pageBackground({ "page-bg": "#123456", "page-bg-dim": "0.4" })).toMatch(/^linear-gradient\(rgba\(0, 0, 0, 0.4\)/);
  });
});
