// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { AUTO_KEY, applyPerfMode, getPerfChoice, getPerfMode, onPerfModeChange, setPerfChoice } from "../src/core/perf-mode";
import { LOW_MODE_CSS } from "../src/tokens/low-mode";
import { applyTokens, stopTokenEngine } from "../src/tokens/engine";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-vi-perf");
});

describe("volba výkonu zařízení", () => {
  it("výchozí je Auto a bez výsledku automatiky plný režim", () => {
    expect(getPerfChoice()).toBe("auto");
    expect(applyPerfMode()).toBe("full");
    expect(document.documentElement.getAttribute("data-vi-perf")).toBe("full");
  });

  it("Auto převezme výsledek automatiky", () => {
    localStorage.setItem(AUTO_KEY, JSON.stringify({ mode: "low", fps: 13, version: "0.1.0" }));
    expect(getPerfMode()).toBe("low");
  });

  it("ruční volba přebije automatiku a oznámí změnu", () => {
    localStorage.setItem(AUTO_KEY, JSON.stringify({ mode: "low", fps: 13, version: "0.1.0" }));
    const seen: string[] = [];
    const off = onPerfModeChange((mode, choice) => seen.push(`${choice}:${mode}`));
    setPerfChoice("full");
    setPerfChoice("low");
    off();
    expect(seen).toEqual(["full:full", "low:low"]);
    expect(document.documentElement.getAttribute("data-vi-perf")).toBe("low");
  });
});

describe("úsporný režim v CSS", () => {
  it("vypne rozostření a zastaví záři, barvy a tvary nemění", () => {
    expect(LOW_MODE_CSS).toContain("--vi-glass-backdrop: none");
    expect(LOW_MODE_CSS).toContain("--vi-glow-animation: none");
    expect(LOW_MODE_CSS).toContain("--vi-glow-filter: none");
    expect(LOW_MODE_CSS).not.toMatch(/--vi-(radius|color-accent|color-border|color-surface)[\w-]*:/);
  });

  it("test výkonu má úsporný režim ve vlastních stylech (styl dokumentu do Shadow DOM nedosáhne)", async () => {
    const { ViPerfProbe } = await import("../src/settings/vi-perf-probe");
    const styles = (ViPerfProbe.styles as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(styles).toContain(':host([data-vi-perf="low"])');
    expect(styles).toContain("--vi-glass-backdrop: none");
  });

  it("motor tokenů úsporný režim přidá do stránky", () => {
    applyTokens({});
    expect(document.getElementById("vi-tokens")?.textContent).toContain('[data-vi-perf="low"]');
    stopTokenEngine();
  });
});
