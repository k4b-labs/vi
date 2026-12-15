// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/core/frame-meter", () => ({
  measureFrames: vi.fn(async () => ({ fps: 13, p95Ms: 117, worstMs: 118, jankPct: 100, frames: 26 })),
}));

import { measureFrames } from "../src/core/frame-meter";
import { calibrateNow, decideMode, needsCalibration } from "../src/core/perf-auto";
import { AUTO_KEY, getAutoResult, getPerfMode, setPerfChoice } from "../src/core/perf-mode";
import { VI_VERSION } from "../src/const";

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
  vi.mocked(measureFrames).mockClear();
});

describe("automatika Auto", () => {
  it("hranice 45 FPS: Tab S2 (13) úsporný, S23+ (120) a Omen (240) plný", () => {
    expect(decideMode(13)).toBe("low");
    expect(decideMode(44.9)).toBe("low");
    expect(decideMode(45)).toBe("full");
    expect(decideMode(120)).toBe("full");
    expect(decideMode(240)).toBe("full");
  });

  it("měří jen při volbě Auto a jen jednou za verzi", () => {
    expect(needsCalibration()).toBe(true);
    localStorage.setItem(AUTO_KEY, JSON.stringify({ mode: "full", fps: 120, version: VI_VERSION }));
    expect(needsCalibration()).toBe(false);
    localStorage.setItem(AUTO_KEY, JSON.stringify({ mode: "full", fps: 120, version: "0.0.1" }));
    expect(needsCalibration()).toBe(true);
    setPerfChoice("full");
    expect(needsCalibration()).toBe(false);
  });

  it("změří, uloží výsledek, zapne úsporný režim a zátěž po sobě uklidí", async () => {
    vi.useFakeTimers();
    const done = calibrateNow();
    expect(document.querySelector("[data-vi-calibration]")).not.toBeNull();
    await vi.runAllTimersAsync();
    const result = await done;
    vi.useRealTimers();

    expect(result).toEqual({ mode: "low", fps: 13, version: VI_VERSION });
    expect(getAutoResult()).toEqual(result);
    expect(getPerfMode()).toBe("low");
    expect(document.documentElement.getAttribute("data-vi-perf")).toBe("low");
    expect(document.querySelector("[data-vi-calibration]")).toBeNull();
  });

  it("chyba při měření nic neuloží a nevyhodí výjimku", async () => {
    vi.mocked(measureFrames).mockRejectedValueOnce(new Error("x"));
    vi.useFakeTimers();
    const done = calibrateNow();
    await vi.runAllTimersAsync();
    await expect(done).resolves.toBeUndefined();
    vi.useRealTimers();
    expect(getAutoResult()).toBeUndefined();
    expect(document.querySelector("[data-vi-calibration]")).toBeNull();
  });
});
