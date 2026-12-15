// Ukázka a snímky karty Bazén (?w=280|380|640, ?editor=1 editor): bazén s hlavním vypínačem, režimem Jen filtrace,
// filtrace a dvě spirály s ručním režimem, požadovaná teplota, teploty, graf s výkonem ohřevu), měření vody
// (pH, ORP, chlor, mimo rozsah), noční klid, zjednodušená a minimalistická podoba, nedostupná, dlouhé názvy.
// Historie je vymyšlená (hass.callWS vrací body za posledních 24 h).
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const now = Date.now();
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, minAgo = 30) =>
  (states[id] = { entity_id: id, state, attributes, last_changed: new Date(now - minAgo * 60_000).toISOString() });
const T = { unit_of_measurement: "°C", device_class: "temperature" };
add("sensor.bazen_teplota_vystup", "28.4", { friendly_name: "Bazén teplota výstup", ...T });
add("sensor.bazen_teplota_vstup", "30.1", { friendly_name: "Přítok", ...T });
add("sensor.bazen_teplota_vzduch", "24.6", { friendly_name: "Vzduch", ...T });
add("input_number.bazen_pozadovana_teplota", "29", { friendly_name: "Požadovaná teplota bazénu", min: 20, max: 34, step: 0.5, unit_of_measurement: "°C" });
add("input_boolean.bazen_automatika", "on", { friendly_name: "Automatizace bazénu" });
add("input_boolean.bazen_jen_filtrace", "off", { friendly_name: "Pouze filtrace" });
add("switch.bazen_filtrace", "on", { friendly_name: "Filtrace" }, 200);
add("input_boolean.bazen_filtrace_rucne", "off", { friendly_name: "Filtrace ručně" });
add("switch.bazen_ohrev_1", "on", { friendly_name: "1. vyhřívání" });
add("input_boolean.bazen_ohrev_1_rucne", "on", { friendly_name: "1. spirála ručně" });
add("switch.bazen_ohrev_2", "off", { friendly_name: "2. vyhřívání" });
add("input_boolean.bazen_ohrev_2_rucne", "off", { friendly_name: "2. spirála ručně" });
add("sensor.bazen_vykon_ohrevu", "3000", { friendly_name: "Ohřev", unit_of_measurement: "W", device_class: "power" });
add("sensor.bazen_ph", "7.25", { friendly_name: "Bazén pH", device_class: "ph" });
add("sensor.bazen_orp", "585", { friendly_name: "Bazén ORP", unit_of_measurement: "mV" });
add("sensor.bazen_chlor", "1.4", { friendly_name: "Bazén chlor", unit_of_measurement: "mg/l" });
add("sensor.bazen_sul", "4200", { friendly_name: "Bazén sůl", unit_of_measurement: "mg/l" });
add("switch.bazen_svetlo", "off", { friendly_name: "Světlo v bazénu" });
add("light.bazen_svetla", "on", { friendly_name: "Světla v bazénu", rgb_color: [60, 120, 255] });
add("sensor.bazen_pryc", "unavailable", { friendly_name: "Bazén" });
add("switch.dlouhy", "on", { friendly_name: "Protiproud s dlouhým názvem u terasy" });

const series = (base: number, amp: number, k = 0) =>
  Array.from({ length: 49 }, (_, i) => ({ s: String(Math.round((base + amp * Math.sin(i / 7 + k) + (i / 48) * amp) * 10) / 10), lu: (now - (48 - i) * 30 * 60_000) / 1000 }));
const hist: Record<string, { s: string; lu: number }[]> = {
  "sensor.bazen_teplota_vystup": series(27, 0.8),
  "sensor.bazen_vykon_ohrevu": Array.from({ length: 49 }, (_, i) => ({ s: String(i > 18 && i < 34 ? (i > 24 && i < 30 ? 6000 : 3000) : 0), lu: (now - (48 - i) * 30 * 60_000) / 1000 })),
};
const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  themes: { darkMode: true },
  callService: async () => undefined,
  callWS: async (m: { entity_ids: string[] }) => Object.fromEntries(m.entity_ids.map((id) => [id, hist[id] ?? []])),
};

