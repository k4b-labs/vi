// @vitest-environment happy-dom
// Karta Ventilátor („Vi final“ fáze 2.1): čidla u zařízení, rychlost točení, kmitání a směr, režimy zvlhčovače,
// stav, nedostupná a chybějící entita.
import { describe, expect, it } from "vitest";
import { ViFanCard, fanFind, fanHasSpeed, spinSeconds } from "../src/cards/vi-fan-card";
import { isItemActive, serviceFor, type ResolvedItem } from "../src/core/entity-actions";
import type { HassEntity, HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-fan-card")) customElements.define("vi-fan-card", ViFanCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, dev = "p") => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { device_id: dev };
};
add("fan.p", "on", { percentage: 60, percentage_step: 20, preset_modes: ["auto", "sleep"], preset_mode: "auto", oscillating: true, direction: "forward" });
add("sensor.p_pm25", "8", { device_class: "pm25", unit_of_measurement: "µg/m³" });
add("sensor.p_humidity", "45", { device_class: "humidity", unit_of_measurement: "%" });
add("sensor.p_filter_life", "40", { unit_of_measurement: "%" });
add("binary_sensor.p_water_tank_empty", "on");
add("humidifier.h", "on", { humidity: 50, current_humidity: 38, available_modes: ["normal", "eco"], mode: "eco", action: "humidifying", min_humidity: 30, max_humidity: 80 }, "h");
add("fan.onoff", "on", {}, "o");
const hass = { language: "cs", states, entities, devices: {}, callService: async () => undefined } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-fan-card") as ViFanCard;
  card.setConfig({ type: "custom:vi-fan-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Ventilátor", () => {
  it("najde čidla u zařízení", () => {
    expect(fanFind(hass, "fan.p")).toMatchObject({ pm25: "sensor.p_pm25", humidity: "sensor.p_humidity", filter: "sensor.p_filter_life", water: "binary_sensor.p_water_tank_empty" });
  });
  it("rychlost točení a podpora rychlosti", () => {
    expect(spinSeconds(100)).toBeLessThan(spinSeconds(10));
    expect(fanHasSpeed({ percentage: 0 })).toBe(true);
    expect(fanHasSpeed({})).toBe(false);
  });
  it("kmitání, směr a režim zvlhčovače ve sdílených akcích", () => {
    const st = states["fan.p"] as unknown as HassEntity;
    expect(serviceFor({ entity: "fan.p", action: "oscillate", option: "off" } as ResolvedItem)).toEqual(["fan", "oscillate", { entity_id: "fan.p", oscillating: false }]);
    expect(serviceFor({ entity: "fan.p", action: "direction", option: "reverse" } as ResolvedItem)).toEqual(["fan", "set_direction", { entity_id: "fan.p", direction: "reverse" }]);
    expect(isItemActive({ entity: "fan.p", action: "oscillate" } as ResolvedItem, st)).toBe(true);
    expect(isItemActive({ entity: "fan.p", action: "direction" } as ResolvedItem, st)).toBe(false);
    expect(serviceFor({ entity: "humidifier.h", action: "select_option", option: "eco" } as ResolvedItem)).toEqual(["humidifier", "set_mode", { entity_id: "humidifier.h", mode: "eco" }]);
    expect(isItemActive({ entity: "humidifier.h", action: "select_option", option: "eco" } as ResolvedItem, states["humidifier.h"] as unknown as HassEntity)).toBe(true);
  });
  it("ukáže stav, kmitání, štítek vody a nikdy nevyhodí výjimku", async () => {
    const card = await mount({ entity: "fan.p" });
    const text = card.shadowRoot?.textContent ?? "";
    expect(text).toContain("60");
    expect(text).toContain("Kmitání");
    expect(text).toContain("Doplnit vodu");
    expect(card.style.getPropertyValue("--_spin")).toMatch(/s$/);
    const hum = await mount({ entity: "humidifier.h" });
    const ht = hum.shadowRoot?.textContent ?? "";
    expect(ht).toContain("Zvlhčuje");
    expect(ht).toContain("38");
    for (const cfg of [{}, { entity: "fan.neexistuje" }, { entity: "fan.onoff" }, { entity: "fan.p", layout: "compact" }, { entity: "fan.p", layout: "minimal" }, { entity: "humidifier.h", layout: "compact" }, { entity: "humidifier.h", layout: "minimal" }, { entity: "fan.p", auto_find: false }]) await mount(cfg);
  });
});
