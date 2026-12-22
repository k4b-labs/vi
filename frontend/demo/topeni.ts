// Ukázka a snímky karty Topení (?w=280|380|640, schéma je vždy přes celou šířku): soustava
// (čerpadlo, elektrokotel se stupni, TUV, akumulace, dům, cirkulace, tlačítka pod schématem, nouzový
// provoz pulzuje), jen elektrokotel, trojcestný ventil, nová karta bez entit a Ekvitermní křivka.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const w = Number(new URLSearchParams(location.search).get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: "2026-11-25T09:12:00Z" });
add("sensor.tc_venkovni_teplota", "-4.2", { unit_of_measurement: "°C", friendly_name: "Venkovní teplota" });
add("binary_sensor.tc_letni_rezim", "off");
add("sensor.tc_venkovni_hist", "-4.2", { unit_of_measurement: "°C" });
add("sensor.tc_voda_hist", "38.5", { unit_of_measurement: "°C" });
add("sensor.tc_vykon", "62", { unit_of_measurement: "%" });
add("switch.tc_provoz", "on");
add("select.tc_rezim", "Topení");
add("switch.tc_bivalent_1", "off");
add("switch.tc_bivalent_2", "off");
add("switch.tc_bivalent_3", "off");
add("sensor.tc_tuv_teplota", "43.7", { unit_of_measurement: "°C" });
add("binary_sensor.tc_tuv_ohrev", "on");
add("switch.tc_tuv_zapnuto", "on");
add("number.tc_tuv_pozadovana_teplota", "44", { min: 30, max: 60, step: 1, unit_of_measurement: "°C" });
add("sensor.tc_akumulacni_nadrz_teplota", "34.7", { unit_of_measurement: "°C" });
add("sensor.tc_ekv_voda_vypocet", "33", { unit_of_measurement: "°C" });
add("binary_sensor.tc_stav_zobrazeni_an", "on");
add("sensor.tc_dum_teplota", "22", { unit_of_measurement: "°C" });
add("binary_sensor.tc_topeni_okruh_1_aktivni", "on");
add("switch.tc_topeni", "on");
add("binary_sensor.tc_komfort_aktivni", "off");
add("number.tc_topeni_komfort_teplota", "22", { min: 15, max: 26, step: 0.5, unit_of_measurement: "°C" });
add("number.tc_topeni_uspora_teplota", "20", { min: 15, max: 26, step: 0.5, unit_of_measurement: "°C" });
add("switch.tc_nocni_rezim", "on", { friendly_name: "Noční režim" });
add("switch.tc_nouzovy_provoz", "off", { friendly_name: "Nouzový provoz" });
add("input_boolean.cirkulace_tuv", "on");
add("input_boolean.cirkulace_tuv_manual", "off");
add("sensor.cirkulace_tuv_status", "Provozní čas");
add("switch.cirkulace_tuv_zasuvka", "on");
add("number.tc_ekv_voda_horni", "40", { min: 25, max: 55, step: 1 });
add("number.tc_ekv_voda_spodni", "28", { min: 20, max: 40, step: 1 });
add("number.tc_ekv_venkovni_spodni", "-20", { min: -30, max: 0, step: 1 });
add("number.tc_ekv_venkovni_horni", "17", { min: 5, max: 25, step: 1 });
add("number.tc_ekv_korekce", "1", { min: -5, max: 5, step: 0.5 });

add("sensor.tc_cop", "4.1");
add("binary_sensor.tc_kompresor", "on");
add("binary_sensor.tc_odmrazovani", "off");
add("binary_sensor.tc_hdo", "on");
add("sensor.tc_porucha", "ok");
add("sensor.tc_porucha2", "E12 vysoký tlak");
add("switch.tc_rychly_ohrev", "off");
add("binary_sensor.tc_komfort_aktivni2", "on");
// Návrh 34, bod 12: vymyšlená historie venkovní teploty a skutečné vody (3 dny po hodinách).
const histOf = (id: string, from: number) => {
  const out: { s: string; lu: number }[] = [];
  for (let t = from; t <= Date.now() / 1000; t += 3600) {
    const o = -4 + 5 * Math.sin((t / 3600 / 24) * 2 * Math.PI);
    const w = 38 - 0.7 * (o + 4) + 2 * Math.sin(t / 7000);
    out.push({ s: String((id.includes("venkovni") ? o : w).toFixed(1)), lu: t });
  }
  return out;
};
const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  themes: { darkMode: true },
  callService: async () => undefined,
  callWS: async (m: { type: string; entity_ids?: string[]; start_time: string }) =>
    // Jen pro naměřené body křivky; ostatní karty dostanou prázdnou historii jako dřív (bez callWS).
    Object.fromEntries((m.entity_ids ?? []).filter((id) => id === "sensor.tc_venkovni_hist" || id === "sensor.tc_voda_hist").map((id) => [id, histOf(id, Math.floor(Date.parse(m.start_time) / 1000))])),
};
const mqtt = (topic: string) => ({ action: "perform-action", perform_action: "mqtt.publish", data: { topic, payload: "1" } });

