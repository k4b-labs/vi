// Ukázka a snímky karty Ventilátor (?w=280|380|640, ?editor=1 editor): stropní ventilátor s kmitáním a směrem,
// čistička s PM2.5, filtrem a vodou, zvlhčovač, ventilátor bez rychlosti, vypnuto, podoby, nedostupná a chybějící.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string }> = {};
const devices: Record<string, { name?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date(Date.now() - 2 * 3600 * 1000).toISOString() };
  if (device) entities[id] = { device_id: device };
};

add("fan.strop", "on", { friendly_name: "Stropní ventilátor", percentage: 66, percentage_step: 33.33, oscillating: false, direction: "forward" });
devices.cisticka = { name: "Čistička" };
add("fan.cisticka", "on", { friendly_name: "Čistička vzduchu", percentage: 40, percentage_step: 10, preset_modes: ["auto", "sleep", "favorite", "turbo"], preset_mode: "auto" }, "cisticka");
add("sensor.cisticka_pm25", "18", { friendly_name: "Čistička PM2.5", device_class: "pm25", unit_of_measurement: "µg/m³" }, "cisticka");
add("sensor.cisticka_humidity", "41", { friendly_name: "Čistička vlhkost", device_class: "humidity", unit_of_measurement: "%" }, "cisticka");
add("sensor.cisticka_temperature", "22.4", { friendly_name: "Čistička teplota", device_class: "temperature", unit_of_measurement: "°C" }, "cisticka");
add("sensor.cisticka_filter_life", "23", { friendly_name: "Čistička filtr", unit_of_measurement: "%" }, "cisticka");
devices.zvlhcovac = { name: "Zvlhčovač" };
add("humidifier.zvlhcovac", "on", { friendly_name: "Zvlhčovač ložnice", humidity: 50, current_humidity: 38, min_humidity: 30, max_humidity: 80, available_modes: ["normal", "eco", "sleep", "boost"], mode: "eco", action: "humidifying", device_class: "humidifier" }, "zvlhcovac");
add("binary_sensor.zvlhcovac_water_tank_empty", "on", { friendly_name: "Zvlhčovač nádržka prázdná" }, "zvlhcovac");
add("humidifier.odvlhcovac", "on", { friendly_name: "Odvlhčovač sklep", humidity: 55, current_humidity: 68, available_modes: ["normal", "dry"], mode: "normal", action: "drying", device_class: "dehumidifier" });
add("fan.koupelna", "on", { friendly_name: "Koupelna" });
add("fan.vypnuty", "off", { friendly_name: "Stolní ventilátor", percentage: null, percentage_step: 25, preset_modes: ["normal", "nature", "sleep"], preset_mode: null, oscillating: false });
add("fan.dlouhy", "on", { friendly_name: "Ventilátor v podkrovní pracovně nad garáží", percentage: 25, percentage_step: 25, preset_modes: ["normal", "nature", "sleep", "baby", "smart_breeze_extra"], preset_mode: "smart_breeze_extra", oscillating: true });
add("fan.nedostupny", "unavailable", { friendly_name: "Chata" });

const hass = { language: q.get("lang") ?? "cs", states, entities, devices, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };

const cases: [string, Record<string, unknown>][] = [
  ["Stropní ventilátor (kmitání, směr)", { entity: "fan.strop" }],
  ["Čistička vzduchu", { entity: "fan.cisticka" }],
  ["Zvlhčovač, prázdná nádržka", { entity: "humidifier.zvlhcovac" }],
  ["Odvlhčovač", { entity: "humidifier.odvlhcovac" }],
  ["Jen zapnout / vypnout", { entity: "fan.koupelna" }],
  ["Vypnuto", { entity: "fan.vypnuty" }],
  ["Dlouhý název a předvolby", { entity: "fan.dlouhy" }],
  ["Zjednodušená", { entity: "fan.cisticka", layout: "compact" }],
  ["Zvlhčovač zjednodušený", { entity: "humidifier.zvlhcovac", layout: "compact" }],
  ["Minimalistická", { entity: "fan.strop", layout: "minimal" }],
  ["N48 · nízká", { entity: "fan.strop", layout: "minimal", minimal: { height: "low" } }],
  ["N48 · nízká, zvlhčovač bez vypínače", { entity: "humidifier.zvlhcovac", layout: "minimal", minimal: { height: "low" }, elements: { power_button: false } }],
  ["N48 · popisek", { entity: "fan.strop", captions: [{ id: "1", text: "Rychlá volba" }], order: ["label:1"] }],
  ["N48 · bez oprávnění, nízká", { entity: "fan.strop", layout: "minimal", minimal: { height: "low" }, allowed_users: ["x"] }],
  ["N48 · bez oprávnění", { entity: "fan.strop", allowed_users: ["x"] }],
  ["Zvlhčovač minimalistický", { entity: "humidifier.zvlhcovac", layout: "minimal" }],
  ["Nedostupný", { entity: "fan.nedostupny" }],
  ["Chybějící entita", { entity: "fan.neexistuje" }],
  ["Bez entity", {}],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-fan-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-fan-card", entity: q.get("hum") ? "humidifier.zvlhcovac" : "fan.cisticka" });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-fan-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-fan-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
