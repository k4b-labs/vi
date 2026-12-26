// Ukázka a snímky karty Osoba (?w=280|380|640, ?editor=1 editor): domácnost (doma, pryč, zóna, baterie telefonu),
// jedna osoba, podoby, chybějící osoba a bez osob.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string }> = {};
const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();
const add = (id: string, state: string, attributes: Record<string, unknown>, since = 30, device?: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: ago(since) };
  if (device) entities[id] = { device_id: device };
};
add("person.jana", "home", { friendly_name: "Jana Nová", source: "device_tracker.jana_telefon" }, 125);
add("device_tracker.jana_telefon", "home", { friendly_name: "Telefon Jana" }, 125, "tj");
add("sensor.jana_telefon_baterie", "76", { device_class: "battery", unit_of_measurement: "%" }, 5, "tj");
add("person.petr", "not_home", { friendly_name: "Petr Nový", source: "device_tracker.petr_telefon" }, 48);
add("device_tracker.petr_telefon", "not_home", {}, 48, "tp");
add("sensor.petr_telefon_baterie", "14", { device_class: "battery", unit_of_measurement: "%" }, 5, "tp");
add("sensor.petr_adresa", "Dlouhá 12\n110 00 Praha\nČesko", {});
add("person.ema", "Škola", { friendly_name: "Ema" }, 210);
add("zone.skola", "0", { friendly_name: "Škola" });
const hass = { language: q.get("lang") ?? "cs", states, entities, devices: {}, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const all = ["person.jana", "person.petr", "person.ema"];
const cases: [string, Record<string, unknown>][] = [
  ["Domácnost", { entities: all }],
  ["Velké fotky (O300)", { entities: ["person.jana", { entity: "person.petr", place_entity: "sensor.petr_adresa" }, "person.ema"], look: "large" }],
  ["Jedna osoba", { entities: ["person.petr"] }],
  ["Zjednodušená", { entities: all, layout: "compact" }],
  ["Minimalistická", { entities: all, layout: "minimal" }],
  ["Chybějící osoba", { entities: ["person.neexistuje"] }],
  ["Bez osob", {}],
];
const grid = document.getElementById("grid")!;
const make = (tag: string, cfg: Record<string, unknown>) => {
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-person-card", ...cfg });
  return c;
};
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  box.appendChild(make("vi-person-card-editor", { entities: all }));
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    box.appendChild(make("vi-person-card", cfg));
    grid.appendChild(box);
  }
