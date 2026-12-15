// Ukázka a snímky karty Hodiny (?w=280|380|640, ?editor=1 editor): pozdrav, datum, počasí, sekundy, 12 h,
// časové pásmo, hodnoty a předvolby, podoby, chybějící počasí. Čas je pevný (15. 12. 7:42), ať jsou snímky stejné.
import "./../src/index";
(globalThis as { VI_ASSET_BASE?: string }).VI_ASSET_BASE = "/demo/";

const FIXED = new Date(2026, 11, 15, 7, 42, 9).getTime();
const RealDate = Date;
class FixedDate extends RealDate {
  constructor(...a: unknown[]) {
    if (a.length) super(...(a as [number]));
    else super(FIXED);
  }
  static now(): number {
    return FIXED;
  }
}
if (!new URLSearchParams(location.search).has("live")) (globalThis as { Date: DateConstructor }).Date = FixedDate as DateConstructor;

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: new RealDate().toISOString() });
add("weather.domov", "partlycloudy", { friendly_name: "Domov", temperature: 3.4, temperature_unit: "°C" });
add("weather.nedostupne", "unavailable", { friendly_name: "Počasí" });
add("sensor.teplota_obyvak", "21.6", { friendly_name: "Obývák", unit_of_measurement: "°C", device_class: "temperature" });
add("sensor.vlhkost_obyvak", "46", { friendly_name: "Vlhkost", unit_of_measurement: "%", device_class: "humidity" });
add("alarm_control_panel.dum", "disarmed", { friendly_name: "Zabezpečení" });
add("scene.rano", "2026-12-15T06:00:00", { friendly_name: "Ráno" });
add("scene.odchod", "2026-12-14T08:00:00", { friendly_name: "Odchod" });
add("scene.noc", "2026-12-14T22:00:00", { friendly_name: "Noc" });

const hass = { language: q.get("lang") ?? "cs", locale: { language: q.get("lang") ?? "cs" }, states, entities: {}, devices: {}, user: { name: "Jana Nováková" }, themes: { darkMode: true }, callService: async () => undefined, callWS: async () => ({}) };
const base = { weather_entity: "weather.domov" };
const cases: [string, Record<string, unknown>][] = [
  ["Hlavička: pozdrav, datum, čas a počasí", base],
  ["S hodnotami a scénami", { ...base, values: [{ entity: "sensor.teplota_obyvak" }, { entity: "sensor.vlhkost_obyvak" }, { entity: "alarm_control_panel.dum" }], presets: [{ entity: "scene.rano" }, { entity: "scene.odchod" }, { entity: "scene.noc" }] }],
  ["Sekundy, 12 h, bez pozdravu", { ...base, seconds: true, hour_format: "12", greeting: false }],
  ["Londýn (časové pásmo), krátké datum", { name: "Londýn", time_zone: "Europe/London", date: "short" }],
  ["Bez počasí", {}],
  ["Zjednodušená", { ...base, layout: "compact" }],
  ["Minimalistická", { ...base, layout: "minimal" }],
  ["Nedostupné počasí", { weather_entity: "weather.nedostupne" }],
  ["Chybějící počasí", { weather_entity: "weather.neexistuje" }],
];
const grid = document.getElementById("grid")!;
const make = (tag: string, cfg: Record<string, unknown>) => {
  const c = document.createElement(tag) as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-clock-card", ...cfg });
  return c;
};
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  box.appendChild(make("vi-clock-card-editor", base));
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    box.appendChild(make("vi-clock-card", cfg));
    grid.appendChild(box);
  }
