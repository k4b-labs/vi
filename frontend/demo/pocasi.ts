// Ukázka a snímky karty Počasí (?w=280|380|640, ?editor=1 editor): všechny podoby a volby, výstraha, radar,
// bez předpovědi, nedostupné, chybějící entita, dlouhý název. Předpověď je vymyšlená, od teď.
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const q = new URLSearchParams(location.search);
const w = Number(q.get("w") ?? 380);
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes });
const attrs = { friendly_name: "Doma", temperature: 8.4, temperature_unit: "°C", apparent_temperature: 5.8, humidity: 72, wind_speed: 18, wind_bearing: 225, wind_speed_unit: "km/h", pressure: 1016, pressure_unit: "hPa", uv_index: 1.4, precipitation_unit: "mm" };
add("weather.doma", "partlycloudy", attrs);
add("weather.noc", "clear-night", { ...attrs, friendly_name: "Chata na Šumavě u Prášilského jezera", temperature: -11.6, apparent_temperature: -17 });
add("weather.bourka", "lightning-rainy", { ...attrs, friendly_name: "Zahrada", temperature: 27 });
add("weather.bez", "fog", { friendly_name: "Bez předpovědi", temperature: 2 });
add("weather.pryc", "unavailable", { friendly_name: "Nedostupné počasí" });
add("sensor.venku", "9.1", { friendly_name: "Venku", unit_of_measurement: "°C", device_class: "temperature" });
add("binary_sensor.vystraha", "on", { friendly_name: "Silný vítr" });
add("image.radar", "ok", { friendly_name: "Radar", entity_picture: "/demo/foto/Zahrada/2026-05-02 jaro.jpg" });
add("sensor.minuty", "0", { friendly_name: "Srážky", minutely: Array.from({ length: 61 }, (_, i) => ({ datetime: new Date(Date.now() + i * 60_000).toISOString(), precipitation: i > 8 && i < 40 ? Math.sin(((i - 8) / 32) * Math.PI) * 4 : 0 })) });
const soon = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
add("sun.sun", "above_horizon", { next_rising: soon(15.4), next_setting: soon(3.4) });

const HOUR = ["partlycloudy", "partlycloudy", "cloudy", "cloudy", "rainy", "pouring", "rainy", "cloudy", "partlycloudy", "clear-night", "clear-night", "fog"];
const DAY = ["partlycloudy", "rainy", "snowy-rainy", "snowy", "sunny", "windy", "lightning"];
const hourStart = Math.floor(Date.now() / 3_600_000) * 3_600_000;
const hourly = (shift: number) =>
  Array.from({ length: 120 }, (_, i) => ({
    datetime: new Date(hourStart + i * 3_600_000).toISOString(),
    condition: HOUR[i % HOUR.length],
    temperature: shift + 8 - Math.abs((i % 24) - 6) * 0.35,
    precipitation: i % 12 >= 4 && i % 12 <= 6 ? [0.6, 3.2, 1.1][(i % 12) - 4] : 0,
    precipitation_probability: i % 12 >= 3 && i % 12 <= 7 ? 70 : 5,
    wind_speed: 8 + (i % 9) * 3,
  }));
const noon = new Date();
noon.setHours(12, 0, 0, 0);
const daily = (shift: number) =>
  Array.from({ length: 16 }, (_, k) => DAY[k % 7]).map((condition, i) => ({
    datetime: new Date(noon.getTime() + i * 86_400_000).toISOString(),
    condition,
    temperature: shift + [9, 7, 3, 1, 6, 11, 14][i % 7],
    templow: shift + [3, 2, -1, -4, -2, 3, 6][i % 7],
    precipitation: [0, 6.4, 2.1, 3, 0, 0, 12.5][i % 7],
    precipitation_probability: [10, 90, 60, 80, 0, 5, 95][i % 7],
  }));
