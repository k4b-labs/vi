// Skupiny karet (Vertical / Horizontal): bez ohraničení, s ohraničením, vnořená skupina, šířky karet
// a zmenšení širokých karet v Horizontal – na tmavém a bílém pozadí (22. 11. 2026).
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown>) => (states[id] = { entity_id: id, state, attributes });
add("light.obyvak", "on", { friendly_name: "Obývák", icon: "vi:lamp-table", supported_color_modes: ["color_temp", "hs"], color_mode: "color_temp", brightness: 180, color_temp_kelvin: 3000, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 });
add("light.kuchyn", "off", { friendly_name: "Kuchyň", supported_color_modes: ["brightness"] });
add("switch.zasuvka", "on", { friendly_name: "Zásuvka", icon: "mdi:power-socket-eu" });
add("sensor.venku", "4.7", { friendly_name: "Venku", unit_of_measurement: "°C", icon: "mdi:thermometer" });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const light = (e = "light.obyvak", extra: Record<string, unknown> = {}) => ({ type: "custom:vi-light-card", entity: e, ...extra });
const btn = (e: string) => ({ type: "custom:vi-button-card", entity: e, show_name: true });
const cases: [string, Record<string, unknown>][] = [
  ["Vertical: Světlo + 4 tlačítka (čtvrtiny)", { type: "custom:vi-vertical-stack-card", cards: [light("light.obyvak", { layout: "compact" }), btn("switch.zasuvka"), btn("sensor.venku"), btn("light.kuchyn"), btn("light.obyvak")] }],
  ["Vertical s ohraničením", { type: "custom:vi-vertical-stack-card", borders: true, cards: [light("light.obyvak", { layout: "compact" }), btn("switch.zasuvka"), btn("sensor.venku")] }],
  ["Horizontal: 2 Světla (zmenšená)", { type: "custom:vi-horizontal-stack-card", cards: [light(), light("light.kuchyn")] }],
  ["Horizontal s ohraničením: Světlo + tlačítko", { type: "custom:vi-horizontal-stack-card", borders: true, cards: [light(), btn("switch.zasuvka")] }],
  ["Vertical ve kterém je Horizontal", { type: "custom:vi-vertical-stack-card", cards: [light("light.obyvak", { layout: "compact" }), { type: "custom:vi-horizontal-stack-card", cards: [light(), light("light.kuchyn")] }] }],
  ["Polovina a polovina (width: half)", { type: "custom:vi-vertical-stack-card", cards: [light("light.obyvak", { layout: "compact", width: "half" }), light("light.kuchyn", { layout: "compact", width: "half" })] }],
];
const grid = document.getElementById("grid")!;
grid.style.gridTemplateColumns = "220px 420px 420px";
for (const [name, cfg] of cases) {
  const h = document.createElement("div");
  h.className = "row";
  h.textContent = name;
  grid.appendChild(h);
  for (const bg of ["black", "white"]) {
    const cell = document.createElement("div");
    cell.className = `cell ${bg}`;
    const c = document.createElement(String(cfg.type).replace("custom:", "")) as Card;
    c.setConfig(cfg);
    c.hass = hass;
    cell.appendChild(c);
    grid.appendChild(cell);
  }
}
