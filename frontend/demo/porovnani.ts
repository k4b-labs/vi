// Ukázka bloků z porovnání karet (27. 11. 2026): stavové štítky (poloha nahoře / dole / vlevo /
// vpravo), tlačítka Za sebou, Minimalistická S / M / L, režimy ze skupin, svislé čáry, velikost ikony
// řádku v Entitách a v Topení posuvník, ikona při vypnutí a graf v Řádcích.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: "2026-11-27T09:12:00Z" });
add("climate.obyvak", "heat", { friendly_name: "Obývák", hvac_modes: ["off", "heat", "auto"], current_temperature: 21.6, temperature: 22, min_temp: 7, max_temp: 30, target_temp_step: 0.5, hvac_action: "heating" });
add("binary_sensor.okno", "on", { friendly_name: "Okno obývák" });
add("binary_sensor.baterie", "on", { friendly_name: "Baterie hlavice" });
add("input_boolean.dovolena", "off", { friendly_name: "Dovolená" });
add("binary_sensor.komfort", "on");
add("switch.zasuvka", "on", { friendly_name: "Zásuvka" });
add("sensor.prikon", "1840", { unit_of_measurement: "W", friendly_name: "Příkon" });
add("sensor.teplota", "21.6", { unit_of_measurement: "°C", friendly_name: "Teplota" });
add("sensor.vlhkost", "48", { unit_of_measurement: "%", friendly_name: "Vlhkost" });
add("sensor.co2", "612", { unit_of_measurement: "ppm", friendly_name: "CO₂" });
add("light.obyvak", "on", { friendly_name: "Obývák" });
add("sensor.venku", "-4.2", { unit_of_measurement: "°C", friendly_name: "Venku" });
add("sensor.tc_vykon", "0", { unit_of_measurement: "%" });
add("sensor.tc_tuv", "43.7", { unit_of_measurement: "°C" });
add("binary_sensor.tc_tuv_ohrev", "on");
add("number.tc_tuv_pozadovana", "48", { min: 30, max: 55, step: 1, unit_of_measurement: "°C" });
add("sensor.tc_dum", "22", { unit_of_measurement: "°C" });
add("number.tc_komfort", "22", { min: 15, max: 28, step: 0.5, unit_of_measurement: "°C" });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const STATUS = [
  { kind: "custom", entity: "binary_sensor.okno", name: "Okno otevřené", icon: "mdi:window-open-variant", color: "#35c6ff" },
  { kind: "custom", entity: "binary_sensor.baterie", name: "Slabá baterie", icon: "mdi:battery-alert", color: "#ffb43a" },
];
const TH = { entity: "climate.obyvak", status: STATUS };
const grid = document.getElementById("grid")!;
const show = (title: string, type: string, cfg: Record<string, unknown>, w = 380) => {
  const box = document.createElement("div");
  box.className = "item";
  const cap = document.createElement("div");
  cap.className = "cap";
  cap.textContent = title;
  const card = document.createElement(type) as Card;
  card.setConfig({ type: `custom:${type}`, ...cfg });
  card.hass = hass;
  const cell = document.createElement("div");
  cell.style.width = `${w}px`;
  cell.append(card);
  box.append(cap, cell);
  grid.append(box);
};
show("Termostat · štítky nahoře", "vi-thermostat-card", TH);
show("Termostat · štítky dole", "vi-thermostat-card", { ...TH, status_pos: "bottom" });
show("Termostat · štítky vlevo, jen ikony", "vi-thermostat-card", { ...TH, status_pos: "left", status_layout: "icons" });
show("Termostat · štítky vpravo", "vi-thermostat-card", { ...TH, status_pos: "right" });
show("Termostat · tlačítka Za sebou", "vi-thermostat-card", { entity: "climate.obyvak", buttons: { width: "inline" } });
show("Termostat · režimy ze skupin", "vi-thermostat-card", { entity: "climate.obyvak", mode_groups: [{ items: [{ name: "Dovolená", icon: "mdi:beach", entity: "input_boolean.dovolena", state: "on" }, { name: "Doma", icon: "mdi:home", entity: "input_boolean.dovolena", state: "off" }] }, { items: [{ name: "Komfort", icon: "mdi:sofa", entity: "binary_sensor.komfort", state: "on" }, { name: "Úspora", icon: "mdi:leaf", entity: "binary_sensor.komfort", state: "off" }] }] });
show("Přepínač · Minimalistická Malá", "vi-switch-card", { entity: "switch.zasuvka", layout: "minimal", minimal_size: "s" }, 180);
show("Přepínač · Minimalistická Střední", "vi-switch-card", { entity: "switch.zasuvka", layout: "minimal" }, 180);
show("Přepínač · Minimalistická Velká", "vi-switch-card", { entity: "switch.zasuvka", layout: "minimal", minimal_size: "l" }, 180);
show("Přepínač · štítek a svislé čáry v hodnotách", "vi-switch-card", { entity: "switch.zasuvka", values_dividers: true, values: [{ entity: "sensor.prikon" }, { entity: "sensor.teplota" }], status: [{ kind: "custom", entity: "binary_sensor.okno", name: "Přetížení", icon: "mdi:flash-alert", color: "#ff5d5d" }] });
show("Senzor · víc senzorů se svislými čarami", "vi-sensor-card", { entity: "sensor.teplota", entities: ["sensor.vlhkost", "sensor.co2"], values_dividers: true, graph: { show: false } });
show("Entity · větší ikona prvního řádku", "vi-entities-card", { rows: [{ entity: "sensor.venku", icon_size: 36, fonts: { value: { size: 26 } } }, "light.obyvak", "switch.zasuvka"] });
show("Topení · Řádky: posuvník, ikona při vypnutí, štítky dole", "vi-heating-card", {
  view: "list",
  status: [{ kind: "fault", entity: "binary_sensor.baterie", name: "Porucha" }],
  status_pos: "bottom",
  parts: [
    { id: "hp", type: "source", name: "Čerpadlo", run: { entity: "sensor.tc_vykon" }, value: { entity: "sensor.tc_vykon" }, icon_off: "mdi:sleep" },
    { id: "tuv", type: "dhw", name: "TUV", run: { entity: "binary_sensor.tc_tuv_ohrev" }, value: { entity: "sensor.tc_tuv" }, step: { entity: "number.tc_tuv_pozadovana", control: "slider" }, row: { graph: true } },
    { id: "house", type: "house", name: "Dům", value: { entity: "sensor.tc_dum" }, step: { entity: "number.tc_komfort" } },
  ],
});
