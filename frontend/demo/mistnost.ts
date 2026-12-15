// Ukázka a snímky karty Místnost (?w=280|380|640, ?editor=1 editor): obývák (teplota, vlhkost, CO2, přítomnost,
// okno, hraje, světla), ložnice v klidu, podoby, neexistující oblast a bez oblasti.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { area_id?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown>, area: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() };
  entities[id] = { area_id: area };
};
add("sensor.obyvak_teplota", "22.4", { friendly_name: "Teplota", device_class: "temperature", unit_of_measurement: "°C" }, "obyvak");
add("sensor.obyvak_vlhkost", "46", { friendly_name: "Vlhkost", device_class: "humidity", unit_of_measurement: "%" }, "obyvak");
add("sensor.obyvak_co2", "820", { friendly_name: "CO2", device_class: "carbon_dioxide", unit_of_measurement: "ppm" }, "obyvak");
add("binary_sensor.obyvak_pohyb", "on", { friendly_name: "Pohyb", device_class: "motion" }, "obyvak");
add("binary_sensor.obyvak_okno", "on", { friendly_name: "Okno", device_class: "window" }, "obyvak");
add("media_player.obyvak_tv", "playing", { friendly_name: "TV", media_title: "Zprávy" }, "obyvak");
add("light.obyvak_strop", "on", { friendly_name: "Strop", brightness: 200 }, "obyvak");
add("light.obyvak_lampa", "off", { friendly_name: "Lampa" }, "obyvak");
add("switch.obyvak_zasuvka", "on", { friendly_name: "Zásuvka" }, "obyvak");
add("sensor.loznice_teplota", "19.8", { friendly_name: "Teplota", device_class: "temperature", unit_of_measurement: "°C" }, "loznice");
add("light.loznice", "off", { friendly_name: "Světlo" }, "loznice");
add("binary_sensor.loznice_pohyb", "off", { friendly_name: "Pohyb", device_class: "motion" }, "loznice");
const areas = { obyvak: { name: "Obývák", icon: "mdi:sofa" }, loznice: { name: "Ložnice", icon: "mdi:bed" } };
const hass = { language: q.get("lang") ?? "cs", states, entities, devices: {}, areas, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const cases: [string, Record<string, unknown>][] = [
  ["Obývák (přítomnost, okno, hraje)", { area: "obyvak" }],
  ["Ložnice v klidu", { area: "Ložnice" }],
  ["Zjednodušená", { area: "obyvak", layout: "compact" }],
  ["Minimalistická", { area: "obyvak", layout: "minimal" }],
  ["Neexistující oblast", { area: "garaz" }],
  ["Bez oblasti", {}],
];
const grid = document.getElementById("grid")!;
const make = (tag: string, cfg: Record<string, unknown>) => {
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-room-card", ...cfg });
  return c;
};
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  box.appendChild(make("vi-room-card-editor", { area: "obyvak" }));
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    box.appendChild(make("vi-room-card", cfg));
    grid.appendChild(box);
  }