const full = {
  name: "Bazén",
  entity: "input_boolean.bazen_automatika",
  water_entity: "sensor.bazen_teplota_vystup",
  slider_entity: "input_number.bazen_pozadovana_teplota",
  values: [
    { entity: "sensor.bazen_teplota_vzduch", icon: "mdi:weather-partly-cloudy" },
    { entity: "sensor.bazen_teplota_vstup", icon: "mdi:arrow-right-bottom" },
  ],
  devices: [
    { entity: "switch.bazen_filtrace", name: "Filtrace", mode_entity: "input_boolean.bazen_filtrace_rucne", kind: "pump" },
    { entity: "switch.bazen_ohrev_1", name: "1. vyhřívání", mode_entity: "input_boolean.bazen_ohrev_1_rucne", kind: "heater" },
    { entity: "switch.bazen_ohrev_2", name: "2. vyhřívání", mode_entity: "input_boolean.bazen_ohrev_2_rucne", kind: "heater" },
    { entity: "input_boolean.bazen_jen_filtrace", name: "Pouze filtrace", kind: "mode" },
  ],
  confirm: { turn_on: true, turn_off: true },
  confirm_hours: { from: "20:00", to: "07:00", text: "Je noční klid ({from}–{to}).", chip: true },
  status: [{ kind: "custom", entity: "switch.bazen_filtrace", for_hours: 3, name: "Filtrace běží {hours} h", icon: "mdi:timer-alert-outline", color: "var(--vi-status-warn, #ffb43a)" }],
  heat_power_entity: "sensor.bazen_vykon_ohrevu",
  mini_graph: { show: true },
};
const chem = ["sensor.bazen_ph", "sensor.bazen_orp", "sensor.bazen_chlor"];

const cases: [string, Record<string, unknown>][] = [
  ["Bazén s ruční volbou", full],
  ["Měření vody (ORP nízko)", { water_entity: "sensor.bazen_teplota_vystup", sensors: [...chem, "sensor.bazen_sul"], devices: ["switch.bazen_filtrace", "switch.bazen_svetlo"] }],
  ["Jen teplota a filtrace", { water_entity: "sensor.bazen_teplota_vystup", devices: ["switch.bazen_filtrace"] }],
  ["Vše + měření", { ...full, sensors: chem }],
  ["Zjednodušená", { ...full, layout: "compact" }],
  ["Návrh 36: schéma Potrubí", { ...full, sensors: chem, schema: "pipes" }],
  ["Návrh 36: Obrázek, světlo zhasnuté", { ...full, sensors: chem, schema: "image", devices: [...full.devices, { entity: "switch.bazen_svetlo", kind: "light" }] }],
  ["Návrh 36: Obrázek, světla svítí", { ...full, sensors: chem, schema: "image", devices: [...full.devices, { entity: "light.bazen_svetla", kind: "light" }] }],
  ["Návrh 36: Obrázek, fotka jako pozadí", { ...full, sensors: chem, schema: "image", image_background: true, devices: [...full.devices, { entity: "light.bazen_svetla", kind: "light" }] }],
  ["Minimalistická", { ...full, layout: "minimal" }],
  ["Nedostupná", { water_entity: "sensor.bazen_pryc", devices: ["switch.bazen_filtrace"] }],
  ["Dlouhé názvy", { name: "Bazén na zahradě za domem u terasy", water_entity: "sensor.bazen_teplota_vystup", devices: ["switch.dlouhy", "switch.bazen_filtrace", { entity: "switch.bazen_ohrev_1", name: "Tepelné čerpadlo bazénu" }] }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-pool-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-pool-card", ...full, sensors: chem, ...(q.get("schema") ? { schema: q.get("schema") } : {}) });
  box.appendChild(ed);
  grid.appendChild(box);
  // Náhled jako v editoru HA (hui-card-preview): tažení dlaždic a kreslení ploch.
  const pv = document.createElement("hui-card-preview");
  pv.className = "item";
  (pv as HTMLElement).style.width = `${w}px`;
  const card = document.createElement("vi-pool-card") as Card;
  card.hass = hass;
  card.setConfig({ type: "custom:vi-pool-card", ...full, sensors: chem, ...(q.get("schema") ? { schema: q.get("schema") } : {}) });
  ed.addEventListener("config-changed", (e) => {
    const cfg = (e as CustomEvent<{ config: Record<string, unknown> }>).detail.config;
    card.setConfig(cfg);
    ed.setConfig(cfg);
    (window as unknown as { lastCfg: unknown }).lastCfg = cfg;
  });
  pv.appendChild(card);
  grid.appendChild(pv);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-pool-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-pool-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
