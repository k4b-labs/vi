// Ukázka a snímky karty Graf (?w=280|380|640): historie s osami, dvě řady a dvě osy, porovnání,
// pásma tarifu, sloupce energie po dnech, pruhy (baterie, nádrž, časovač), kruhy, zjednodušená,
// nedostupné. Historie a statistiky jsou vymyšlené (hass.callWS).
import "../src/index";

type Card = HTMLElement & { hass?: unknown; setConfig(c: Record<string, unknown>): void };

const w = Number(new URLSearchParams(location.search).get("w") ?? 380);
const only = new URLSearchParams(location.search).get("only");
const now = Date.now();
const H = 3600_000;
const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed?: string }> = {};
const add = (id: string, state: string, attributes: Record<string, unknown> = {}) => (states[id] = { entity_id: id, state, attributes, last_changed: new Date(now - 20 * 60_000).toISOString() });
add("sensor.obyvak_teplota", "22.4", { friendly_name: "Obývák", unit_of_measurement: "°C", device_class: "temperature", state_class: "measurement" });
add("sensor.venku", "5.1", { friendly_name: "Venku", unit_of_measurement: "°C", device_class: "temperature", state_class: "measurement" });
add("sensor.vlhkost", "48", { friendly_name: "Vlhkost obývák", unit_of_measurement: "%", device_class: "humidity", state_class: "measurement" });
add("sensor.prikon", "640", { friendly_name: "Příkon domu", unit_of_measurement: "W", device_class: "power", state_class: "measurement" });
add("sensor.energie", "15234.7", { friendly_name: "Spotřeba domu", unit_of_measurement: "kWh", device_class: "energy", state_class: "total_increasing" });
add("binary_sensor.nizky_tarif", "on", { friendly_name: "Nízký tarif" });
add("sensor.baterie_zamek", "84", { friendly_name: "Zámek vchod", unit_of_measurement: "%", device_class: "battery", icon: "mdi:battery-80" });
add("sensor.baterie_cidlo", "12", { friendly_name: "Čidlo okna v podkroví u schodů", unit_of_measurement: "%", device_class: "battery", icon: "mdi:battery-10" });
add("sensor.nadrz", "1850", { friendly_name: "Nádrž na dešťovou vodu", unit_of_measurement: "l", icon: "mdi:water" });
add("sensor.nadrz_max", "3000", { friendly_name: "Kapacita nádrže", unit_of_measurement: "l" });
add("timer.pracka", "active", { friendly_name: "Pračka", duration: "1:30:00", finishes_at: new Date(now + 42 * 60_000).toISOString() });
add("sensor.co2", "1480", { friendly_name: "CO₂", unit_of_measurement: "ppm", state_class: "measurement" });
add("sensor.nedostupny", "unavailable", { friendly_name: "Teplota sklep" });
// Návrh 21: energie po zdrojích, přetok (záporný), spotřebiče, tepelné čerpadlo.
const meter = { unit_of_measurement: "kWh", device_class: "energy", state_class: "total_increasing" };
add("sensor.ze_site", "8200.4", { friendly_name: "Ze sítě", ...meter });
add("sensor.z_panelu", "3100.2", { friendly_name: "Z panelů", ...meter });
add("sensor.z_baterie", "900.7", { friendly_name: "Z baterie", ...meter });
add("sensor.do_site", "1500.1", { friendly_name: "Do sítě", ...meter });
add("sensor.pracka", "2.4", { friendly_name: "Pračka", unit_of_measurement: "kWh" });
add("sensor.mycka", "1.1", { friendly_name: "Myčka", unit_of_measurement: "kWh" });
add("sensor.lednice", "0.9", { friendly_name: "Lednice", unit_of_measurement: "kWh" });
add("sensor.televize", "0.4", { friendly_name: "Televize", unit_of_measurement: "kWh" });
add("sensor.vykon_tc", "62", { friendly_name: "Výkon TČ", unit_of_measurement: "%", state_class: "measurement" });
add("sensor.tuv", "43.4", { friendly_name: "TUV teplota", unit_of_measurement: "°C", state_class: "measurement" });
add("sensor.an", "28", { friendly_name: "AN teplota", unit_of_measurement: "°C", state_class: "measurement" });
add("binary_sensor.ohrev_tuv", "off", { friendly_name: "Ohřev TUV" });
add("binary_sensor.bivalent", "off", { friendly_name: "Bivalent" });
add("sensor.vykon_site", "4522", { friendly_name: "Výkon ze sítě", unit_of_measurement: "W", state_class: "measurement" });
add("sensor.soc", "99", { friendly_name: "SOC", unit_of_measurement: "%", state_class: "measurement" });
// Návrh 22: předpověď počasí a FVE, kotel a okno jako pruhy událostí, režim se stavy.
const hrOf = (t: number) => new Date(t).getHours() + new Date(t).getMinutes() / 60;
const sunAt = (t: number) => Math.max(0, Math.sin(((hrOf(t) - 6) / 14) * Math.PI));
const tempAt = (t: number) => 3 + 4 * Math.sin(((hrOf(t) - 9) / 24) * 2 * Math.PI) + 2 * Math.sin(t / (3 * 24 * H));
const nextHour = Math.ceil(now / H) * H;
add("weather.domov", "cloudy", { friendly_name: "Domov", forecast: Array.from({ length: 48 }, (_, i) => ({ datetime: new Date(nextHour + i * H).toISOString(), temperature: Math.round((tempAt(nextHour + i * H) - 1.5) * 10) / 10 })) });
add("sensor.fve_vykon", String(Math.round(5.2 * sunAt(now) * 100) / 100), { friendly_name: "Výroba FVE", unit_of_measurement: "kW", state_class: "measurement" });
add("sensor.fve_predpoved", "21.4", { friendly_name: "Předpověď FVE dnes", unit_of_measurement: "kWh", detailedForecast: Array.from({ length: 96 }, (_, i) => ({ period_start: new Date(nextHour + i * 30 * 60_000).toISOString(), pv_estimate: Math.round(4.6 * sunAt(nextHour + i * 30 * 60_000) * 100) / 100 })) });
add("binary_sensor.kotel", "on", { friendly_name: "Kotel" });
add("binary_sensor.okno", "off", { friendly_name: "Okno obývák" });
add("select.rezim", "comfort", { friendly_name: "Režim topení", options: ["comfort", "eco", "away"] });

