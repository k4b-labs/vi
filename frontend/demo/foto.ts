// Ukázka a snímky karty Fotorámeček (?w=280|380|640, ?editor=1 editor): fotka, hodiny a popisek, na výšku,
// záhlaví, tlačítka, přepínače, malé podoby, bez fotek, nejde načíst, dlouhý název.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
add("light.obyvak", "on", { friendly_name: "Světlo" });
add("switch.hudba", "off", { friendly_name: "Hudba" });
add("weather.doma", "cloudy", { friendly_name: "Počasí", temperature: 3 });
add("sensor.vlhkost", "64", { friendly_name: "Vlhkost", unit_of_measurement: "%" });
add("sensor.venku", "4.5", { friendly_name: "Venku", unit_of_measurement: "°C", device_class: "temperature" });

const FILES: Record<string, string[]> = {
  "Dovolená u moře": ["IMG_20260714_183000.jpg", "IMG_20260715_090500.jpg", "IMG_20260716_201200.jpg"],
  Zahrada: ["2026-05-02 jaro.jpg", "2026-10-11 podzim.jpg", "PXL_20260120_120000.jpg"],
};
const root = "media-source://media_source/local/";
const callWS = async (msg: { type: string; media_content_id: string }) => {
  const id = msg.media_content_id;
  if (msg.type === "media_source/resolve_media") return { url: `/demo/foto/${id.slice(root.length)}` };
  const path = id.slice(root.length);
  if (!path) return { title: "media", media_content_id: root, can_expand: true, children: Object.keys(FILES).map((f) => ({ title: f, media_content_id: root + f, can_expand: true })) };
  return { title: path, media_content_id: id, can_expand: true, children: (FILES[path] ?? []).map((f) => ({ title: f, media_content_id: `${id}/${f}`, media_class: "image", can_expand: false })) };
};
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined, callWS };

const sea = `${root}Dovolená u moře`;
const garden = `${root}Zahrada`;
const presets = [{ entity: "light.obyvak", name: "Světlo" }, { entity: "switch.hudba", name: "Hudba" }];
const base = { folder: root, sort: "name" };

const cases: [string, Record<string, unknown>][] = [
  ["Fotka", base],
  ["Hodiny a popisek", { folder: sea, sort: "name", clock: "datetime", caption: "folder_date" }],
  ["Na výšku v rámu na šířku", { photos: ["/demo/foto/Dovolená u moře/IMG_20260716_201200.jpg"], caption: "date" }],
  ["16 : 9, tlačítka, přepínače, teplota", { folder: garden, sort: "name", aspect_ratio: "16:9", elements: { controls: true }, presets, values: [{ entity: "sensor.venku" }] }],
  ["Tlačítka s hodinami a popiskem", { folder: sea, sort: "name", clock: "time", caption: "name", elements: { controls: true } }],
  ["Záhlaví nad fotkou", { ...base, header_place: "above", name: "Rodinné album" }],
  ["Název na fotce", { ...base, header_place: "overlay", name: "Rodinné fotky z dovolené a ze zahrady za garáží", clock: "time" }],
  ["Na fotce: přepínače, počasí, hodnoty", { folder: sea, sort: "name", clock: "datetime", caption: "folder_date", weather_entity: "weather.doma", values_place: "overlay", values: [{ entity: "sensor.venku" }, { entity: "sensor.vlhkost" }], presets_place: "overlay", presets }],
  ["Na fotce s tlačítky", { folder: garden, sort: "name", clock: "time", caption: "date", weather_entity: "weather.doma", presets_place: "overlay", presets, elements: { controls: true } }],
  ["Zjednodušená", { ...base, layout: "compact" }],
  ["Zjednodušená – dlouhý název", { ...base, layout: "compact", name: "Fotky z dovolené u moře a ze zahrady" }],
  ["Minimalistická", { ...base, layout: "minimal" }],
  ["Bez fotek", {}],
  ["Nejde načíst", { photos: ["/demo/foto/neni.jpg"] }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-photo-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-photo-card", folder: [sea, garden], photos: ["/local/obrazek-s-velmi-dlouhym-nazvem-souboru-2026.jpg"], caption: "folder_date", presets, values: [{ entity: "sensor.venku" }], screensaver: 5, motion_entity: "switch.hudba", night: "dim" });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-photo-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-photo-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
