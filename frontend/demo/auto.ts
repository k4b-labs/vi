// Ukázka a snímky karty Auto (?w=280|380|640, ?editor=1 editor): elektromobil (entity nalezené u zařízení),
// nabíjení s limitem, otevřené dveře, hybrid, spalovací auto s nízkým palivem, tlaky, zjednodušená a
// minimalistická podoba, nedostupné, dlouhý název.
import "../src/index";

(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";
import picture from "./auto/auto.svg?url";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string; translation_key?: string }> = {};
const devices: Record<string, { name?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date(Date.now() - 2 * 3600 * 1000).toISOString() };
  if (device) entities[id] = { device_id: device };
};
const pct = (id: string, v: number, d: string) => add(`sensor.${id}`, String(v), { unit_of_measurement: "%" }, d);
const km = (id: string, v: number, d: string) => add(`sensor.${id}`, String(v), { unit_of_measurement: "km" }, d);
const door = (id: string, name: string, open: boolean, d: string, cls = "door") => add(`binary_sensor.${id}`, open ? "on" : "off", { friendly_name: name, device_class: cls }, d);

function car(p: string, name: string, o: { lock?: string; level?: number; range?: number; fuel?: number; fuelRange?: number; charging?: boolean; plug?: boolean; climate?: boolean; open?: boolean; tire?: number; service?: number; where?: string }) {
  devices[p] = { name };
  add(`lock.${p}`, o.lock ?? "locked", { friendly_name: name }, p);
  add(`device_tracker.${p}`, o.where ?? "home", {}, p);
  if (o.level !== undefined) {
    add(`sensor.${p}_battery_level`, String(o.level), { unit_of_measurement: "%", device_class: "battery" }, p);
    add(`binary_sensor.${p}_charging`, o.charging ? "on" : "off", { device_class: "battery_charging" }, p);
    add(`binary_sensor.${p}_plug`, o.plug || o.charging ? "on" : "off", { device_class: "plug" }, p);
    add(`sensor.${p}_charging_power`, o.charging ? "11" : "0", { unit_of_measurement: "kW", device_class: "power" }, p);
    add(`sensor.${p}_time_to_full`, o.charging ? "95" : "0", { unit_of_measurement: "min" }, p);
    add(`number.${p}_charge_limit`, "80", { unit_of_measurement: "%", min: 50, max: 100, step: 1 }, p);
    add(`switch.${p}_charging`, o.charging ? "on" : "off", {}, p);
  }
  if (o.range !== undefined) km(`${p}_${o.fuel !== undefined && o.level !== undefined ? "electric_range" : "range"}`, o.range, p);
  if (o.fuel !== undefined) pct(`${p}_fuel_level`, o.fuel, p);
  if (o.fuelRange !== undefined) km(`${p}_fuel_range`, o.fuelRange, p);
  km(`${p}_odometer`, 48213, p);
  add(`sensor.${p}_service`, String(o.service ?? 212), { unit_of_measurement: "d" }, p);
  add(`climate.${p}`, o.climate ? "heat" : "off", { temperature: 21 }, p);
  add(`button.${p}_flash`, "unknown", {}, p);
  add(`button.${p}_horn`, "unknown", {}, p);
  door(`${p}_door_front_left`, `${name} Přední levé dveře`, !!o.open, p);
  door(`${p}_door_front_right`, `${name} Přední pravé dveře`, false, p);
  door(`${p}_window_rear`, `${name} Zadní okno`, !!o.open, p, "window");
  door(`${p}_trunk`, `${name} Kufr`, false, p, "opening");
  ["Přední levá", "Přední pravá", "Zadní levá", "Zadní pravá"].forEach((t, i) =>
    add(`sensor.${p}_tire_${i}`, String(i === 0 && o.tire !== undefined ? o.tire : 2.5), { friendly_name: `${name} ${t}`, unit_of_measurement: "bar", device_class: "pressure" }, p),
  );
}
car("enyaq", "Enyaq", { level: 64, range: 312 });
car("nabiji", "Enyaq", { level: 41, range: 188, charging: true });
car("otevrene", "Enyaq", { level: 17, range: 62, lock: "unlocked", open: true, where: "not_home", service: 12 });
car("hybrid", "Octavia iV", { level: 80, range: 54, fuel: 55, fuelRange: 610, climate: true });
car("nafta", "Superb", { fuel: 11, fuelRange: 90, tire: 1.7 });
car("dlouhy", "Rodinné auto na dlouhé cesty k moři", { level: 100, range: 405 });
add("lock.nedostupne", "unavailable", { friendly_name: "Chalupa" });