const series = (from: number, step: number, f: (t: number, i: number) => number) => {
  const out: { s: string; lu: number }[] = [];
  for (let t = from, i = 0; t <= now; t += step, i++) out.push({ s: String(Math.round(f(t, i) * 10) / 10), lu: t / 1000 });
  return out;
};
const hr = (t: number) => new Date(t).getHours() + new Date(t).getMinutes() / 60;
const day = (t: number) => Math.sin(((hr(t) - 9) / 24) * 2 * Math.PI);
const hist: Record<string, { s: string; lu: number }[]> = {
  "sensor.obyvak_teplota": series(now - 70 * 24 * H, 20 * 60_000, (t) => 21.5 + 1.2 * day(t) + 0.3 * Math.sin(t / (5 * 24 * H))),
  "sensor.venku": series(now - 70 * 24 * H, 20 * 60_000, (t) => 3 + 4 * day(t) + 2 * Math.sin(t / (3 * 24 * H))),
  "sensor.vlhkost": series(now - 70 * 24 * H, 30 * 60_000, (t) => 47 + 5 * Math.sin(t / (9 * H))),
  "sensor.co2": series(now - 3 * 24 * H, 15 * 60_000, (t) => 900 + 400 * Math.max(0, day(t))),
  "sensor.prikon": series(now - 70 * 24 * H, 10 * 60_000, (t, i) => 300 + 260 * Math.max(0, Math.sin(((hr(t) - 6) / 24) * 2 * Math.PI)) + ((i * 37) % 11) * 30),
  "sensor.fve_vykon": series(now - 3 * 24 * H, 15 * 60_000, (t) => 5.2 * Math.max(0, Math.sin(((new Date(t).getHours() + new Date(t).getMinutes() / 60 - 6) / 14) * Math.PI)) * (0.8 + 0.2 * Math.sin(t / H))),
  "binary_sensor.kotel": Array.from({ length: 3 * 24 * 3 }, (_, i) => ({ s: i % 3 === 0 ? "on" : "off", lu: (now - 3 * 24 * H + i * 20 * 60_000) / 1000 })),
  "binary_sensor.okno": [{ s: "off", lu: (now - 3 * 24 * H) / 1000 }, { s: "on", lu: (now - 9 * H) / 1000 }, { s: "off", lu: (now - 8.6 * H) / 1000 }, { s: "on", lu: (now - 2 * H) / 1000 }, { s: "off", lu: (now - 1.8 * H) / 1000 }],
  "select.rezim": Array.from({ length: 3 * 4 }, (_, i) => ({ s: ["eco", "comfort", "comfort", "away"][i % 4], lu: (now - 3 * 24 * H + i * 6 * H) / 1000 })),
  "binary_sensor.nizky_tarif": Array.from({ length: 70 * 4 }, (_, i) => ({ s: i % 4 === 0 || i % 4 === 2 ? "on" : "off", lu: (now - 70 * 24 * H + i * 6 * H) / 1000 })),
};
// Aktuální stav = poslední bod historie (v HA to tak je; jinak by čára na konci skočila).
for (const id of ["sensor.obyvak_teplota", "sensor.venku", "sensor.prikon", "sensor.vlhkost", "sensor.co2", "sensor.fve_vykon"]) {
  const h = hist[id];
  if (h?.length) states[id].state = h[h.length - 1].s;
}
// Návrh 21: měřiče po zdrojích (rostou), tepelné čerpadlo a výkon v kW.
const grow = (base: number, f: (t: number) => number) => {
  let v = base - 70 * 24 * 0.5;
  return series(now - 70 * 24 * H, H, (t) => (v += Math.max(0, f(t))));
};
const sun = (t: number) => Math.max(0, Math.sin(((hr(t) - 6) / 14) * Math.PI));
hist["sensor.ze_site"] = grow(8200.4, (t) => 0.5 + 0.3 * Math.sin(t / 9e6) - 0.4 * sun(t));
hist["sensor.z_panelu"] = grow(3100.2, (t) => 0.9 * sun(t));
hist["sensor.z_baterie"] = grow(900.7, (t) => (hr(t) > 18 || hr(t) < 2 ? 0.3 : 0));
hist["sensor.do_site"] = grow(1500.1, (t) => 0.5 * Math.max(0, sun(t) - 0.5));
hist["sensor.vykon_tc"] = series(now - 3 * 24 * H, 10 * 60_000, (t) => (Math.floor(t / (40 * 60_000)) % 3 === 0 ? 0 : 40 + 50 * Math.abs(Math.sin(t / 3e6))));
hist["sensor.tuv"] = series(now - 3 * 24 * H, 10 * 60_000, (t) => 42 + 4 * Math.sin(t / 7e6));
hist["sensor.an"] = series(now - 3 * 24 * H, 10 * 60_000, (t) => 27 + (Math.floor(t / (40 * 60_000)) % 3 === 0 ? 0 : 5 * Math.abs(Math.sin(t / 1e6))));
hist["binary_sensor.ohrev_tuv"] = Array.from({ length: 3 * 24 }, (_, i) => ({ s: i % 6 === 0 ? "on" : "off", lu: (now - 3 * 24 * H + i * H) / 1000 }));
hist["binary_sensor.bivalent"] = Array.from({ length: 3 * 24 * 2 }, (_, i) => ({ s: i % 9 === 4 ? "on" : "off", lu: (now - 3 * 24 * H + i * 30 * 60_000) / 1000 }));
hist["sensor.vykon_site"] = series(now - 3 * 24 * H, 10 * 60_000, (t, i) => 600 + 3800 * Math.max(0, Math.sin(t / 5e6)) + ((i * 37) % 11) * 300);
hist["sensor.soc"] = series(now - 3 * 24 * H, 10 * 60_000, (t) => 50 + 45 * sun(t));
// Měřič energie: roste podle denní doby.
let kwh = 15234.7 - 70 * 24 * 0.45;
hist["sensor.energie"] = series(now - 70 * 24 * H, H, (t) => (kwh += 0.25 + 0.4 * Math.max(0, Math.sin(((hr(t) - 6) / 24) * 2 * Math.PI))));

