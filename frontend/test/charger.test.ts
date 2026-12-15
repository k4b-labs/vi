// @vitest-environment happy-dom
// Karta Nabíječka („Vi final“ fáze 2.6): čidla zařízení, stavy různých značek, vypínač, chyby.
import { describe, expect, it } from "vitest";
import { ViChargerCard, chargerFind, chargerPhase } from "../src/cards/vi-charger-card";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-charger-card")) customElements.define("vi-charger-card", ViChargerCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { device_id: "w" };
};
add("switch.wb_charging", "on");
add("sensor.wb_status", "charging");
add("sensor.wb_power", "7.4", { device_class: "power", unit_of_measurement: "kW" });
add("sensor.wb_total_energy", "1200", { device_class: "energy", unit_of_measurement: "kWh" });
add("sensor.wb_session_energy", "12.6", { device_class: "energy", unit_of_measurement: "kWh" });
add("number.wb_max_current", "16", { min: 6, max: 32, step: 1, unit_of_measurement: "A" });
add("select.wb_charge_mode", "solar", { options: ["fast", "solar"] });
const calls: unknown[][] = [];
const hass = { language: "cs", states, entities, devices: {}, callService: async (...a: unknown[]) => void calls.push(a) } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-charger-card") as ViChargerCard;
  card.setConfig({ type: "custom:vi-charger-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Nabíječka", () => {
  it("najde čidla zařízení (energie relace před celkovou)", () => {
    expect(chargerFind(hass, "switch.wb_charging")).toMatchObject({ status: "sensor.wb_status", power: "sensor.wb_power", energy: "sensor.wb_session_energy", current: "number.wb_max_current", mode: "select.wb_charge_mode" });
  });
  it("stavy různých značek", () => {
    expect(chargerPhase("Charging")).toBe("charging");
    expect(chargerPhase("not_charging")).toBe("connected");
    expect(chargerPhase("Ready")).toBe("connected");
    expect(chargerPhase("Disconnected")).toBe("disconnected");
    expect(chargerPhase("available")).toBe("disconnected");
    expect(chargerPhase("Error")).toBe("error");
    expect(chargerPhase(undefined, 3000)).toBe("charging");
  });
  it("ukáže stav a hodnoty, vypínač zastaví nabíjení, nikdy nevyhodí výjimku", async () => {
    const card = await mount({ entity: "switch.wb_charging" });
    const t = card.shadowRoot?.textContent ?? "";
    expect(t).toContain("Nabíjí");
    expect(t).toContain("Solární");
    expect(t).toContain("12,6");
    await (card as unknown as { togglePower(): Promise<void> }).togglePower();
    expect(calls.at(-1)?.slice(0, 2)).toEqual(["switch", "turn_off"]);
    for (const cfg of [{}, { entity: "switch.neexistuje" }, { entity: "sensor.wb_status", layout: "compact" }, { entity: "switch.wb_charging", layout: "minimal" }, { entity: "switch.wb_charging", auto_find: false }, { entity: "switch.wb_charging", car_battery_entity: "sensor.chybi" }]) await mount(cfg);
  });
});
