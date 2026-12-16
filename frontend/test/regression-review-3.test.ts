// @vitest-environment happy-dom
// Regression tests for the bugs found in the 1.1.0 code review, part 3 (heating, picture, curve, pool).
import { html, render } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViEnergyCard } from "../src/cards/vi-energy-card";
import { ViHeatingCard } from "../src/cards/vi-heating-card";
import { curveNow, curveStep } from "../src/cards/vi-heating-curve-card";
import { ViPictureCard } from "../src/cards/vi-picture-card";
import { press } from "../src/parts/press";

const def = (n: string, c: CustomElementConstructor) => customElements.get(n) ?? customElements.define(n, c);
def("vi-heating-card", ViHeatingCard);
def("vi-energy-card", ViEnergyCard);
def("vi-picture-card", ViPictureCard);
def("vi-icon", class extends HTMLElement {});
(globalThis as any).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); vi.useRealTimers(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[]) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined), callWS: vi.fn(async () => ({})) }) as any;
const make = (tag: string, cfg: Record<string, unknown>, hass: any) => {
  const el = document.createElement(tag) as any;
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  return el;
};

describe("heating card", () => {
  it("an empty item under parts does not throw", () => {
    const el = make("vi-heating-card", { parts: [null, { id: "a", type: "pump" }] }, mkHass([]));
    expect(() => el.watchedEntities()).not.toThrow();
  });
  it("power, COP, boost and summary entities redraw the card", () => {
    const el = make("vi-heating-card", { parts: [{ id: "a", type: "heat_pump", power: { entity: "sensor.p" }, cop: { entity: "sensor.cop" }, boost: { entity: "switch.b" } }], mini: { entity: "sensor.mini" } }, mkHass([]));
    expect(el.watchedEntities()).toEqual(expect.arrayContaining(["sensor.p", "sensor.cop", "switch.b", "sensor.mini"]));
  });
  it.each([
    ["cover.a", "open", "cover", "close_cover"],
    ["cover.a", "closed", "cover", "open_cover"],
    ["media_player.a", "playing", "homeassistant", "turn_off"],
    ["button.a", "unknown", "button", "press"],
    ["light.a", "on", "homeassistant", "turn_off"],
  ])("%s (%s) calls %s.%s", async (id, state, domain, service) => {
    const hass = mkHass([st(id, state)]);
    const el = make("vi-heating-card", {}, hass);
    await el.toggleEntity(id, "A", {});
    expect(hass.callService.mock.calls[0].slice(0, 2)).toEqual([domain, service]);
  });
  it("undo of an image edit remembers the image too", () => {
    const el = make("vi-energy-card", { schema: "image", image: "/local/a.png", flows: [], marks: [] }, mkHass([]));
    expect(JSON.parse(el.imgSnap()).image).toBe("/local/a.png");
  });
  it("replay ends when it is switched off in the config", () => {
    const el = make("vi-heating-card", { replay: { show: true } }, mkHass([]));
    el.replayT = Date.now() - 3.6e6;
    el.setConfig({ type: "custom:vi-heating-card" });
    el.willUpdate(new Map([["config", undefined], ["hass", undefined]]));
    expect(el.replayT).toBeUndefined();
  });
});

describe("picture card", () => {
  it("a running fan without a percentage has a flow, an unavailable one does not", () => {
    const el = make("vi-picture-card", {}, mkHass([st("fan.a", "on", { percentage: null }), st("fan.b", "unavailable", { percentage: 50 })]));
    expect(el.flowPower({ id: "f", entity: "fan.a" })).toBe(1000);
    expect(el.flowPower({ id: "f", entity: "fan.b" })).toBe(0);
  });
});

describe("heating curve", () => {
  const host = (hass: any) => ({ key: {}, hass, t: (k: string) => k, requestUpdate: vi.fn() }) as any;
  it("slope steps by 0.1 and stays inside the limits of the entity", async () => {
    vi.useFakeTimers();
    const call = vi.fn();
    const h = host(mkHass([st("number.s", "1.2", { min: 0.2, max: 3 }), st("number.c", "5", { min: -5, max: 5 })]));
    const c = { mode: "slope", slope: "number.s", correction: "number.c" } as any;
    await curveStep(h, c, curveNow(h, c).values, () => undefined, call, "slope", 1);
    expect(call.mock.calls[0][2].value).toBe(1.3);
    await curveStep(h, { correction: "number.c" } as any, curveNow(h, c).values, () => undefined, call, "correction", 1);
    expect(call.mock.calls[1][2].value).toBe(5);
  });
  it("a hidden correction does not move the slope curve", () => {
    const h = host(mkHass([st("number.c", "5"), st("sensor.o", "20")]));
    expect(curveNow(h, { mode: "slope", outdoor_entity: "sensor.o", correction: "number.c" } as any).water).toBe(20);
  });
});

describe("press", () => {
  it("a key on a button inside a tile belongs to the button", () => {
    const tap = vi.fn();
    const p = press(tap);
    const box = document.createElement("div");
    document.body.appendChild(box);
    render(html`<div id="o" role="button" tabindex="0" @keydown=${p.keydown}><button id="i">x</button></div>`, box);
    const key = () => new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    const inner = key();
    box.querySelector("#i")!.dispatchEvent(inner);
    expect(tap).not.toHaveBeenCalled();
    expect(inner.defaultPrevented).toBe(false);
    box.querySelector("#o")!.dispatchEvent(key());
    expect(tap).toHaveBeenCalledTimes(1);
  });
});
