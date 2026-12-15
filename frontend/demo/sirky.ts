// Všechny karty Vi ve všech podobách a šířkách sekce HA (připomínka 166): nad každou kartou
// název karty, podoba a šířka. Auto = šířka podle obsahu (getGridOptions), ostatní = volba Šířka
// v Rozložení; šířka, kterou podoba neunese, se zvětší na nejmenší možnou (je to u ní napsané).
// ?section=500 (výchozí, sekce HA na počítači) nebo jiná šířka sekce v px.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void; getGridOptions?(): { columns?: number | string } };

const section = Number(new URLSearchParams(location.search).get("section") ?? 500);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: "2026-11-26T09:12:00Z" });
add("input_boolean.party", "on", { friendly_name: "Párty mód", icon: "mdi:party-popper" });
add("input_number.jas", "70", { min: 0, max: 100, step: 1, unit_of_measurement: "%", friendly_name: "Max. jas" });
add("light.obyvak", "on", { friendly_name: "Obývák", brightness: 180, supported_color_modes: ["brightness"], color_mode: "brightness" });
add("switch.zasuvka", "on", { friendly_name: "Zásuvka" });
add("sensor.teplota", "21.6", { friendly_name: "Teplota obývák", unit_of_measurement: "°C", device_class: "temperature" });
add("sensor.vlhkost", "48", { friendly_name: "Vlhkost", unit_of_measurement: "%", device_class: "humidity" });
add("climate.obyvak", "heat", { friendly_name: "Obývák", hvac_modes: ["off", "heat", "auto"], current_temperature: 21.6, temperature: 22, min_temp: 7, max_temp: 30, target_temp_step: 0.5, hvac_action: "heating", preset_modes: ["comfort", "eco"], preset_mode: "comfort" });
add("media_player.obyvak", "playing", { friendly_name: "Obývák", volume_level: 0.4, media_title: "Skladba", media_artist: "Interpret", supported_features: 65535 });
add("sensor.tc_venkovni_teplota", "-4.2", { unit_of_measurement: "°C", friendly_name: "Venkovní teplota" });
add("sensor.tc_vykon", "62", { unit_of_measurement: "%" });
add("sensor.tc_tuv_teplota", "43.7", { unit_of_measurement: "°C" });
add("binary_sensor.tc_tuv_ohrev", "on");
add("sensor.tc_akumulacni_nadrz_teplota", "34.7", { unit_of_measurement: "°C" });
add("binary_sensor.tc_stav_zobrazeni_an", "on");
add("sensor.tc_dum_teplota", "22", { unit_of_measurement: "°C" });
add("binary_sensor.tc_topeni_okruh_1_aktivni", "on");
add("switch.tc_nocni_rezim", "on", { friendly_name: "Noční režim" });
add("number.tc_ekv_voda_horni", "40", { min: 25, max: 55, step: 1 });
add("number.tc_ekv_voda_spodni", "28", { min: 20, max: 40, step: 1 });
add("number.tc_ekv_venkovni_spodni", "-20", { min: -30, max: 0, step: 1 });
add("number.tc_ekv_venkovni_horni", "17", { min: 5, max: 25, step: 1 });
add("number.tc_ekv_korekce", "1", { min: -5, max: 5, step: 0.5 });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const HEAT = {
  name: "Topení",
  outdoor_entity: "sensor.tc_venkovni_teplota",
  parts: [
    { id: "hp", type: "source", name: "Čerpadlo", run: { entity: "sensor.tc_vykon" }, value: { entity: "sensor.tc_vykon" } },
    { id: "tuv", type: "dhw", name: "TUV", run: { entity: "binary_sensor.tc_tuv_ohrev" }, value: { entity: "sensor.tc_tuv_teplota" } },
    { id: "an", type: "buffer", name: "Akumulace", run: { entity: "binary_sensor.tc_stav_zobrazeni_an" }, value: { entity: "sensor.tc_akumulacni_nadrz_teplota" } },
    { id: "house", type: "house", name: "Dům", run: { entity: "binary_sensor.tc_topeni_okruh_1_aktivni" }, value: { entity: "sensor.tc_dum_teplota" } },
  ],
  buttons: [{ entity: "switch.tc_nocni_rezim", name: "Noční režim", icon: "mdi:weather-night", color: "#b388ff" }],
};
const CURVE = { outdoor_entity: "sensor.tc_venkovni_teplota", water_high: "number.tc_ekv_voda_horni", water_low: "number.tc_ekv_voda_spodni", outdoor_low: "number.tc_ekv_venkovni_spodni", outdoor_high: "number.tc_ekv_venkovni_horni", correction: "number.tc_ekv_korekce" };

