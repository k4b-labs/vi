// Ukázka a snímky karty Energie (?w=280|380|640): schéma Zjednodušená, podoby, schéma Vlastní na fotce domu
// skutečný vzhled Vi (dlaždice, obrázky zařízení, štítky, tlačítka). Jen pro návrh, ne finální karta.
import "../src/index";
import ZK from "./fve/dum-zk.json";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };
const w = Number(new URLSearchParams(location.search).get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: "2026-11-27T11:12:00Z" });
const kw = (id: string, v: string, name: string) => add(id, v, { unit_of_measurement: "kW", friendly_name: name });
kw("sensor.fve_vykon", "5.4", "FVE");
kw("sensor.fve_string_1", "3.1", "String 1");
kw("sensor.fve_string_2", "2.3", "String 2");
kw("sensor.sit_vykon", "1.2", "Přetok");
kw("sensor.baterie_vykon", "2.3", "Baterie");
add("sensor.baterie_soc", "78", { unit_of_measurement: "%" });
kw("sensor.dum_vykon", "1.3", "Dům");
kw("sensor.wallbox_vykon", "1.1", "Auto");
kw("sensor.bazen_vykon", "0.6", "Bazén");
kw("sensor.tc_vykon", "0.4", "Tepelné čerpadlo");
add("sensor.stridac_teplota", "41", { unit_of_measurement: "°C" });
add("binary_sensor.fve_vyrabi", "on");
add("binary_sensor.baterie_nabiji", "on");
add("binary_sensor.auto_nabiji", "on");
add("binary_sensor.bazen_bezi", "on");
add("binary_sensor.pretok", "on");
add("binary_sensor.nizky_tarif", "on");
add("sensor.sobestacnost", "100", { unit_of_measurement: "%" });
add("select.stridac_rezim", "Vlastní spotřeba");
add("switch.nabijeni_ze_site", "off", { friendly_name: "Nabíjet ze sítě" });
add("switch.auto_prebytky", "on", { friendly_name: "Auto z přebytků" });
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined };

const ENERGY = {
  name: "Energie",
  parts: [
    { id: "s1", type: "pv", name: "String 1", value: { entity: "sensor.fve_string_1" } },
    { id: "s2", type: "pv", name: "String 2", value: { entity: "sensor.fve_string_2" } },
    { id: "grid", type: "grid", name: "Síť", value: { entity: "sensor.sit_vykon" }, power: { entity: "sensor.sit_vykon", invert: true }, lines: [{ entity: "binary_sensor.pretok", map: { on: "přetok", off: "odběr" } }] },
    { id: "inv", type: "inverter", name: "Střídač", value: { entity: "sensor.stridac_teplota" } },
    { id: "bat", type: "battery", name: "Baterie", value: { entity: "sensor.baterie_soc" }, power: { entity: "sensor.baterie_vykon" }, lines: [{ entity: "sensor.baterie_vykon", text: "nabíjí {state}" }] },
    { id: "home", type: "home", name: "Dům", value: { entity: "sensor.dum_vykon" } },
    { id: "ev", type: "load", name: "Auto", icon: "vi:ev-charger", value: { entity: "sensor.wallbox_vykon" } },
    { id: "pool", type: "load", name: "Bazén", icon: "vi:pool", value: { entity: "sensor.bazen_vykon" } },
    { id: "hp", type: "load", name: "Tep. čerpadlo", icon: "vi:heat-pump", value: { entity: "sensor.tc_vykon" } },
  ],
  pipes: { animation: "dots" },
  status: [
    { kind: "autarky" },
    { kind: "tariff", entity: "binary_sensor.nizky_tarif", show: "always" },
  ],
  buttons: [
    { entity: "switch.nabijeni_ze_site", name: "Nabíjet ze sítě", icon: "mdi:battery-charging", color: "#3fcf7a" },
    { entity: "switch.auto_prebytky", name: "Auto z přebytků", icon: "mdi:car-electric", color: "#35c6ff" },
  ],
};