const connection = {
  subscribeMessage: async (cb: (m: unknown) => void, msg: { entity_id: string; forecast_type: string }) => {
    const shift = msg.entity_id === "weather.noc" ? -18 : msg.entity_id === "weather.bourka" ? 17 : 0;
    const list = msg.entity_id === "weather.bez" ? [] : msg.forecast_type === "hourly" ? hourly(shift) : msg.forecast_type === "daily" ? daily(shift) : [];
    setTimeout(() => cb({ forecast: list }), 20);
    return async () => undefined;
  },
};
const hass = { language: new URLSearchParams(location.search).get("lang") ?? "cs", states, themes: { darkMode: true }, callService: async () => undefined, connection };

const base = { entity: "weather.doma" };
const presets = [{ entity: "switch.markyza", name: "Markýza" }, { entity: "switch.zavlaha", name: "Zavlažování" }];
add("switch.markyza", "off", { friendly_name: "Markýza" });
add("switch.zavlaha", "on", { friendly_name: "Zavlažování" });

const cases: [string, Record<string, unknown>][] = [
  ["Výchozí", base],
  ["Přepínač Hodiny / Dny, 7 dní, slunce", { ...base, forecast_view: "switch", days: 7, elements: { sun: true } }],
  ["Vítr po hodinách, vlastní teploměr, desetiny", { ...base, hour_detail: "wind", temperature_entity: "sensor.venku", decimals: 1 }],
  ["Mráz, noc, dlouhý název, procenta", { entity: "weather.noc", rain_value: "chance", decimals: 1 }],
  ["Výstraha a přepínače", { entity: "weather.bourka", presets, status: [{ kind: "custom", entity: "binary_sensor.vystraha", name: "Výstraha: silný vítr" }] }],
  ["16 dní po sloupcích, čáry", { ...base, days: 16, days_style: "columns", values_dividers: true }],
  ["Jen hodiny po řádcích, slunce", { ...base, hours: 8, hours_style: "rows", elements: { daily: false, sun: true } }],
  ["Hodiny po řádcích, vítr, mráz", { entity: "weather.noc", hours: 5, hours_style: "rows", hour_detail: "wind", decimals: 1, days: 3 }],
  ["Bez kolotoče (zalomené sloupce)", { ...base, hours: 12, hours_carousel: false, days: 7, days_style: "columns", days_carousel: false }],
  ["Radar", { ...base, radar_entity: "image.radar", elements: { hourly: false, daily: false } }],
  ["Graf: hodiny i dny", { ...base, hours_style: "graph", days_style: "graph", days: 7, hours: 12 }],
  ["Graf: mráz, desetiny, bez dneška", { entity: "weather.noc", hours_style: "graph", days_style: "graph", decimals: 1, skip_today: true, days: 5 }],
  ["Hodiny v záhlaví, pohyblivá ikona, déšť po minutách", { ...base, header_clock: true, animated_icon: true, minutes_entity: "sensor.minuty", elements: { daily: false } }],
  ["Vlastní sada ikon (chybějící složka = ikony Vi), od zítřka", { ...base, icon_folder: "/demo/nic", skip_today: true }],
  ["Zjednodušená", { ...base, layout: "compact" }],
  ["Zjednodušená – dlouhý název", { entity: "weather.noc", layout: "compact" }],
  ["Minimalistická", { ...base, layout: "minimal" }],
  ["Bez předpovědi", { entity: "weather.bez" }],
  ["Nedostupné", { entity: "weather.pryc" }],
  ["Chybějící entita", { entity: "weather.neni" }],
];
const grid = document.getElementById("grid")!;
if (q.get("editor") === "1") {
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${q.get("ew") ?? 460}px`;
  const ed = document.createElement("vi-weather-card-editor") as Card;
  ed.hass = hass;
  ed.setConfig({ type: "custom:vi-weather-card", ...base, temperature_entity: "sensor.venku", radar_entity: "image.radar", presets, elements: { sun: true } });
  box.appendChild(ed);
  grid.appendChild(box);
} else
  for (const [name, cfg] of cases) {
    const box = document.createElement("div");
    box.className = "item";
    box.style.width = `${cfg.layout === "minimal" ? Math.min(w, 180) : w}px`;
    box.textContent = name;
    const c = document.createElement("vi-weather-card") as Card;
    c.hass = hass;
    c.setConfig({ type: "custom:vi-weather-card", ...cfg });
    box.appendChild(c);
    grid.appendChild(box);
  }
