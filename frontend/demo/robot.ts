// Ukázka a snímky karty Robot (?w=280|380|640, ?editor=1 editor): v doku, uklízí, místnosti (vybrané),
// sací výkon, opotřebené díly, všechny díly, chyba, slabá baterie, vrací se, sekačka, všechna tlačítka,
// zjednodušená a minimalistická podoba, nedostupný, dlouhý název.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string; translation_key?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string, tk?: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date(Date.now() - 2 * 3600 * 1000).toISOString() };
  if (device) entities[id] = { device_id: device, translation_key: tk };
};
const ALL = 4 | 8 | 16 | 32 | 512 | 1024 | 8192;
const fans = ["quiet", "balanced", "turbo", "max"];
add("vacuum.roborock", "docked", { friendly_name: "Roborock", supported_features: ALL, fan_speed: "balanced", fan_speed_list: fans }, "d1");
add("sensor.roborock_baterie", "100", { friendly_name: "Roborock baterie", unit_of_measurement: "%", device_class: "battery" }, "d1");
add("sensor.roborock_main_brush_time_left", "112", { friendly_name: "Roborock hlavní kartáč", unit_of_measurement: "h" }, "d1", "main_brush_time_left");
add("sensor.roborock_filter_time_left", "41400", { friendly_name: "Roborock filtr", unit_of_measurement: "s" }, "d1", "filter_time_left");
add("sensor.roborock_sensor_time_left", "2", { friendly_name: "Roborock čidla", unit_of_measurement: "h" }, "d1", "sensor_time_left");
add("button.roborock_reset_sensor_consumable", "unknown", { friendly_name: "Vynulovat čidla" }, "d1", "reset_sensor_consumable");
add("binary_sensor.roborock_water_shortage", "on", { friendly_name: "Málo vody v nádržce", device_class: "problem" }, "d1");
add("sensor.roborock_error", "none", { friendly_name: "Roborock chyba" }, "d1", "vacuum_error");
add("button.roborock_empty_dustbin", "unknown", { friendly_name: "Vysypat" }, "d1", "start_dust_collection");
add("button.roborock_wash_mop", "unknown", { friendly_name: "Umýt mop" }, "d1", "wash_mop");
// Dreame: uklízí, průběh, místnost, plocha, doba, režim a voda, mapa.
add("vacuum.dreame", "cleaning", { friendly_name: "Dreame", supported_features: ALL, fan_speed: "turbo", fan_speed_list: fans }, "d2");
add("sensor.dreame_battery", "64", { friendly_name: "Dreame baterie", unit_of_measurement: "%", device_class: "battery" }, "d2");
add("sensor.dreame_current_room", "Kuchyň", { friendly_name: "Dreame místnost" }, "d2", "current_room");
add("sensor.dreame_cleaned_area", "12", { friendly_name: "Dreame plocha", unit_of_measurement: "m²" }, "d2", "cleaned_area");
add("sensor.dreame_cleaning_time", "18", { friendly_name: "Dreame doba", unit_of_measurement: "min" }, "d2", "cleaning_time");
add("sensor.dreame_cleaning_progress", "45", { friendly_name: "Dreame průběh", unit_of_measurement: "%" }, "d2", "cleaning_progress");
add("select.dreame_cleaning_mode", "sweeping_and_mopping", { friendly_name: "Dreame režim", options: ["sweeping", "mopping", "sweeping_and_mopping"] }, "d2", "cleaning_mode");
add("select.dreame_water_volume", "medium", { friendly_name: "Dreame voda", options: ["low", "medium", "high"] }, "d2", "water_volume");
const MAP = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30"><rect width="40" height="30" fill="#1d262d"/><path d="M4 4h18v12H4zM22 4h14v22H22zM4 16h18v10H4z" fill="#3a6f8f" stroke="#9cc" stroke-width=".5"/><circle cx="28" cy="12" r="1.6" fill="#fff"/></svg>');
add("image.dreame_map", "2026-12-07", { friendly_name: "Dreame mapa", entity_picture: MAP }, "d2", "map");
add("vacuum.uklizi", "cleaning", { friendly_name: "Vysavač", supported_features: ALL, battery_level: 64, fan_speed: "turbo", fan_speed_list: fans });
add("vacuum.chyba", "error", { friendly_name: "Vysavač", supported_features: ALL, battery_level: 37, error: "main_brush_jammed" });
add("vacuum.slaby", "idle", { friendly_name: "Vysavač", supported_features: ALL, battery_level: 12 });
add("vacuum.vraci", "returning", { friendly_name: "Vysavač", supported_features: ALL, battery_level: 22 });
add("vacuum.pauza", "paused", { friendly_name: "Vysavač", supported_features: ALL, battery_level: 51 });
add("vacuum.dlouhy", "docked", { friendly_name: "Robotický vysavač v obývacím pokoji v přízemí", supported_features: ALL, battery_level: 88 });
add("vacuum.nedostupny", "unavailable", { friendly_name: "Sklep" });
add("lawn_mower.sekacka", "mowing", { friendly_name: "Sekačka", supported_features: 7, battery_level: 73 });

