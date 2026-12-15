// Ukázková stránka: karty Vi se simulovaným objektem hass (bez Home Assistantu).
// Klepnutí a tažení mění simulované stavy, takže jde vyzkoušet i ovládání.
import "../src/index";
import { PALETTES } from "../src/tokens/palettes";
import { paletteName } from "../src/editor/palettes";
import { iconDefs } from "../src/icons/catalog";
import cs from "../src/i18n/cs.json";

type Entity = { entity_id: string; state: string; attributes: Record<string, unknown> };

const states: Record<string, Entity> = {};
const add = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) =>
  (states[entity_id] = { entity_id, state, attributes });

add("input_boolean.party_on", "on", { friendly_name: "Párty mód", icon: "mdi:party-popper" });
add("input_boolean.party_off", "off", { friendly_name: "Párty mód", icon: "mdi:party-popper" });
add("input_boolean.party_unavail", "unavailable", { friendly_name: "Párty mód" });
for (const s of ["on", "off", "unavail"]) {
  add(`input_number.jas_${s}`, "70", { min: 0, max: 100, step: 1, unit_of_measurement: "%", friendly_name: "Max. jas" });
  add(`input_number.rychlost_${s}`, s === "off" ? "20" : "50", { min: 0, max: 100, step: 1, friendly_name: "Rychlost přechodu" });
}

add("light.lampa", "on", { friendly_name: "Lampa", icon: "mdi:lamp", brightness: 180 });
add("light.lampa_off", "off", { friendly_name: "Lampa", icon: "mdi:lamp" });
add("light.strop", "on", { friendly_name: "Strop", icon: "mdi:ceiling-light", brightness: 60, rgb_color: [80, 140, 255] });
add("fan.vetrak", "on", { friendly_name: "Větrák", icon: "mdi:fan" });
add("scene.vecer", "2026-11-21T20:00:00", { friendly_name: "Večerní scéna", icon: "mdi:weather-night" });
add("switch.zasuvka", "on", { friendly_name: "Zásuvka", icon: "mdi:power-socket-eu" });
add("sensor.venku", "4.7", { friendly_name: "Venku", unit_of_measurement: "°C", device_class: "temperature" });
add("input_select.rezim", "Klid", { friendly_name: "Režim domu", options: ["Klid", "Párty", "Kino"] });

const actionPresets = (lamp: string) => [
  { name: "Pomalu", value: 20 },
  { entity: lamp, main_icon: true },
  { entity: "light.strop" },
  { entity: "fan.vetrak" },
  { entity: "scene.vecer" },
];

// Galerie ikon Vi: každá ikona vypnutá a zapnutá; klepnutím se přepne.
const iconRow = document.getElementById("icons");
for (const d of iconDefs()) {
  for (const on of [false, true]) {
    const box = document.createElement("button");
    box.className = "iconbox";
    box.title = d.id;
    const ic = document.createElement("vi-icon") as HTMLElement & { icon: string; on: boolean };
    ic.icon = `vi:${d.id}`;
    ic.on = on;
    const label = document.createElement("span");
    label.textContent = d.model ?? (cs.icon as Record<string, string>)[d.id] ?? d.id;
    box.append(ic, label);
    box.onclick = () => (ic.on = !ic.on);
    iconRow?.append(box);
  }
}

