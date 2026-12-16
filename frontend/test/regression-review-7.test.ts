// @vitest-environment happy-dom
// Regression tests for the bugs found in the 1.1.0 code review, part 7 (timer, thermostat, ventilation).
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViTimerCard } from "../src/cards/vi-timer-card";
import { ViThermostatCard } from "../src/cards/vi-thermostat-card";
import { ViVentilationCard } from "../src/cards/vi-ventilation-card";

const defs: Record<string, CustomElementConstructor> = { "vi-timer-card": ViTimerCard, "vi-thermostat-card": ViThermostatCard, "vi-ventilation-card": ViVentilationCard, "vi-icon": class extends HTMLElement {} };
for (const [n, c] of Object.entries(defs)) customElements.get(n) ?? customElements.define(n, c);
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[]) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined), callWS: vi.fn(async () => ({})) }) as any;
const make = async (tag: string, cfg: Record<string, unknown>, hass: any) => {
  const el = document.createElement(tag) as any;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  el.hass = hass;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
};

describe("timer", () => {
  const hass = () => mkHass([st("timer.a", "active", { finishes_at: new Date(Date.now() + 600_000).toISOString(), duration: "0:10:00" })]);
  it("the countdown runs again after the card is re-attached", async () => {
    const el = await make("vi-timer-card", { entity: "timer.a" }, hass());
    expect(el.tick).toBeTruthy();
    el.remove();
    expect(el.tick).toBeUndefined();
    document.body.appendChild(el);
    await el.updateComplete;
    expect(el.tick).toBeTruthy();
  });
  it("an update after removal does not leave an interval behind", async () => {
    const el = await make("vi-timer-card", { entity: "timer.a" }, hass());
    el.remove();
    el.requestUpdate();
    await el.updateComplete;
    expect(el.tick).toBeUndefined();
  });
});

describe("thermostat", () => {
  const modes = ["off", "heat", "cool", "auto", "dry", "fan_only"];
  it("watches the schedule and the forecast", async () => {
    const el = await make("vi-thermostat-card", { entity: "climate.a", schedule: "switch.schedule_a", graph: { forecast: "sensor.f" } }, mkHass([st("climate.a", "heat", { hvac_modes: modes })]));
    expect(el.watchedEntities()).toEqual(expect.arrayContaining(["switch.schedule_a", "sensor.f"]));
  });
  it("keeps mode buttons when the browser has no popover", async () => {
    const el = await make("vi-thermostat-card", { entity: "climate.a", modes: { display: "menu" } }, mkHass([st("climate.a", "heat", { hvac_modes: modes, temperature: 21, current_temperature: 20 })]));
    expect(el.extraPart("modes").strings.join("")).not.toContain("lt-menu");
  });
});

it("a fan with presets only does not say 0 %", async () => {
  const el = await make("vi-ventilation-card", { entity: "fan.a" }, mkHass([st("fan.a", "on", { percentage: null, preset_modes: ["low", "high"], preset_mode: "low" })]));
  expect(el.stateText("on")).not.toContain("0");
});