const startOfUnit = (t: number, period: string) => {
  const d = new Date(t);
  if (period === "hour") d.setMinutes(0, 0, 0);
  else {
    d.setHours(0, 0, 0, 0);
    if (period === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    if (period === "month") d.setDate(1);
  }
  return d.getTime();
};
const nextUnit = (t: number, period: string) => {
  const d = new Date(t);
  if (period === "hour") return t + H;
  if (period === "day") d.setDate(d.getDate() + 1);
  else if (period === "week") d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return d.getTime();
};
/** Statistiky z vymyšlené historie (jako recorder: mean / min / max / state a change). */
function stats(id: string, from: number, to: number, period: string) {
  const pts = (hist[id] ?? []).map((p) => ({ t: p.lu * 1000, v: Number(p.s) }));
  const out: Record<string, number>[] = [];
  for (let s = startOfUnit(from, period); s < Math.min(to, now - H); s = nextUnit(s, period)) {
    const e = nextUnit(s, period);
    const inside = pts.filter((p) => p.t >= s && p.t < e);
    if (!inside.length) continue;
    const vals = inside.map((p) => p.v);
    const before = pts.filter((p) => p.t < s).pop()?.v ?? vals[0];
    out.push({ start: s, mean: vals.reduce((a, b) => a + b, 0) / vals.length, min: Math.min(...vals), max: Math.max(...vals), state: vals[vals.length - 1], change: vals[vals.length - 1] - before });
  }
  return out;
}
const hass = {
  language: new URLSearchParams(location.search).get("lang") ?? "cs",
  states,
  themes: { darkMode: true },
  callService: async () => undefined,
  callWS: async (m: { type: string; entity_ids?: string[]; statistic_ids?: string[]; start_time: string; end_time?: string; period?: string }) => {
    if (m.type === "recorder/statistics_during_period")
      return Object.fromEntries((m.statistic_ids ?? []).map((id) => [id, stats(id, Date.parse(m.start_time), Date.parse(m.end_time ?? new Date().toISOString()), m.period ?? "hour")]));
    const from = Date.parse(m.start_time) / 1000;
    return Object.fromEntries((m.entity_ids ?? []).map((id) => [id, (hist[id] ?? []).filter((p) => p.lu >= from)]));
  },
};

const th = [
  { value: 20, color: "#ff6b6b" },
  { value: 40, color: "#ffb43a" },
  { value: 60, color: "#3fcf7a" },
];
const cases: [string, Record<string, unknown>][] = [
  ["Výchozí: teplota 24 h", { entities: ["sensor.obyvak_teplota"] }],
  ["Uvnitř a venku, přepínač období", { name: "Teplota", entities: [{ entity: "sensor.obyvak_teplota", name: "Uvnitř" }, { entity: "sensor.venku", name: "Venku" }], kind: "line", period_switch: true, period_range: true, period_nav: true, source_badge: true }],
  ["Dvě osy: teplota a vlhkost", { name: "Obývák", entities: ["sensor.obyvak_teplota", { entity: "sensor.vlhkost", axis: "right", kind: "line" }] }],
  ["Příkon s pásmy nízkého tarifu", { entities: ["sensor.prikon"], kind: "step", bands: [{ entity: "binary_sensor.nizky_tarif" }] }],
  ["Porovnání se včerejškem (Dnes)", { entities: ["sensor.prikon"], period: "today", kind: "line", compare: true }],
  ["Energie po dnech (7 dní)", { chart: "bars", entities: ["sensor.energie"] }],
  ["Energie dnes po hodinách, porovnání", { chart: "bars", entities: ["sensor.energie"], period: "today", compare: true }],
  ["Průměr venkovní teploty po dnech, 30 dní", { chart: "bars", entities: ["sensor.venku"], period: "30d", func: "avg", thresholds: [{ value: 0, color: "#35c6ff" }, { value: 5, color: "#ffb43a" }] }],
  ["Teplota 30 dní (statistiky), barva podle hodnoty", { entities: ["sensor.obyvak_teplota"], period: "30d", gradient: { on: true } }],
  ["Pruhy: baterie, nádrž, pračka", { chart: "progress", name: "Přehled", entities: ["sensor.baterie_zamek", "sensor.baterie_cidlo", { entity: "sensor.nadrz", max: "sensor.nadrz_max" }, "timer.pracka", "sensor.nedostupny"], thresholds: th }],
  ["Kruhy", { chart: "ring", name: "Baterie", entities: ["sensor.baterie_zamek", "sensor.baterie_cidlo", "sensor.vlhkost"], thresholds: th }],
  ["Zjednodušená", { entities: ["sensor.co2"], layout: "compact" }],
  ["Návrh 32: minimalistická", { entities: ["sensor.co2"], layout: "minimal" }],
  ["Zjednodušené pruhy bez záhlaví", { chart: "progress", entities: ["sensor.baterie_zamek", "sensor.baterie_cidlo"], layout: "compact", elements: { header: false }, thresholds: th }],
  ["Nedostupné", { entities: ["sensor.nedostupny"] }],
  ["Návrh 21: panely nad sebou (TČ)", { name: "Tepelné čerpadlo", period: "6h", legend: true, entities: [{ entity: "sensor.vykon_tc", kind: "step", panel: 0 }, { entity: "sensor.tuv", panel: 1 }, { entity: "sensor.an", panel: 1 }], panels: [{ name: "Výkon", height: 0.6, kind: "area", min: 0, max: 100 }, { name: "Teploty", kind: "line", bands: [{ entity: "binary_sensor.ohrev_tuv", color: "#35c6ff" }, { entity: "binary_sensor.bivalent", color: "#ffb43a" }] }] }],
  ["Návrh 21: skládané sloupce po dnech + čára", { chart: "bars", name: "Denní spotřeba", entities: ["sensor.z_panelu", "sensor.z_baterie", "sensor.ze_site", { entity: "sensor.do_site", kind: "line", axis: "right" }], stack: "stack", labels: "inside", legend: true }],
  ["Návrh 21: podíl v %", { chart: "bars", name: "Podíl zdrojů", entities: ["sensor.z_panelu", "sensor.z_baterie", "sensor.ze_site"], stack: "percent", legend: true }],
  ["Návrh 21: popisky nad sloupci", { chart: "bars", name: "Ze sítě", entities: ["sensor.ze_site"], labels: "on", period: "7d" }],
  ["Návrh 21: kladné a záporné (přetok dolů)", { chart: "bars", name: "Síť", entities: ["sensor.ze_site", { entity: "sensor.do_site", invert: true }], stack: "stack", legend: true }],
  ["Návrh 21: Porovnání (dnes, seřazené)", { chart: "rank", name: "Spotřebiče", entities: ["sensor.pracka", "sensor.mycka", "sensor.lednice", "sensor.televize"], sort: "desc" }],
  ["Návrh 21: Porovnání na dvě strany", { chart: "rank", name: "Odběr / dodávka", period: "7d", two_sided: true, entities: [{ entity: "sensor.ze_site", side: "left" }, { entity: "sensor.do_site", side: "right" }] }],
  ["Návrh 21: Podíly – prstenec", { chart: "share", name: "Zdroje za 7 dní", value_mode: "period", period: "7d", entities: ["sensor.z_panelu", "sensor.z_baterie", "sensor.ze_site"] }],
  ["O175: Podíly – hodnoty nad grafem", { chart: "share", name: "Kam šla výroba dnes", share_legend: "top", entities: [{ entity: "sensor.pracka", name: "Spotřeba domu", color: "#378773" }, { entity: "sensor.mycka", name: "Přetoky", color: "#fafa28" }, { entity: "sensor.lednice", name: "Nabíjení baterie", color: "#c887e1" }] }],
  ["O178: hodnoty v barvě grafu, koláč", { chart: "share", name: "Denní příjem energie", share_shape: "pie", legend_value_color: true, entities: [{ entity: "sensor.pracka", name: "Spotřeba domu", color: "#378773" }, { entity: "sensor.mycka", name: "Přetoky", color: "#fafa28" }, { entity: "sensor.lednice", name: "Nabíjení baterie", color: "#c887e1" }] }],
  ["Návrh 21: Podíly – koláč, procenta", { chart: "share", name: "Spotřebiče", share_shape: "pie", share_labels: "percent", entities: ["sensor.pracka", "sensor.mycka", "sensor.lednice", "sensor.televize"] }],
  ["Návrh 21: osy W a %, 9k, datum, jen mezi osami", { name: "Distribuce", period: "48h", entities: ["sensor.vykon_site", { entity: "sensor.soc", axis: "right", kind: "line" }], axis_title: true, short_numbers: true, x_dates: true, plot_area: "between", legend: true }],
  ["O169 + O170: název osy nahoře, čára mimo rozsah", { name: "Distribuce", period: "48h", entities: ["sensor.vykon_site", { entity: "sensor.soc", axis: "right", kind: "line" }], axis_title: "top", y2_min: 60, y2_max: 80, plot_area: "between", legend: true }],
  ["O169: název osy dole v řádku časů", { name: "Distribuce", period: "48h", entities: ["sensor.vykon_site", { entity: "sensor.soc", axis: "right", kind: "line" }], axis_title: "bottom", plot_area: "between", legend: true }],
  ["O169: vlastní texty dole, graf přes celou šířku", { name: "Distribuce", period: "48h", entities: ["sensor.vykon_site", { entity: "sensor.soc", axis: "right", kind: "line" }], axis_title: "bottom", y_title: "Výkon ve W", y2_title: "Nabití v %", legend: true }],
  ["O170: sloupce nad pevné maximum", { chart: "bars", name: "Ze sítě", entities: ["sensor.ze_site"], labels: "on", period: "7d", max: 5 }],
  ["Návrh 22: hladké čáry a trend za 3 h", { name: "Teplota", entities: [{ entity: "sensor.obyvak_teplota", name: "Uvnitř" }, { entity: "sensor.venku", name: "Venku" }], kind: "line", trend: "delta", legend: true }],
  ["Návrh 22: předpověď počasí a FVE", { name: "Venku a FVE", future: 12, legend: true, entities: [{ entity: "sensor.venku", name: "Venku", forecast: "weather.domov" }, { entity: "sensor.fve_vykon", forecast: "sensor.fve_predpoved", axis: "right", kind: "line" }] }],
  ["Návrh 22: pruhy událostí pod grafem", { name: "Obývák", entities: ["sensor.obyvak_teplota"], period: "24h", events: [{ entity: "binary_sensor.kotel", name: "Kotel", color: "#ff7a3a" }, { entity: "binary_sensor.okno", name: "Okno", color: "#35c6ff", size: "s" }, { entity: "select.rezim", show: "all", size: "l" }] }],
  ["Návrh 22: posun ◀ ▶ a přiblížení", { name: "Příkon", entities: ["sensor.prikon"], period: "today", kind: "line", period_nav: true, zoom: true }],
  ["Návrh 22: vlastní období 6 h, 4 body za hodinu", { name: "Venku", entities: ["sensor.venku"], hours: 6, points_per_hour: 4, trend: "arrow" }],
  ["Návrh 21: rok po měsících", { chart: "bars", name: "Ze sítě", entities: ["sensor.ze_site"], period: "365d", labels: "on", short_numbers: true }],
  ["O154: PND po dnech (spotřeba a výroba)", { chart: "bars", name: "PND – Dny", period: "7d", group: "day", legend: true, labels: "on", stack: "stack", plot_area: "between", axis_title: true, legend_layout: "fill", entities: [{ entity: "sensor.ze_site", invert: true, color: "#ff5d5d" }, { entity: "sensor.do_site", color: "#3fcf7a" }] }],
  ["O155: velký kruh, kroužek, barva od–do", { chart: "ring", name: "Využití virtuální baterie", entities: ["sensor.vlhkost"], ring_size: 260, ring_end: "ring", gradient: { on: true, cold: "#ff4b3a", hot: "#3fcf7a" } }],
  ["O159: pět rozsahů barev", { chart: "ring", name: "Využití", entities: ["sensor.vlhkost"], ring_size: 260, ring_end: "ring", gradient: { on: true, blend: false, ranges: [{ color: "#ff4b3a" }, { from: 11, color: "#ff9b30" }, { from: 29, color: "#35c6ff" }, { from: 73, color: "#3fcf7a" }, { from: 76, color: "#2fd6c3" }] } }],
  ["O155: tenká čára a tečka", { chart: "ring", entities: ["sensor.baterie_zamek", "sensor.vlhkost"], ring_size: 140, ring_width: 4, ring_end: "dot" }],
  ["O155: silná čára a čárka", { chart: "ring", entities: ["sensor.vlhkost"], ring_size: 400, ring_width: 18, ring_end: "line" }],
  ["O155: výchozí velikost, všechny značky", { chart: "ring", entities: ["sensor.vlhkost", "sensor.baterie_cidlo", "sensor.nedostupny"], ring_end: "ring" }],
];
const grid = document.getElementById("grid")!;
cases.forEach(([name, cfg], i) => {
  if (only !== null && String(i) !== only) return;
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${w}px`;
  box.textContent = name;
  const c = document.createElement("vi-graph-card") as Card;
  c.hass = hass;
  c.setConfig({ type: "custom:vi-graph-card", ...cfg });
  box.appendChild(c);
  grid.appendChild(box);
});

// ?editor=1: editor karty vedle náhledu (změny se hned propíšou).
if (new URLSearchParams(location.search).has("editor")) {
  grid.innerHTML = "";
  const box = document.createElement("div");
  box.className = "item";
  box.style.width = `${w}px`;
  const card = document.createElement("vi-graph-card") as Card;
  card.hass = hass;
  let cfg: Record<string, unknown> = { type: "custom:vi-graph-card", entities: ["sensor.obyvak_teplota"] };
  card.setConfig(cfg);
  box.appendChild(card);
  const ed = document.createElement("vi-graph-card-editor") as Card;
  ed.style.width = "420px";
  ed.hass = hass;
  ed.setConfig(cfg);
  ed.addEventListener("config-changed", (e) => {
    cfg = (e as CustomEvent<{ config: Record<string, unknown> }>).detail.config;
    card.setConfig(cfg);
    (window as unknown as { lastCfg: unknown }).lastCfg = cfg;
  });
  grid.append(box, ed);
}
