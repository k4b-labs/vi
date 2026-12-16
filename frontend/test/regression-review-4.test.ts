// @vitest-environment happy-dom
// Regression tests for the bugs found in the 1.1.0 code review, part 4 (robot, sensor, room, printer, settings, appliance, battery, calendar).
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViApplianceCard } from "../src/cards/vi-appliance-card";
import { ViBatteryCard } from "../src/cards/vi-battery-card";
import { wasteDays } from "../src/cards/vi-calendar-card";
import { ViPrinterCard } from "../src/cards/vi-printer-card";
import { ViRobotCard } from "../src/cards/vi-robot-card";
import { ViRoomCard } from "../src/cards/vi-room-card";
import { ViSettingsCard } from "../src/cards/vi-settings-card";

const defs: Record<string, CustomElementConstructor> = { "vi-appliance-card": ViApplianceCard, "vi-battery-card": ViBatteryCard, "vi-printer-card": ViPrinterCard, "vi-robot-card": ViRobotCard, "vi-room-card": ViRoomCard, "vi-settings-card": ViSettingsCard, "vi-icon": class extends HTMLElement {} };
for (const [n, c] of Object.entries(defs)) customElements.get(n) ?? customElements.define(n, c);
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[]) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined), callWS: vi.fn(async () => ({})) }) as any;
const make = (tag: string, cfg: Record<string, unknown>, hass: any) => {
  const el = document.createElement(tag) as any;
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  return el;
};

describe("robot", () => {
  it("a program with unknown rooms does not clean the whole house", async () => {
    const hass = mkHass([st("vacuum.r", "docked")]);
    const el = make("vi-robot-card", { entity: "vacuum.r", rooms: [{ name: "Hall", segment: 1 }] }, hass);
    await el.runProgram({ name: "P", rooms: ["Kitchen"] });
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("spot cleaning asks like start", async () => {
    const hass = mkHass([st("vacuum.r", "docked")]);
    const el = make("vi-robot-card", { entity: "vacuum.r", confirm: { turn_on: true } }, hass);
    void el.run("spot");
    await Promise.resolve();
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

it("a thermostat without a temperature is not 0 degrees", () => {
  const el = make("vi-room-card", {}, mkHass([st("climate.a", "off", { current_temperature: null })]));
  expect(el.fmtNum("climate.a")).toBeUndefined();
});

it("an unavailable printer does not print", () => {
  const el = make("vi-printer-card", { entity: "sensor.s", status_entity: "sensor.s", progress_entity: "sensor.p" }, mkHass([st("sensor.s", "unavailable"), st("sensor.p", "40")]));
  expect(el.phase()).toBe("off");
});

it("the button row asks when the editor shows confirmation on", async () => {
  const hass = mkHass([st("switch.a", "off")]);
  const el = make("vi-settings-card", { sections: [{ rows: [{ type: "button", entity: "switch.a" }] }] }, hass);
  document.body.appendChild(el);
  await el.updateComplete;
  el.shadowRoot.querySelector(".sbig").click();
  await el.updateComplete;
  expect(hass.callService).not.toHaveBeenCalled();
});

describe("appliance", () => {
  it("an unknown status is not running", () => {
    const el = make("vi-appliance-card", { entity: "switch.w", status_entity: "sensor.s" }, mkHass([st("switch.w", "off"), st("sensor.s", "unknown")]));
    expect(el.phase()).not.toBe("running");
  });
  it("a select can be the main entity", () => {
    const el = make("vi-appliance-card", { entity: "select.w" }, mkHass([st("select.w", "washing")]));
    expect(el.phase()).toBe("washing");
  });
});

it("low batteries past max_rows still count", () => {
  const hass = mkHass([st("sensor.a", "90", { friendly_name: "A", device_class: "battery" }), st("sensor.b", "5", { friendly_name: "B", device_class: "battery" })]);
  const el = make("vi-battery-card", { entities: ["sensor.a", "sensor.b"], sort: "name", max_rows: 1 }, hass);
  el.list = [];
  expect(el.mainStatus()).toBe("on");
});

it("a date after a word ending in „in“ is a date", () => {
  const now = new Date(2026, 11, 18);
  expect(wasteDays("bin 2026-12-20", {}, now)).toBe(2);
  expect(wasteDays("Termin 20.12.2026", {}, now)).toBe(2);
  expect(wasteDays("in 3 days", {}, now)).toBe(3);
});