// [název karty, typ, [podoba, konfigurace][]]
const CARDS: [string, string, [string, Record<string, unknown>][]][] = [
  ["Režim", "vi-mode-card", [["Normální", { entity: "input_boolean.party", dial_entity: "input_number.jas" }], ["Jednoduchá", { entity: "input_boolean.party", dial_entity: "input_number.jas", layout: "compact" }], ["Minimalistická", { entity: "input_boolean.party", layout: "minimal" }]]],
  ["Světlo", "vi-light-card", [["Normální", { entity: "light.obyvak" }]]],
  ["Tlačítko", "vi-button-card", [["Normální", { entity: "switch.zasuvka" }]]],
  ["Přepínač", "vi-switch-card", [["Normální", { entity: "switch.zasuvka" }], ["Jednoduchá", { entity: "switch.zasuvka", layout: "compact" }], ["Minimalistická", { entity: "switch.zasuvka", layout: "minimal" }]]],
  ["Senzor", "vi-sensor-card", [["Normální", { entity: "sensor.teplota" }], ["Jednoduchá", { entity: "sensor.teplota", layout: "compact" }], ["Graf", { entity: "sensor.teplota", layout: "graph" }], ["Minimalistická", { entity: "sensor.teplota", layout: "minimal" }]]],
  ["Entity", "vi-entities-card", [["Normální", { entities: ["light.obyvak", "switch.zasuvka", "sensor.teplota"] }], ["Jednoduchá", { entities: ["light.obyvak", "switch.zasuvka", "sensor.teplota"], layout: "compact" }], ["Čipy", { entities: ["light.obyvak", "switch.zasuvka", "sensor.teplota"], layout: "chips" }]]],
  ["Termostat", "vi-thermostat-card", [["Normální", { entity: "climate.obyvak" }], ["Jednoduchá", { entity: "climate.obyvak", layout: "compact" }], ["Minimalistická", { entity: "climate.obyvak", layout: "minimal" }]]],
  ["Audio", "vi-media-card", [["Normální", { entity: "media_player.obyvak" }], ["Přehrávač", { entity: "media_player.obyvak", layout: "player" }], ["Jednoduchá", { entity: "media_player.obyvak", layout: "compact" }], ["Minimalistická", { entity: "media_player.obyvak", layout: "minimal" }]]],
  ["Topení", "vi-heating-card", [
    ["Schéma", HEAT],
    ["Řádky", { ...HEAT, view: "list" }],
    ["Zjednodušená · Souhrn a štítky", { ...HEAT, view: "compact" }],
    ["Zjednodušená · Dlaždice", { ...HEAT, view: "compact", compact_style: "tiles" }],
    ["Zjednodušená · Tok tepla", { ...HEAT, view: "compact", compact_style: "flow" }],
    ["Minimalistická · Stavová pilulka", { ...HEAT, view: "minimal" }],
    ["Minimalistická · Kruh výkonu", { ...HEAT, view: "minimal", minimal_style: "ring" }],
    ["Minimalistická · Řada hodnot", { ...HEAT, view: "minimal", minimal_style: "temps" }],
  ]],
  ["Ekvitermní křivka", "vi-heating-curve-card", [["Normální", CURVE], ["S venkovní teplotou", { ...CURVE, outdoor_header: true }]]],
];
const WIDTHS: [string | undefined, string][] = [[undefined, "Auto"], ["quarter", "1/4"], ["third", "1/3"], ["half", "1/2"], ["two_thirds", "2/3"], ["full", "Celá"]];
const NAMES: Record<number, string> = { 3: "1/4", 4: "1/3", 6: "1/2", 8: "2/3", 12: "Celá" };
const GAP = 8;
const colPx = (cols: number) => Math.round(((section - 11 * GAP) / 12) * cols + GAP * (cols - 1));

const root = document.getElementById("grid")!;
for (const [title, type, looks] of CARDS) {
  const h = document.createElement("h2");
  h.textContent = title;
  root.append(h);
  for (const [look, cfg] of looks) {
    const row = document.createElement("div");
    row.className = "row";
    const seen = new Set<number>();
    for (const [width, label] of WIDTHS) {
      const card = document.createElement(type) as Card;
      card.setConfig({ type: `custom:${type}`, ...cfg, ...(width ? { width } : {}) });
      card.hass = hass;
      const cols = Number(card.getGridOptions?.().columns) || 12;
      // Stejná šířka jako předchozí (podoba užší šířku neunese): ukáže se jen jednou.
      if (width && seen.has(cols)) continue;
      seen.add(cols);
      const box = document.createElement("div");
      box.className = "item";
      const cap = document.createElement("div");
      cap.className = "cap";
      const got = NAMES[cols] ?? `${cols}/12`;
      cap.innerHTML = `<b>${title}</b> · ${look} · <span>${width ? (label === got ? label : `${label} → ${got} (nejmenší pro tuto podobu)`) : `Auto (${got})`}</span>`;
      const cell = document.createElement("div");
      cell.style.width = `${colPx(cols)}px`;
      cell.append(card);
      box.append(cap, cell);
      row.append(box);
    }
    root.append(row);
  }
}