const HOME = {
  outdoor_entity: "sensor.tc_venkovni_teplota",
  season_entity: "binary_sensor.tc_letni_rezim",
  parts: [
    { id: "hp", type: "source", name: "Čerpadlo", icon: "vi:heat-pump", run: { entity: "sensor.tc_vykon" }, value: { entity: "sensor.tc_vykon" }, lines: [{ entity: "select.tc_rezim" }], switch: { entity: "switch.tc_provoz" }, hold_action: { action: "popup", popup: "#pop-up-rezim" } },
    { id: "biv", type: "booster", name: "Elektrokotel", icon: "vi:electric-boiler", stages: [{ entity: "switch.tc_bivalent_1", kw: 3 }, { entity: "switch.tc_bivalent_2", kw: 6 }, { entity: "switch.tc_bivalent_3", kw: 9 }] },
    { id: "tuv", type: "dhw", name: "TUV", icon: "vi:water-heater-drop", run: { entity: "binary_sensor.tc_tuv_ohrev" }, value: { entity: "sensor.tc_tuv_teplota" }, lines: [{ entity: "binary_sensor.tc_tuv_ohrev", map: { on: "ohřívá", off: "nahřáto" } }], switch: { entity: "switch.tc_tuv_zapnuto" }, step: { entity: "number.tc_tuv_pozadovana_teplota", up_action: mqtt("tecomat/tc/step/tuv_pozadovana_teplota/up"), down_action: mqtt("tecomat/tc/step/tuv_pozadovana_teplota/down") }, temp_color: { on: true } },
    { id: "an", type: "buffer", name: "Akumulace", icon: "vi:buffer-tank", run: { entity: "binary_sensor.tc_stav_zobrazeni_an" }, value: { entity: "sensor.tc_akumulacni_nadrz_teplota" }, lines: [{ entity: "sensor.tc_ekv_voda_vypocet", text: "ekviterma {state}" }], hold_action: { action: "popup", popup: "#pop-up-ekviterma" } },
    {
      id: "house",
      type: "house",
      name: "Dům",
      icon: "vi:house",
      run: { entity: "binary_sensor.tc_topeni_okruh_1_aktivni" },
      value: { entity: "sensor.tc_dum_teplota" },
      lines: [{ entity: "binary_sensor.tc_komfort_aktivni", map: { on: "komfort", off: "úspora" }, colors: { on: "#ffa726", off: "#3fcf7a" } }],
      switch: { entity: "switch.tc_topeni" },
      step: { entity: "number.tc_topeni_komfort_teplota", when: { entity: "binary_sensor.tc_komfort_aktivni" }, up_action: mqtt("tecomat/tc/step/topeni_komfort_teplota/up"), down_action: mqtt("tecomat/tc/step/topeni_komfort_teplota/down"), else: { entity: "number.tc_topeni_uspora_teplota", up_action: mqtt("tecomat/tc/step/topeni_uspora_teplota/up"), down_action: mqtt("tecomat/tc/step/topeni_uspora_teplota/down") } },
      hold_action: { action: "popup", popup: "#pop-up-komfort" },
    },
    { id: "circ", type: "circulation", name: "Cirkulace", icon: "vi:grundfos-alpha2", switch: { entity: "input_boolean.cirkulace_tuv" }, manual: { entity: "input_boolean.cirkulace_tuv_manual" }, pump: { entity: "switch.cirkulace_tuv_zasuvka" }, lines: [{ entity: "sensor.cirkulace_tuv_status", colors: { "Manuální režim": "#ffb43a", "Nikdo není doma": "#8d9aa4", "Mimo provozní čas": "#8d9aa4", "Provozní čas": "#3fcf7a" } }], hold_action: { action: "popup", popup: "#pop-up-cirkulace" } },
  ],
  buttons: [
    { entity: "switch.tc_nocni_rezim", name: "Noční režim", icon: "mdi:weather-night", color: "#b388ff", hold_action: { action: "popup", popup: "#pop-up-nocni-rezim" } },
    { entity: "switch.tc_nouzovy_provoz", name: "Nouzový provoz", icon: "mdi:alert-octagon-outline", color: "#ff5d5d" },
  ],
  rules: [{ entity: "switch.tc_nouzovy_provoz", anim: "pulse", color: "#ff3c3c", target: "card" }],
};

