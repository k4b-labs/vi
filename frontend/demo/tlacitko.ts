// Ukázka a snímky karty One button (?w=…): ikona, stav, ikona i stav, s názvem, vypnuto, nedostupné.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
add("light.obyvak", "on", { friendly_name: "Obývák", icon: "vi:lamp-table", brightness: 180, color_temp_kelvin: 3000, supported_color_modes: ["color_temp"] });
add("light.lozni", "off", { friendly_name: "Ložnice", icon: "vi:lamp-floor" });
add("switch.zasuvka", "on", { friendly_name: "Zásuvka", icon: "mdi:power-socket-eu" });
add("sensor.venku", "4.7", { friendly_name: "Venku", unit_of_measurement: "°C", icon: "mdi:thermometer" });
add("fan.vetrak", "unavailable", { friendly_name: "Větrák" });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };
const cases: [string, Record<string, unknown>][] = [
  ["Ikona (zapnuto)", { entity: "light.obyvak" }],
  ["Ikona (vypnuto)", { entity: "light.lozni" }],
  ["S názvem", { entity: "switch.zasuvka", show_name: true }],
  ["Stav", { entity: "sensor.venku", show: "state" }],
  ["Ikona i stav", { entity: "sensor.venku", show: "both", show_name: true }],
  ["Nedostupné", { entity: "fan.vetrak" }],
  ["Celá šířka, ikona a stav", { entity: "switch.zasuvka", show: "both", width: "full" }],
  ["Celá šířka, vypnuto, jen název", { entity: "light.lozni", width: "full" }],
  ["Celá šířka, stav místo ikony", { entity: "sensor.venku", show: "state", width: "full" }],
  ["Polovina", { entity: "sensor.venku", show: "both", width: "half" }],
  ["Celá šířka, obrys karty", { entity: "light.obyvak", show: "both", width: "full", inherit_style: false, style: { "radius-button-from": "card" } }],
];
const grid = document.getElementById("grid")!;
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = cfg.width === "full" ? "440px" : cfg.width === "half" ? "215px" : "110px";
  box.textContent = name;
  const c = document.createElement("vi-button-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-button-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}
