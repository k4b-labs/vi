// Ukázka a snímky karty Zavlažování (?w=280|380|640, ?editor=1 editor): ovladač se zónami (jedna běží, zbývá),
// pauza kvůli dešti, stojí s dalším zaléváním, podoby, nedostupná a chybějící.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string, ago = 0) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date(Date.now() - ago * 60000).toISOString() };
  if (device) entities[id] = { device_id: device };
};
const tomorrow5 = new Date();
tomorrow5.setDate(tomorrow5.getDate() + 1);
tomorrow5.setHours(5, 0, 0, 0);
const ctl = (p: string, dev: string, running: boolean, delay: string) => {
  add(`switch.${p}_controller_enabled`, "on", { friendly_name: "Zavlažování" }, dev);
  add(`valve.${p}_zone_travnik`, running ? "open" : "closed", { friendly_name: "Trávník" }, dev, 7);
  add(`valve.${p}_zone_zahon`, "closed", { friendly_name: "Záhon" }, dev);
  add(`valve.${p}_zone_kapkova`, "closed", { friendly_name: "Kapková" }, dev);
  add(`number.${p}_run_duration`, "15", { friendly_name: "Délka", min: 1, max: 60, step: 1, unit_of_measurement: "min" }, dev);
  add(`switch.${p}_rain_delay`, delay, { friendly_name: "Pauza déšť" }, dev);
  add(`sensor.${p}_next_run`, tomorrow5.toISOString(), { friendly_name: "Další", device_class: "timestamp" }, dev);
  add(`sensor.${p}_soil_moisture`, "34", { friendly_name: "Vlhkost půdy", device_class: "moisture", unit_of_measurement: "%" }, dev);
};
ctl("zahrada", "z", true, "off");
ctl("chata", "d", false, "on");
ctl("stoji", "s", false, "off");
add("switch.nedostupne_controller_enabled", "unavailable", { friendly_name: "Chata" });

const hass = { language: q.get("lang") ?? "cs", states, entities, devices: {}, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const cases: [string, Record<string, unknown>][] = [
  ["Běží zóna (zbývá)", { entity: "switch.zahrada_controller_enabled", name: "Zahrada" }],
  ["Pauza kvůli dešti", { entity: "switch.chata_controller_enabled", name: "Zahrada" }],
  ["Stojí, další zalévání", { entity: "switch.stoji_controller_enabled", name: "Zahrada" }],
  ["Zjednodušená", { entity: "switch.zahrada_controller_enabled", name: "Zahrada", layout: "compact" }],
  ["Minimalistická", { entity: "switch.zahrada_controller_enabled", name: "Zahrada", layout: "minimal" }],
  ["Nedostupná", { entity: "switch.nedostupne_controller_enabled" }],
  ["Chybějící entita", { entity: "valve.neexistuje" }],
  ["Bez entity", {}],
];
const grid = document.getElementById("grid")!;
const make = (tag: string, cfg: Record<string, unknown>) => {
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-irrigation-card", ...cfg });
  return c;
};
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  box.appendChild(make("vi-irrigation-card-editor", { entity: "switch.zahrada_controller_enabled" }));
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    box.appendChild(make("vi-irrigation-card", cfg));
    grid.appendChild(box);
  }
