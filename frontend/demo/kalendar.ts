// Ukázka a snímky karty Kalendář (?w=280|380|640, ?editor=1 editor): agenda ze dvou kalendářů s týdenním pásem,
// svoz odpadu (čidla dní i kalendář svozu), podoby, prázdný kalendář a bez kalendáře.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: new Date().toISOString() });
add("calendar.rodina", "off", { friendly_name: "Rodina", supported_features: 7 });
add("calendar.prace", "on", { friendly_name: "Práce", supported_features: 0 });
add("calendar.svoz", "off", { friendly_name: "Svoz odpadu" });
add("calendar.jmena", "on", { friendly_name: "Česká jména" });
add("calendar.svatky", "off", { friendly_name: "Státní svátky" });
add("calendar.prazdny", "off", { friendly_name: "Prázdný", supported_features: 7 });
add("sensor.svoz_plast", "1", { friendly_name: "Plast", unit_of_measurement: "d" });
add("sensor.svoz_papir", "in 5 days", { friendly_name: "Papír" });
add("sensor.svoz_komunal", "", { friendly_name: "Směsný odpad", daysTo: 3 });

const z = (n: number) => String(n).padStart(2, "0");
const day = (d: number, h?: number, m = 0) => {
  const x = new Date();
  x.setDate(x.getDate() + d);
  if (h === undefined) return `${x.getFullYear()}-${z(x.getMonth() + 1)}-${z(x.getDate())}`;
  x.setHours(h, m, 0, 0);
  return x.toISOString();
};
const now = new Date().getHours();
const events: Record<string, { start: string; end: string; summary: string; location?: string; description?: string }[]> = {
  "calendar.rodina": [
    { start: day(0), end: day(1), summary: "Narozeniny babičky" },
    { start: day(0, 18), end: day(0, 19, 30), summary: "Trénink", location: "Sportovní hala" },
    { start: day(2, 10), end: day(2, 11), summary: "Zubař", location: "Poliklinika", description: "Vzít kartičku pojišťovny." },
    { start: day(4), end: day(6), summary: "Chata" },
  ],
  "calendar.prace": [
    { start: day(0, Math.max(0, now - 1)), end: day(0, Math.min(23, now + 1)), summary: "Porada týmu", location: "Zasedačka 2" },
    { start: day(1, 9), end: day(1, 10), summary: "Schůzka s dodavatelem" },
    { start: day(3, 13), end: day(3, 14), summary: "Prezentace" },
  ],
  "calendar.svoz": [
    { start: day(1), end: day(2), summary: "Plast" },
    { start: day(6), end: day(7), summary: "Bioodpad" },
    { start: day(8), end: day(9), summary: "Sklo" },
  ],
  "calendar.jmena": Array.from({ length: 60 }, (_, i) => ({ start: day(i - 30), end: day(i - 29), summary: ["Iva", "Blanka", "Svatoslav", "Barbora", "Jitka", "Mikuláš", "Ambrož"][i % 7] })),
  "calendar.svatky": [{ start: day(1), end: day(2), summary: "2. svátek vánoční" }],
  "calendar.prazdny": [],
};
const callWS = async (m: { type: string; target?: { entity_id: string[] } }) => (m.type === "call_service" ? { response: Object.fromEntries((m.target?.entity_id ?? []).map((id) => [id, { events: events[id] ?? [] }])) } : {});
const hass = { language: q.get("lang") ?? "cs", states, entities: {}, devices: {}, themes: { darkMode: true }, callService: async () => undefined, callWS };
const waste = ["sensor.svoz_plast", "sensor.svoz_papir", "sensor.svoz_komunal"];
const cases: [string, Record<string, unknown>][] = [
  ["Agenda, týden, svoz", { entities: ["calendar.rodina", "calendar.prace"], waste }],
  ["Jen svoz (kalendář svozu)", { layout: "waste", waste: ["calendar.svoz"] }],
  ["Zjednodušená", { entities: ["calendar.rodina", "calendar.prace"], waste, layout: "compact" }],
  ["Minimalistická", { entities: ["calendar.prace"], layout: "minimal" }],
  ["Prázdný kalendář", { entities: ["calendar.prazdny"], week: false }],
  ["Bez kalendáře", {}],
  ["Měsíc", { layout: "month", week_numbers: true, entities: ["calendar.rodina", "calendar.prace", { entity: "calendar.jmena", name: "Jména", show: "name" }, { entity: "calendar.svatky", show: "holiday" }] }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-calendar-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-calendar-card", entities: ["calendar.rodina", "calendar.prace"], waste });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 200) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-calendar-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-calendar-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
