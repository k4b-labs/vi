// Ukázka a snímky karty Entity (?w=280|380|640): řádky s přepínačem, posuvníkem, hodnotou a Spustit,
// nadpisy, zjednodušená podoba, čipy a dva sloupce.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const w = Number(new URLSearchParams(location.search).get("w") ?? 380);
const now = Date.now();
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}, min = 30) =>
  (states[id] = { entity_id: id, state, attributes, last_changed: new Date(now - min * 60_000).toISOString() });
add("light.strop", "on", { friendly_name: "Stropní", icon: "mdi:ceiling-light", supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 204 });
add("light.lampa", "on", { friendly_name: "Lampa u gauče", icon: "mdi:floor-lamp", supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 120 }, 125);
add("switch.tv", "on", { friendly_name: "Televize", icon: "mdi:television" });
add("sensor.tv_prikon", "124", { unit_of_measurement: "W", friendly_name: "Příkon TV" });
add("sensor.teplota", "22.4", { friendly_name: "Teplota", unit_of_measurement: "°C", icon: "mdi:thermometer", humidity: 48 });
add("scene.kino", "scening", { friendly_name: "Kino", icon: "mdi:movie-open" });
add("switch.zavlaha", "on", { friendly_name: "Zavlažování", icon: "mdi:sprinkler" });
add("light.pergola", "off", { friendly_name: "Pergola", icon: "mdi:outdoor-lamp", supported_color_modes: ["brightness"] });
add("cover.markyza", "open", { friendly_name: "Markýza", icon: "mdi:awning-outline", current_position: 60, supported_features: 15 });
add("cover.okno", "open", { friendly_name: "Okno kuchyně", device_class: "shutter", current_position: 40, supported_features: 15 });
add("lock.vchod", "locked", { friendly_name: "Vchod", icon: "mdi:lock" });
add("binary_sensor.dvere", "off", { friendly_name: "Dveře", icon: "mdi:door-closed" });
add("timer.prani", "active", { friendly_name: "Praní", icon: "mdi:washing-machine", duration: "0:45:00", remaining: "0:45:00", finishes_at: new Date(Date.now() + 272000).toISOString() });
add("input_datetime.budik", "06:30:00", { friendly_name: "Budík", icon: "mdi:alarm", has_date: false, has_time: true });
add("input_datetime.odjezd", "2026-12-24 14:00:00", { friendly_name: "Odjezd", icon: "mdi:car", has_date: true, has_time: true });
add("input_number.bazen_cil", "29", { friendly_name: "Požadovaná teplota", icon: "mdi:thermometer", min: 20, max: 35, step: 0.5, unit_of_measurement: "°C" });
add("input_boolean.zavlaha_rucni", "on", { friendly_name: "Zavlažování ručně" });
add("switch.odpojeno", "unavailable", { friendly_name: "Garáž", icon: "mdi:garage" });

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const cases: [string, Record<string, unknown>][] = [
  ["Normální: nadpisy a různá ovládání", { name: "Obývák", rows: [
    { type: "section", title: "Světla" },
    { entity: "light.strop", control: "slider" },
    { entity: "light.lampa", secondary: "changed" },
    { type: "section", title: "Ostatní" },
    { entity: "sensor.teplota", values: [{ attribute: "humidity", name: "Vlhkost", unit: "%" }] },
    { entity: "switch.tv", secondary: "entity", secondary_entity: "sensor.tv_prikon" },
    "scene.kino",
    { entity: "switch.odpojeno", hide_if: "never" },
  ] }],
  ["Ruční / Automatika a barevná dráha (návrh 37)", { name: "Zahrada a bazén", rows: [{ entity: "switch.zavlaha", mode_entity: "input_boolean.zavlaha_rucni" }, { entity: "input_number.bazen_cil", slider_color: "value" }] }],
  ["Časovač a datum (návrh 34)", { name: "Domácnost", rows: [{ entity: "timer.prani", control: "timer" }, { entity: "input_datetime.budik", control: "datetime" }, { entity: "input_datetime.odjezd", control: "datetime" }] }],
  ["Rolety: posuvník a šipky (komenty 446–449)", { elements: { header: false }, rows: ["cover.okno", { entity: "cover.markyza", cover_control: "arrows" }] }],
  ["Zjednodušená", { name: "Zahrada", layout: "compact", rows: ["switch.zavlaha", "light.pergola", "cover.markyza"] }],
  ["Čipy", { layout: "chips", rows: ["light.strop", "lock.vchod", "sensor.teplota", "switch.tv", "binary_sensor.dvere"] }],
  ["Bez záhlaví, dva sloupce (na široké kartě)", { elements: { header: false }, columns: 2, rows: ["light.strop", "light.lampa", "switch.tv", "switch.zavlaha"] }],
];
const grid = document.getElementById("grid")!;
for (const [name, cfg] of cases) {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${w}px`;
  box.textContent = name;
  const c = document.createElement("vi-entities-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-entities-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
}
