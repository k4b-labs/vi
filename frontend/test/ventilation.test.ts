// @vitest-environment happy-dom
// Karta Rekuperace (9. 12. 2026): entity nalezené u zařízení, účinnost, stav, předvolby, filtr, bypass,
// nedostupná a chybějící entita.
import { describe, expect, it } from "vitest";
import { ViVentilationCard, tempRole, ventEfficiency, ventFind } from "../src/cards/vi-ventilation-card";
import type { HomeAssistant } from "../src/core/types";

if (!customElements.get("vi-ventilation-card")) customElements.define("vi-ventilation-card", ViVentilationCard);

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const entities: Record<string, { device_id: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => {
  states[id] = { entity_id: id, state, attributes };
  entities[id] = { device_id: "v" };
};
add("fan.v", "on", { percentage: 60, preset_modes: ["auto", "boost"], preset_mode: "boost" });
add("sensor.v_outdoor_air_temperature", "0", { device_class: "temperature" });
add("sensor.v_supply_air_temperature", "18", { device_class: "temperature" });
add("sensor.v_extract_air_temperature", "22", { device_class: "temperature" });
add("sensor.v_exhaust_air_temperature", "4", { device_class: "temperature" });
add("sensor.v_filter_remaining", "50", { unit_of_measurement: "%" });
add("binary_sensor.v_bypass", "on");
add("sensor.v_co2", "700", { device_class: "carbon_dioxide", unit_of_measurement: "ppm" });
const hass = { language: "cs", states, entities, devices: { v: { name: "V" } }, callService: async () => undefined } as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const card = document.createElement("vi-ventilation-card") as ViVentilationCard;
  card.setConfig({ type: "custom:vi-ventilation-card", ...config } as never);
  card.hass = hass;
  document.body.appendChild(card);
  await card.updateComplete;
  return card;
}

describe("Rekuperace", () => {
  it("pozná role teplot", () => {
    expect(tempRole("sensor.x_outdoor_air_temperature")).toBe("outdoor");
    expect(tempRole("Přívod vzduchu")).toBe("supply");
    expect(tempRole("exhaust")).toBe("exhaust");
    expect(tempRole("extract_air")).toBe("extract");
    expect(tempRole("něco")).toBeUndefined();
  });
  it("najde entity u zařízení", () => {
    const f = ventFind(hass, "fan.v");
    expect(f).toMatchObject({ outdoor: "sensor.v_outdoor_air_temperature", supply: "sensor.v_supply_air_temperature", extract: "sensor.v_extract_air_temperature", exhaust: "sensor.v_exhaust_air_temperature", co2: "sensor.v_co2", filter: "sensor.v_filter_remaining", bypass: "binary_sensor.v_bypass" });
  });
  it("spočítá účinnost a odmítne nesmysl", () => {
    expect(ventEfficiency(0, 18, 22)).toBe(82);
    expect(ventEfficiency(20, 21, 21)).toBeUndefined();
    expect(ventEfficiency(undefined, 18, 22)).toBeUndefined();
    expect(ventEfficiency(0, 40, 22)).toBeUndefined();
  });
  it("ukáže stav, teploty, štítek bypassu a nikdy nevyhodí výjimku", async () => {
    const card = await mount({ entity: "fan.v" });
    const text = card.shadowRoot?.textContent ?? "";
    expect(text).toContain("60");
    expect(text).toContain("82");
    expect(text).toContain("Bypass");
    for (const cfg of [{}, { entity: "fan.neexistuje" }, { entity: "fan.v", layout: "compact" }, { entity: "fan.v", layout: "minimal" }, { entity: "fan.v", auto_find: false }]) await mount(cfg);
  });
});

import { nativeMax } from "../src/parts/slider";
describe("posuvník s krokem 33,33", () => {
  it("dovolí 100 % i při kroku 100/3 (komentář 634)", () => {
    const step = 100 / 3;
    const max = nativeMax({ min: 0, max: 100, step });
    expect(max).toBeGreaterThan(100);
    expect(Math.floor(max / step)).toBe(3);
    expect(nativeMax({ min: 0, max: 100, step: 7 })).toBe(100);
  });
});

import { autoLinks } from "../src/parts/heat-schema";
import { ventSchemaKind } from "../src/cards/vi-ventilation-card";
import { ventSchemaParts } from "../src/cards/vi-vent-schema";
describe("schéma Rekuperace (Potrubí)", () => {
  it("výchozí druh je Potrubí, starší elements.picture: false = žádné", () => {
    expect(ventSchemaKind({})).toBe("pipes");
    expect(ventSchemaKind({ schema: "image" })).toBe("image");
    expect(ventSchemaKind({ elements: { picture: false } })).toBe("none");
  });
  it("propojí venku, jednotku a místnosti vzduchovody", () => {
    const parts = ventSchemaParts({ fan: "fan.v", t: (k) => k }).map((p) => ({ id: p.id, type: p.type }));
    const L = autoLinks(parts);
    const kinds = L.map((l) => `${l.a[0]}.${l.a[1]}>${l.b[0]}.${l.b[1]}:${l.kind}`);
    expect(kinds).toContain("out.oda>hrv.oda:ao");
    expect(kinds).toContain("hrv.exh>out.exh:ax");
    expect(kinds).toContain("hrv.sup>r3.in:as");
    expect(kinds).toContain("r1.out>hrv.eta:ae");
    expect(L.every((l) => l.when.type === "part" && l.when.part === "hrv")).toBe(true);
  });
});
