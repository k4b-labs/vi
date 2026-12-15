// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Motor drží stav v modulu, proto se pro každý test načte znovu.
const loaded: { stopTokenEngine: () => void }[] = [];
async function loadEngine() {
  vi.resetModules();
  const engine = await import("../src/tokens/engine");
  loaded.push(engine);
  return engine;
}

afterEach(() => {
  loaded.splice(0).forEach((e) => e.stopTokenEngine());
});

function styleText(): string {
  return document.getElementById("vi-tokens")?.textContent ?? "";
}

beforeEach(() => {
  document.head.innerHTML = "";
  document.documentElement.removeAttribute("style");
  localStorage.clear();
});

describe("motor tokenů", () => {
  it("zapíše tokeny do vlastního <style> s !important", async () => {
    const { applyTokens } = await loadEngine();
    applyTokens({ "color-accent-1": "#ff4fa3" });
    expect(styleText()).toContain("--vi-color-accent-1: #ff4fa3 !important;");
    expect(styleText()).toMatch(/^html:root \{/);
  });

  it("přežije přepsání stylu <html>, jak to dělá HA při změně motivu", async () => {
    const { applyTokens } = await loadEngine();
    applyTokens({ "color-accent-1": "#ff4fa3" });
    document.documentElement.setAttribute("style", "--primary-background-color: #fafafa;");
    document.documentElement.removeAttribute("style");
    expect(styleText()).toContain("#ff4fa3");
  });

  it("obnoví prvek s tokeny, když ho někdo smaže", async () => {
    const { applyTokens, getRestoreCount } = await loadEngine();
    applyTokens({ "color-accent-1": "#7dff6b" });
    document.getElementById("vi-tokens")?.remove();
    await new Promise((r) => setTimeout(r, 0)); // MutationObserver běží asynchronně
    expect(styleText()).toContain("#7dff6b");
    expect(getRestoreCount()).toBe(1);
  });

  it("uloží tokeny do cache a po novém načtení je hned použije", async () => {
    let engine = await loadEngine();
    engine.applyTokens({ "color-accent-1": "#ff4fa3" });
    document.head.innerHTML = "";
    engine = await loadEngine();
    engine.applyCachedTokens();
    expect(styleText()).toContain("#ff4fa3");
  });

  it("ignoruje neznámé tokeny a nebezpečné hodnoty, číslo z YAML bere jako px", async () => {
    const { applyTokens, getTokens } = await loadEngine();
    applyTokens({
      "color-accent-1": "red; } body { display:none",
      "color-accent-2": "#ff4fa3",
      "neznamy-token": "#000",
      "radius-card": 12,
      "size-slider": "abc",
    });
    expect(getTokens()).toEqual({ "color-accent-2": "#ff4fa3", "radius-card": "12px" });
  });

  it("hodnotu mimo rozsah posune na mez", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { applyTokens, getTokens } = await loadEngine();
    applyTokens({ "size-slider": "1px", "font-size-title": "200px", "size-touch": "20px", "glass-saturate": "500%" });
    expect(getTokens()).toEqual({
      "size-slider": "4px",
      "font-size-title": "40px",
      "size-touch": "44px",
      "glass-saturate": "200%",
    });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("nespadne při poškozené cache", async () => {
    localStorage.setItem("vi-tokens-v1", "{nejde to přečíst");
    const { applyCachedTokens, getTokens } = await loadEngine();
    expect(() => applyCachedTokens()).not.toThrow();
    expect(getTokens()).toEqual({});
  });
});