const BIV_ONLY = { ...HOME, parts: HOME.parts.map((p) => (p.id === "hp" ? { ...p, run: { entity: "sensor.tc_vykon_nula" } } : p.id === "biv" ? { ...p, stages: [{ entity: "switch.tc_provoz", kw: 3 }, { entity: "switch.tc_bivalent_2", kw: 6 }] } : p)) };
const VALVE = { outdoor_entity: "sensor.tc_venkovni_teplota", parts: [HOME.parts[0], { id: "v", type: "valve", name: "Ventil", lines: [{ entity: "binary_sensor.tc_tuv_ohrev", map: { on: "→ TUV", off: "→ AN" } }] }, HOME.parts[2], HOME.parts[3], HOME.parts[4]] };
const CURVE = {
  outdoor_entity: "sensor.tc_venkovni_teplota",
  computed_entity: "sensor.tc_ekv_voda_vypocet",
  water_high: "number.tc_ekv_voda_horni",
  water_low: "number.tc_ekv_voda_spodni",
  outdoor_low: "number.tc_ekv_venkovni_spodni",
  outdoor_high: "number.tc_ekv_venkovni_horni",
  correction: "number.tc_ekv_korekce",
  steps: Object.fromEntries(["correction", "water_high", "water_low", "outdoor_low", "outdoor_high"].map((k) => [k, { up_action: mqtt(`tecomat/tc/step/ekv_${k === "correction" ? "korekce" : k.replace("water_high", "voda_horni").replace("water_low", "voda_spodni").replace("outdoor_low", "venkovni_spodni").replace("outdoor_high", "venkovni_horni")}/up`) }])),
};