// Roli statistik, baterie a jízd má jedno auto (hybrid i elektro entity dohromady).
for (const [id, state, unit] of [
  ["sensor.x_energy", "2140", "kWh"], ["sensor.x_home_energy", "1500", "kWh"], ["sensor.x_soh", "94.2", "%"], ["sensor.x_capacity", "72.4", "kWh"], ["sensor.x_temp", "18.5", "°C"],
  ["sensor.x_cell_min", "3.912", "V"], ["sensor.x_cell_max", "3.931", "V"], ["sensor.x_v12", "12.6", "V"], ["sensor.x_trip_distance", "24", "km"], ["sensor.x_trip_duration", "31", "min"],
  ["sensor.x_trip_speed", "46", "km/h"], ["sensor.x_trip_consumption", "16.9", "kWh/100 km"], ["number.x_current", "16", "A"], ["sensor.x_added", "9.4", "kWh"], ["sensor.x_inside", "21", "°C"],
] as const)
  add(id, state, { unit_of_measurement: unit, min: 6, max: 32, step: 1 });
add("select.x_mode", "solar", { options: ["solar", "rychle", "nocni"] });
add("input_datetime.x_departure", "07:00:00", {});
add("input_boolean.x_pre", "on", {});
const X = {
  energy_entity: "sensor.x_energy", home_energy_entity: "sensor.x_home_energy", soh_entity: "sensor.x_soh", capacity_entity: "sensor.x_capacity", temp_entity: "sensor.x_temp",
  cell_min_entity: "sensor.x_cell_min", cell_max_entity: "sensor.x_cell_max", v12_entity: "sensor.x_v12", trip_distance_entity: "sensor.x_trip_distance", trip_duration_entity: "sensor.x_trip_duration",
  trip_speed_entity: "sensor.x_trip_speed", trip_consumption_entity: "sensor.x_trip_consumption", battery_kwh: 77, tank_l: 45, price_kwh: 5.2, price_l: 37,
};

/** Vymyšlené hodinové statistiky: jízdy ráno a večer, nabíjení v noci, tankování po týdnu. */
function stats(id: string, from: number, to: number) {
  const out: { start: number; mean?: number; state?: number; change?: number }[] = [];
  let level = 70;
  let fuel = 60;
  let odo = 40000;
  let energy = 1500;
  for (let t = Math.floor(Date.now() / 3600_000) * 3600_000 - 40 * 86400_000; t <= Math.min(to, Date.now()); t += 3600_000) {
    const h = new Date(t).getHours();
    const day = Math.floor(t / 86400_000);
    const drive = h === 7 || h === 17;
    const charge = day % 3 === 0 && h >= 1 && h <= 4 && level < 80;
    let km = 0;
    let kwh = 0;
    if (drive) {
      km = 18 + (day % 5) * 3;
      level = Math.max(8, level - km * 0.22);
      fuel = Math.max(5, fuel - km * 0.08);
    }
    if (charge) {
      level = Math.min(85, level + 11);
      kwh = 8.5;
    }
    if (day % 9 === 0 && h === 18) fuel = 92;
    odo += km;
    energy += kwh;
    if (t < from) continue;
    const v = /level|battery/.test(id) ? level : /fuel/.test(id) ? fuel : /soh/.test(id) ? 95 - (day % 40) * 0.02 : /temp/.test(id) ? 14 + 6 * Math.sin(h / 4) : /cell_min/.test(id) ? 3.9 : /cell_max/.test(id) ? 3.915 + (day % 4) * 0.004 : /v12/.test(id) ? 12.5 + Math.sin(day) * 0.2 : /range/.test(id) ? level * 4.8 : /capacity/.test(id) ? 72.4 : level;
    if (/odometer/.test(id)) out.push({ start: t, state: odo, change: km });
    else if (/energy/.test(id)) out.push({ start: t, state: energy, change: /home/.test(id) ? kwh * 0.7 : kwh });
    else out.push({ start: t, mean: v });
  }
  return out;
}

const log = [
  { id: "1", date: new Date(Date.now() - 24 * 86400_000).toISOString().slice(0, 10), litres: 39, price: 1440, odometer: 47100 },
  { id: "2", date: new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10), litres: 43.2, price: 1590, odometer: 47890 },
];
const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  entities,
  devices,
  themes: { darkMode: true },
  callService: async () => undefined,
  callWS: async (m: { type: string; statistic_ids?: string[]; start_time?: string; end_time?: string }) => {
    if (m.type === "recorder/statistics_during_period") return { [m.statistic_ids![0]]: stats(m.statistic_ids![0], Date.parse(m.start_time!), Date.parse(m.end_time!)) };
    if (m.type === "vi/log/get") return { entries: log };
    return {};
  },
};

