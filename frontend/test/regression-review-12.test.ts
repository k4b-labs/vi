// @vitest-environment happy-dom
// Regression tests for the review review round.
import { afterEach, describe, expect, it, vi } from "vitest";
const captured: any[] = [];
vi.mock("../src/parts/slider", async (orig) => {
  const m: any = await orig();
  return { ...m, renderSlider: (o: any) => (captured.push(o), m.renderSlider(o)) };
});
import { ViEntitiesCard } from "../src/cards/vi-entities-card";

const def = (n: string, c: CustomElementConstructor) => customElements.get(n) ?? customElements.define(n, c);
def("vi-entities-card", ViEntitiesCard);
def("vi-icon", class extends HTMLElement {});
afterEach(() => { document.body.innerHTML = ""; captured.length = 0; vi.restoreAllMocks(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[]) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined) }) as any;
async function mount(cfg: Record<string, unknown>, hass: any, tag = "vi-entities-card") {
  const el = document.createElement(tag) as any;
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("entities row slider", () => {
  it("asks for the row confirmation before it moves a cover", async () => {
    const hass = mkHass([st("cover.g", "closed", { supported_features: 15, current_position: 0 })]);
    const el = await mount({ rows: [{ entity: "cover.g", confirm: { turn_on: true } }] }, hass);
    const gate = vi.spyOn(el, "confirmGate").mockResolvedValue(false);
    await captured.at(-1).onCommit(60);
    expect(gate).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
    const ok = vi.spyOn(el, "confirmGate").mockResolvedValue(true);
    await captured.at(-1).onCommit(60);
    expect(ok).toHaveBeenCalled();
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });
  it("sends nothing when the cover moved the other way during the dialog; cancel clears the preview", async () => {
    const hass = mkHass([st("cover.g", "closed", { supported_features: 15, current_position: 20 })]);
    const el = await mount({ rows: [{ entity: "cover.g", confirm: { turn_on: true } }] }, hass);
    vi.spyOn(el, "confirmGate").mockImplementation(async () => {
      hass.states["cover.g"] = st("cover.g", "opening", { supported_features: 15, current_position: 90 });
      return true;
    });
    await captured.at(-1).onCommit(60);
    expect(hass.callService).not.toHaveBeenCalled();
    el.rowPreview.set("cover.g", 40);
    captured.at(-1).onCancel();
    expect(el.rowPreview.has("cover.g")).toBe(false);
  });
  it("garage arrows follow confirm-sensitive", async () => {
    const hass = mkHass([st("cover.g", "closed", { supported_features: 15, device_class: "garage", current_position: 0 })]);
    const el = await mount({ rows: [{ entity: "cover.g", cover_control: "arrows" }] }, hass);
    el.tokenValue = (k: string) => (k === "confirm-sensitive" ? "always" : "");
    expect(el.rowConfirm({ entity: "cover.g" })).toEqual({ turn_on: true });
    expect(el.rowConfirm({ entity: "switch.x" })).toBeUndefined();
  });
});

describe("small fixes", () => {
  it("wasteDays reads a number after a bracket", async () => {
    const { wasteDays } = await import("../src/cards/vi-calendar-card");
    expect(wasteDays("Papír (za 3 dny)")).toBe(3);
    expect(wasteDays("Bio (in 2 days)")).toBe(2);
    expect(wasteDays("svoz za 3,5 dne")).toBeUndefined();
  });
  it("boost: a late start answer does not overwrite a later stop", async () => {
    const { ViVentilationCard } = await import("../src/cards/vi-ventilation-card");
    def("vi-ventilation-card", ViVentilationCard);
    const hass = mkHass([st("fan.v", "on", { preset_modes: ["boost", "auto"] }), st("switch.b", "off")]);
    const answers: Record<string, (v: unknown) => void> = {};
    hass.callWS = vi.fn((m: any) => new Promise((r) => { answers[m.type] = r; }));
    const el = await mount({ entity: "fan.v", boost_entity: "switch.b" }, hass, "vi-ventilation-card");
    const start = el.boostStart(30);
    const stop = el.boostStop();
    answers["vi/boost/stop"]({ timers: {}, now: Date.now() / 1000 });
    await stop;
    answers["vi/boost/start"]({ timers: { "switch.b": { end: Date.now() / 1000 + 1800, minutes: 30 } }, now: Date.now() / 1000 });
    await start;
    expect(Object.keys(el.boostEnds)).toEqual([]);
  });
  it("car button on a cover asks like the cover card", async () => {
    const { ViCarCard } = await import("../src/cards/vi-car-card");
    def("vi-car-card", ViCarCard);
    const hass = mkHass([st("sensor.car", "x"), st("cover.trunk", "closed", { device_class: "garage" })]);
    const el = await mount({ entity: "sensor.car" }, hass, "vi-car-card");
    el.tokenValue = (k: string) => (k === "confirm-sensitive" ? "always" : "");
    const gate = vi.spyOn(el, "confirmGate").mockResolvedValue(false);
    await el.runEntity("cover.trunk", "Trunk");
    expect(typeof gate.mock.calls[0]?.[0]).toBe("string");
    expect(hass.callService).not.toHaveBeenCalled();
    gate.mockResolvedValue(true);
    gate.mockClear();
    await el.runEntity("cover.trunk", "Trunk");
    expect(gate.mock.calls.filter((c) => typeof c[0] === "string")).toHaveLength(1);   // jedno potvrzení s textem
    expect(gate).toHaveBeenCalledTimes(1);
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });
});

describe("cover undo", () => {
  it("Stop during a running Vrátit drops its queued tilt", async () => {
    const { ViCoverCard } = await import("../src/cards/vi-cover-card");
    def("vi-cover-card", ViCoverCard);
    const hass = mkHass([st("cover.a", "open", { supported_features: 143, current_position: 50, current_tilt_position: 10 })]);
    const releases: (() => void)[] = [];
    hass.callService = vi.fn(() => new Promise<void>((r) => releases.push(() => r())));
    const el = await mount({ entity: "cover.a", undo: 10 }, hass, "vi-cover-card");
    const run = el.applyCoverUndo({ "cover.a": { current_position: 80, current_tilt_position: 40 } });
    const stop = el.press("stop");
    releases.forEach((r) => r());
    await run;
    releases.forEach((r) => r());
    await stop;
    expect(el.pendingTilt).toEqual([]);
  });
  it("disconnecting the card stops a running Vrátit", async () => {
    const { ViCoverCard } = await import("../src/cards/vi-cover-card");
    const hass = mkHass([st("cover.a", "open", { supported_features: 143, current_position: 50, current_tilt_position: 10 }), st("cover.b", "open", { supported_features: 143, current_position: 50 })]);
    let release!: () => void;
    hass.callService = vi.fn(() => new Promise<void>((r) => { release = () => r(); }));
    const el = await mount({ entity: "cover.a", undo: 10 }, hass, "vi-cover-card");
    const run = el.applyCoverUndo({ "cover.a": { current_position: 80 }, "cover.b": { current_position: 80 } });
    el.remove();
    release();
    await run;
    expect(hass.callService).toHaveBeenCalledTimes(1);
  });
});

describe("sliders that switch a light on or off", () => {
  it("light card: a member slider from zero asks like the toggle", async () => {
    const { ViLightCard } = await import("../src/cards/vi-light-card");
    def("vi-light-card", ViLightCard);
    const hass = mkHass([st("light.a", "on", { supported_features: 0, brightness: 100 }), st("light.m", "off", { supported_features: 0 })]);
    const el = await mount({ entity: "light.a", lights: ["light.m"], confirm: { turn_on: true } }, hass, "vi-light-card");
    captured.length = 0;
    const pp: any = { down() {}, move() {}, up() {}, click() {}, contextmenu() {} };
    el.memberMinimal("light.m", hass.states["light.m"], "M", false, pp, {});
    const gate = vi.spyOn(el, "confirmGate").mockResolvedValue(false);
    await captured.at(-1).onCommit(40);
    expect(gate).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("mode card: setNumber that turns a light on asks first", async () => {
    const { ViModeCard } = await import("../src/cards/vi-mode-card");
    def("vi-mode-card", ViModeCard);
    const hass = mkHass([st("light.s", "off", { supported_features: 0 })]);
    const el = await mount({ items: [], slider_entity: "light.s", confirm: { turn_on: true } }, hass, "vi-mode-card");
    const gate = vi.spyOn(el, "confirmGate").mockResolvedValue(false);
    await el.setNumber("light.s", "slider", 50);
    expect(gate).toHaveBeenCalledTimes(1);
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

describe("review 5", () => {
  it("Otevřít does not cancel Vrátit when the confirmation is refused", async () => {
    const { ViCoverCard } = await import("../src/cards/vi-cover-card");
    def("vi-cover-card", ViCoverCard);
    const hass = mkHass([st("cover.a", "closed", { supported_features: 15, current_position: 0 })]);
    const el = await mount({ entity: "cover.a", confirm: { turn_on: true } }, hass, "vi-cover-card");
    el.pendingTilt = [{ value: 1, entities: ["cover.a"], from: Date.now() }];
    vi.spyOn(el, "confirmGate").mockResolvedValue(false);
    await el.press("open");
    expect(el.pendingTilt.length).toBe(1);
  });
  it("a preset change does not write Vrátit twice when the confirmation delays it", async () => {
    const { ViModeCard } = await import("../src/cards/vi-mode-card");
    const hass = mkHass([st("light.s", "off", { supported_features: 0 })]);
    const el = await mount({ items: [], slider_entity: "light.s", confirm: { turn_on: true } }, hass, "vi-mode-card");
    vi.spyOn(el, "confirmGate").mockResolvedValue(true);
    const rc = vi.spyOn(el, "rememberChange");
    el.undoMuted = true;
    const p = el.setNumber("light.s", "slider", 50);
    el.undoMuted = false;
    await p;
    expect(rc).not.toHaveBeenCalled();
  });
});
