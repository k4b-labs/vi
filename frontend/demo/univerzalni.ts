// Ukázka a snímky Univerzální karty (?w=280|380|640, ?editor=1 editor): šablony textů, ikony, barvy a zvýraznění
// (server tu nahrazuje jednoduchá tabulka výsledků), hodnoty a předvolby, podoby, chybějící entita a karta bez entity.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() });
add("binary_sensor.vrata", "on", { friendly_name: "Garážová vrata", device_class: "garage_door" });
add("sensor.pradlo", "42", { friendly_name: "Pračka zbývá", unit_of_measurement: "min" });
add("light.obyvak", "on", { friendly_name: "Obývák", brightness: 180 });
add("sensor.teplota_venku", "3.4", { friendly_name: "Venku", unit_of_measurement: "°C", device_class: "temperature" });
add("binary_sensor.nedostupne", "unavailable", { friendly_name: "Čidlo" });

// Výsledky šablon (v HA je vykreslí server).
const R: Record<string, string> = {
  "Ahoj, {{ user }}": "Ahoj, Jano",
  "{{ states('sensor.teplota_venku') }} °C venku · {{ now().strftime('%H:%M') }}": "3,4 °C venku · 7:42",
  "{{ 'Vrata otevřená' if is_state(entity, 'on') else 'Vrata zavřená' }}": "Vrata otevřená",
  "{{ 'mdi:garage-open' if is_state(entity, 'on') else 'mdi:garage' }}": "mdi:garage-open",
  "{{ 'orange' if is_state(entity, 'on') else '' }}": "orange",
  "{{ is_state(entity, 'on') }}": "True",
  "Otevřeno {{ relative_time(states[entity].last_changed) }}": "Otevřeno 12 minut",
  "Pračka": "Pračka",
  "Hotovo za {{ states('sensor.pradlo') }} min": "Hotovo za 42 min",
  "{{ states('sensor.pradlo') | int > 0 }}": "True",
};
const connection = {
  subscribeMessage: async (cb: (m: { result: string }) => void, msg: { template: string }) => {
    setTimeout(() => cb({ result: R[msg.template] ?? "?" }), 0);
    return async () => undefined;
  },
};
const hass = { language: q.get("lang") ?? "cs", states, entities: {}, devices: {}, user: { name: "Jana" }, themes: { darkMode: true }, connection, callService: async () => undefined, callWS: async () => ({}) };
const vrata = {
  entity: "binary_sensor.vrata",
  primary: "{{ 'Vrata otevřená' if is_state(entity, 'on') else 'Vrata zavřená' }}",
  secondary: "Otevřeno {{ relative_time(states[entity].last_changed) }}",
  icon: "{{ 'mdi:garage-open' if is_state(entity, 'on') else 'mdi:garage' }}",
  icon_color: "{{ 'orange' if is_state(entity, 'on') else '' }}",
  active: "{{ is_state(entity, 'on') }}",
};
const cases: [string, Record<string, unknown>][] = [
  ["Uvítání (bez entity)", { primary: "Ahoj, {{ user }}", secondary: "{{ states('sensor.teplota_venku') }} °C venku · {{ now().strftime('%H:%M') }}", icon: "mdi:home" }],
  ["Vrata: text, ikona a barva ze šablony", vrata],
  ["Pračka s hodnotami", { primary: "Pračka", secondary: "Hotovo za {{ states('sensor.pradlo') }} min", icon: "mdi:washing-machine", active: "{{ states('sensor.pradlo') | int > 0 }}", values: [{ entity: "sensor.pradlo" }, { entity: "sensor.teplota_venku" }] }],
  ["Světlo s posuvníkem", { entity: "light.obyvak", primary: "Obývák", slider_entity: "light.obyvak", elements: { power_button: true } }],
  ["Zjednodušená", { ...vrata, layout: "compact" }],
  ["Minimalistická", { ...vrata, layout: "minimal" }],
  ["Nedostupná", { entity: "binary_sensor.nedostupne" }],
  ["Chybějící entita", { entity: "binary_sensor.neexistuje" }],
  ["Prázdná", {}],
];
const grid = document.getElementById("grid")!;
const make = (tag: string, cfg: Record<string, unknown>) => {
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-template-card", ...cfg });
  return c;
};
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  box.appendChild(make("vi-template-card-editor", vrata));
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    box.appendChild(make("vi-template-card", cfg));
    grid.appendChild(box);
  }
