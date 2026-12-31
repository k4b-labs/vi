// @vitest-environment happy-dom
// Záznam kamery se přehraje na první ťuknutí, i když telefon zakazuje video se zvukem (O398).
import { describe, expect, it } from "vitest";
import { startVideo, unlockVideo } from "../src/core/video-start";
import { ViCameraTimeline, type TimelinePlay } from "../src/parts/camera-timeline";

const video = (allowed: (v: { muted: boolean }) => boolean) => {
  const v = { paused: true, muted: false, plays: 0, play: async () => {
    v.plays++;
    if (!allowed(v)) throw Object.assign(new Error("x"), { name: "NotAllowedError" });
    v.paused = false;
  } };
  return v;
};

describe("spuštění videa", () => {
  it("povolené hraje se zvukem, zakázané bez zvuku, další ťuknutí zkusí zvuk znovu", async () => {
    const ok = video(() => true);
    await startVideo(ok as never);
    expect([ok.paused, ok.muted]).toEqual([false, false]);
    const no = video((v) => v.muted);
    await startVideo(no as never);
    expect([no.paused, no.muted]).toEqual([false, true]);
    unlockVideo(no as never);
    expect(no.muted).toBe(false);
  });
  it("co už hraje nebo selže jinak, se neztlumí", async () => {
    const v = { paused: true, muted: false, play: () => Promise.reject(Object.assign(new Error("x"), { name: "AbortError" })) };
    await startVideo(v as never);
    expect(v.muted).toBe(false);
    unlockVideo(undefined);
  });
});

describe("ťuknutí na událost", () => {
  if (!customElements.get("vi-camera-timeline")) customElements.define("vi-camera-timeline", ViCameraTimeline);
  it("ohlásí se hned, adresa přijde potom a platí jen poslední ťuknutí", async () => {
    const el = document.createElement("vi-camera-timeline") as ViCameraTimeline;
    const got: TimelinePlay[] = [];
    el.addEventListener("vi-timeline-play", (e) => got.push((e as CustomEvent<TimelinePlay>).detail));
    const wait: Record<string, (r: unknown) => void> = {};
    el.hass = { states: {}, callWS: (m: { media_content_id: string }) => new Promise((r) => (wait[m.media_content_id] = r)) } as never;
    const play = (id: string) => (el as unknown as { playEvent: (c: unknown, e: unknown) => Promise<void> }).playEvent({ entity: "camera.a", name: "A" }, { id, start: 1000, end: 2000, cats: [] });
    const a = play("a");
    expect(got).toMatchObject([{ entity: "camera.a", pending: true }]);
    const b = play("b");
    wait.b({ url: "/b" });
    wait.a({ url: "/a" });
    await Promise.all([a, b]);
    expect(got.map((x) => x.url)).toEqual([undefined, undefined, "/b"]);
    expect(got[2].pending).toBeUndefined();
  });
});
