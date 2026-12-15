// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { padStep, TvPad, tvKeyCall, tvPlatform, PAD_STEP_PX } from "../src/parts/tv-remote";
import type { HomeAssistant } from "../src/core/types";

// Ovladač TV (14. 12. 2026): touchpad nesmí poslat příkaz, když se jen roluje stránkou.

function pe(type: string, x: number, y: number, pointerType = "touch", el?: Element): PointerEvent {
  const e = new Event(type) as PointerEvent;
  Object.defineProperties(e, {
    clientX: { value: x },
    clientY: { value: y },
    pointerId: { value: 1 },
    pointerType: { value: pointerType },
    button: { value: 0 },
    currentTarget: { value: el },
  });
  return e;
}

function pad() {
  const el = document.createElement("div");
  el.setPointerCapture = () => undefined;
  const send = vi.fn();
  const update = vi.fn();
  const p = new TvPad(update, send);
  return { el, send, update, p };
}

describe("touchpad TV", () => {
  it("směr tahu jen po celém kroku a převážně jedním směrem", () => {
    expect(padStep(10, 2, PAD_STEP_PX)).toBeUndefined();
    expect(padStep(40, 5, PAD_STEP_PX)).toBe("right");
    expect(padStep(-5, -40, PAD_STEP_PX)).toBe("up");
    expect(padStep(38, 36, PAD_STEP_PX)).toBeUndefined(); // šikmo = nic
  });

  it("zamčená plocha: tah prstem (rolování) nic nepošle, ťuknutí jen odemkne", () => {
    const { el, send, p } = pad();
    const h = p.handlers("tap");
    h.down(pe("pointerdown", 100, 100, "touch", el));
    h.move(pe("pointermove", 100, 180, "touch", el));
    h.up(pe("pointerup", 100, 200, "touch", el));
    expect(send).not.toHaveBeenCalled();
    expect(p.active).toBe(false);
    h.down(pe("pointerdown", 100, 100, "touch", el));
    h.up(pe("pointerup", 101, 100, "touch", el));
    expect(send).not.toHaveBeenCalled();
    expect(p.active).toBe(true);
    p.lock();
  });

  it("odemčená plocha: tah = šipky po krocích, ťuknutí = OK, zrušení gesta nic nepošle", () => {
    const { el, send, p } = pad();
    p.active = true;
    const h = p.handlers("tap");
    h.down(pe("pointerdown", 100, 100, "touch", el));
    h.move(pe("pointermove", 100, 100 + PAD_STEP_PX, "touch", el));
    h.move(pe("pointermove", 100, 100 + PAD_STEP_PX * 2 + 2, "touch", el));
    h.up(pe("pointerup", 100, 100 + PAD_STEP_PX * 2 + 2, "touch", el));
    expect(send.mock.calls).toEqual([["down"], ["down"]]);
    send.mockClear();
    h.down(pe("pointerdown", 50, 50, "touch", el));
    h.up(pe("pointerup", 51, 50, "touch", el));
    expect(send.mock.calls).toEqual([["select"]]);
    send.mockClear();
    h.down(pe("pointerdown", 50, 50, "touch", el));
    h.cancel(pe("pointercancel", 50, 50, "touch", el));
    h.up(pe("pointerup", 50, 50, "touch", el));
    expect(send).not.toHaveBeenCalled();
    p.lock();
  });

  it("dotyk během rolování stránky se nepočítá ani u vždy aktivní plochy", () => {
    const { el, send, p } = pad();
    const h = p.handlers("always");
    document.dispatchEvent(new Event("scroll"));
    h.down(pe("pointerdown", 100, 100, "touch", el));
    h.move(pe("pointermove", 100, 100 + PAD_STEP_PX + 5, "touch", el));
    h.up(pe("pointerup", 100, 100 + PAD_STEP_PX + 5, "touch", el));
    expect(send).not.toHaveBeenCalled();
  });

  it("myš ovládá i zamčenou plochu", () => {
    const { el, send, p } = pad();
    const h = p.handlers("tap");
    h.down(pe("pointerdown", 10, 10, "mouse", el));
    h.move(pe("pointermove", 10 + PAD_STEP_PX, 10, "mouse", el));
    h.up(pe("pointerup", 10 + PAD_STEP_PX, 10, "mouse", el));
    expect(send.mock.calls).toEqual([["right"]]);
  });
});

