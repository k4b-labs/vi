// @vitest-environment happy-dom
// Karta Zavlažování: zóny a ovládání zařízení, zbývající čas, stav, Zastavit vše, nikdy výjimka.
import { describe, expect, it } from "vitest";
import { ViIrrigationCard, irrigationFind, remainingMinutes, zoneRunning } from "../src/cards/vi-irrigation-card";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-irrigation-card")) customElements.define("vi-irrigation-card", ViIrrigationCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, ago = 0) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date(Date.now() - ago * 60000).toISOString() };
  entities[id] = { device_id: "c" };
};
add("switch.os_controller_enabled", "on");
add("valve.os_zone_1", "open", { friendly_name: "Trávník" }, 5);
add("switch.os_station_2", "off", { friendly_name: "Záhon" });
add("number.os_run_duration", "15", { unit_of_measurement: "min", min: 1, max: 60, step: 1 });
add("switch.os_rain_delay", "off");
const calls: unknown[][] = [];
const hass = { language: "cs", states, entities, devices: {}, callService: async (...a: unknown[]) => void calls.push(a), callWS: async () => ({}) } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-irrigation-card") as ViIrrigationCard;
  card.setConfig({ type: "custom:vi-irrigation-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Zavlažování", () => {
  it("najde zóny, délku, pauzu a hlavní spínač", () => {
    expect(irrigationFind(hass, "switch.os_controller_enabled")).toMatchObject({ zones: ["valve.os_zone_1", "switch.os_station_2"], duration: "number.os_run_duration", rain_delay: "switch.os_rain_delay", master: "switch.os_controller_enabled" });
    expect(zoneRunning("open")).toBe(true);
    expect(remainingMinutes("90", "s")).toBe(2);
    expect(remainingMinutes(new Date(Date.now() + 5 * 60000).toISOString(), undefined, "timestamp")).toBe(5);
  });
  it("stav běžící zóny, Zastavit vše; nikdy výjimka", async () => {
    const card = await mount({ entity: "switch.os_controller_enabled" });
    const t = card.shadowRoot?.textContent ?? "";
    expect(t).toContain("Trávník běží");
    expect(t).toContain("zbývá 10 min");
    expect(t).toContain("Záhon");
    (card.shadowRoot?.querySelector(".ir-stop") as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(calls.at(-1)?.slice(0, 2)).toEqual(["valve", "close_valve"]);
    for (const cfg of [{}, { entity: "valve.chybi" }, { entity: "switch.os_controller_enabled", layout: "compact" }, { entity: "switch.os_controller_enabled", layout: "minimal" }, { zones: ["valve.chybi", { entity: "switch.os_station_2", moisture_entity: "sensor.chybi" }], auto_find: false, weather_entity: "weather.chybi" }]) await mount(cfg);
  });
});
