// Ukázka a snímky karty Domácí baterie (?w=280|380|640, ?editor=1 editor): nabíjí (cíl, rezerva, odhad, statistiky,
// graf, články, režimy), vybíjí s nevyváženými články a vyvažováním, klid, podoby, nedostupná a chybějící.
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
const bat = (p: string, dev: string, soc: string, power: string, spread: number, balancing: string) => {
  add(`sensor.${p}_battery_soc`, soc, { friendly_name: "Baterie", device_class: "battery", unit_of_measurement: "%" }, dev);
  add(`sensor.${p}_battery_power`, power, { friendly_name: "Baterie výkon", device_class: "power", unit_of_measurement: "W" }, dev);
  add(`sensor.${p}_battery_charge_today`, "6.4", { friendly_name: "Nabito dnes", device_class: "energy", unit_of_measurement: "kWh" }, dev);
  add(`sensor.${p}_battery_discharge_today`, "3.1", { friendly_name: "Vybito dnes", device_class: "energy", unit_of_measurement: "kWh" }, dev);
  add(`sensor.${p}_battery_temperature`, "24.5", { friendly_name: "Teplota", device_class: "temperature", unit_of_measurement: "°C" }, dev);
  add(`sensor.${p}_battery_soh`, "98", { friendly_name: "SoH", unit_of_measurement: "%" }, dev);
  add(`sensor.${p}_battery_cycles`, "412", { friendly_name: "Cykly" }, dev);
  add(`sensor.${p}_battery_capacity`, "10.2", { friendly_name: "Kapacita", device_class: "energy_storage", unit_of_measurement: "kWh" }, dev);
  add(`select.${p}_work_mode`, "self_use", { friendly_name: "Režim", options: ["self_use", "force_charge", "force_discharge", "backup"] }, dev);
  add(`number.${p}_charge_target_soc`, "90", { friendly_name: "Cíl", min: 10, max: 100, step: 5, unit_of_measurement: "%" }, dev);
  add(`number.${p}_reserve_soc`, "20", { friendly_name: "Rezerva", min: 0, max: 80, step: 5, unit_of_measurement: "%" }, dev);
  add(`binary_sensor.${p}_balancing`, balancing, { friendly_name: "Vyvažování" }, dev);
  for (let i = 1; i <= 16; i++) add(`sensor.${p}_cell_voltage_${i}`, (3.285 + ((i * 7) % 11) / 1000 + (i === 5 ? -spread : i === 12 ? spread / 2 : 0)).toFixed(3), { friendly_name: `Článek ${i}`, device_class: "voltage", unit_of_measurement: "V" }, dev);
};
bat("dum", "d", "76", "2400", 0, "off");
bat("vybiji", "v", "54", "-1100", 0.06, "on");
bat("klid", "k", "100", "5", 0, "off");
add("sensor.nedostupna_battery_soc", "unavailable", { friendly_name: "Chata baterie", device_class: "battery", unit_of_measurement: "%" });

const hass = { language: q.get("lang") ?? "cs", states, entities, devices: {}, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const cases: [string, Record<string, unknown>][] = [
  ["Nabíjí (cíl, rezerva, články)", { entity: "sensor.dum_battery_soc", name: "Domácí baterie" }],
  ["Vybíjí, nevyvážené články", { entity: "sensor.vybiji_battery_soc", name: "Baterie" }],
  ["Klid, plná", { entity: "sensor.klid_battery_soc", name: "Baterie", mini_graph: { show: false } }],
  ["Zjednodušená", { entity: "sensor.vybiji_battery_soc", name: "Baterie", layout: "compact" }],
  ["Minimalistická", { entity: "sensor.dum_battery_soc", name: "Baterie", layout: "minimal" }],
  ["Nedostupná", { entity: "sensor.nedostupna_battery_soc" }],
  ["Chybějící entita", { entity: "sensor.neexistuje" }],
  ["Bez entity", {}],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-storage-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-storage-card", entity: "sensor.dum_battery_soc" });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-storage-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-storage-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