const cases: [string, Record<string, unknown>][] = [
  ["Výchozí karta", { entity: "lock.enyaq" }],
  ["Vlastní obrázek", { entity: "lock.enyaq", car_image: picture }],
  ["Nabíjí se", { entity: "lock.nabiji" }],
  ["Bez entity", {}],
  ["Bez obrázku", { entity: "lock.enyaq", elements: { picture: false } }],
  ["Otevřené, mimo domov, slabá baterie, servis", { entity: "lock.otevrene" }],
  ["Hybrid, klimatizace běží, najeto", { entity: "lock.hybrid", range_values: ["range", "odometer", "fuel_range"] }],
  ["Dojezd a najeto", { entity: "lock.enyaq", range_values: ["range", "odometer"] }],
  ["Spalovací: palivo a pneumatika", { entity: "lock.nafta" }],
  ["Všechny dveře a pneumatiky", { entity: "lock.enyaq", openings_show: "all", tires_show: "all" }],
  ["Všechny přepínače, limit vždy", { entity: "lock.enyaq", commands: ["climate", "charge", "flash", "horn"], elements: { limit: true } }],
  ["Zjednodušená", { entity: "lock.nabiji", layout: "compact" }],
  ["Zjednodušená – otevřené", { entity: "lock.otevrene", layout: "compact" }],
  ["Minimalistická", { entity: "lock.enyaq", layout: "minimal" }],
  ["Min. 86 px", { entity: "lock.enyaq", layout: "minimal", _w: 86 }],
  ["Nedostupné", { entity: "lock.nedostupne" }],
  ["Dlouhý název", { entity: "lock.dlouhy" }],
  ["Přehled", { entity: "lock.enyaq", car_image: picture, layout: "overview" }],
  ["Pohled shora místo seznamů", { entity: "lock.otevrene", top_view: "instead" }],
  ["Široký proužek, efekty, panel, režimy, plán", { entity: "lock.nabiji", car_image: picture, picture_fx: true, bar_style: "wide", charge_style: "panel", battery_kwh: 77, price_kwh: 5.2, current_entity: "number.x_current", energy_added_entity: "sensor.x_added", charge_mode_entity: "select.x_mode", departure_entity: "input_datetime.x_departure", precondition_entity: "input_boolean.x_pre", limit_presets: [50, { name: "Denní", value: 80 }, 90, { name: "Cesta", value: 100 }] }],
  ["Dlaždice, štítky, předvolby klimatizace", { entity: "lock.hybrid", car_image: picture, buttons_layout: "tiles", values_style: "chips", values: [{ entity: "sensor.x_inside", name: "Uvnitř" }, { entity: "device_tracker.hybrid", name: "Kde" }], climate_presets: [{ temp: 19 }, { temp: 21 }, { temp: 23 }, { name: "Odmrazit", entity: "input_boolean.x_pre" }], tiles: ["lock", "climate", "charge", { entity: "input_boolean.x_pre", name: "Hlídání", icon: "mdi:shield-car" }] }],
  ["Záložky", { entity: "lock.hybrid", tabs: ["car", "charge", "stats"], stats: ["consumption"], ...X }],
  ["Statistiky: spotřeba a tankování", { entity: "lock.hybrid", layout: "stats", stats: ["consumption", "refuel", "fuel_log"], ...X }],
  ["Statistiky: nabíjení a jízdy", { entity: "lock.hybrid", layout: "stats", stats: ["charging", "trips"], ...X }],
  ["Statistiky: baterie (vše)", { entity: "lock.hybrid", layout: "stats", stats: ["battery"], battery_stats: ["level", "soh", "capacity", "temp", "cells", "v12", "range_full", "drain", "habits", "cycles"], ...X }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-car-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-car-card", entity: "lock.enyaq", openings: ["binary_sensor.enyaq_trunk"], tires: ["sensor.enyaq_tire_0"], tabs: ["car", "stats"], stats: ["battery"], buttons_layout: "tiles", limit_presets: [80], climate_presets: [{ temp: 21 }], charge_mode_entity: "select.x_mode", car_image: picture });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    const { _w, ...conf } = cfg as Record<string, unknown> & { _w?: number };
    box.style.width = `${_w ?? (cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w)}px`;
    box.textContent = name;
    const c = document.createElement("vi-car-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-car-card", ...conf });
    box.appendChild(c);
    grid.appendChild(box);
  }
