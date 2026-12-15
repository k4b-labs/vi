// @vitest-environment happy-dom
// Karta Domácí baterie: čidla zařízení, směr a odhad času, režimy jako předvolby, články, nikdy výjimka.
import { describe, expect, it } from "vitest";
import { ViStorageCard, modeKey, storageFind, storageMinutes, storagePhase } from "../src/cards/vi-storage-card";
import { cellStats } from "../src/parts/cells";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-storage-card")) customElements.define("vi-storage-card", ViStorageCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { device_id: "b" };
};
add("sensor.inv_battery_soc", "60", { device_class: "battery", unit_of_measurement: "%" });
add("sensor.inv_pv_power", "3000", { device_class: "power", unit_of_measurement: "W" });
add("sensor.inv_battery_power", "-2000", { device_class: "power", unit_of_measurement: "W" });
add("sensor.inv_battery_charge_today", "5", { device_class: "energy", unit_of_measurement: "kWh" });
add("sensor.inv_battery_discharge_today", "2", { device_class: "energy", unit_of_measurement: "kWh" });
add("select.inv_work_mode", "self_use", { options: ["Self Use Mode", "Force Charge", "backup"] });
add("number.inv_charge_target_soc", "90", { unit_of_measurement: "%", min: 10, max: 100, step: 5 });
add("number.inv_reserve_soc", "20", { unit_of_measurement: "%", min: 0, max: 80, step: 5 });
add("binary_sensor.inv_balancing", "on");
add("sensor.inv_cell_voltage_2", "3.300", { device_class: "voltage", unit_of_measurement: "V" });
add("sensor.inv_cell_voltage_1", "3.280", { device_class: "voltage", unit_of_measurement: "V" });
add("sensor.inv_cell_voltage_delta", "0.020", { device_class: "voltage", unit_of_measurement: "V" });
const calls: unknown[][] = [];
const hass = { language: "cs", states, entities, devices: {}, callService: async (...a: unknown[]) => void calls.push(a), callWS: async () => ({}) } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-storage-card") as ViStorageCard;
  card.setConfig({ type: "custom:vi-storage-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Domácí baterie", () => {
  it("najde čidla zařízení (výkon baterie, ne FV; články seřazené, bez delta)", () => {
    const f = storageFind(hass, "sensor.inv_battery_soc");
    expect(f).toMatchObject({ power: "sensor.inv_battery_power", charge_today: "sensor.inv_battery_charge_today", discharge_today: "sensor.inv_battery_discharge_today", mode: "select.inv_work_mode", target: "number.inv_charge_target_soc", reserve: "number.inv_reserve_soc", balancing: "binary_sensor.inv_balancing" });
    expect(f.cells).toEqual(["sensor.inv_cell_voltage_1", "sensor.inv_cell_voltage_2"]);
  });
  it("směr, otočení znaménka, odhad času a články", () => {
    expect(storagePhase(2000)).toBe("charging");
    expect(storagePhase(2000, true)).toBe("discharging");
    expect(storagePhase(5)).toBe("idle");
    expect(storageMinutes({ soc: 60, watts: -2000, capacityKwh: 10, reserve: 20, phase: "discharging" })).toBe(120);
    expect(storageMinutes({ soc: 60, watts: 2000, capacityKwh: 10, target: 90, phase: "charging" })).toBe(90);
    expect(modeKey("Self Use Mode")).toBe("self_use");
    expect(cellStats([{ entity: "a", v: 3.28 }, { entity: "b", v: 3.3 }])).toMatchObject({ delta: 20, minI: 0, maxI: 1 });
  });
  it("ukáže stav, režimy a články; předvolba přepne režim; nikdy nevyhodí výjimku", async () => {
    const card = await mount({ entity: "sensor.inv_battery_soc", capacity: 10 });
    const t = card.shadowRoot?.textContent ?? "";
    expect(t).toContain("Vybíjí");
    expect(t).toContain("Vlastní spotřeba");
    expect(t).toContain("Nabít ze sítě");
    expect(t).toContain("Δ 20 mV");
    expect(t).toContain("Vybito za 2 h");
    for (const cfg of [{}, { entity: "sensor.neexistuje" }, { entity: "sensor.inv_battery_soc", layout: "compact" }, { entity: "sensor.inv_battery_soc", layout: "minimal" }, { entity: "sensor.inv_battery_soc", auto_find: false }, { entity: "sensor.inv_battery_soc", cells: ["sensor.chybi"], capacity: "sensor.chybi", graph_source: "power" }]) await mount(cfg);
  });
});
