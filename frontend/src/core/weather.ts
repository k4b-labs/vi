// Sdílený díl: počasí (karta Počasí, 8. 12. 2026). Podmínky HA → kreslená ikona Vi, předpověď po hodinách
// a po dnech (core/forecast.ts), směr větru a údaje do řádku Další hodnoty. Nikdy nevyhodí výjimku.
import { rawForecast, type ForecastType } from "./forecast";
import { recall, remember } from "./last-data";
import type { HomeAssistant } from "./types";

export const CONDITIONS = [
  "sunny",
  "clear-night",
  "partlycloudy",
  "cloudy",
  "fog",
  "rainy",
  "pouring",
  "lightning",
  "lightning-rainy",
  "snowy",
  "snowy-rainy",
  "hail",
  "windy",
  "windy-variant",
  "exceptional",
] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Kreslená ikona podmínky; neznámá podmínka = polojasno. */
export function weatherIcon(condition: unknown): string {
  const c = (CONDITIONS as readonly string[]).includes(String(condition)) ? String(condition) : "partlycloudy";
  return `vi:weather-${c === "windy-variant" ? "windy" : c}`;
}

export const isCondition = (v: unknown): v is Condition => (CONDITIONS as readonly string[]).includes(String(v));

/** Prší, sněží nebo padají kroupy. */
export const isWet = (c: unknown): boolean => ["rainy", "pouring", "lightning-rainy", "snowy", "snowy-rainy", "hail"].includes(String(c));
export const isSnow = (c: unknown): boolean => String(c) === "snowy";

export interface WeatherPoint {
  t: number;
  condition?: string;
  temp?: number;
  low?: number;
  rain?: number;
  chance?: number;
  wind?: number;
  /** Další údaje hodiny, pokud je zdroj posílá (podrobnosti vybrané hodiny, koment 617). */
  feels?: number;
  humidity?: number;
  gust?: number;
  bearing?: number | string;
  uv?: number;
  clouds?: number;
}

export interface WeatherDay extends WeatherPoint {
  /** Datum RRRR-MM-DD v místním čase. */
  key: string;
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};

/** Záznamy předpovědi HA → body seřazené podle času. */
export function weatherPoints(list: unknown): WeatherPoint[] {
  if (!Array.isArray(list)) return [];
  const out: WeatherPoint[] = [];
  for (const r of list) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const t = Date.parse(String(o.datetime));
    if (!Number.isFinite(t)) continue;
    out.push({
      t,
      condition: typeof o.condition === "string" ? o.condition : undefined,
      temp: num(o.temperature),
      low: num(o.templow),
      rain: num(o.precipitation),
      chance: num(o.precipitation_probability),
      wind: num(o.wind_speed),
      feels: num(o.apparent_temperature),
      humidity: num(o.humidity),
      gust: num(o.wind_gust_speed),
      bearing: typeof o.wind_bearing === "number" || typeof o.wind_bearing === "string" ? o.wind_bearing : undefined,
      uv: num(o.uv_index),
      clouds: num(o.cloud_coverage),
    });
  }
  return out.sort((a, b) => a.t - b.t);
}

export const dayKey = (t: number): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Dny z denní, půldenní i hodinové předpovědi: nejvyšší a nejnižší teplota, součet srážek, nejvyšší
 * pravděpodobnost a podmínka kolem poledne.
 */
