// Ukázka a snímky Obrázkové karty (?w=280|380|640, ?editor=1 editor): pokoj se světly, vrstvy, hodnoty,
// tlačítka a štítek, název a štítky, malé podoby, bez obrázku, chybějící entity.
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
add("light.lampa", "on", { friendly_name: "Lampa", brightness: 220 });
add("switch.tv", "off", { friendly_name: "Televize" });
add("sensor.teplota", "21.4", { friendly_name: "Teplota", unit_of_measurement: "°C", device_class: "temperature" });
add("sensor.vlhkost", "unavailable", { friendly_name: "Vlhkost vzduchu v obývacím pokoji", unit_of_measurement: "%" });

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const layers = [
  { image: "vi-sample:lampa", entity: "light.lampa" },
  { image: "vi-sample:tv", entity: "switch.tv" },
];
const marks = [
  { id: "m1", kind: "button", entity: "light.lampa", icon: "mdi:floor-lamp", x: 83, y: 50 },
  { id: "m2", kind: "button", entity: "switch.tv", icon: "mdi:television", x: 68, y: 26 },
  { id: "m3", entity: "sensor.teplota", icon: "mdi:thermometer", x: 22, y: 12 },
];
const base = { image: "vi-sample", layers, marks };

const cases: [string, Record<string, unknown>][] = [
  ["Pokoj", base],
  ["Název, štítek a dlouhá hodnota", { ...base, name: "Obývací pokoj", marks: [...marks, { id: "m4", entity: "sensor.vlhkost", x: 36, y: 88 }, { id: "m5", kind: "label", name: "Gauč", x: 25, y: 68 }] }],
  ["Zjednodušená", { ...base, name: "Obývací pokoj", layout: "compact" }],
  ["Minimalistická", { ...base, layout: "minimal" }],
  ["Bez obrázku", {}],
  ["Chybějící entity", { image: "vi-sample", layers: [{ image: "vi-sample:lampa", entity: "light.neni" }], marks: [{ id: "m1", entity: "sensor.neni", x: 40, y: 30 }, { id: "m2", kind: "button", entity: "switch.neni", x: 70, y: 60 }] }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-picture-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-picture-card", name: "Obývací pokoj", ...base });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 220) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-picture-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-picture-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
