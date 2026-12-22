// Snímky karty Režim (npm run snapshots): stavy zapnuto, vypnuto, nedostupné, chybějící entita
// a podoby (jednoduchá, svislé posuvníky, klasický ovladač) v jedné šířce karty (?w=280|380|640).
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const w = Number(new URLSearchParams(location.search).get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
add("input_boolean.party_on", "on", { friendly_name: "Párty mód", icon: "mdi:party-popper" });
add("input_boolean.party_off", "off", { friendly_name: "Párty mód", icon: "mdi:party-popper" });
add("input_boolean.party_unavail", "unavailable", { friendly_name: "Párty mód" });
add("input_number.jas", "70", { min: 0, max: 100, step: 1, unit_of_measurement: "%", friendly_name: "Max. jas" });
add("input_number.rychlost", "50", { min: 0, max: 100, step: 1, friendly_name: "Rychlost přechodu" });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const base = { type: "custom:vi-mode-card", dial_entity: "input_number.jas", slider_entity: "input_number.rychlost", subtitle: "Zahrada" };
const cases: [string, Record<string, unknown>][] = [
  ["Zapnuto", { entity: "input_boolean.party_on" }],
  ["Vypnuto", { entity: "input_boolean.party_off" }],
  ["Nedostupné", { entity: "input_boolean.party_unavail" }],
  ["Chybějící entita", { entity: "input_boolean.neexistuje" }],
  ["Jednoduchá podoba", { entity: "input_boolean.party_on", layout: "compact" }],
  ["Svislý posuvník", { entity: "input_boolean.party_on", vertical: { slider: true } }],
  ["Klasický ovladač", { entity: "input_boolean.party_on", dial_type: "slider" }],
  ["Minimalistická", { entity: "input_boolean.party_on", layout: "minimal" }],
  ["N48 · nízká", { entity: "input_boolean.party_on", layout: "minimal", minimal: { height: "low" } }],
  ["N48 · nízká bez vypínače", { entity: "input_boolean.party_on", layout: "minimal", minimal: { height: "low" }, elements: { power_button: false } }],
  ["N48 · bez oprávnění, skrytý stav", { entity: "input_boolean.party_on", layout: "compact", allowed_users: ["x"], texts: { state: false } }],
  ["N48 · bez oprávnění, nízká bez hodnoty", { entity: "input_boolean.party_on", layout: "minimal", minimal: { height: "low", value: false }, allowed_users: ["x"] }],
];
const grid = document.getElementById("grid")!;
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${w}px`;
  box.textContent = name;
  const c = document.createElement("vi-mode-card") as Card;
  c.setConfig({ ...base, ...cfg });
  c.hass = hass;
  box.appendChild(c);
  grid.appendChild(box);
}