const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  entities,
  themes: { darkMode: true },
  callService: async () => undefined,
  // Místnosti z robota (segmenty Roborocku) pro automatické místnosti.
  callWS: async (m: { type: string; entity_id?: string }) =>
    m.type === "vacuum/get_segments" && m.entity_id === "vacuum.roborock"
      ? { segments: [{ id: "16", name: "Obývák" }, { id: "17", name: "Kuchyň" }, { id: "18", name: "Ložnice" }] }
      : {},
};
const rooms = [
  { name: "Obývák", segment: 16, icon: "mdi:sofa" },
  { name: "Kuchyň", segment: 17, icon: "mdi:silverware-fork-knife" },
  { name: "Ložnice", segment: 18, icon: "mdi:bed" },
  { name: "Chodba", segment: 19 },
  { name: "Koupelna", segment: 20, icon: "mdi:shower" },
];

const cases: [string, Record<string, unknown>, number[]?][] = [
  ["V doku (díly nalezené u zařízení)", { entity: "vacuum.roborock" }],
  ["Uklízí", { entity: "vacuum.uklizi" }],
  ["Uklízí – místnost, průběh, režim, mapa štítkem", { entity: "vacuum.dreame" }],
  ["Velký obrázek s mapou", { entity: "vacuum.dreame", layout: "picture", picture: "map" }],
  ["Mapa na kartě", { entity: "vacuum.dreame", map_show: "card", elements: { selects: false } }],
  ["Uložené úklidy", { entity: "vacuum.roborock", programs: [{ name: "Po obědě", icon: "mdi:silverware-fork-knife", rooms: ["Kuchyň"] }, { name: "Celý byt", icon: "mdi:home" }], consumables: [] }],
  ["Velký obrázek", { entity: "vacuum.uklizi", layout: "picture", rooms: rooms.slice(0, 3) }],
  ["Velký obrázek s názvem", { entity: "vacuum.roborock", layout: "picture", texts: { name: true } }],
  ["Místnosti, 2 vybrané", { entity: "vacuum.roborock", rooms }, [0, 1]],
  ["Sací výkon", { entity: "vacuum.uklizi", elements: { fan_speed: true } }],
  ["Všechny díly", { entity: "vacuum.roborock", consumables_show: "all" }],
  ["Chyba", { entity: "vacuum.chyba", robot_rules: { dock: [{ value: "error", animation: "double", color: "var(--vi-status-crit, #ff6b6b)" }] } }],
  ["Slabá baterie", { entity: "vacuum.slaby" }],
  ["Vrací se", { entity: "vacuum.vraci" }],
  ["Pauza", { entity: "vacuum.pauza" }],
  ["Sekačka", { entity: "lawn_mower.sekacka" }],
  ["Všechna tlačítka", { entity: "vacuum.pauza", commands: ["start", "pause", "stop", "dock", "locate", "spot"] }],
  ["Jen ikony", { entity: "vacuum.uklizi", buttons_show: "icon" }],
  ["Zjednodušená", { entity: "vacuum.uklizi", layout: "compact" }],
  ["Zjednodušená – dlouhý název", { entity: "vacuum.dlouhy", layout: "compact" }],
  ["Minimalistická", { entity: "vacuum.roborock", layout: "minimal" }],
  ["Minimalistická – uklízí", { entity: "vacuum.uklizi", layout: "minimal" }],
  ["Min. 86 px", { entity: "vacuum.roborock", layout: "minimal", _w: 86 }],
  ["Nedostupný", { entity: "vacuum.nedostupny" }],
  ["Dlouhý název", { entity: "vacuum.dlouhy", rooms }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-robot-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-robot-card", entity: "vacuum.roborock", rooms: rooms.slice(0, 3) });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg, picked] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    const { _w, ...conf } = cfg as Record<string, unknown> & { _w?: number };
    box.style.width = `${_w ?? (cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w)}px`;
    box.textContent = name;
    const c = document.createElement("vi-robot-card") as Card & { picked?: Set<number>; requestUpdate?: () => void };
    c.hass = hass;
    c.setConfig({ type: "custom:vi-robot-card", ...conf });
    if (picked) {
      picked.forEach((i) => (c as unknown as { picked: Set<number> }).picked.add(i));
      c.requestUpdate?.();
    }
    box.appendChild(c);
    grid.appendChild(box);
  }