describe("příkazy podle integrace TV", () => {
  const hass = { entities: { "remote.tv": { platform: "samsungtv" }, "media_player.lg": { platform: "webostv" } } } as unknown as HomeAssistant;

  it("integrace z registru entit, jinak obecná", () => {
    expect(tvPlatform(hass, "remote.tv")).toBe("samsungtv");
    expect(tvPlatform(hass, undefined, "media_player.lg")).toBe("webostv");
    expect(tvPlatform(hass, "remote.x")).toBe("generic");
    expect(tvPlatform(hass, "remote.tv", undefined, "roku")).toBe("roku");
  });

  it("obecná integrace posílá dřívější názvy (up, select…)", () => {
    expect(tvKeyCall("select", { platform: "generic", remote: "remote.x" })).toEqual({ domain: "remote", service: "send_command", data: { entity_id: "remote.x", command: "select" } });
  });

  it("Samsung, Android TV, LG a ADB", () => {
    expect(tvKeyCall("back", { platform: "samsungtv", remote: "remote.tv" })?.data.command).toBe("KEY_RETURN");
    expect(tvKeyCall("up", { platform: "androidtv_remote", remote: "remote.tv" })?.data.command).toBe("DPAD_UP");
    expect(tvKeyCall("select", { platform: "webostv", media: "media_player.lg" })).toEqual({ domain: "webostv", service: "button", data: { entity_id: "media_player.lg", button: "ENTER" } });
    expect(tvKeyCall("home", { platform: "androidtv", media: "media_player.a" })).toEqual({ domain: "androidtv", service: "adb_command", data: { entity_id: "media_player.a", command: "HOME" } });
  });

  it("hlasitost přes přehrávač, vlastní příkaz má přednost", () => {
    expect(tvKeyCall("mute", { platform: "samsungtv", remote: "remote.tv", media: "media_player.tv", muted: true })).toEqual({ domain: "media_player", service: "volume_mute", data: { entity_id: "media_player.tv", is_volume_muted: false } });
    expect(tvKeyCall("vol_up", { platform: "samsungtv", remote: "remote.tv", media: "media_player.tv", commands: { vol_up: "KEY_VOLUP" } })?.data.command).toBe("KEY_VOLUP");
  });
});

describe("Přehrát a Pauza zvlášť", () => {
  it("s přehrávačem přes media_play / media_pause, bez něj příkazem ovladače", () => {
    expect(tvKeyCall("play", { platform: "androidtv_remote", remote: "remote.tv", media: "media_player.tv" })).toEqual({ domain: "media_player", service: "media_play", data: { entity_id: "media_player.tv" } });
    expect(tvKeyCall("pause", { platform: "androidtv_remote", remote: "remote.tv", media: "media_player.tv" })?.service).toBe("media_pause");
    expect(tvKeyCall("pause", { platform: "androidtv_remote", remote: "remote.tv" })?.data.command).toBe("MEDIA_PAUSE");
  });
});

describe("hmatová odezva (core/haptic)", () => {
  it("v prohlížeči vibrate, v aplikaci HA událost haptic", async () => {
    const { haptic } = await import("../src/core/haptic");
    const vib = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vib, configurable: true });
    haptic("light");
    expect(vib).toHaveBeenCalledWith(12);
    const got: unknown[] = [];
    window.addEventListener("haptic", (e) => got.push((e as CustomEvent).detail));
    (window as unknown as { externalApp?: unknown }).externalApp = {};
    haptic("medium");
    delete (window as unknown as { externalApp?: unknown }).externalApp;
    expect(got).toEqual(["medium"]);
    expect(vib).toHaveBeenCalledTimes(1);
  });
});
