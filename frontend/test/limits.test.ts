import { describe, expect, it } from "vitest";
import { clampToken, limitFor } from "../src/tokens/limits";
import { TOKEN_DEFAULTS, type TokenName } from "../src/tokens/tokens";

describe("rozsahy tokenů", () => {
  it("vestavěné hodnoty jsou všechny v rozsahu (nic se neposouvá)", () => {
    for (const [name, value] of Object.entries(TOKEN_DEFAULTS)) {
      const r = clampToken(name as TokenName, value);
      expect(r, name).toBeDefined();
      expect(r?.adjusted, name).toBeUndefined();
    }
  });

  it("drobné prvky jsou dovolené, nesmysly ne", () => {
    expect(clampToken("size-slider", "16px")?.value).toBe("16px");
    expect(clampToken("size-slider", "1px")).toEqual({
      value: "4px",
      adjusted: { from: "1px", min: "4px", max: "72px" },
    });
    expect(clampToken("font-size-title", "13")?.value).toBe("13px");
    expect(clampToken("size-slider", "2em")).toBeUndefined();
    expect(clampToken("size-slider", "-5px")?.value).toBe("4px");
  });

  it("dotyková plocha nikdy pod 44 px", () => {
    expect(clampToken("size-touch", "30px")?.value).toBe("44px");
  });

  it("časy v ms i s, rotace záře 4–60 s", () => {
    expect(clampToken("motion-base", "0.3s")?.value).toBe("300ms");
    expect(clampToken("motion-base", "5s")?.value).toBe("2s");
    expect(clampToken("motion-glow-duration", "1s")?.value).toBe("4s");
  });

  it("barvy: platná barva projde, nesmysl ne; volné hodnoty (stín) projdou", () => {
    expect(limitFor("color-panel").kind).toBe("color");
    expect(clampToken("color-panel", "rgba(20, 10, 30, 0.5)")?.value).toBe("rgba(20, 10, 30, 0.5)");
    expect(clampToken("shadow-card", "0 4px 8px black")?.value).toBe("0 4px 8px black");
  });
});
