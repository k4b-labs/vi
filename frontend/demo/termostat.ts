// Ukázka a snímky karty Termostat (?w=280|380|640): topí s předvolbami a režimy, druhý oblouk,
// klimatizace v jednom řádku, minimalistická, vypnuto.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
const base = { min_temp: 7, max_temp: 30, target_temp_step: 0.5, hvac_modes: ["heat", "auto", "off"], preset_modes: ["home", "eco", "away", "sleep"] };
add("climate.obyvak", "heat", { ...base, friendly_name: "Obývák", temperature: 22.5, current_temperature: 21.4, hvac_action: "heating", preset_mode: "home", current_humidity: 48 });
add("climate.loznice", "cool", { min_temp: 16, max_temp: 30, target_temp_step: 1, hvac_modes: ["cool", "fan_only", "off"], friendly_name: "Ložnice", temperature: 23, current_temperature: 25.1, hvac_action: "cooling", icon: "mdi:air-conditioner" });
add("climate.koupelna", "heat", { ...base, friendly_name: "Koupelna", temperature: 24, current_temperature: 23.2, hvac_action: "idle" });
add("climate.pracovna", "off", { ...base, friendly_name: "Pracovna", temperature: 20, current_temperature: 19.2, hvac_action: "off" });
add("climate.ecobee", "heat_cool", { min_temp: 7, max_temp: 35, target_temp_step: 1, hvac_modes: ["off", "cool", "heat_cool", "auto", "dry", "fan_only", "heat"], preset_modes: ["home", "eco", "away"], preset_mode: "home", fan_modes: ["on_low", "on_high", "auto_low", "auto_high", "off"], fan_mode: "auto_low", swing_modes: ["auto", "1", "2", "3", "off"], swing_mode: "auto", friendly_name: "Ecobee", target_temp_low: 21, target_temp_high: 24, current_temperature: 23, hvac_action: "idle" });
add("climate.klima", "heat_cool", { min_temp: 16, max_temp: 30, target_temp_step: 0.5, hvac_modes: ["heat_cool", "heat", "cool", "off"], fan_modes: ["auto", "low", "high"], fan_mode: "auto", swing_modes: ["off", "vertical", "both"], swing_mode: "vertical", friendly_name: "Klimatizace", target_temp_low: 20, target_temp_high: 24, current_temperature: 22.3, hvac_action: "idle", icon: "mdi:air-conditioner" });
add("input_number.jas", "70", { friendly_name: "Jas", min: 0, max: 100, step: 1, unit_of_measurement: "%" });
add("input_number.rychlost", "40", { friendly_name: "Rychlost", min: 0, max: 100, step: 1 });
add("input_boolean.party", "on", { friendly_name: "Párty mód" });
add("sensor.ventil", "64", { unit_of_measurement: "%", friendly_name: "Ventil" });

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const cases: [string, Record<string, unknown>][] = [
  ["Normální – topí, předvolby a režimy", { entity: "climate.obyvak", values: [{ attribute: "current_humidity", name: "Vlhkost", unit: "%" }] }],
  ["Druhý oblouk – otevření ventilu", { entity: "climate.obyvak", name: "Obývák", second: "entity", second_entity: "sensor.ventil", second_min: 0, second_max: 100, presets: false }],
  ["Zjednodušená – klimatizace chladí", { entity: "climate.loznice", layout: "compact" }],
  ["Zjednodušená s posuvníkem studená → teplá (návrh 37)", { entity: "climate.obyvak", layout: "compact", compact_slider: true, slider_color: "value" }],
  ["Minimalistická", { entity: "climate.koupelna", layout: "minimal" }],
  ["Vypnuto", { entity: "climate.pracovna" }],
  ["Rozsah od–do, ventilátor a výkyv", { entity: "climate.klima", presets: false }],
  ["Ecobee (7 režimů, předvolby, ventilátor)", { entity: "climate.ecobee" }],
  ["Návrh 32: režimy v nabídce (automaticky od 5)", { entity: "climate.ecobee", presets: false, modes: { display: "auto", fan: false, swing: false } }],
  ["Návrh 32: animace režimu Topí", { entity: "climate.obyvak", presets: false, modes: { rules: { heat: [{ value: "heat", animation: "pulse" }] } } }],
  ["Návrh 32: zjednodušená se svislým posuvníkem", { entity: "climate.obyvak", layout: "compact", compact_slider: true }],
];
const grid = document.getElementById("grid")!;
// Karta Režim s druhým obloukem a tlačítky − / + (společný základ).
{
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${w}px`;
  box.textContent = "Režim: druhý oblouk a − / +";
  const c = document.createElement("vi-mode-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-mode-card", entity: "input_boolean.party", dial_entity: "input_number.jas", second_entity: "input_number.rychlost", elements: { stepper: true }, presets: false, dial_inner_tokens: { "dial-style": "dots" } });
  box.appendChild(c);
  grid.appendChild(box);
}
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w}px`;
  box.textContent = name;
  const c = document.createElement("vi-thermostat-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-thermostat-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}