export function weatherDays(points: WeatherPoint[], now = Date.now()): WeatherDay[] {
  const today = dayKey(now);
  const groups = new Map<string, WeatherPoint[]>();
  for (const p of points) {
    const key = dayKey(p.t);
    if (key < today) continue;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(p);
  }
  return [...groups.entries()].map(([key, list]) => {
    const values = (f: (p: WeatherPoint) => number | undefined) => list.map(f).filter((v): v is number => v !== undefined);
    const temps = values((p) => p.temp);
    const lows = [...values((p) => p.low), ...(list.length > 1 ? temps : [])];
    const rain = values((p) => p.rain);
    const chance = values((p) => p.chance);
    const wind = values((p) => p.wind);
    const noon = [...list].sort((a, b) => Math.abs(new Date(a.t).getHours() - 13) - Math.abs(new Date(b.t).getHours() - 13))[0];
    return {
      key,
      t: list[0].t,
      condition: noon?.condition,
      temp: temps.length ? Math.max(...temps) : undefined,
      low: lows.length ? Math.min(...lows) : undefined,
      rain: rain.length ? rain.reduce((a, b) => a + b, 0) : undefined,
      chance: chance.length ? Math.max(...chance) : undefined,
      wind: wind.length ? Math.max(...wind) : undefined,
    };
  });
}

/** Kdy začne (nebo skončí) pršet během příštích hodin; undefined = beze srážek. */
export function rainOutlook(hours: WeatherPoint[], now: number, span = 12): { from?: number; until?: number; total: number; snow: boolean } | undefined {
  const next = hours.filter((p) => p.t >= now - 3_600_000 && p.t <= now + span * 3_600_000);
  const wet = (p: WeatherPoint) => (p.rain ?? 0) >= 0.1 || (p.rain === undefined && isWet(p.condition));
  const first = next.findIndex(wet);
  if (first < 0) return undefined;
  let end = first;
  while (end < next.length && wet(next[end])) end++;
  const part = next.slice(first, end);
  const total = part.reduce((a, p) => a + (p.rain ?? 0), 0);
  const snow = part.every((p) => isSnow(p.condition));
  return next[first].t <= now ? { until: next[end]?.t, total, snow } : { from: next[first].t, total, snow };
}

const COMPASS: Record<string, string[]> = {
  cs: ["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"],
  en: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"],
};

/** Odkud fouká („JZ“); bez směru prázdný text. */
export function windFrom(bearing: unknown, lang = "en"): string {
  const n = num(bearing);
  if (n === undefined) return typeof bearing === "string" ? bearing : "";
  const names = COMPASS[lang.slice(0, 2)] ?? COMPASS.en;
  return names[Math.round((((n % 360) + 360) % 360) / 45) % 8];
}

/** Údaje entity počasí do řádku Další hodnoty: atribut, atribut s jednotkou, ikona. */
export const WEATHER_VALUES: Record<string, { unitAttr?: string; unit?: string; icon: string }> = {
  apparent_temperature: { unitAttr: "temperature_unit", icon: "mdi:thermometer" },
  humidity: { unit: "%", icon: "mdi:water-percent" },
  wind_speed: { unitAttr: "wind_speed_unit", icon: "vi:weather-windy" },
  wind_gust_speed: { unitAttr: "wind_speed_unit", icon: "vi:weather-windy" },
  pressure: { unitAttr: "pressure_unit", icon: "mdi:gauge" },
  uv_index: { unit: "", icon: "mdi:sun-wireless" },
  cloud_coverage: { unit: "%", icon: "mdi:cloud-percent" },
  dew_point: { unitAttr: "temperature_unit", icon: "mdi:thermometer-water" },
  visibility: { unitAttr: "visibility_unit", icon: "mdi:eye" },
};

/** Výchozí údaje: jen ty, které entita má (nejvýš tři). */
export function defaultWeatherValues(attrs: Record<string, unknown> | undefined): { attribute: string }[] {
  return ["apparent_temperature", "wind_speed", "humidity", "uv_index", "pressure"]
    .filter((a) => num(attrs?.[a]) !== undefined)
    .slice(0, 3)
    .map((attribute) => ({ attribute }));
}

/** Vlastní sada ikon: složka v www („/local/pocasi“, „www/pocasi“), soubory podle stavu počasí. */
export function iconFolder(v: unknown): string | undefined {
  const s = String(v ?? "").trim().replace(/\\/g, "/").replace(/\/{2,}/g, "/").replace(/\/+$/, "");
  if (!s) return undefined;
  const local = s.replace(/^\/?(config\/)?www(\/|$)/, "/local$2");
  return local.startsWith("/") ? local : `/local/${local}`;
}

