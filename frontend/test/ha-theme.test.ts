// @vitest-environment happy-dom
// Přebarvení celého HA podle Vi (token ha-theme): čitelné v každé paletě, vypnuté nic nezmění.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { haThemeCss, haThemeVars, HA_THEME_ID } from "../src/tokens/ha-theme";
import { PALETTES } from "../src/tokens/palettes";
import { contrast, parseColor } from "../src/tokens/readable";
import { TOKEN_DEFAULTS, type TokenValues } from "../src/tokens/tokens";
import { applyTokens, currentBackground, stopTokenEngine } from "../src/tokens/engine";

const c = (v: string) => parseColor(v)!;

describe("přebarvení HA", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    document.documentElement.setAttribute("style", "--primary-background-color: #fafafa");
  });
  afterEach(() => stopTokenEngine());

  it("ve výchozím stavu je vypnuté a nic nepřidá", () => {
    expect(TOKEN_DEFAULTS["ha-theme"]).toBe("off");
    expect(haThemeCss({})).toBe("");
    applyTokens({ "color-accent-2": "#00ff00" });
    expect(document.getElementById(HA_THEME_ID)).toBeNull();
  });

  it("každá paleta: texty, hlavní barva i tlačítka jsou čitelné a plochy neprůhledné", () => {
    const bad: string[] = [];
    for (const p of [{ id: "výchozí", tokens: {} as TokenValues }, ...PALETTES]) {
      const v = haThemeVars(p.tokens);
      for (const k of ["card-background-color", "primary-background-color", "sidebar-background-color", "ha-dialog-surface-background", "ha-color-form-background"])
        if (!/^#[0-9a-f]{6}$/.test(v[k])) bad.push(`${p.id}: ${k} ${v[k]}`);
      const pairs: [string, string][] = [
        ["primary-text-color", "card-background-color"],
        ["primary-text-color", "primary-background-color"],
        ["primary-text-color", "ha-color-form-background-hover"],
        ["secondary-text-color", "card-background-color"],
        ["secondary-text-color", "primary-background-color"],
        ["sidebar-icon-color", "sidebar-background-color"],
        ["sidebar-selected-text-color", "sidebar-background-color"],
        ["primary-color", "card-background-color"],
        ["text-primary-color", "primary-color"],
        ["ha-color-on-primary-normal", "ha-color-fill-primary-normal-resting"],
        ["ha-color-on-neutral-loud", "ha-color-fill-neutral-loud-resting"],
        // Oznámení dole (ha-toast): text, křížek a druhý řádek
        ["ha-color-on-neutral-loud", "ha-color-neutral-10"],
        ["ha-color-neutral-70", "ha-color-neutral-10"],
      ];
      for (const [a, b] of pairs) {
        const r = contrast(c(v[a]), c(v[b]));
        if (r < 4.45) bad.push(`${p.id}: ${a} na ${b} ${r.toFixed(2)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("nadpisy na zvoleném pozadí dashboardu jsou čitelné", () => {
    for (const bg of ["#101018", "#8c6d5c", "#fafafa"])
      for (const p of PALETTES) {
        const v = haThemeVars({ ...p.tokens, "page-bg": bg }, bg);
        expect(contrast(c(v["ha-heading-card-title-color"]), c(bg)), `${p.id} ${bg}`).toBeGreaterThan(4.45);
      }
    expect(haThemeVars({})["ha-heading-card-title-color"]).toBeUndefined();
  });

  it("zapnout a vypnout: Vi čte skutečné pozadí HA, ne svou barvu", () => {
    applyTokens({});
    expect(currentBackground()).toBe("#fafafa");
    applyTokens({ "ha-theme": "on" });
    expect(document.getElementById(HA_THEME_ID)?.textContent).toContain("--sidebar-background-color");
    expect(currentBackground()).not.toBe("#fafafa");
    applyTokens({});
    expect(document.getElementById(HA_THEME_ID)).toBeNull();
    expect(currentBackground()).toBe("#fafafa");
  });
});
