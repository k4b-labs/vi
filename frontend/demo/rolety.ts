// Ukázka a snímky karty Rolety a pergola (?w=280|380|640, ?editor=1 editor): roleta s polohou,
// žaluzie s lamelami, pergola jen s lamelami, garážová vrata bez polohy, pohyb, otočený posuvník,
// zjednodušená a minimalistická podoba, nedostupná, dlouhý název.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
// supported_features: 1 otevřít, 2 zavřít, 4 poloha, 8 stop, 16/32/64 lamely, 128 natočení lamel.
add("cover.obyvak", "open", { friendly_name: "Roleta obývák", device_class: "shutter", current_position: 30, supported_features: 15 });
add("cover.zaluzie", "open", { friendly_name: "Žaluzie pracovna", device_class: "blind", current_position: 60, current_tilt_position: 45, supported_features: 255 });
add("cover.pergola", "open", { friendly_name: "Pergola", device_class: "awning", current_tilt_position: 70, supported_features: 240, icon: "mdi:pergola" });
add("cover.garaz", "closed", { friendly_name: "Garážová vrata", device_class: "garage", supported_features: 11 });
add("cover.loznice", "closing", { friendly_name: "Roleta ložnice", device_class: "shutter", current_position: 55, supported_features: 15 });
add("cover.markyza", "opening", { friendly_name: "Markýza terasa", device_class: "awning", current_position: 20, supported_features: 15 });
add("cover.kuchyne", "closed", { friendly_name: "Roleta kuchyně", device_class: "shutter", current_position: 0, supported_features: 15 });
add("cover.detsky", "unavailable", { friendly_name: "Roleta dětský pokoj", device_class: "shutter", supported_features: 15 });
add("cover.dlouhy", "open", { friendly_name: "Venkovní screenová roleta jižní okno obývacího pokoje", device_class: "shade", current_position: 85, supported_features: 15 });
add("sensor.vitr", "7.4", { friendly_name: "Vítr", unit_of_measurement: "m/s" });
add("binary_sensor.okno", "on", { friendly_name: "Okno obývák", device_class: "window" });
// Návrh 29: skupina rolet, automatika, silný vítr.
add("cover.obyvak_vse", "open", { friendly_name: "Obývák", device_class: "shutter", current_position: 45, supported_features: 15, entity_id: ["cover.obyvak", "cover.kuchyne", "cover.loznice"] });
add("input_boolean.stineni", "on", { friendly_name: "Automatika stínění" });
add("sensor.vitr_silny", "14.2", { friendly_name: "Vítr", unit_of_measurement: "m/s" });

const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const cases: [string, Record<string, unknown>][] = [
  ["Normální – roleta s polohou", { entity: "cover.obyvak" }],
  ["Žaluzie – poloha a lamely", { entity: "cover.zaluzie" }],
  ["Pergola – jen lamely", { entity: "cover.pergola" }],
  ["Garážová vrata – bez polohy", { entity: "cover.garaz" }],
  ["Zavírá se", { entity: "cover.loznice" }],
  ["Otočený posuvník, Další hodnoty", { entity: "cover.markyza", invert: true, values: [{ entity: "sensor.vitr" }] }],
  ["Zavřeno, jen ikony", { entity: "cover.kuchyne", buttons_show: "icon" }],
  ["Zjednodušená", { entity: "cover.loznice", layout: "compact" }],
  ["Zjednodušená – dlouhý název", { entity: "cover.dlouhy", layout: "compact" }],
  ["Minimalistická", { entity: "cover.obyvak", layout: "minimal" }],
  ["Nedostupná", { entity: "cover.detsky" }],
  ["Dlouhý název", { entity: "cover.dlouhy" }],
  // Návrh 29
  ["N29 · Skupina rolet: seznam s šipkami, automatika", { entity: "cover.obyvak_vse", automation: "input_boolean.stineni" }],
  ["N29 · Seznam s posuvníky", { entity: "cover.obyvak_vse", covers_layout: "sliders" }],
  ["N29 · Svislý posuvník s lamelami, Za sebou", { entity: "cover.obyvak", vertical: { slider: true }, blind_fill: "slats", presets_layout: "inline" }],
  ["N29 · Svislý posuvník otočený, plná výplň", { entity: "cover.obyvak", vertical: { slider: true }, invert: true }],
  ["N29 · Vítr: otevírání zamčené, meze 20–80 %", { entity: "cover.markyza", lock: { entity: "sensor.vitr_silny", op: "gt", value: "12", text: "Silný vítr" }, min_position: 20, max_position: 80 }],
  ["N29 · Předvolba poloha + lamely", { entity: "cover.zaluzie", presets: [{ type: "slider", name: "Otevřeno", value: 100 }, { type: "slider", name: "Soukromí", value: 0, tilt: 50 }, { type: "slider", name: "Zavřeno", value: 0, tilt: 0 }] }],
  ["N48 · nízká s posuvníkem", { entity: "cover.obyvak", layout: "minimal", minimal: { control: "slider", height: "low" } }],
  ["N48 · nízká, ikona vpravo, malá", { entity: "cover.obyvak", layout: "minimal", minimal_size: "s", minimal: { control: "slider", height: "low", swap: true } }],
  ["N48 · bez oprávnění, minimalistická", { entity: "cover.obyvak", layout: "minimal", allowed_users: ["x"] }],
  ["N48 · bez oprávnění", { entity: "cover.obyvak", allowed_users: ["x"] }],
  ["N29 · Minimalistická s posuvníkem", { entity: "cover.obyvak", layout: "minimal", minimal: { control: "slider" } }],
  ["N29 · Klasické ikony šipek", { entity: "cover.obyvak", style: { "icon-style": "classic" } }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-cover-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-cover-card", entity: "cover.zaluzie", values: [{ entity: "sensor.vitr" }] });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Number(q.get("minw") ?? Math.min(w, 180)) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-cover-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-cover-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
