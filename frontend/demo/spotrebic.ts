// Ukázka a snímky karty Spotřebič (?w=280|380|640, ?editor=1 editor): pračka (Home Connect: stav, program, čas konce,
// průběh, tlačítka), sušička (zbývá v minutách), myčka hotová s otevřenými dveřmi, pračka v zásuvce, podoby a chyby.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string }> = {};
const devices: Record<string, { name?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() };
  if (device) entities[id] = { device_id: device };
};
const at = (min: number) => new Date(Date.now() + min * 60000).toISOString();

devices.pracka = { name: "Pračka" };
add("sensor.pracka_operation_state", "run", { friendly_name: "Pračka", device_class: "enum" }, "pracka");
add("select.pracka_program", "Bavlna 40", { friendly_name: "Pračka program", options: ["Bavlna 40", "Syntetika", "Rychlé 15"] }, "pracka");
add("sensor.pracka_finish_time", at(42), { friendly_name: "Pračka konec", device_class: "timestamp" }, "pracka");
add("sensor.pracka_program_progress", "64", { friendly_name: "Pračka průběh", unit_of_measurement: "%" }, "pracka");
add("binary_sensor.pracka_door", "off", { friendly_name: "Pračka dveře", device_class: "door" }, "pracka");
add("button.pracka_pause", "unknown", { friendly_name: "Pračka pauza" }, "pracka");
add("button.pracka_stop", "unknown", { friendly_name: "Pračka stop" }, "pracka");
devices.susicka = { name: "Sušička" };
add("sensor.susicka_status", "drying", { friendly_name: "Sušička" }, "susicka");
add("sensor.susicka_remaining_time", "75", { friendly_name: "Sušička zbývá", unit_of_measurement: "min", device_class: "duration" }, "susicka");
devices.mycka = { name: "Myčka" };
add("sensor.mycka_operation_state", "finished", { friendly_name: "Myčka", device_class: "enum" }, "mycka");
add("binary_sensor.mycka_door", "on", { friendly_name: "Myčka dveře", device_class: "door" }, "mycka");
devices.zasuvka = { name: "Pračka sklep" };
add("switch.pracka_sklep", "on", { friendly_name: "Pračka sklep" }, "zasuvka");
add("sensor.pracka_sklep_power", "412", { friendly_name: "Pračka sklep příkon", device_class: "power", unit_of_measurement: "W" }, "zasuvka");
add("sensor.mycka_ready", "ready", { friendly_name: "Myčka v kuchyni u okna na zahradu" });
add("sensor.pracka_nedostupna", "unavailable", { friendly_name: "Pračka chata" });

const hass = { language: q.get("lang") ?? "cs", states, entities, devices, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };

const cases: [string, Record<string, unknown>][] = [
  ["Pračka (stav, program, konec, průběh)", { entity: "sensor.pracka_operation_state" }],
  ["Sušička (zbývá v minutách)", { entity: "sensor.susicka_status" }],
  ["Myčka hotová, dveře otevřené", { entity: "sensor.mycka_operation_state" }],
  ["Pračka v zásuvce (příkon)", { entity: "switch.pracka_sklep" }],
  ["Připravená, dlouhý název", { entity: "sensor.mycka_ready", kind: "dishwasher" }],
  ["Zjednodušená", { entity: "sensor.pracka_operation_state", layout: "compact" }],
  ["Minimalistická", { entity: "sensor.pracka_operation_state", layout: "minimal" }],
  ["Nedostupná", { entity: "sensor.pracka_nedostupna" }],
  ["Chybějící entita", { entity: "sensor.neexistuje" }],
  ["Bez entity", {}],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-appliance-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-appliance-card", entity: "sensor.pracka_operation_state" });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-appliance-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-appliance-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
