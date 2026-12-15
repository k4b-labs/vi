import { describe, expect, it } from "vitest";
import { shapeTokens, tileShape } from "../src/editor/icon-settings";
import { TOKEN_DEFAULTS, tokenGroup, type TokenName } from "../src/tokens/tokens";

const valueOf = (style: Record<string, string>) => (n: TokenName) => style[n] ?? TOKEN_DEFAULTS[n];

describe("nastavení ikon", () => {
  it("tvar dlaždice se pozná z tokenů a volba ho zase nastaví", () => {
    expect(tileShape(valueOf({}))).toBe("rounded");
    for (const s of ["circle", "square", "none", "rounded"] as const) {
      const style = Object.fromEntries(Object.entries(shapeTokens(s)).filter(([, v]) => v !== undefined)) as Record<string, string>;
      expect(tileShape(valueOf(style))).toBe(s);
    }
  });

  it("dlaždice, světlo a styl ikon patří do skupiny Ikony, ne do Tvaru ani Barev", () => {
    for (const n of ["radius-tile", "size-tile", "color-tile", "color-lamp", "glow-opacity", "icon-style"] as TokenName[]) {
      expect(tokenGroup(n), n).toBe("icons");
    }
    expect(tokenGroup("radius-card")).toBe("shape");
    expect(tokenGroup("color-accent-1")).toBe("colors");
  });
});
