// @vitest-environment happy-dom
// Regression tests for the bugs found in the 1.1.0 code review, part 2.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViModeCard } from "../src/cards/vi-mode-card";
import { ViNotifyCard } from "../src/cards/vi-notify-card";
import { ViPersonCard } from "../src/cards/vi-person-card";
import { resolveItem, type ActionItem } from "../src/core/entity-actions";
import { undoTargets, UndoController } from "../src/parts/undo";
import { _check } from "../src/parts/popup-router";

const def = (n: string, c: CustomElementConstructor) => customElements.get(n) ?? customElements.define(n, c);
def("vi-mode-card", ViModeCard);
def("vi-notify-card", ViNotifyCard);
def("vi-person-card", ViPersonCard);
def("vi-icon", class extends HTMLElement {});
afterEach(() => { document.body.innerHTML = ""; location.hash = ""; vi.restoreAllMocks(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[], extra = {}) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined), callWS: vi.fn(async () => ({})), ...extra }) as any;
async function mount(tag: string, cfg: Record<string, unknown>, hass: any) {
  const el = document.createElement(tag) as any;
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("rows react to a tap", () => {
  it("person tile opens more-info", async () => {
    const el = await mount("vi-person-card", { entities: ["person.a"] }, mkHass([st("person.a", "home", { friendly_name: "A" })]));
    const info = vi.fn();
    el.addEventListener("hass-more-info", info);
    el.shadowRoot.querySelector(".pp").click();
    expect(info).toHaveBeenCalledTimes(1);
  });
  it("notification row opens the entity", async () => {
    const el = await mount("vi-notify-card", { alerts: [{ entity: "binary_sensor.leak" }] }, mkHass([st("binary_sensor.leak", "on")]));
    const info = vi.fn();
    el.addEventListener("hass-more-info", info);
    el.shadowRoot.querySelector(".nt-main").click();
    expect(info).toHaveBeenCalledTimes(1);
  });
});

describe("notifications", () => {
  it("a failed dismiss puts the notification back", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const el = await mount("vi-notify-card", {}, mkHass([], { callService: vi.fn(async () => { throw new Error("no"); }) }));
    el.applyNotes({ type: "current", notifications: { n1: { notification_id: "n1", title: "T" } } });
    await el.dismiss(el.items()[0]);
    expect(el.items()).toHaveLength(1);
  });
});

describe("mode card", () => {
  it("redraws when an entity of a mode group changes", async () => {
    const el = await mount("vi-mode-card", { entity: "switch.a", mode_groups: [{ items: [{ entity: "select.m", state: "eco" }] }] }, mkHass([st("switch.a", "on"), st("select.m", "eco")]));
    expect(el.watchedEntities()).toContain("select.m");
  });
  it("the power button of a group uses the homeassistant domain", async () => {
    const hass = mkHass([st("group.g", "on")]);
    const el = await mount("vi-mode-card", { entity: "group.g" }, hass);
    await el.togglePower();
    expect(hass.callService.mock.calls[0].slice(0, 2)).toEqual(["homeassistant", "turn_off"]);
  });
  it("a preset of an inverted dial is active at the value it sets", async () => {
    const el = await mount("vi-mode-card", { entity: "switch.a", dial_entity: "number.d", invert_dial: true, presets: [{ type: "dial", value: 20 }] }, mkHass([st("switch.a", "on"), st("number.d", "80", { min: 0, max: 100, step: 1 })]));
    expect(el.itemActive(resolveItem({ type: "dial", value: 20 } as ActionItem, el.hass, "number.d"))).toBe(true);
    expect(el.itemActive(resolveItem({ type: "dial", value: 80 } as ActionItem, el.hass, "number.d"))).toBe(false);
  });
});

describe("undo", () => {
  it("turning a light on stays undoable after its brightness changes", () => {
    const on = { t: 1, states: { "light.a": { state: "off" } } };
    const bright = { t: 2, attrs: ["brightness"], states: { "light.a": { state: "on", brightness: 100 } } };
    expect(undoTargets([on, bright], on)).toEqual({ "light.a": { state: "off" } });
  });
  it("a change after a scene is a new entry", () => {
    vi.useFakeTimers();
    const host = Object.assign(document.createElement("div"), { addController() {}, requestUpdate() {} }) as any;
    const u = new UndoController(host, () => ({ id: "u", t: (k) => k, apply: () => undefined }));
    const bright = (b: number) => ({ key: "bright", label: "", text: "", attrs: ["brightness"], states: { "light.a": { state: "on", brightness: b } } });
    u.push(bright(10), 60); vi.advanceTimersByTime(10);
    u.push({ key: "scene", label: "", text: "", states: { "light.a": { state: "on", brightness: 80 } } }, 60); vi.advanceTimersByTime(10);
    u.push(bright(200), 60);
    expect(u.list).toHaveLength(3);
    u.clear(); vi.useRealTimers();
  });
});

describe("popup address", () => {
  it("a malformed percent sequence does not throw", async () => {
    location.hash = "#100%";
    await expect(_check()).resolves.toBeUndefined();
  });
});
