import { describe, expect, it } from "vitest";
import { confirmHours, deviceKind, inQuietHours, modeEntity, poolDevices, poolSensors, sensorSpec } from "../src/cards/vi-pool-card";
import { inHours } from "../src/parts/confirm";
import { chipActive, chipText } from "../src/parts/status-chips";
import { RANGE_KINDS, guessKind, rangeLevel } from "../src/parts/range-bar";

describe("karta Bazén", () => {
  it("noční klid i přes půlnoc", () => {
    const q = { from: "20:00", to: "07:00" };
    expect(inQuietHours(q, new Date(2026, 11, 3, 21, 0))).toBe(true);
    expect(inQuietHours(q, new Date(2026, 11, 3, 6, 59))).toBe(true);
    expect(inQuietHours(q, new Date(2026, 11, 3, 7, 0))).toBe(false);
    expect(inQuietHours(q, new Date(2026, 11, 3, 12, 0))).toBe(false);
    expect(inQuietHours({ from: "10:00", to: "12:00" }, new Date(2026, 11, 3, 11, 0))).toBe(true);
    expect(inQuietHours(undefined, new Date())).toBe(false);
    expect(inQuietHours({ from: "x" }, new Date())).toBe(false);
  });

  it("pásma stupnice: ideál, varování, mimo", () => {
    expect(rangeLevel(7.2, RANGE_KINDS.ph)).toBe("ok");
    expect(rangeLevel(7.6, RANGE_KINDS.ph)).toBe("warn");
    expect(rangeLevel(8.1, RANGE_KINDS.ph)).toBe("crit");
    expect(rangeLevel(585, RANGE_KINDS.orp)).toBe("crit");
    expect(rangeLevel(2, { ideal: [1, 3] })).toBe("ok");
    expect(rangeLevel(3.4, { ideal: [1, 3] })).toBe("warn");
  });

  it("druh veličiny a zařízení podle entity", () => {
    expect(guessKind("sensor.bazen_ph", { device_class: "ph" })).toBe("ph");
    expect(guessKind("sensor.x", { unit_of_measurement: "mV" })).toBe("orp");
    expect(guessKind("sensor.bazen_chlor", {})).toBe("chlorine");
    expect(guessKind("sensor.neco", {})).toBeUndefined();
    expect(deviceKind({ entity: "switch.shelly_bazen_filtrace" })).toBe("pump");
    expect(deviceKind({ entity: "switch.shelly_bazen_vyhrivani_1_spirala" })).toBe("heater");
    expect(deviceKind({ entity: "input_boolean.bazen_stagnace_vody" })).toBe("mode");
    expect(deviceKind({ entity: "light.bazen" })).toBe("light");
    expect(deviceKind({ entity: "switch.x", kind: "heater" })).toBe("heater");
  });

  it("rozsah měření: vlastní meze přepíšou druh, bez druhu a ideálu žádná stupnice", () => {
    expect(sensorSpec({ entity: "sensor.bazen_ph" }, { device_class: "ph" })?.ideal).toEqual([7, 7.4]);
    expect(sensorSpec({ entity: "sensor.bazen_ph", ideal: [7.2, 7.6], max: 9 }, { device_class: "ph" })).toMatchObject({ ideal: [7.2, 7.6], min: 6.4, max: 9 });
    expect(sensorSpec({ entity: "sensor.neco" }, {})).toBeUndefined();
    expect(sensorSpec({ entity: "sensor.neco", ideal: [10, 20] }, {})).toMatchObject({ min: 0, max: 30 });
  });

  it("seznamy bez prázdných a bez opakování, i zápis jen entitou", () => {
    const c = { devices: ["switch.a", { entity: "switch.a" }, { entity: "" }, { entity: "switch.b", manual: "input_boolean.b" }] as never, sensors: ["sensor.ph", "sensor.ph", null] as never };
    expect(poolDevices(c).map((d) => d.entity)).toEqual(["switch.a", "switch.b"]);
    expect(poolSensors(c).map((s) => s.entity)).toEqual(["sensor.ph"]);
    expect(poolDevices(undefined)).toEqual([]);
  });
});

describe("návrh 36: obecné bloky", () => {
  it("druhá entita stavu: mode_entity, dřívější manual", () => {
    expect(modeEntity({ entity: "switch.a", mode_entity: "input_boolean.m" })).toBe("input_boolean.m");
    expect(modeEntity({ entity: "switch.a", manual: "input_boolean.x" })).toBe("input_boolean.x");
    expect(modeEntity({ entity: "switch.a" })).toBeUndefined();
  });
  it("potvrzení v čase: confirm_hours, dřívější quiet_hours se štítkem", () => {
    expect(confirmHours({ confirm_hours: { from: "22:00", to: "07:00" } })).toEqual({ from: "22:00", to: "07:00" });
    expect(confirmHours({ quiet_hours: { from: "20:00", to: "07:00" } })).toMatchObject({ chip: true, legacy: true });
    expect(confirmHours({})).toBeUndefined();
    expect(inHours({ from: "22:00", to: "07:00" }, new Date(2026, 11, 3, 23, 0))).toBe(true);
  });
  it("štítek for_hours: aktivní až po N hodinách", () => {
    const old = new Date(Date.now() - 5 * 3600e3).toISOString();
    const now = new Date().toISOString();
    const hass = (lc: string) => ({ states: { "switch.p": { entity_id: "switch.p", state: "on", attributes: {}, last_changed: lc } } }) as never;
    expect(chipActive(hass(old), { entity: "switch.p", for_hours: 4 })).toBe(true);
    expect(chipActive(hass(now), { entity: "switch.p", for_hours: 4 })).toBe(false);
    expect(chipActive(hass(now), { entity: "switch.p" })).toBe(true);
    expect(chipText(hass(old), (k) => k, { entity: "switch.p", name: "Běží {hours} h", for_hours: 4 }, true)).toBe("Běží 5 h");
  });
});
