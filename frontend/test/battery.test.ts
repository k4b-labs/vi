// @vitest-environment happy-dom
// Karta Baterie („Vi final“ fáze 2.4): hledání, názvy, úrovně, řazení, výjimky, jen slabé, chyby.
import { describe, expect, it } from "vitest";
import { ViBatteryCard, batteryIcon, batteryLevel, batteryName, batteryRows, findBatteries } from "../src/cards/vi-battery-card";
import type { HassEntity, HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-battery-card")) customElements.define("vi-battery-card", ViBatteryCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const bat = (id: string, name: string, v: string, extra: Record<string, unknown> = { unit_of_measurement: "%" }) => {
  states[id] = { entity_id: id, state: v, attributes: { friendly_name: name, device_class: "battery", ...extra } };
};
bat("sensor.a_battery", "Pohyb kuchyň Baterie", "8");
bat("sensor.b_battery", "Zámek Battery", "55");
bat("sensor.telefon_battery", "Telefon", "30");
bat("binary_sensor.c_battery_low", "Voda", "on", {});
states["sensor.teplota"] = { entity_id: "sensor.teplota", state: "21", attributes: { device_class: "temperature", unit_of_measurement: "°C" } };
const hass = { language: "cs", states, entities: {}, devices: {}, callService: async () => undefined } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>, h: unknown = hass) {
  const card = document.createElement("vi-battery-card") as ViBatteryCard;
  card.setConfig({ type: "custom:vi-battery-card", ...config } as never);
  card.hass = h as HomeAssistant;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Baterie", () => {
  it("najde baterie (zapamatované) a zkrátí názvy", () => {
    const f = findBatteries(hass);
    expect(f).toHaveLength(4);
    expect(findBatteries(hass)).toBe(f);
    expect(batteryName(hass, "sensor.a_battery")).toBe("Pohyb kuchyň");
    expect(batteryName(hass, "sensor.b_battery")).toBe("Zámek");
  });
  it("úrovně, ikony, řazení, výjimky, jen slabé", () => {
    expect(batteryLevel(states["binary_sensor.c_battery_low"] as unknown as HassEntity, 20)).toEqual({ level: 0, low: true });
    expect(batteryIcon(8)).toBe("mdi:battery-10");
    expect(batteryIcon(100)).toBe("mdi:battery");
    expect(batteryIcon(undefined)).toBe("mdi:battery-unknown");
    expect(batteryRows(hass, {} as never).map((r) => r.entity)).toEqual(["binary_sensor.c_battery_low", "sensor.a_battery", "sensor.telefon_battery", "sensor.b_battery"]);
    expect(batteryRows(hass, { exclude: ["telefon"] } as never)).toHaveLength(3);
    expect(batteryRows(hass, { only_low: true } as never)).toHaveLength(2);
    expect(batteryRows(hass, { auto_find: false, entities: [{ entity: "sensor.b_battery", name: "Vchod" }] } as never)[0].name).toBe("Vchod");
  });
  it("záhlaví s počtem a nikdy nevyhodí výjimku", async () => {
    const card = await mount({});
    expect(card.shadowRoot?.textContent).toContain("2 slabé z 4");
    for (const cfg of [{ only_low: true }, { layout: "compact" }, { layout: "chips" }, { layout: "minimal" }, { sort: "name", max_rows: 2 }]) await mount(cfg);
    const empty = await mount({}, { ...hass, states: {} });
    expect(empty.shadowRoot?.textContent).toContain("Žádné baterie");
  });
});
