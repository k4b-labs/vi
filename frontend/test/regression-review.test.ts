// @vitest-environment happy-dom
// Regression tests for the bugs found in the 1.1.0 code review.
import { render } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViIrrigationCard } from "../src/cards/vi-irrigation-card";
import { ViLightCard } from "../src/cards/vi-light-card";
import { ViLockCard } from "../src/cards/vi-lock-card";
import * as popup from "../src/parts/popup";
import { ViCameraView } from "../src/parts/camera-view";
import { deviceBattery } from "../src/parts/device-info";
import { isItemActive, resolveItem, type ActionItem } from "../src/core/entity-actions";
import { TemplateWatch } from "../src/core/templates";
import { iconFolder } from "../src/core/weather";
import { actionField } from "../src/editor/action-field";
import { pruneConfig } from "../src/editor/editor-base";
import { renderActionItemEditor } from "../src/editor/action-item-editor";
import { renderIconSettings } from "../src/editor/icon-settings";

const def = (n: string, c: CustomElementConstructor) => customElements.get(n) ?? customElements.define(n, c);
def("vi-irrigation-card", ViIrrigationCard);
def("vi-light-card", ViLightCard);
def("vi-lock-card", ViLockCard);
def("vi-camera-view", ViCameraView);
def("vi-icon", class extends HTMLElement {});
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });
const tick = () => new Promise((r) => setTimeout(r, 0));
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

describe("confirmation is not bypassed", () => {
  it("lock card inside the door camera popup keeps confirm", async () => {
    const open = vi.spyOn(popup, "openPopup").mockImplementation((() => undefined) as never);
    const el = await mount("vi-lock-card", { entity: "lock.a", camera_entity: "camera.door", confirm: { turn_on: true } }, mkHass([st("lock.a", "locked"), st("camera.door", "idle")]));
    el.openDoorCamera();
    expect((open.mock.calls[0][0] as any).cards[1].confirm).toEqual({ turn_on: true });
  });
  it("light card with a second light asks first", async () => {
    const hass = mkHass([st("light.a", "on", { supported_color_modes: ["onoff"] }), st("light.b", "on", { supported_color_modes: ["onoff"] })]);
    const el = await mount("vi-light-card", { entity: "light.a", entity_2: "light.b", confirm: { turn_off: true } }, hass);
    void el.togglePower();
    await tick();
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("irrigation master switch asks first", async () => {
    const hass = mkHass([st("switch.main", "on")]);
    const el = await mount("vi-irrigation-card", { entity: "switch.main", confirm: { turn_off: true } }, hass);
    const found = el.found(); el.found = () => ({ ...found, master: "switch.main" });
    void el.togglePower();
    await tick();
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

describe("camera live stream", () => {
  const cam = (id: string) => st(id, "streaming", { frontend_stream_type: "hls", supported_features: 2, entity_picture: `/api/${id}` });
  async function view(hass: any) {
    vi.spyOn(HTMLVideoElement.prototype, "canPlayType").mockReturnValue("maybe");
    const el = document.createElement("vi-camera-view") as any;
    Object.assign(el, { hass, entity: "camera.a", live: true, stream: "hls" });
    document.body.appendChild(el);
    el.visible = true;
    await el.updateComplete;
    return el;
  }
  it("one pending request only, a late answer for the previous camera is ignored", async () => {
    const answers: Record<string, (v: unknown) => void> = {};
    const callWS = vi.fn((m: any) => new Promise((r) => (answers[m.entity_id] = r)));
    const hass = mkHass([cam("camera.a"), cam("camera.b")], { callWS });
    const el = await view(hass);
    el.sync(); el.sync(); el.sync();
    expect(callWS).toHaveBeenCalledTimes(1);
    el.entity = "camera.b";
    await el.updateComplete;
    el.sync();
    answers["camera.a"]({ url: "/a.m3u8" });
    await tick();
    expect(el.hls).not.toBe("/a.m3u8");
    answers["camera.b"]({ url: "/b.m3u8" });
    await tick();
    expect(el.hls).toBe("/b.m3u8");
  });
});

describe("editor keeps the configuration", () => {
  const t = (k: string) => k;
  it("action target can be switched to area", () => {
    const box = document.createElement("div");
    let out: any;
    const value = { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.a" } } as any;
    render(actionField({ t, hass: mkHass([]), label: "x", value, defaultLabel: "d", onChange: (v) => (out = v) }), box);
    const btn = [...box.querySelectorAll("button")].find((b) => b.textContent?.includes("tk_area_id"))!;
    btn.click();
    expect(Object.keys((pruneConfig(out) as any).target ?? {})).toEqual(["area_id"]);
  });
  it("changing the entity keeps icon, confirmation and tap action", () => {
    const box = document.createElement("div");
    let out: any;
    const item = { type: "entity", entity: "switch.a", name: "A", icon: "mdi:fan", show_name: false, confirm: { turn_on: true }, tap_action: { action: "none" } } as ActionItem;
    render(renderActionItemEditor({ t, hass: mkHass([st("switch.a", "on"), st("switch.b", "on")]), item, onChange: (i: ActionItem) => (out = i) } as any), box);
    const input = [...box.querySelectorAll("input")].find((i) => i.value === "switch.a") as HTMLInputElement | undefined;
    const picker = box.querySelector("vi-entity-picker") as any;
    if (input) { input.value = "switch.b"; input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); }
    else picker.dispatchEvent(new CustomEvent("value-changed", { detail: { value: "switch.b" } }));
    expect(out).toMatchObject({ ...item, entity: "switch.b" });
  });
  it("warm light colour on a card overrides the global bulb colour", () => {
    const box = document.createElement("div");
    let out: any;
    render(renderIconSettings({ t, style: {}, inherited: (n: string) => (n === "icon-tint" ? "on" : ""), setStyle: (s: any) => (out = s) } as any), box);
    [...box.querySelectorAll("button")].find((b) => b.textContent?.includes("lamp_warm"))!.click();
    expect(out["icon-tint"]).toBe("off");
  });
});

describe("state", () => {
  it("value presets read the attribute of the domain", () => {
    for (const [id, state, attrs, value] of [["fan.a", "on", { percentage: 50 }, 50], ["cover.a", "open", { current_position: 30 }, 30], ["climate.a", "heat", { temperature: 21 }, 21], ["humidifier.a", "on", { humidity: 45 }, 45]] as const)
      expect(isItemActive(resolveItem({ entity: id, action: "set_value", value } as ActionItem, st(id, state, attrs) as any), st(id, state, attrs) as any), id).toBe(true);
  });
  it("white preset is not active on a light without colour temperature", () => {
    expect(isItemActive({ action: "light", light: { kelvin: 2700 } } as any, st("light.a", "on", { brightness: 100 }) as any)).toBe(false);
  });
  it("unknown battery is not 0 %", () => {
    expect(deviceBattery(mkHass([st("vacuum.a", "docked", { battery_level: null })]), "vacuum.a").value).toBeUndefined();
  });
  it("weather icon folder stays local", () => {
    expect(iconFolder("//example.com/x")).toBe("/example.com/x");
  });
  it("old template subscriptions are cancelled when variables change", async () => {
    const off = vi.fn();
    const hass = { connection: { subscribeMessage: async () => off } } as any;
    const w = new TemplateWatch(() => undefined);
    w.value(hass, "{{ entity }}", { entity: "a" });
    w.keep(new Set(["{{ entity }}"]), { entity: "b" });
    await tick();
    expect(off).toHaveBeenCalled();
  });
});
