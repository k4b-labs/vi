// Ukázka a snímky karty Rekuperace (?w=280|380|640, ?editor=1 editor): jednotka s entitami u zařízení (teploty,
// účinnost, filtr, bypass, CO₂), Boost, zanesený filtr, porucha, vypnuto, zjednodušená a minimalistická podoba.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const entities: Record<string, { device_id?: string; translation_key?: string }> = {};
const devices: Record<string, { name?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string) => {
  states[id] = { entity_id: id, state, attributes, last_changed: new Date(Date.now() - 2 * 3600 * 1000).toISOString() };
  if (device) entities[id] = { device_id: device };
};

function unit(p: string, name: string, o: { on?: boolean; pct?: number; preset?: string; filter?: number; bypass?: boolean; fault?: boolean; co2?: number; sup?: number } = {}) {
  devices[p] = { name };
  add(`fan.${p}`, o.on === false ? "off" : "on", { friendly_name: name, percentage: o.pct ?? 40, percentage_step: Number(q.get("step") ?? 10), preset_modes: ["auto", "boost", "away", "night"], preset_mode: o.preset ?? "auto" }, p);
  const t = (k: string, v: number) => add(`sensor.${p}_${k}_air_temperature`, String(v), { unit_of_measurement: "°C", device_class: "temperature", friendly_name: `${name} ${k}` }, p);
  t("outdoor", -2.5);
  t("supply", o.sup ?? 17.8);
  t("extract", 22.1);
  t("exhaust", 3.4);
  add(`sensor.${p}_filter_remaining`, String(o.filter ?? 74), { unit_of_measurement: "%", friendly_name: `${name} Filtr` }, p);
  add(`binary_sensor.${p}_bypass`, o.bypass ? "on" : "off", { friendly_name: `${name} Bypass` }, p);
  add(`binary_sensor.${p}_problem`, o.fault ? "on" : "off", { device_class: "problem", friendly_name: `${name} Porucha` }, p);
  add(`sensor.${p}_co2`, String(o.co2 ?? 640), { unit_of_measurement: "ppm", device_class: "carbon_dioxide", friendly_name: `${name} CO₂` }, p);
  add(`sensor.${p}_humidity`, "48", { unit_of_measurement: "%", device_class: "humidity", friendly_name: `${name} Vlhkost` }, p);
}
unit("rekuperace", "Rekuperace");
unit("boost", "Rekuperace", { pct: 100, preset: "boost", co2: 1180 });
unit("filtr", "Rekuperace", { filter: 6 });
unit("porucha", "Rekuperace", { fault: true, bypass: true });
unit("vypnuta", "Rekuperace", { on: false });
unit("dlouha", "Rodinný dům – větrání s rekuperací a předehřevem", { pct: 60 });
add("fan.nedostupna", "unavailable", { friendly_name: "Chalupa" });
add("switch.boost", "off", { friendly_name: "Boost 60 min" });

const schema = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220"><rect width="400" height="220" fill="#151c26"/><rect x="140" y="30" width="120" height="160" rx="10" fill="#1d2735" stroke="#3a4a60"/><path d="M170 60 L230 120 L170 180 M230 60 L170 120 L230 180" stroke="#4a5a70" stroke-width="3" fill="none"/></svg>')}`;
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, entities, devices, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };

const cases: [string, Record<string, unknown>][] = [
  ["Výchozí karta", { entity: "fan.rekuperace" }],
  ["Boost a vysoké CO₂", { entity: "fan.boost" }],
  ["Schéma Obrázek (výchozí od Vi)", { entity: "fan.rekuperace", schema: "image" }],
  ["Schéma Obrázek, bypass otevřený", { entity: "fan.porucha", schema: "image" }],
  ["Zanesený filtr", { entity: "fan.filtr" }],
  ["Porucha a bypass", { entity: "fan.porucha" }],
  ["Vypnuto", { entity: "fan.vypnuta" }],
  ["Bez teplot, vlastní Boost", { entity: "fan.rekuperace", show_temps: false, boost_entity: "switch.boost" }],
  ["Bez hledání entit", { entity: "fan.rekuperace", auto_find: false }],
  ["Schéma Obrázek s cestami vzduchu", { entity: "fan.rekuperace", schema: "image", picture_card: { image: schema, flows: [{ id: "f1", points: [[2, 25], [35, 25], [50, 50]], color: "#35c6ff" }, { id: "f2", points: [[50, 50], [65, 75], [98, 75]], color: "#ff8a3a" }], marks: [{ id: "m1", own: true, entity: "sensor.rekuperace_outdoor_air_temperature", x: 12, y: 15, show: "value" }, { id: "m2", own: true, entity: "binary_sensor.rekuperace_bypass", x: 50, y: 12, show: "icon", icon: "mdi:swap-horizontal-bold" }] } }],
  ["Zjednodušená", { entity: "fan.rekuperace", layout: "compact" }],
  ["Minimalistická", { entity: "fan.rekuperace", layout: "minimal" }],
  ["Nedostupná", { entity: "fan.nedostupna" }],
  ["Chybějící entita", { entity: "fan.neexistuje" }],
  ["Bez entity", {}],
  ["Dlouhý název", { entity: "fan.dlouha" }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-ventilation-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-ventilation-card", entity: "fan.rekuperace", boost_entity: "switch.boost" });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-ventilation-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-ventilation-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