const probed = new Map<string, boolean | undefined>();

/** Obrázek stavu ze složky (svg, jinak png). Dokud se neověří, nebo když chybí, undefined = ikona Vi. */
export function customIcon(folder: string | undefined, condition: string, redraw: () => void): string | undefined {
  if (!folder || !isCondition(condition)) return undefined;
  for (const ext of ["svg", "png"]) {
    const url = `${folder}/${condition}.${ext}`;
    const ok = probed.get(url);
    if (ok) return url;
    if (ok === false) continue;
    if (!probed.has(url) && typeof Image !== "undefined") {
      probed.set(url, undefined);
      const img = new Image();
      img.onload = () => (probed.set(url, true), redraw());
      img.onerror = () => (probed.set(url, false), redraw());
      img.src = url;
    }
    return undefined;
  }
  return undefined;
}

export interface RainMinute {
  t: number;
  mm: number;
}

/** Déšť po minutách ze seznamu záznamů ({datetime | time | dt, precipitation | intensity}). */
export function minutePoints(data: unknown): RainMinute[] {
  if (!Array.isArray(data)) return [];
  const out: RainMinute[] = [];
  for (const r of data) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const time = o.datetime ?? o.time ?? o.dt;
    // dt bývá v sekundách (OpenWeatherMap).
    const t = typeof time === "number" ? (time < 1e11 ? time * 1000 : time) : Date.parse(String(time));
    const mm = num(o.precipitation ?? o.precipitation_intensity ?? o.intensity ?? o.precipIntensity);
    if (Number.isFinite(t) && mm !== undefined) out.push({ t, mm: Math.max(0, mm) });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Minuty z atributů senzoru: minutely / forecast / data, jinak první atribut, ze kterého jdou. */
export function attributeMinutes(attrs: Record<string, unknown> | undefined): RainMinute[] {
  if (!attrs) return [];
  for (const k of ["minutely", "forecast", "data", ...Object.keys(attrs)]) {
    const list = minutePoints(attrs[k]);
    if (list.length > 1) return list;
  }
  return [];
}

/** Příští hodina; undefined = beze srážek nebo bez dat. */
export function nextHourRain(list: RainMinute[], now = Date.now()): RainMinute[] | undefined {
  const next = list.filter((p) => p.t >= now - 60_000 && p.t <= now + 3_600_000);
  return next.length > 1 && next.some((p) => p.mm > 0) ? next : undefined;
}

/**
 * Zdroj deště po minutách: entita počasí OpenWeatherMap (akce openweathermap.get_minute_forecast,
 * obnova po 5 minutách), jinak senzor se seznamem v atributu.
 */
export class MinuteLoader {
  private list: RainMinute[] = [];
  private at = 0;
  private key = "";

  constructor(private redraw: () => void) {}

  get(hass: HomeAssistant | undefined, entity: string | undefined, now = Date.now()): RainMinute[] {
    if (!hass || !entity) return [];
    if (!entity.startsWith("weather.")) return attributeMinutes(hass.states?.[entity]?.attributes);
    if (entity !== this.key) {
      this.key = entity;
      this.at = 0;
      this.list = recall<RainMinute[]>(`minutes|${entity}`) ?? [];
    }
    if (now - this.at >= 5 * 60_000 && hass.states?.[entity]) {
      this.at = now;
      void this.load(hass, entity);
    }
    return this.list;
  }

  private async load(hass: HomeAssistant, entity: string): Promise<void> {
    try {
      const res = await hass.callWS?.<{ response?: Record<string, { forecast?: unknown }> }>({
        type: "call_service",
        domain: "openweathermap",
        service: "get_minute_forecast",
        target: { entity_id: entity },
        return_response: true,
      });
      if (entity !== this.key) return;
      this.list = minutePoints(res?.response?.[entity]?.forecast);
      remember(`minutes|${entity}`, this.list);
      if (this.list.length) this.redraw();
    } catch {
      this.list = [];
    }
  }
}

const REFRESH_MS = 15 * 60_000;
/** Po změně entity (nové počasí) nejdřív za tuto dobu. */
const CHANGED_MS = 10_000;

/** Načítá hodinovou a denní předpověď na pozadí a kartu překreslí; bez dat prázdné seznamy. */
export class WeatherLoader {
  hours: WeatherPoint[] = [];
  daily: WeatherPoint[] = [];
  /** První načtení doběhlo (do té doby karta píše, že načítá). */
  ready = false;
  private at = 0;
  private key = "";
  private seen = "";
  private later?: number;

  constructor(private redraw: () => void) {}

  update(hass: HomeAssistant | undefined, entity: string | undefined, now = Date.now()): void {
    if (!hass || !entity || !hass.states?.[entity]) return;
    if (entity !== this.key) {
      this.key = entity;
      this.at = 0;
      const old = recall<{ hours: WeatherPoint[]; daily: WeatherPoint[] }>(`weather|${entity}`);
      this.hours = old?.hours ?? [];
      this.daily = old?.daily ?? [];
      this.ready = !!old;
    }
    const changed = String(hass.states[entity].last_updated ?? "") !== this.seen;
    const wait = (changed ? CHANGED_MS : REFRESH_MS) - (now - this.at);
    if (wait > 0) {
      // Změna přišla brzy po načtení: vrátit se k ní, jakmile to půjde.
      if (changed && this.later === undefined)
        this.later = window.setTimeout(() => {
          this.later = undefined;
          this.redraw();
        }, wait + 100);
      return;
    }
    this.seen = String(hass.states[entity].last_updated ?? "");
    this.at = now;
    void this.load(hass, entity);
  }

  private async load(hass: HomeAssistant, entity: string): Promise<void> {
    const get = async (type: ForecastType) => weatherPoints(await rawForecast(hass, entity, type));
    const [hourly, daily] = await Promise.all([get("hourly"), get("daily")]);
    const days = daily.length ? daily : await get("twice_daily");
    // Starší integrace: předpověď v atributu.
    const old = !hourly.length && !days.length ? weatherPoints(hass.states?.[entity]?.attributes?.forecast) : [];
    if (entity !== this.key) return;
    this.hours = hourly;
    this.daily = days.length ? days : old.length ? old : hourly;
    this.ready = true;
    if (this.daily.length) remember(`weather|${entity}`, { hours: this.hours, daily: this.daily });
    // Prázdný výsledek (HA po startu): zkusit znovu za minutu.
    if (!this.daily.length) this.at = Date.now() - REFRESH_MS + 60_000;
    this.redraw();
  }
}

/** Nejvýš `count` hodin rozložených přes celý seznam (vybraný den, koment 613). Srážky přeskočených
 *  hodin se neztratí: množství se sečte, pravděpodobnost a vítr se vezmou nejvyšší. */
export function sampleHours(list: WeatherPoint[], count: number): WeatherPoint[] {
  if (count < 1 || list.length <= count) return list;
  const max = (v: (number | undefined)[]) => {
    const n = v.filter((x): x is number => x !== undefined);
    return n.length ? Math.max(...n) : undefined;
  };
  return Array.from({ length: count }, (_, i) => {
    const part = list.slice(Math.floor((i * list.length) / count), Math.floor(((i + 1) * list.length) / count));
    const rain = part.map((p) => p.rain).filter((x): x is number => x !== undefined);
    return {
      ...part[0],
      rain: rain.length ? rain.reduce((a, b) => a + b, 0) : undefined,
      chance: max(part.map((p) => p.chance)),
      wind: max(part.map((p) => p.wind)),
    };
  });
}
