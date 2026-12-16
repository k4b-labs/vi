// @vitest-environment happy-dom
// Tečka stavu: přepínač v editoru zapisuje jen rozdíl proti Nastavení Vi a je jen tam, kde tečka je.
import { afterEach, describe, expect, it } from "vitest";
import { nothing, render } from "lit";
import { ViModeCardEditor } from "../src/cards/vi-mode-card-editor";
import { sanitize } from "../src/tokens/engine";

if (!customElements.get("vi-mode-card-editor")) customElements.define("vi-mode-card-editor", ViModeCardEditor);
afterEach(() => void document.documentElement.style.removeProperty("--vi-dot-visible"));

const editor = (cfg: Record<string, unknown>) => {
  const el = document.createElement("vi-mode-card-editor") as any;
  el.hass = { language: "en", states: {}, entities: {}, devices: {} };
  el.setConfig({ type: "custom:vi-mode-card", ...cfg });
  return el;
};
const button = (el: any): HTMLButtonElement | undefined => {
  const t = el.statusDotField();
  if (t === nothing) return undefined;
  const box = document.createElement("div");
  render(t, box);
  return box.querySelector("button") as HTMLButtonElement;
};

describe("Tečka stavu", () => {
  it("vypnutí a zapnutí na kartě", () => {
    const el = editor({});
    expect(button(el)!.getAttribute("aria-checked")).toBe("true");
    button(el)!.click();
    expect(el.config.style).toEqual({ "dot-visible": "none" });
    button(el)!.click();
    expect(el.config.style).toBeUndefined();
  });
  it("karta přebije vypnutou tečku z Nastavení Vi", () => {
    document.documentElement.style.setProperty("--vi-dot-visible", "none");
    const el = editor({});
    expect(button(el)!.getAttribute("aria-checked")).toBe("false");
    button(el)!.click();
    expect(el.config.style).toEqual({ "dot-visible": "block" });
  });
  it("volba chybí tam, kde tečka není", () => {
    for (const c of [{ layout: "minimal" }, { texts: { state: false } }, { type: "custom:vi-heating-card" }, { type: "custom:vi-entities-card", layout: "chips" }]) expect(button(editor(c))).toBeUndefined();
    expect(button(editor({ type: "custom:vi-lock-card", layout: "minimal" }))).toBeDefined();
  });
  it("jen povolené hodnoty", () => {
    expect(sanitize({ "dot-visible": "none" })).toEqual({ "dot-visible": "none" });
    expect(sanitize({ "dot-visible": "url(x)" })).toEqual({});
  });
});
