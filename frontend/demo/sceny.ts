// Ukázka a snímky karty Scény a skripty (?w=280|380|640): dlaždice s aktivní scénou, běžící skript,
// nedostupná scéna, pomocník, čipy, jen ikony, dlouhé názvy. ?editor=1 ukáže editor.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const now = Date.now();
const iso = (min: number) => new Date(now - min * 60_000).toISOString();
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string; last_updated?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: iso(10), last_updated: iso(10) });
add("scene.kino", iso(4), { friendly_name: "Kino", icon: "mdi:movie-open", entity_id: ["light.strop", "light.lampa"] });
add("scene.vecer", iso(90), { friendly_name: "Večer", icon: "mdi:weather-night" });
add("scene.cteni", iso(600), { friendly_name: "Čtení", icon: "mdi:book-open-variant", entity_id: ["light.postel"] });
add("scene.uklid", iso(3000), { friendly_name: "Úklid", icon: "mdi:broom", entity_id: ["light.strop", "light.postel"] });
add("scene.party", "unavailable", { friendly_name: "Party", icon: "mdi:party-popper" });
add("scene.dlouha", iso(2000), { friendly_name: "Romantická večeře na terase", icon: "mdi:glass-wine" });
add("script.odjezd", "on", { friendly_name: "Odjezd z domu", icon: "mdi:home-export-outline", last_triggered: iso(1) });
add("script.dobrou", "off", { friendly_name: "Dobrou noc", icon: "mdi:bed", last_triggered: iso(700) });
add("button.zvonek", iso(30), { friendly_name: "Zvonek", icon: "mdi:bell-ring" });
add("light.pergola", "on", { friendly_name: "Pergola", icon: "mdi:outdoor-lamp" });
add("light.strop", "on", { friendly_name: "Strop", brightness: 90, color_mode: "brightness" });
add("light.lampa", "on", { friendly_name: "Lampa", brightness: 200, color_mode: "brightness" });
add("light.postel", "on", { friendly_name: "Postel", brightness: 120, color_mode: "brightness" });
add("input_select.rezim_domu", "Doma", { friendly_name: "Režim domu", options: ["Doma", "Pryč", "Noc", "Dovolená"] });

const area = (a: string) => ({ area_id: a });
const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  themes: { darkMode: true },
  callService: async () => undefined,
  entities: { "scene.kino": area("obyvak"), "scene.vecer": area("obyvak"), "scene.uklid": area("obyvak"), "scene.cteni": area("loznice"), "script.dobrou": area("loznice") },
  areas: { obyvak: { name: "Obývák" }, loznice: { name: "Ložnice" } },
};

const cases: [string, Record<string, unknown>][] = [
  ["Dlaždice: aktivní Kino, běžící skript, nedostupná", { name: "Obývák", scenes: ["scene.kino", "scene.vecer", "scene.cteni", "script.odjezd", "scene.party", "button.zvonek"] }],
  ["Bez záhlaví, barvy, kdy naposledy", { texts: { last: true }, scenes: [{ entity: "scene.kino", color: "#4fc3f7" }, { entity: "scene.vecer", color: "#ba68c8" }, "scene.dlouha", "script.dobrou"] }],
  ["Z pomocníka (input_select)", { name: "Režim domu", active_entity: "input_select.rezim_domu" }],
  ["Čipy (zjednodušená)", { layout: "compact", scenes: ["scene.kino", "scene.vecer", "scene.uklid", "script.odjezd", "light.pergola"] }],
  ["Jen ikony", { layout: "minimal", scenes: ["scene.kino", "scene.vecer", "scene.cteni", "scene.uklid", "script.dobrou"] }],
  ["Tři sloupce", { name: "Ložnice", columns: 3, scenes: ["scene.cteni", "script.dobrou", "scene.dlouha"] }],
  ["Návrh 26: jas aktivní scény, ↶ Vrátit", { name: "Obývák", undo: 30, elements: { brightness: true }, scenes: ["scene.kino", "scene.vecer", "scene.cteni", "scene.uklid"] }],
  ["Návrh 26: skupiny po místnostech", { group_by: "area", scenes: ["scene.kino", "scene.vecer", "scene.uklid", "scene.cteni", "script.dobrou"] }],
  ["Návrh 26: skupiny, čipy v jednom řádku", { group_by: "area", layout: "compact", chips_scroll: true, scenes: ["scene.kino", "scene.vecer", "scene.uklid", "scene.dlouha", "scene.cteni", "script.dobrou"] }],
  ["Návrh 28: kolotoč dlaždic", { arrange: "wheel", scenes: ["scene.kino", "scene.vecer", "scene.cteni", "scene.uklid", "script.odjezd", "script.dobrou", "scene.dlouha"] }],
  ["Návrh 28: kolotoč čipů", { layout: "compact", arrange: "wheel", scenes: ["scene.kino", "scene.vecer", "scene.cteni", "scene.uklid", "script.odjezd", "script.dobrou"] }],
  ["Návrh 28: kolotoč ikon", { layout: "minimal", arrange: "wheel", scenes: ["scene.kino", "scene.vecer", "scene.cteni", "scene.uklid", "script.odjezd", "script.dobrou"] }],
  ["Návrh 28: stav pod názvem", { texts: { item_state: true }, scenes: ["scene.kino", "scene.vecer", "script.odjezd", "light.lampa"] }],
  ["Prázdná", {}],
  ["N48 · bez oprávnění", { allowed_users: ["x"], scenes: ["scene.kino", "scene.vecer"] }],
  ["N48 · bez oprávnění, čipy", { layout: "compact", allowed_users: ["x"], scenes: ["scene.kino", "scene.vecer"] }],
  ["N48 · bez oprávnění, ikony", { layout: "minimal", allowed_users: ["x"], scenes: ["scene.kino", "scene.vecer"] }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-scenes-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-scenes-card", ...cases[0][1] });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${w}px`;
    box.textContent = name;
    const c = document.createElement("vi-scenes-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-scenes-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
    // ↶ Vrátit: dvě spuštěné scény (Úklid, pak Čtení) → nabídka, kterou vrátit.
    if (cfg.undo) {
      const run = (c as unknown as { runItem(it: object, i: number): Promise<void> }).runItem.bind(c);
      void run({ entity: "scene.uklid" }, 3).then(() => run({ entity: "scene.cteni" }, 2));
    }
  }
