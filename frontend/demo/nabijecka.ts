// Ukázka a snímky karty Nabíječka (?w=280|380|640, ?editor=1 editor): nabíjí (výkon, relace, proud, režimy, auto
// s limitem), připojeno, odpojeno, chyba, podoby, nedostupná a chybějící.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() };
  if (device) entities[id] = { device_id: device };
};
const wb = (p: string, dev: string, status: string, kw: string, sw: string) => {
  add(`switch.${p}_charging`, sw, { friendly_name: "Wallbox" }, dev);
  add(`sensor.${p}_status`, status, { friendly_name: "Wallbox stav" }, dev);
  add(`sensor.${p}_charging_power`, kw, { friendly_name: "Wallbox výkon", device_class: "power", unit_of_measurement: "kW" }, dev);
  add(`sensor.${p}_added_energy`, "12.6", { friendly_name: "Wallbox relace", device_class: "energy", unit_of_measurement: "kWh" }, dev);
  add(`number.${p}_max_charging_current`, "16", { friendly_name: "Wallbox proud", min: 6, max: 32, step: 1, unit_of_measurement: "A" }, dev);
  add(`select.${p}_charge_mode`, "solar", { friendly_name: "Wallbox režim", options: ["fast", "solar", "min_pv", "off"] }, dev);
};
wb("garaz", "g", "charging", "7.4", "on");
wb("pripojeno", "p", "connected", "0", "off");
wb("odpojeno", "o", "disconnected", "0", "off");
wb("chyba", "e", "error", "0", "off");
add("sensor.auto_battery", "64", { friendly_name: "Auto baterie", device_class: "battery", unit_of_measurement: "%" });
add("number.auto_charge_limit", "80", { friendly_name: "Auto limit", unit_of_measurement: "%" });
add("sensor.nedostupna_status", "unavailable", { friendly_name: "Chata nabíječka" });

const hass = { language: q.get("lang") ?? "cs", states, entities, devices: {}, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const car = { car_battery_entity: "sensor.auto_battery", car_limit_entity: "number.auto_charge_limit" };
const cases: [string, Record<string, unknown>][] = [
  ["Nabíjí (auto s limitem)", { entity: "switch.garaz_charging", name: "Garáž", ...car }],
  ["Připojeno", { entity: "switch.pripojeno_charging", name: "Wallbox" }],
  ["Odpojeno", { entity: "switch.odpojeno_charging", name: "Wallbox" }],
  ["Chyba", { entity: "switch.chyba_charging", name: "Wallbox" }],
  ["Zjednodušená", { entity: "switch.garaz_charging", name: "Garáž", layout: "compact" }],
  ["Minimalistická", { entity: "switch.garaz_charging", name: "Garáž", layout: "minimal" }],
  ["Nedostupná", { entity: "sensor.nedostupna_status" }],
  ["Chybějící entita", { entity: "switch.neexistuje" }],
  ["Bez entity", {}],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-charger-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-charger-card", entity: "switch.garaz_charging", ...car });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-charger-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-charger-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
