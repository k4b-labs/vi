import { describe, expect, it } from "vitest";
import { PALETTES } from "../src/tokens/palettes";
import { TOKEN_DEFAULTS } from "../src/tokens/tokens";
import { contrast, fitText, mix, over, parseColor, readableTokens, type RGBA } from "../src/tokens/readable";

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

  // Karta se září: vlevo nahoře je barva stavu (28. 12. 2026, nečitelné texty ve světlém prostředí).
  const LIGHT = PALETTES.filter((p) => {
    const c = parseColor(String({ ...TOKEN_DEFAULTS, ...p.tokens }["color-text"]))!;
    return c[0] + c[1] + c[2] < 300;
  });
  it("světlé palety: tlumený text, čísla předvoleb i barvy stavů jsou čitelné i na záři a na štítku", () => {
    expect(LIGHT.length).toBeGreaterThan(3);
    for (const p of LIGHT) {
      const t = { ...TOKEN_DEFAULTS, ...p.tokens, ...readableTokens(p.tokens, "#f3f4f6") } as Record<string, string>;
      const c = (k: string) => parseColor(t[k])!;
      const plain = over(c("color-surface-3"), c("color-surface-base"));
      const heat = c("color-heat");
      const lit = over([heat[0], heat[1], heat[2], parseFloat(t["glow-corner-opacity"]) * 1.8 * 0.6], plain);
      const text = c("color-text");
      const dim: RGBA = [text[0], text[1], text[2], parseFloat(t["text-dim"])];
      for (const b of [plain, lit]) {
        expect(contrast(over(c("color-text-muted"), b), b), p.id).toBeGreaterThanOrEqual(4.5);
        expect(contrast(over(dim, b), b), p.id).toBeGreaterThanOrEqual(4.5);
      }
      const chip = over([heat[0], heat[1], heat[2], 0.13], plain);
      expect(contrast(mix(heat, text, 1 - parseFloat(t["state-text-mix"] ?? "100") / 100), chip), p.id).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("světlé sklo na tmavém HA je hustší, ať šedá neubere čitelnost", () => {
    for (const p of LIGHT) expect(parseFloat(String(readableTokens({ ...p.tokens, "glass-mode": "glass" }, "#111318")["glass-floor"])), p.id).toBeGreaterThan(50);
  });
  it("tmavá paleta na tmavém HA se kvůli záři nemění", () => {
    const r = readableTokens(pal("night"), "#111318");
    expect(r["glow-corner-opacity"]).toBeUndefined();
    expect(r["text-dim"]).toBeUndefined();
  });
});
