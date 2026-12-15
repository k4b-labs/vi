// Ukázka a snímky karty Baterie (?w=280|380|640, ?editor=1 editor): všechny baterie, jen slabé, výjimky, podle názvu,
// zjednodušená, čipy, žádné baterie.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, hours = 5) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date(Date.now() - hours * 3600000).toISOString() };
};
const bat = (id: string, name: string, v: string, h?: number) => add(id, v, { friendly_name: name, device_class: "battery", unit_of_measurement: "%" }, h);
bat("sensor.pohyb_kuchyn_battery", "Pohyb kuchyň Baterie", "8", 30);
bat("sensor.zamek_vchod_battery", "Zámek vchod Battery", "17");
bat("sensor.okno_loznice_battery", "Okno ložnice baterie", "34");
bat("sensor.termostat_obyvak_battery", "Hlavice obývák", "62");
bat("sensor.ovladac_battery", "Ovladač světel", "88");
bat("sensor.telefon_battery", "Telefon", "54");
bat("sensor.kour_battery", "Hlásič kouře v podkrovní pracovně nad garáží", "100", 200);
add("binary_sensor.voda_battery_low", "on", { friendly_name: "Čidlo vody sklep baterie slabá", device_class: "battery" });
add("binary_sensor.dvere_battery_low", "off", { friendly_name: "Dveře garáž baterie slabá", device_class: "battery" });
bat("sensor.chata_battery", "Chata čidlo", "unavailable");

const hass = { language: q.get("lang") ?? "cs", states, entities: {}, devices: {}, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const empty = { ...hass, states: {} };

const cases: [string, Record<string, unknown>, unknown?][] = [
  ["Všechny (slabé nahoře)", {}],
  ["Jen slabé", { only_low: true }],
  ["Výjimka telefon, nejvýš 5", { exclude: ["telefon"], max_rows: 5 }],
  ["Podle názvu, práh 40 %", { sort: "name", low: 40 }],
  ["Zjednodušená", { layout: "compact", only_low: true }],
  ["Čipy", { layout: "chips", only_low: true }],
  ["Žádné baterie", {}, empty],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-battery-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-battery-card" });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg, h] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${w}px`;
    box.textContent = name;
    const c = document.createElement("vi-battery-card") as Card;
    c.hass = h ?? hass;
    c.setConfig({ type: "custom:vi-battery-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
