// Ukázka a snímky karty Světlo (?w=280|380|640): barevné světlo, jen bílé, jen jas, vypnuto,
// nedostupné, dvě světla (Hue Resonate), doporučení, jednoduchá podoba.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const w = Number(new URLSearchParams(location.search).get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
const ct = (k: number, b = 180) => ({ supported_color_modes: ["color_temp", "hs"], color_mode: "color_temp", brightness: b, color_temp_kelvin: k, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 });
add("light.obyvak", "on", { friendly_name: "Obývák", icon: "vi:lamp-table", ...ct(3000) });
add("light.barevne", "on", { friendly_name: "Barevná lampa", icon: "vi:lamp-floor", supported_color_modes: ["color_temp", "hs"], color_mode: "hs", brightness: 200, hs_color: [280, 80], rgb_color: [190, 60, 255], min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 });
add("light.bila", "on", { friendly_name: "Kuchyň", supported_color_modes: ["color_temp"], color_mode: "color_temp", brightness: 230, color_temp_kelvin: 4500, min_color_temp_kelvin: 2700, max_color_temp_kelvin: 6500 });
add("light.jas", "on", { friendly_name: "Chodba", supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 90 });
add("light.vypnuto", "off", { friendly_name: "Ložnice", supported_color_modes: ["color_temp", "hs"], min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 });
add("light.nedostupne", "unavailable", { friendly_name: "Terasa" });
add("light.resonate_horni", "on", { friendly_name: "Resonate horní", ...ct(2700, 200) });
add("light.resonate_dolni", "off", { friendly_name: "Resonate dolní", ...ct(2700, 0) });
add("light.ensis_horni", "on", { friendly_name: "Ensis horní", icon: "hue:ensis", ...ct(2700, 240) });
add("light.ensis_dolni", "on", { friendly_name: "Ensis dolní", icon: "hue:ensis", supported_color_modes: ["color_temp", "hs"], color_mode: "hs", brightness: 120, hs_color: [220, 80], rgb_color: [51, 120, 255], min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 });
add("light.pasek", "on", { friendly_name: "LED pásek", supported_color_modes: ["hs"], color_mode: "hs", brightness: 220, hs_color: [190, 90], rgb_color: [20, 200, 255], effect_list: ["Duha", "Svíčka", "Disko"], effect: "Svíčka" });
add("light.pasek_dlouhy", "on", { friendly_name: "LED pásek (hodně efektů)", supported_color_modes: ["hs"], color_mode: "hs", brightness: 200, hs_color: [300, 80], rgb_color: [230, 40, 230], effect_list: ["Duha", "Svíčka", "Disko", "Oheň", "Oceán", "Les", "Západ slunce", "Polární záře", "Pulz", "Stroboskop", "Vánoce", "Halloween", "Party", "Klid", "Čtení", "Noc"], effect: "Party" });
add("light.kuchyn_skupina", "on", { friendly_name: "Kuchyň (skupina)", entity_id: ["light.bila", "light.jas", "light.vypnuto"], ...ct(3500, 200) });

const calls: unknown[] = [];
const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  themes: { darkMode: true },
  callService: async (d: string, s: string, data: Record<string, unknown>) => void calls.push([d, s, data]),
};
(window as unknown as { calls: unknown[] }).calls = calls;

const cases: [string, Record<string, unknown>][] = [
  ["Teplá bílá", { entity: "light.obyvak", subtitle: "Obývák", elements: { recommendation: true } }],
  ["Barevné světlo", { entity: "light.barevne", subtitle: "Obývák" }],
  ["Jen bílá", { entity: "light.bila" }],
  ["Jen jas", { entity: "light.jas" }],
  ["Vypnuto (skrýt ovládání)", { entity: "light.vypnuto", hide_when_off: true }],
  ["Nedostupné", { entity: "light.nedostupne" }],
  ["Dvě světla (Resonate)", { entity: "light.resonate_horni", entity_2: "light.resonate_dolni", name: "Resonate", icon: "vi:hue-resonate", subtitle: "Vchod" }],
  ["Jednoduchá podoba", { entity: "light.obyvak", layout: "compact" }],
  ["Minimalistická", { entity: "light.obyvak", layout: "minimal" }],
  ["Předvolby s teplotou a barvou", { entity: "light.obyvak", presets: [
    { type: "light", name: "Čtení", brightness: 90, kelvin: 4000 },
    { type: "light", name: "Kino", brightness: 15, color: "#3a5bff" },
    { type: "dial", name: "Večer", value: 40 },
  ] }],
  ["Efekty", { entity: "light.pasek", elements: { effects: true } }],
  ["Hodně efektů", { entity: "light.pasek_dlouhy", elements: { effects: true } }],
  ["Skupina světel", { entity: "light.kuchyn_skupina", elements: { members: true } }],
  ["Skupina a další světla (pásek propojený)", { entity: "light.kuchyn_skupina", elements: { members: true }, lights: [{ entity: "light.pasek", linked: true }, "light.barevne"], member_minimal: ["light.pasek", "light.jas"] }],
  // Návrh 34, bod 15: barevné kolo (na konci, snímky starších ukázek beze změny).
  ["Kolo v okně", { entity: "light.barevne", color_wheel: "popup" }],
  ["Kolo na kartě", { entity: "light.barevne", color_wheel: "card" }],
  ["Kolo pod kartou", { entity: "light.barevne", color_wheel: "below" }],
  // Komenty O1–O3, O24, O25 z ostrého HA: nízká minimalistická podoba s přepínačem, dvě části, skupina.
  ["Minimalistická malá", { entity: "light.obyvak", layout: "minimal", minimal_size: "s", minimal: { value: false } }],
  ["Minimalistická velká", { entity: "light.barevne", layout: "minimal", minimal_size: "l" }],
  ["Minimalistická, dvě části", { entity: "light.ensis_horni", entity_2: "light.ensis_dolni", name: "Jídelní stůl", layout: "minimal", minimal_size: "s" }],
  ["Minimalistická, tři světla (O73)", { parts: ["light.ensis_horni", { entity: "light.ensis_dolni", name: "Sokl" }, "light.resonate_horni"], name: "Kuchyňská linka", icon: "vi:led-strip-s", layout: "minimal", minimal: { value: false } }],
  ["Minimalistická, ikona ke každému světlu", { parts: [{ entity: "light.ensis_horni", icon: "vi:led-strip-s" }, "light.ensis_dolni", "light.resonate_dolni"], part_icons: true, name: "Kuchyň", layout: "minimal" }],
  ["Minimalistická, svítí jen dolní", { entity: "light.vypnuto", entity_2: "light.ensis_dolni", icon: "hue:ensis", name: "Jídelní stůl", layout: "minimal" }],
  ["Minimalistická, ikona vpravo", { entity: "light.kuchyn_skupina", layout: "minimal", minimal_size: "s", icon: "vi:hue-bulb-gu10-group", minimal: { swap: true } }],
  ["Minimalistická, nedostupné", { entity: "light.nedostupne", layout: "minimal" }],
];
const grid = document.getElementById("grid")!;
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${w}px`;
  box.textContent = name;
  const c = document.createElement("vi-light-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-light-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}