// Panel ZK → FVE obr v testovacím HA (21. 12. 2026): fotka domu s nakreslenými toky – obrázek do README a návodu.
kw("input_number.vi_fve_string_1", "3.2", "String 1");
kw("input_number.vi_fve_string_2", "2.4", "String 2");
kw("input_number.vi_sit_vykon", "1.1", "Síť");
add("input_number.vi_stridac_teplota", "41", { unit_of_measurement: "°C", friendly_name: "Střídač" });
add("input_number.vi_baterie_soc", "78", { unit_of_measurement: "%", friendly_name: "Baterie" });
kw("input_number.vi_baterie_vykon", "2.1", "Baterie");
kw("input_number.vi_dum_vykon", "1.4", "Dům");
kw("input_number.vi_auto_vykon", "3.7", "Auto");
kw("input_number.vi_bazen_vykon", "0.6", "Bazén");
kw("input_number.vi_tc_vykon", "0.9", "TČ");
add("sensor.outside_temperature", "18.4", { unit_of_measurement: "°C" });
const grid = document.getElementById("grid")!;
const show = (name: string, cfg: Record<string, unknown>, width: number, h: unknown = hass) => {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${width}px`;
  box.textContent = name;
  const c = document.createElement("vi-energy-card") as Card;
  c.hass = h as typeof hass;
  c.setConfig({ type: "custom:vi-energy-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
};
show("Schéma Zjednodušená (automatické dlaždice)", ENERGY, 720);
show("Řádky", { ...ENERGY, view: "list" }, w);
// Návrh 34, bod 14: Přehrát den – vymyšlený slunečný den (jen tato karta má historii, ostatní beze změny).
const dayHist = (id: string, from: number) => {
  const out: { s: string; lu: number }[] = [];
  for (let t = from; t <= Date.now() / 1000; t += 600) {
    const h = new Date(t * 1000).getHours() + new Date(t * 1000).getMinutes() / 60;
    const sun = Math.max(0, Math.sin(((h - 6) / 14) * Math.PI)) * 6.5;
    const home = 0.4 + (h > 6 && h < 8 ? 1.2 : 0) + (h > 17 && h < 22 ? 1.5 : 0);
    const bat = h < 7 || h > 19 ? -Math.min(home, 1.5) : Math.min(2.5, Math.max(0, sun - home));
    const grid = home + bat - sun;
    const v: Record<string, number> = { "sensor.fve_string_1": sun * 0.57, "sensor.fve_string_2": sun * 0.43, "sensor.fve_vykon": sun, "sensor.dum_vykon": home, "sensor.baterie_vykon": bat, "sensor.sit_vykon": grid, "sensor.wallbox_vykon": h > 10 && h < 14 ? 1.1 : 0, "sensor.bazen_vykon": h > 11 && h < 16 ? 0.6 : 0, "sensor.tc_vykon": h < 7 ? 0.9 : 0.3 };
    out.push({ s: id in v ? v[id].toFixed(2) : "", lu: t });
  }
  return out.filter((p) => p.s !== "");
};
const replayHass = {
  ...hass,
  callWS: async (m: { type: string; entity_ids?: string[]; start_time: string }) =>
    m.type === "history/history_during_period" ? Object.fromEntries((m.entity_ids ?? []).map((id) => [id, dayHist(id, Math.floor(Date.parse(m.start_time) / 1000))])) : {},
};

show("Schéma – Dnes (kWh)", { ...ENERGY, energy_today: { default: "today" } }, 720);
show("Zjednodušená – souhrn a štítky", { ...ENERGY, view: "compact" }, w);
show("Zjednodušená – dlaždice", { ...ENERGY, view: "compact", compact_style: "tiles" }, w);
show("Minimalistická – pilulka", { ...ENERGY, view: "minimal" }, Math.min(w, 220));
show("Minimalistická – kruh", { ...ENERGY, view: "minimal", minimal_style: "ring" }, Math.min(w, 200));

const IMAGE = {
  ...ENERGY,
  schema: "image",
  image: "fve/dum-fve.jpg",
  flows: [
    { id: "f1", part: "s1", points: [[41.2, 24.4], [32.3, 29.7], [25.5, 29.7], [24.7, 56.7]] },
    { id: "f2", part: "s2", points: [[54.3, 18.9], [41.2, 27.2], [32.8, 31.4], [26.2, 31.4], [25.1, 56.7]] },
    { id: "f3", part: "grid", points: [[8.6, 10.0], [24.9, 25.8], [23.8, 26.7], [23.6, 56.7]] },
    { id: "f4", part: "bat", points: [[25.2, 61.9], [29.7, 66.1]] },
    { id: "f5", part: "ev", points: [[24.0, 63.9], [26.0, 65.3], [25.7, 73.3], [22.4, 74.4]] },
    { id: "f6", part: "home", points: [[25.2, 60.0], [35.7, 60.0], [38.5, 65.3]] },
    { id: "f7", part: "hp", points: [[34.3, 60.0], [37.1, 65.3], [38.9, 77.8]] },
    { id: "f8", part: "pool", points: [[38.5, 65.3], [44.6, 72.2], [76.9, 58.3], [84.9, 58.6]] },
  ],
  marks: [
    { id: "m1", part: "type:pv", x: 48.1, y: 12.8 },
    { id: "m2", part: "grid", x: 13.0, y: 7.2 },
    { id: "m3", part: "inv", x: 19.9, y: 55.3 },
    { id: "m4", part: "bat", x: 34.3, y: 85.0 },
    { id: "m5", part: "ev", x: 13.0, y: 88.9 },
    { id: "m6", part: "home", x: 52.2, y: 41.7 },
    { id: "m7", part: "hp", x: 49.5, y: 88.9 },
    { id: "m8", part: "pool", x: 68.7, y: 70.1 },
  ],
};
show("Schéma Vlastní (fotka domu)", IMAGE, 720);
customElements.get("hui-card-preview") ?? customElements.define("hui-card-preview", class extends HTMLElement {});
{
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = "720px";
  box.textContent = "Schéma Vlastní v náhledu editoru (kreslení)";
  const prev = document.createElement("hui-card-preview");
  const c = document.createElement("vi-energy-card") as Card;
  c.hass = hass;
  let cfg: Record<string, unknown> = { type: "custom:vi-energy-card", ...IMAGE };
  c.setConfig(cfg);
  window.addEventListener("vi-heating-edit", (e) => {
    const d = (e as CustomEvent<Record<string, unknown>>).detail;
    if (d.kind !== "img") return;
    cfg = { ...cfg, flows: d.flows, marks: d.marks };
    c.setConfig(cfg);
  });
  prev.appendChild(c);
  box.appendChild(prev);
  grid.appendChild(box);
}
// Návrh 34 na konci stránky (snímky starších karet beze změny).
show("Návrh 34: Přehrát den (Teď sbalí lištu)", { ...ENERGY, replay: { show: true } }, 720, replayHass);
show("Návrh 34: Přehrát den (lišta ztlumená)", { ...ENERGY, replay: { show: true, style: "dim" } }, 720, replayHass);

// Panel ZK → FVE obr (vlastní fotka domu a nakreslené toky) – poslední na stránce, ať se nemění pořadí ostatních.
show("Schéma Vlastní – fotka domu (panel ZK)", ZK as Record<string, unknown>, 720);