const configs: Record<string, Record<string, unknown>> = {
  actions: { entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.rychlost_on", subtitle: "Obývák", presets: actionPresets("light.lampa") },
  actions_classic: { entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.rychlost_on", subtitle: "Obývák", style: { "icon-style": "classic" }, presets: actionPresets("light.lampa") },
  actions_tint: { entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.rychlost_on", subtitle: "Obývák", name: "Probarvené světlo", style: { "icon-tint": "on", "radius-tile": "48px" }, presets: actionPresets("light.lampa") },
  actions_off: { entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.rychlost_on", subtitle: "Obývák", presets: actionPresets("light.lampa_off") },
  on: { entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.rychlost_on", subtitle: "Zahrada" },
  off: { entity: "input_boolean.party_off", dial_entity: "input_number.jas_off", slider_entity: "input_number.rychlost_off", subtitle: "Zahrada" },
  unavailable: { entity: "input_boolean.party_unavail", dial_entity: "input_number.jas_unavail", slider_entity: "input_number.rychlost_unavail", subtitle: "Zahrada" },
  compact: { entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.rychlost_on", subtitle: "Zahrada", layout: "compact" },
  compact_off: { entity: "input_boolean.party_off", dial_entity: "input_number.jas_off", slider_entity: "input_number.rychlost_off", subtitle: "Zahrada", layout: "compact" },
  small: {
    entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.rychlost_on", subtitle: "Zahrada",
    style: { "size-slider": "16px", "size-thumb": "10px", "font-size-title": "16px", "size-tile": "40px", "size-button": "32px", "size-preset-row": "28px" },
  },
  clamped: {
    entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.rychlost_on", subtitle: "Zahrada",
    style: { "size-slider": "1px", "font-size-title": "200px" },
  },
  missing: { entity: "input_boolean.party_on", dial_entity: "input_number.jas_on", slider_entity: "input_number.neexistuje", name: "Párty mód", subtitle: "Zahrada" },
};

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

// Galerie palet: jedna karta v každé paletě (styl = tokeny palety, jako po výběru v editoru).
const paletteRow = document.getElementById("palettes")!;
for (const p of PALETTES) {
  const el = document.createElement("vi-mode-card") as Card;
  el.className = "w380";
  el.dataset.config = `palette:${p.id}`;
  paletteRow.appendChild(el);
}
PALETTES.forEach((p) => {
  const dict = cs.palette as Record<string, string>;
  const name = paletteName(p, (k) => dict[k.replace("palette.", "")] ?? k);
  configs[`palette:${p.id}`] = { ...configs.on, name, aura: { mode: "on" }, style: { ...p.tokens } };
});

const cards = [...document.querySelectorAll<Card>("[data-config]")];

function hass() {
  return {
    language: new URLSearchParams(location.search).get("lang") ?? "cs",
    states: { ...states },
    themes: { darkMode: true },
    async callService(domain: string, service: string, data: Record<string, unknown>) {
      const id = data.entity_id as string;
      const e = states[id];
      if (!e) throw new Error(`neznámá entita ${id}`);
      // Simulace zpoždění HA (karta mezitím drží novou hodnotu).
      await new Promise((r) => setTimeout(r, 300));
      if (service === "set_value") states[id] = { ...e, state: String(data.value) };
      else if (service === "turn_on" || service === "turn_off") states[id] = { ...e, state: service === "turn_on" ? "on" : "off" };
      else if (service === "toggle") states[id] = { ...e, state: e.state === "on" ? "off" : "on" };
      push();
      return undefined;
    },
  };
}

function push(): void {
  const h = hass();
  cards.forEach((c) => (c.hass = h));
  for (const el of [document.getElementById("editor"), document.getElementById("edited")] as (Card | null)[]) {
    if (el) el.hass = h;
  }
}

const editor = document.getElementById("editor") as Card;
const edited = document.getElementById("edited") as Card;

customElements.whenDefined("vi-mode-card").then(() => {
  cards.forEach((c) => c.setConfig({ type: "custom:vi-mode-card", ...configs[c.dataset.config ?? "on"] }));
  // Editor: předvolby všech tří typů (hodnota posuvníku, ovládat entitu, zobrazit stav).
  const start = {
    type: "custom:vi-mode-card",
    ...configs.on,
    presets: [
      { name: "Pomalu", value: 20 },
      { name: "Rychle", value: 80 },
      { name: "Párty", entity: "input_select.rezim", option: "Párty" },
      { entity: "light.lampa", main_icon: true },
      { type: "state", name: "Venku", entity: "sensor.venku", display: "state", icon: "mdi:thermometer" },
    ],
  };
  edited.setConfig(start);
  editor.setConfig(start);
  // Jako v HA: editor pošle config-changed a karta v náhledu dostane novou konfiguraci.
  editor.addEventListener("config-changed", (e) => {
    const config = (e as CustomEvent).detail.config;
    edited.setConfig(config);
    editor.setConfig(config);
  });
  push();
});
