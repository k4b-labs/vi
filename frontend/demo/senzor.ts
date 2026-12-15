// Ukázka a snímky karty Senzor (?w=280|380|640): teplota s grafem a prahy, dveře s pruhy, vlhkost
// v jednom řádku, minimalistická, nedostupné, více senzorů vedle sebe a v jednom grafu.
// Historie je vymyšlená (hass.callWS vrací body za posledních 24 h).
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const now = Date.now();
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, min = 30) =>
  (states[id] = { entity_id: id, state, attributes, last_changed: new Date(now - min * 60_000).toISOString() });
add("sensor.obyvak_teplota", "22.4", { friendly_name: "Obývák", unit_of_measurement: "°C", device_class: "temperature", icon: "mdi:thermometer" });
add("sensor.venku", "5.1", { friendly_name: "Venku", unit_of_measurement: "°C", icon: "mdi:thermometer" });
add("sensor.vlhkost", "48", { friendly_name: "Vlhkost", unit_of_measurement: "%", icon: "mdi:water-percent" });
add("sensor.co2", "1480", { friendly_name: "CO₂", unit_of_measurement: "ppm", icon: "mdi:molecule-co2" });
add("binary_sensor.dvere", "off", { friendly_name: "Vchodové dveře", device_class: "door", icon: "mdi:door-closed" }, 12);
add("sensor.tlak", "1013", { friendly_name: "Tlak", unit_of_measurement: "hPa", device_class: "pressure" });
add("sensor.nedostupny", "unavailable", { friendly_name: "CO₂ ložnice", icon: "mdi:molecule-co2" });

const wave = (base: number, amp: number, k: number) =>
  Array.from({ length: 49 }, (_, i) => ({ s: String(Math.round((base + amp * Math.sin(i / 7 + k) + (i / 48) * amp) * 10) / 10), lu: (now - (48 - i) * 30 * 60_000) / 1000 }));
const hist: Record<string, { s: string; lu: number }[]> = {
  "sensor.obyvak_teplota": wave(21.2, 0.8, 0),
  "sensor.venku": wave(3, 2.5, 2),
  "sensor.vlhkost": wave(46, 4, 1),
  "sensor.co2": Array.from({ length: 49 }, (_, i) => ({ s: String(600 + i * 18), lu: (now - (48 - i) * 30 * 60_000) / 1000 })),
  "binary_sensor.dvere": Array.from({ length: 24 }, (_, i) => ({ s: i % 5 === 2 || i % 7 === 0 ? "on" : "off", lu: (now - (24 - i) * 3600_000) / 1000 })),
};
const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  themes: { darkMode: true },
  callService: async () => undefined,
  callWS: async (m: { entity_ids: string[] }) => Object.fromEntries(m.entity_ids.map((id) => [id, hist[id] ?? []])),
};

const th = [
  { value: 19, color: "#35c6ff" },
  { value: 21, color: "#ffb43a" },
  { value: 24, color: "#ff4f4f" },
];
const cases: [string, Record<string, unknown>][] = [
  ["Teplota s grafem a prahy", { entity: "sensor.obyvak_teplota", thresholds: th, decimals: 1 }],
  ["Osy X a Y (mřížka, časy)", { entity: "sensor.obyvak_teplota", name: "Obývák", decimals: 1, graph: { y_axis: "grid", x_axis: "time", kind: "line" } }],
  ["Mřížka 2 × 2 (rovná čára u tlaku)", { entity: "sensor.obyvak_teplota", name: "Ložnice", entities: ["sensor.vlhkost", { entity: "sensor.co2", name: "CO₂" }, "sensor.tlak"], multi: "grid", thresholds: th }],
  ["Jen graf", { entity: "sensor.obyvak_teplota", layout: "graph", thresholds: th }],
  ["Stupnice s ideální zónou (návrh 37)", { entity: "sensor.vlhkost", name: "Vlhkost", range: true }],
  ["Stupnice u více senzorů (návrh 37)", { entity: "sensor.obyvak_teplota", name: "Ovzduší", entities: [{ entity: "sensor.vlhkost", range: true }, { entity: "sensor.co2", name: "CO₂", range: true }], range: true }],
  ["Jen grafy – mřížka 2 × 2", { entity: "sensor.obyvak_teplota", layout: "graph", entities: ["sensor.vlhkost", "sensor.co2", "sensor.venku"], multi: "grid" }],
  ["Binární senzor – dveře", { entity: "binary_sensor.dvere", icon: "mdi:door-open", icon_off: "mdi:door-closed" }],
  ["Zjednodušená", { entity: "sensor.vlhkost", layout: "compact" }],
  ["Minimalistická", { entity: "sensor.venku", layout: "minimal", decimals: 1 }],
  ["Nedostupné", { entity: "sensor.nedostupny" }],
  ["Více senzorů vedle sebe", { entity: "sensor.obyvak_teplota", name: "Obývák", entities: ["sensor.vlhkost", { entity: "sensor.co2", name: "CO₂" }], thresholds: th }],
  ["Čáry v jednom grafu + Další hodnoty", { entity: "sensor.obyvak_teplota", name: "Uvnitř a venku", entities: [{ entity: "sensor.venku", name: "Venku" }], multi: "graph", graph: { kind: "line" }, values: [{ attribute: "stat_min", name: "Minimum" }, { attribute: "stat_max", name: "Maximum" }, { attribute: "stat_mean", name: "Průměr" }] }],
];
const grid = document.getElementById("grid")!;
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w}px`;
  box.textContent = name;
  const c = document.createElement("vi-sensor-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-sensor-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}
