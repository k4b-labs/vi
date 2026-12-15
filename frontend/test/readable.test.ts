import { describe, expect, it } from "vitest";
import { PALETTES } from "../src/tokens/palettes";
import { TOKEN_DEFAULTS } from "../src/tokens/tokens";
import { contrast, fitText, parseColor, readableTokens } from "../src/tokens/readable";

const pal = (id: string) => PALETTES.find((p) => p.id === id)!.tokens;

describe("čitelnost stylů", () => {
  it("tmavý styl ve skle dostane spodní vrstvu pro světlé HA", () => {
    const r = readableTokens({ ...pal("night"), "glass-mode": "glass" });
    expect(parseFloat(String(r["glass-floor"] ?? "70"))).toBeGreaterThanOrEqual(50);
  });
  it("světlá paleta: text v barvě stavu se míchá s textem", () => {
    const r = readableTokens(pal("paper"));
    expect(parseFloat(String(r["state-text-mix"]))).toBeLessThan(100);
    // výplně (barvy stavů) se nemění
    expect(r["color-heat"]).toBeUndefined();
  });
  it("každá paleta má čitelný text na plném povrchu", () => {
    for (const p of PALETTES) {
      const t: Record<string, unknown> = { ...TOKEN_DEFAULTS, ...p.tokens, ...readableTokens(p.tokens) };
      const text = parseColor(String(t["color-text"]))!;
      const base = parseColor(String(t["color-surface-base"]))!;
      expect(contrast(text, base), p.id).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("vlastní barva textu se doladí, var() zůstane", () => {
    expect(fitText("#3fcf7a", pal("paper"))).not.toBe("#3fcf7a");
    expect(fitText("var(--x)", pal("paper"))).toBe("var(--x)");
  });
  it("sklo Auto: na tmavém pozadí čisté, na světlém husté; vlastní hodnota platí přesně", () => {
    const g = { ...pal("night"), "glass-mode": "glass" };
    const dark = parseFloat(String(readableTokens(g, "#1a1528")["glass-floor"]));
    const light = parseFloat(String(readableTokens(g, "#f3f4f6")["glass-floor"]));
    expect(dark).toBe(50);
    expect(light).toBeGreaterThan(60);
    expect(readableTokens({ ...g, "glass-floor": "10%" }, "#f3f4f6")["glass-floor"]).toBeUndefined();
  });
});
