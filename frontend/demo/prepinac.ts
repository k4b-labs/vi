// Ukázka a snímky karty Přepínač (?w=280|380|640): zásuvka s příkonem a dalšími hodnotami, vypnuto
// s ikonou při vypnutí, zjednodušená a minimalistická podoba, nedostupné, velký přepínač.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, changed = 30) => (states[id] = { entity_id: id, state, attributes, last_changed: ago(changed) });
add("switch.pracka", "on", { friendly_name: "Pračka", icon: "mdi:washing-machine", voltage: 231.4 }, 125);
add("sensor.pracka_prikon", "1250", { unit_of_measurement: "W" });
add("sensor.pracka_dnes", "3.42", { unit_of_measurement: "kWh", friendly_name: "Dnes" });
add("fan.odsavani", "off", { friendly_name: "Odsávání" }, 15);
add("input_boolean.stromek", "on", { friendly_name: "Vánoční stromek", icon: "mdi:pine-tree" });
add("switch.zahrada", "on", { friendly_name: "Zahrada", icon: "mdi:sprinkler" });
add("switch.lednicka", "unavailable", { friendly_name: "Lednička", icon: "mdi:fridge" });
add("automation.rano", "on", { friendly_name: "Ranní rutina" }, 600);
add("input_boolean.cerpadlo_rucni", "off", { friendly_name: "Čerpadlo ručně" });
add("input_boolean.ohrev_rucni", "on", { friendly_name: "Ohřev ručně" });

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const cases: [string, Record<string, unknown>][] = [
  ["Zásuvka s příkonem a dalšími hodnotami", { entity: "switch.pracka", power_entity: "sensor.pracka_prikon", values: [{ entity: "sensor.pracka_dnes", name: "Dnes", decimals: 1 }, { attribute: "voltage", name: "Napětí", unit: "V", decimals: 0 }, { attribute: "last_changed", name: "Zapnuto" }] }],
  ["Vypnuto, ikona při vypnutí, kdy se změnil", { entity: "fan.odsavani", icon: "mdi:fan", icon_off: "mdi:fan-off", texts: { changed: true } }],
  ["Zjednodušená", { entity: "input_boolean.stromek", layout: "compact" }],
  ["Ruční / Automatika (návrh 37)", { entity: "switch.zahrada", name: "Čerpadlo", mode_entity: "input_boolean.cerpadlo_rucni" }],
  ["Ruční režim zapnutý, vlastní text (návrh 37)", { entity: "fan.odsavani", name: "Ohřev", mode_entity: "input_boolean.ohrev_rucni", mode_on_text: "Ručně" }],
  ["Potvrzení v čase se štítkem (návrh 37)", { entity: "input_boolean.stromek", confirm_hours: { from: "00:00", to: "23:59", chip: true } }],
  ["Minimalistická", { entity: "switch.zahrada", layout: "minimal" }],
  ["Nedostupné", { entity: "switch.lednicka" }],
  ["Velký přepínač", { entity: "automation.rano", style: { "switch-scale": "1.35" } }],
];
const grid = document.getElementById("grid")!;
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w}px`;
  box.textContent = name;
  const c = document.createElement("vi-switch-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-switch-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}