const grid = document.getElementById("grid")!;
const show = (name: string, type: string, cfg: Record<string, unknown>, width: number) => {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${width}px`;
  box.textContent = name;
  const c = document.createElement(type) as Card;
  c.hass = hass;
  c.setConfig({ type: `custom:${type}`, ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
};
const wide = w;
show("soustava (TUV + dům)", "vi-heating-card", HOME, wide);
show("Jen elektrokotel (čerpadlo stojí)", "vi-heating-card", BIV_ONLY, wide);
show("Trojcestný ventil: TUV a akumulace", "vi-heating-card", VALVE, wide);
show("Nová karta (výchozí, bez entit)", "vi-heating-card", { parts: [{ id: "hp", type: "source" }, { id: "tuv", type: "dhw", temp_color: { on: true } }, { id: "an", type: "buffer" }, { id: "house", type: "house" }] }, wide);
const FRESH = { parts: [{ id: "hp", type: "source", icon: "vi:heat-pump", value: { entity: "sensor.tc_vykon" } }, { id: "tuv", type: "dhw", temp_color: { on: true } }, { id: "an", type: "buffer" }, { id: "house", type: "house" }, { id: "booster1", type: "booster" }, { id: "circulation1", type: "circulation" }] };
show("Nová karta s elektrokotlem a cirkulací", "vi-heating-card", FRESH, wide);
show("Ekvitermní křivka (karta)", "vi-heating-curve-card", CURVE, w);
// Doplňky (27. 11. 2026): COP, stavové štítky, režimy, rychlý ohřev; a porucha.
const STATUS = [{ kind: "compressor", entity: "binary_sensor.tc_kompresor", badge: "hp" }, { kind: "defrost", entity: "binary_sensor.tc_odmrazovani", badge: "hp" }, { kind: "tariff", entity: "binary_sensor.tc_hdo", show: "always" }, { kind: "fault", entity: "sensor.tc_porucha", badge: "hp" }];
const MODES = [{ name: "Režim", items: [{ name: "Topení", icon: "mdi:fire", entity: "select.tc_rezim", state: "Topení" }, { name: "Chlazení", icon: "mdi:snowflake", entity: "select.tc_rezim", state: "Chlazení" }, { name: "Vypnuto", icon: "mdi:power", entity: "switch.tc_provoz", state: "off", priority: 1 }] }, { name: "Komfort", items: [{ name: "Komfort", icon: "mdi:sofa", entity: "binary_sensor.tc_komfort_aktivni2", state: "on" }, { name: "Úspora", icon: "mdi:leaf", entity: "binary_sensor.tc_komfort_aktivni2", state: "off" }] }];
const EXTRA = { ...HOME, name: "Topení", status: STATUS, mode_groups: MODES, parts: HOME.parts.map((p) => (p.id === "hp" ? { ...p, cop: { entity: "sensor.tc_cop" } } : p.id === "tuv" ? { ...p, boost: { entity: "switch.tc_rychly_ohrev" } } : p)) };
show("Doplňky: COP, štítky, režimy, rychlý ohřev", "vi-heating-card", EXTRA, wide);
show("Porucha", "vi-heating-card", { ...EXTRA, status: STATUS.map((x) => (x.kind === "fault" ? { ...x, entity: "sensor.tc_porucha2" } : x)) }, wide);
show("Doplňky v Řádcích", "vi-heating-card", { ...EXTRA, view: "list" }, w);
show("Doplňky v Zjednodušené", "vi-heating-card", { ...EXTRA, view: "compact" }, w);
show("Porucha v Minimalistické", "vi-heating-card", { ...EXTRA, view: "minimal", status: STATUS.map((x) => (x.kind === "fault" ? { ...x, entity: "sensor.tc_porucha2" } : x)) }, w);
show("Ekvitermní křivka s venkovní teplotou", "vi-heating-curve-card", { ...CURVE, outdoor_header: true }, w);
show("Návrh 33: zjednodušená křivka", "vi-heating-curve-card", { ...CURVE, layout: "compact" }, w);
show("Jedno tlačítko za sebou", "vi-heating-card", { ...HOME, view: "compact", compact_style: "flow", buttons: [HOME.buttons[0]] }, w);
show("Štítek, řádky a tlačítka na šířku", "vi-heating-card", { ...HOME, name: "Zkouška", buttons_layout: "fill", parts: [...HOME.parts, { id: "lab", type: "label", name: "Venku", value: { entity: "sensor.tc_venkovni_teplota" }, icon: "mdi:thermometer", x: 20, y: 20 }] }, wide);
show("N48 · bez oprávnění", "vi-heating-card", { ...HOME, allowed_users: ["x"] }, w);
show("Řádky v pořadí", "vi-heating-card", { ...HOME, view: "list", list_order: ["house", "tuv"], list_hide: ["biv"], parts: HOME.parts.map((p) => (p.id === "house" ? { ...p, row: { icon: 44, name: 18, value: 34 } } : p)) }, w);

// Okna nastavení podle skutečných popupů (Komfort a úspora, Noční režim, Cirkulace TUV, Režim topení / chlazení).
add("select.tc_nocni_rezim_od", "22:00", { options: ["21:00", "21:30", "22:00", "22:30"] });
add("select.tc_nocni_rezim_do", "06:00", { options: ["05:00", "05:30", "06:00", "06:30"] });
add("number.tc_chlazeni_pozadovana", "23", { min: 18, max: 28, step: 0.5, unit_of_measurement: "°C" });
add("select.tc_rezim_volba", "Topení", { options: ["Topení", "Chlazení"] });
for (const n of [1, 2, 3]) {
  add(`select.tc_komfort_${n}_start`, ["05:30", "15:00", "07:00"][n - 1]);
  add(`select.tc_komfort_${n}_konec`, ["07:30", "21:30", "11:00"][n - 1]);
  add(`switch.tc_komfort_${n}_po_pa`, n === 3 ? "off" : "on");
  add(`switch.tc_komfort_${n}_so_ne`, n === 1 ? "off" : "on");
}
const komfLine = (n: number) => ({
  start: { entity: `select.tc_komfort_${n}_start`, up_action: mqtt(`tecomat/tc/step/komfort_${n}_start/up`), down_action: mqtt(`tecomat/tc/step/komfort_${n}_start/down`) },
  end: { entity: `select.tc_komfort_${n}_konec`, up_action: mqtt(`tecomat/tc/step/komfort_${n}_konec/up`), down_action: mqtt(`tecomat/tc/step/komfort_${n}_konec/down`) },
  days: [{ entity: `switch.tc_komfort_${n}_po_pa`, name: "Po–Pá" }, { entity: `switch.tc_komfort_${n}_so_ne`, name: "So–Ne" }],
});
const WINDOWS = {
  komfort: { title: "Komfort a úspora", sections: [{ rows: [{ type: "value", entity: "number.tc_topeni_komfort_teplota", name: "Komfort", icon: "mdi:sofa", up_action: mqtt("tecomat/tc/step/topeni_komfort_teplota/up"), down_action: mqtt("tecomat/tc/step/topeni_komfort_teplota/down") }, { type: "value", entity: "number.tc_topeni_uspora_teplota", name: "Úspora", icon: "mdi:leaf" }] }, { title: "Rozvrh komfortu", rows: [{ type: "schedule", lines: [komfLine(1), komfLine(2), komfLine(3)] }] }] },
  nocni: { title: "Noční režim", sections: [{ rows: [{ type: "switch", entity: "switch.tc_nocni_rezim", name: "Noční režim", icon: "mdi:weather-night" }, { type: "select", entity: "select.tc_nocni_rezim_od", name: "Od", icon: "mdi:weather-night" }, { type: "select", entity: "select.tc_nocni_rezim_do", name: "Do", icon: "mdi:weather-sunset-up" }] }] },
  cirkulace: { title: "Cirkulace TUV", sections: [{ rows: [{ type: "switch", entity: "input_boolean.cirkulace_tuv", name: "Hlavní vypínač", icon: "mdi:power" }, { type: "text", entity: "sensor.cirkulace_tuv_status", name: "Aktivní režim", icon: "mdi:water-sync", colors: { "Provozní čas": "#3fcf7a", "Manuální režim": "#ffb43a" } }, { type: "switch", entity: "input_boolean.cirkulace_tuv_manual", name: "Manuální režim", icon: "mdi:hand-back-right" }] }] },
  rezim: { title: "Režim topení / chlazení", sections: [{ rows: [{ type: "modes", entity: "select.tc_rezim_volba", name: "Režim", options: [{ option: "Topení", icon: "mdi:fire" }, { option: "Chlazení", icon: "mdi:snowflake" }] }] }, { title: "Chlazení", rows: [{ type: "value", entity: "number.tc_chlazeni_pozadovana", name: "Požadovaná teplota", icon: "mdi:snowflake-thermometer" }] }] },
};
for (const [id, win] of Object.entries(WINDOWS)) show(`Okno: ${win.title} (${id})`, "vi-settings-card", win, Math.min(w, 380));
show("Podoba Řádky", "vi-heating-card", { ...HOME, view: "list" }, w);
show("Zjednodušená", "vi-heating-card", { ...HOME, view: "compact" }, w);
show("Minimalistická", "vi-heating-card", { ...HOME, view: "minimal" }, Math.min(w, 200));
show("Ekviterma: sklon a posun", "vi-heating-curve-card", { mode: "slope", outdoor_entity: "sensor.tc_venkovni_teplota", slope: "number.tc_ekv_korekce", shift: "number.tc_ekv_korekce", room: 20 }, w);
// Úpravy v náhledu editoru: karta uvnitř prvku hui-card-preview (jako v editoru HA).
customElements.get("hui-card-preview") ?? customElements.define("hui-card-preview", class extends HTMLElement {});
{
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${w}px`;
  box.textContent = "Náhled v editoru (tažení po podržení)";
  const prev = document.createElement("hui-card-preview");
  const c = document.createElement("vi-heating-card") as Card;
  c.hass = hass;
  let cfg: Record<string, unknown> = { type: "custom:vi-heating-card", ...(new URLSearchParams(location.search).has("fresh") ? FRESH : HOME) };
  c.setConfig(cfg);
  // Místo editoru: úpravy potrubí z náhledu se zapíšou do konfigurace (ověření tažení a rozdělení).
  window.addEventListener("vi-heating-edit", (e) => {
    const d = (e as CustomEvent<Record<string, unknown>>).detail;
    const ps = { ...((cfg.pipe_settings as Record<string, Record<string, unknown>>) ?? {}) };
    if (d.kind === "path") ps[String(d.link)] = { ...(ps[String(d.link)] ?? {}), path: d.path };
    else if (d.kind === "paths") for (const [id, path] of Object.entries(d.paths as Record<string, unknown>)) ps[id] = { ...(ps[id] ?? {}), path };
    else return;
    cfg = { ...cfg, pipe_settings: ps };
    c.setConfig(cfg);
  });
  prev.appendChild(c);
  box.appendChild(prev);
  grid.appendChild(box);
}
// Návrh 34 na konci stránky (snímky starších karet beze změny).
show("Návrh 34: naměřené body (3 dny)", "vi-heating-curve-card", { ...CURVE, outdoor_entity: "sensor.tc_venkovni_hist", measured_entity: "sensor.tc_voda_hist" }, w);
