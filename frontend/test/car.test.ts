// @vitest-environment happy-dom
// Karta Auto (8. 12. 2026): entity nalezené u zařízení, přepsání ruční volbou, dveře a pneumatiky, nabíjení,
// servis, služby tlačítek, podoby, nedostupná a chybějící entita.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViCarCard, carActions, carCharging, carEntities, carFind, carOpenings, carService, carTires, toBar } from "../src/cards/vi-car-card";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-car-card")) customElements.define("vi-car-card", ViCarCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { device_id: "car" };
};
add("lock.auto", "locked", { friendly_name: "Auto" });
add("lock.auto_charge_port", "locked");
add("sensor.auto_12v_battery", "90", { unit_of_measurement: "%", device_class: "battery" });
add("sensor.auto_battery_level", "64", { unit_of_measurement: "%", device_class: "battery" });
add("sensor.auto_fuel_level", "55", { unit_of_measurement: "%" });
add("sensor.auto_electric_range", "54", { unit_of_measurement: "km" });
add("sensor.auto_fuel_range", "610", { unit_of_measurement: "km" });
add("sensor.auto_odometer", "48213", { unit_of_measurement: "km" });
add("binary_sensor.auto_charging", "off", { device_class: "battery_charging" });
add("number.auto_charge_limit", "80", { min: 50, max: 100 });
add("climate.auto", "off");
add("device_tracker.auto", "home");
add("button.auto_horn", "unknown");
add("binary_sensor.auto_door_front", "on", { device_class: "door", friendly_name: "Auto Přední dveře" });
add("binary_sensor.auto_trunk", "off", { friendly_name: "Auto Kufr" });
add("binary_sensor.auto_charge_flap", "on", { device_class: "opening" });
add("sensor.auto_tire_front_left", "170", { unit_of_measurement: "kPa" });
add("sensor.auto_tire_front_right", "36", { unit_of_measurement: "psi" });

const makeHass = (callService = vi.fn(async () => undefined)) => ({ language: "cs", states, entities, devices: { car: { name: "Auto" } }, callService }) as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>, hass = makeHass()) {
  const card = document.createElement("vi-car-card") as ViCarCard;
  card.setConfig({ type: "custom:vi-car-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}
const text = (c: ViCarCard) => c.shadowRoot!.textContent!.replace(/\s+/g, " ");

afterEach(() => (document.body.innerHTML = ""));

describe("karta Auto", () => {
  it("najde entity u zařízení a nesplete 12V baterii ani zámek nabíjecího portu", () => {
    const f = carFind(makeHass(), "device_tracker.auto");
    expect(f.lock).toBe("lock.auto");
    expect(f.level).toBe("sensor.auto_battery_level");
    expect(f.range).toBe("sensor.auto_electric_range");
    expect(f.fuel_range).toBe("sensor.auto_fuel_range");
    expect(f.odometer).toBe("sensor.auto_odometer");
    expect(f.limit).toBe("number.auto_charge_limit");
    expect(f.horn).toBe("button.auto_horn");
    expect(carEntities(makeHass(), { type: "x", entity: "lock.auto", level_entity: "sensor.jiny" }).level).toBe("sensor.jiny");
  });

  it("dveře bez víčka nabíjení, tlaky v barech", () => {
    const hass = makeHass();
    expect(carOpenings(hass, { type: "x", entity: "lock.auto" })).toEqual(["binary_sensor.auto_door_front", "binary_sensor.auto_trunk"]);
    expect(carTires(hass, { type: "x", entity: "lock.auto" })).toHaveLength(2);
    expect(toBar(states["sensor.auto_tire_front_left"])).toBeCloseTo(1.7);
    expect(toBar(states["sensor.auto_tire_front_right"])).toBeCloseTo(2.48, 1);
  });

  it("nabíjení, servis a přepínače", () => {
    expect(carCharging({ entity_id: "a", state: "charging", attributes: {} })).toBe(true);
    expect(carCharging({ entity_id: "a", state: "not_charging", attributes: {} })).toBe(false);
    expect(carCharging({ entity_id: "a", state: "disconnected", attributes: {} })).toBe(false);
    expect(carService({ entity_id: "s", state: "12", attributes: { unit_of_measurement: "d" } })).toEqual({ days: 12 });
    expect(carService({ entity_id: "s", state: "900", attributes: { unit_of_measurement: "km" } })).toEqual({ km: 900 });
    expect(carService({ entity_id: "s", state: "2026-12-18", attributes: {} }, Date.parse("2026-12-08"))).toEqual({ days: 10 });
    expect(carActions({}, { climate: "climate.auto" })).toEqual(["climate"]);
    expect(carActions({ commands: ["horn", "charge"] }, { horn: "button.auto_horn" })).toEqual(["horn"]);
  });

  it("ukáže dojezd, baterii, otevřené dveře a podhuštěnou pneumatiku", async () => {
    const card = await mount({ entity: "lock.auto" });
    const t = text(card);
    expect(t).toContain("54 km");
    expect(t).toContain("610 km");
    expect(t).toContain("64 %");
    // Výchozí: otevřené a podhuštěné ukáže pohled shora místo seznamů, název dveří je ve štítku.
    expect(card.shadowRoot!.querySelector("svg.car-top")).toBeTruthy();
    expect(card.shadowRoot!.querySelector(".car-openings")).toBeNull();
    expect(t).toContain("Přední dveře");
    expect(card.shadowRoot!.querySelector(".car-pic")).toBeNull();
  });

  it("bez otevřených dveří ukáže auto od Vi", async () => {
    const card = await mount({ entity: "lock.auto", openings: [], tires: [] });
    expect(card.shadowRoot!.querySelector(".car-pic img")!.getAttribute("src")).toContain("auto/auto-3d.webp");
    expect(card.shadowRoot!.querySelector("svg.car-top")).toBeNull();
  });

  it("bez pohledu shora zůstanou seznamy", async () => {
    const card = await mount({ entity: "lock.auto", top_view: "off" });
    expect(text(card)).not.toContain("Kufr");
    expect(card.shadowRoot!.querySelector(".car-tires")!.textContent).toContain("170");
  });

  it("klimatizace volá službu climate", async () => {
    const call = vi.fn(async () => undefined);
    const card = await mount({ entity: "lock.auto" }, makeHass(call));
    await card.runCarAction("climate");
    expect(call).toHaveBeenCalledWith("climate", "turn_on", { entity_id: "climate.auto" });
  });

  it("malé podoby a chybějící entita nespadnou", async () => {
    for (const layout of ["compact", "minimal"]) expect(text(await mount({ entity: "lock.auto", layout }))).toContain("54 km");
    expect((await mount({ entity: "lock.neni" })).shadowRoot).toBeTruthy();
    expect((await mount({})).shadowRoot).toBeTruthy();
  });
});
