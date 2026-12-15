import { describe, expect, it, vi } from "vitest";
import { LIGHT_MS, LIVE_MS, Throttle, liveMs } from "../src/parts/live";

describe("průběžné odesílání", () => {
  it("první hned, další nejvýš jednou za interval, poslední se doručí", () => {
    vi.useFakeTimers();
    const sent: number[] = [];
    const t = new Throttle();
    for (const v of [1, 2, 3]) t.run(() => sent.push(v));
    expect(sent).toEqual([1]);
    vi.advanceTimersByTime(LIVE_MS);
    expect(sent).toEqual([1, 3]);
    t.run(() => sent.push(4));
    t.stop();
    vi.advanceTimersByTime(LIVE_MS);
    expect(sent).toEqual([1, 3]);
    vi.useRealTimers();
  });

  it("motory a zámky až po puštění", () => {
    expect(liveMs("light.a")).toBe(LIGHT_MS);
    expect(liveMs("number.a")).toBe(LIVE_MS);
    expect(liveMs("cover.a")).toBe(false);
    expect(liveMs("valve.a")).toBe(false);
    expect(liveMs(undefined)).toBe(false);
  });
});
