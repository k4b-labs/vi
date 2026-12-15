// Kontrola všech kombinací stylů hlavního a druhého oblouku (24. 11. 2026: nesmí se překrývat).
// ?main=<styl> ukáže jeden hlavní styl se všemi druhými; bez něj mřížku všech dvojic (?knob=line…).
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };
const STYLES = ["vi", "ruler", "radio", "gauge", "segments", "dots", "fine", "numbers", "duo", "bars", "neumorph", "metal"];
const q = new URLSearchParams(location.search);
const mains = q.get("main") ? [q.get("main")!] : STYLES;
const states = {
  "climate.t": { entity_id: "climate.t", state: "heat", attributes: { friendly_name: "T", min_temp: 7, max_temp: 35, target_temp_step: 0.5, temperature: 28, current_temperature: 15.6, hvac_action: "heating", hvac_modes: ["heat", "off"] } },
  "sensor.v": { entity_id: "sensor.v", state: "40", attributes: {} },
};
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };
const grid = document.getElementById("grid")!;
for (const m of mains)
  for (const s2 of STYLES) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${Number(q.get("w") ?? 220)}px`;
    box.textContent = `${m} + ${s2}`;
    const c = document.createElement("vi-thermostat-card") as Card;
    c.hass = hass;
    c.setConfig({
      type: "custom:vi-thermostat-card",
      entity: "climate.t",
      second: "entity",
      second_entity: "sensor.v",
      presets: false,
      modes: { show: false },
      elements: { stepper: false, power_button: false },
      texts: { name: false, state: false },
      style: { "dial-style": m, ...(q.get("knob") ? { "dial-knob": q.get("knob")! } : {}), ...(q.get("ticks") ? { "dial-scale": "ticks" } : {}) },
      dial_inner_tokens: { "dial-style": s2, ...(q.get("knob2") ? { "dial-knob": q.get("knob2")! } : {}) },
    });
    box.appendChild(c);
    grid.appendChild(box);
  }
