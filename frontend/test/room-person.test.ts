// @vitest-environment happy-dom
// Karty Místnost a Osoba: entity oblasti, štítky, přepínače, stavy osob, baterie telefonu, nikdy výjimka.
import { describe, expect, it } from "vitest";
import { ViRoomCard, areaEntities, areaId, roomFind } from "../src/cards/vi-room-card";
import { ViPersonCard, initials } from "../src/cards/vi-person-card";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-room-card")) customElements.define("vi-room-card", ViRoomCard);
if (!customElements.get("vi-person-card")) customElements.define("vi-person-card", ViPersonCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { area_id?: string; device_id?: string; entity_category?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, reg: { area_id?: string; device_id?: string; entity_category?: string } = {}) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() };
  entities[id] = reg;
};
add("sensor.t", "21.5", { device_class: "temperature", unit_of_measurement: "°C" }, { area_id: "kuchyn" });
add("sensor.h", "50", { device_class: "humidity", unit_of_measurement: "%" }, { device_id: "d1" });
add("light.l", "on", {}, { area_id: "kuchyn" });
add("binary_sensor.okno", "on", { device_class: "window" }, { area_id: "kuchyn" });
add("sensor.diag", "1", {}, { area_id: "kuchyn", entity_category: "diagnostic" });
add("person.a", "home", { friendly_name: "Anna Bílá", source: "device_tracker.a" });
add("device_tracker.a", "home", {}, { device_id: "p" });
add("sensor.a_bat", "12", { device_class: "battery", unit_of_measurement: "%" }, { device_id: "p" });
add("person.b", "not_home", { friendly_name: "Bob" });
const calls: unknown[][] = [];
const hass = { language: "cs", states, entities, devices: { d1: { area_id: "kuchyn" } }, areas: { kuchyn: { name: "Kuchyň" } }, callService: async (...a: unknown[]) => void calls.push(a), callWS: async () => ({}) } as unknown as HomeAssistant;

async function mount(tag: string, config: Record<string, unknown>) {
  const card = document.createElement(tag) as ViRoomCard;
  card.setConfig({ type: `custom:${tag}`, ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Místnost", () => {
  it("entity oblasti (i přes zařízení, bez diagnostických) a jejich druhy", () => {
    expect(areaId(hass, "Kuchyň")).toBe("kuchyn");
    const ids = areaEntities(hass, "kuchyn");
    expect(ids).toEqual(["binary_sensor.okno", "light.l", "sensor.h", "sensor.t"]);
    expect(roomFind(hass, ids)).toMatchObject({ temperature: "sensor.t", humidity: "sensor.h", lights: ["light.l"], windows: ["binary_sensor.okno"] });
  });
  it("stav, štítek okna a přepínač světla; nikdy výjimka", async () => {
    const card = await mount("vi-room-card", { area: "kuchyn" });
    const t = card.shadowRoot?.textContent ?? "";
    expect(t).toContain("Kuchyň");
    expect(t).toContain("21,5 °C");
    expect(t).toContain("Otevřené okno");
    for (const cfg of [{}, { area: "nic" }, { area: "kuchyn", layout: "compact" }, { area: "kuchyn", layout: "minimal", controls: ["light.chybi"] }]) await mount("vi-room-card", cfg);
  });
});

describe("Osoba", () => {
  it("iniciály, stavy a baterie telefonu", async () => {
    expect(initials("Anna Bílá")).toBe("AB");
    expect(initials("Bob")).toBe("B");
    const card = await mount("vi-person-card", { entities: ["person.a", "person.b"] });
    const t = card.shadowRoot?.textContent ?? "";
    expect(t).toContain("1 z 2 doma");
    expect(t).toContain("Doma");
    expect(t).toContain("Pryč");
    expect(t).toContain("12 %");
    for (const cfg of [{}, { entities: ["person.chybi"] }, { entities: ["person.a"], layout: "compact" }, { entities: ["person.a"], layout: "minimal", show_battery: false }]) await mount("vi-person-card", cfg);
  });
});
