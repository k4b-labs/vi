import { describe, expect, it } from "vitest";
import { PALETTES, PALETTE_KEYS, activePalette, applyPalette, paletteHue } from "../src/tokens/palettes";
import { clampToken } from "../src/tokens/limits";
import type { TokenName } from "../src/tokens/tokens";
import cs from "../src/i18n/cs.json";
import en from "../src/i18n/en.json";

describe("palety", () => {
  it("92 palet v osmi skupinách, každá má akcenty, panel, záři a stín; všechny hodnoty jsou platné a v rozsahu", () => {
    expect(PALETTES).toHaveLength(92);
    const count = (g: string) => PALETTES.filter((p) => p.group === g).length;
    expect(["dark", "space", "espresso", "milky", "earth", "pastel", "light", "bright"].map(count)).toEqual([9, 5, 28, 14, 11, 5, 7, 13]);
    expect(new Set(PALETTES.map((p) => p.id)).size).toBe(92);
    expect(PALETTES.some((p) => p.id === "mono")).toBe(false);
    for (const p of PALETTES) {
      for (const k of ["color-accent-1", "color-accent-2", "color-accent-3", "color-panel", "glow-aura-color", "shadow-card"]) {
        expect(p.tokens[k as TokenName], `${p.id} ${k}`).toBeDefined();
      }
      for (const [k, v] of Object.entries(p.tokens)) {
        const r = clampToken(k as TokenName, v as string);
        expect(r?.value, `${p.id} ${k}`).toBe(v);
      }
    }
  });

  it("každá paleta má vlastní český i anglický název, žádný se neopakuje", () => {
    for (const p of PALETTES) {
      for (const dict of [cs.palette, en.palette] as Record<string, string>[]) {
        expect(dict[p.id], p.id).toBeTruthy();
      }
    }
  });

  it("výběr palety nahradí barvy předchozí palety, ostatní vlastní úpravy zůstanou", () => {
    const paper = PALETTES.find((p) => p.id === "paper")!;
    const night = PALETTES.find((p) => p.id === "night")!;
    let style = applyPalette({ "radius-card": "12px" }, paper);
    expect(style["color-text"]).toBe("#1d2230");
    expect(activePalette(style)?.id).toBe("paper");
    style = applyPalette(style, night);
    expect(style["color-text"]).toBeUndefined();
    expect(style["radius-card"]).toBe("12px");
    expect(activePalette(style)?.id).toBe("night");
    style = applyPalette(style, undefined);
    expect(Object.keys(style).some((k) => PALETTE_KEYS.includes(k as TokenName))).toBe(false);
  });

  it("počet světlých a tmavých podkladů (zemité tóny tmavé i světlé)", () => {
    const lightBase = ["light", "earth", "pastel", "milky", "bright"];
    const light = PALETTES.filter((p) => lightBase.includes(p.group)).length;
    expect(light).toBe(50);
    expect(PALETTES.length - light).toBe(42);
  });

  it("řazení: skupiny od tmavých ke světlým, základní paleta první, pak podle barevného kruhu", () => {
    const groups = PALETTES.map((p) => p.group).filter((g, i, a) => a.indexOf(g) === i);
    expect(groups).toEqual(["dark", "space", "espresso", "milky", "earth", "pastel", "light", "bright"]);
    const firstOf = (g: string) => PALETTES.find((p) => p.group === g)!.id;
    expect([firstOf("dark"), firstOf("espresso"), firstOf("milky"), firstOf("light")]).toEqual(["night", "espresso", "milk", "paper"]);
    for (const g of groups) {
      const hues = PALETTES.filter((p) => p.group === g && !["night", "espresso", "milk", "paper"].includes(p.id)).map(paletteHue);
      expect(hues, g).toEqual([...hues].sort((a, b) => a - b));
    }
  });

  it("názvy palet jsou jedinečné v každém jazyce", () => {
    for (const dict of [cs.palette, en.palette] as Record<string, string>[]) {
      const names = PALETTES.map((p) => dict[p.id]);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it("Espresso s tmavými barvami (Levandule → Fialka) je zesvětlí, aby byly čitelné", () => {
    const v = PALETTES.find((p) => p.id === "espresso-lavender")!;
    expect(v.tokens["color-accent-2"]).not.toBe("#7e57c2");
    expect(v.tokens["color-text"]).toBe("#f3e9dc");
    const m = PALETTES.find((p) => p.id === "milk-cream")!;
    expect(m.tokens["color-surface-1"]).toMatch(/^rgba\(\d+, \d+, \d+, 0\.34\)$/);
  });

  it("po ruční úpravě barvy paleta není zvýrazněná", () => {
    const night = PALETTES.find((p) => p.id === "night")!;
    expect(activePalette({ ...applyPalette({}, night), "color-accent-2": "#ff7a00" })).toBeUndefined();
  });
});
