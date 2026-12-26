// Sdílený díl: předpověď do budoucna pro graf (návrh 22, bod 3, 1. 12. 2026). Nový díl:
// žádný stávající nečte předpověď. Počasí přes WebSocket HA (weather/subscribe_forecast, hodinová,
// jinak denní; starší HA atribut forecast), senzory FVE z atributů (Solcast detailedForecast /
// detailedHourly, Open-Meteo a starší Forecast.Solar watts / wh_period: {čas: hodnota}).
// Bez spojení nebo dat prázdný seznam, nikdy výjimka.
import type { Point } from "./history";
import { recall, remember } from "./last-data";
import type { HomeAssistant } from "./types";

const TIME_KEYS = ["datetime", "period_start", "time", "start", "date", "period_end"];
const VALUE_KEYS = ["temperature", "pv_estimate", "value", "watts", "wh", "power", "native_temperature"];

const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);

/** Převod výkonu na jednotku grafu: Solcast (pv_estimate) je v kW, `watts` ve W. */
function scaleOf(key: string, unit: string | undefined): number {
  if (/^pv_estimate/.test(key)) return unit === "W" ? 1000 : 1;
  return key === "watts" && unit === "kW" ? 0.001 : 1;
}

/** Body z pole záznamů ({čas, hodnota}) nebo ze slovníku {čas: hodnota}; `unit` = jednotka řady v grafu. */
export function forecastPoints(data: unknown, attribute?: string, unit?: string): Point[] {
  const out: Point[] = [];
  if (Array.isArray(data)) {
    for (const r of data) {
      if (!r || typeof r !== "object") continue;
      const o = r as Record<string, unknown>;
      const tk = TIME_KEYS.find((k) => o[k] !== undefined);
      const vk = attribute && o[attribute] !== undefined ? attribute : VALUE_KEYS.find((k) => o[k] !== undefined);
      if (!tk || !vk) continue;
      const t = Date.parse(String(o[tk]));
      const v = num(o[vk]) * scaleOf(vk, unit);
      if (Number.isFinite(t) && Number.isFinite(v)) out.push({ t, v, s: String(v) });
    }
  } else if (data && typeof data === "object") {
    for (const [k, val] of Object.entries(data as Record<string, unknown>)) {
      const t = Date.parse(k);
      const v = num(val);
      if (Number.isFinite(t) && Number.isFinite(v)) out.push({ t, v, s: String(v) });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Slovník {čas: hodnota} nese druh hodnoty v názvu atributu (`watts`). */
const scaled = (pts: Point[], key: string, unit?: string): Point[] => {
  const f = key === "watts" ? scaleOf(key, unit) : 1;
  return f === 1 ? pts : pts.map((p) => ({ ...p, v: p.v * f }));
};

/** Najde předpověď v atributech senzoru: zvolený atribut, jinak první, ze kterého jdou body. */
export function attributeForecast(attrs: Record<string, unknown> | undefined, attribute?: string, unit?: string): Point[] {
  if (!attrs) return [];
  if (attribute && attrs[attribute] !== undefined) {
    const direct = scaled(forecastPoints(attrs[attribute], undefined, unit), attribute, unit);
    if (direct.length) return direct;
  }
  const order = ["detailedHourly", "detailedForecast", "forecast", "watts", "wh_period", "wh_hours"];
  const keys = [...order.filter((k) => attrs[k] !== undefined), ...Object.keys(attrs).filter((k) => !order.includes(k))];
  for (const k of keys) {
    const pts = forecastPoints(attrs[k], attribute, unit);
    if (pts.length >= 2) return scaled(pts, k, unit);
  }
  return [];
}

export type ForecastType = "hourly" | "twice_daily" | "daily";

/** Záznamy jednoho druhu předpovědi entity počasí (WebSocket HA); bez dat prázdný seznam. */
export async function rawForecast(hass: HomeAssistant, entity: string, type: ForecastType): Promise<unknown[]> {
  const conn = hass.connection;
  if (!conn?.subscribeMessage) return [];
  try {
    return await new Promise<unknown[]>((resolve) => {
      let done = false;
      let unsub: (() => Promise<void>) | undefined;
      const finish = (list: unknown[]) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        resolve(list);
        void unsub?.().catch(() => undefined);
      };
      const timer = window.setTimeout(() => finish([]), 8000);
      conn
        .subscribeMessage<{ forecast?: unknown[] }>((msg) => finish(Array.isArray(msg?.forecast) ? msg.forecast : []), { type: "weather/subscribe_forecast", entity_id: entity, forecast_type: type })
        .then((u) => {
          unsub = u;
          if (done) void u().catch(() => undefined);
        })
        .catch(() => finish([]));
    });
  } catch {
    return [];
  }
}

/** Hodinová (jinak denní) předpověď entity počasí z HA. */
async function weatherForecast(hass: HomeAssistant, entity: string, attribute?: string): Promise<Point[]> {
  for (const type of ["hourly", "twice_daily", "daily"] as const) {
    const pts = forecastPoints(await rawForecast(hass, entity, type), attribute);
    if (pts.length) return pts;
  }
  return forecastPoints(hass.states?.[entity]?.attributes?.forecast, attribute);
}

/** Předpověď entity: počasí z HA, jiný senzor z atributů. */
export async function loadForecast(hass: HomeAssistant | undefined, entity: string, attribute?: string, unit?: string): Promise<Point[]> {
  if (!hass || !entity) return [];
  try {
    if (entity.startsWith("weather.")) return await weatherForecast(hass, entity, attribute);
    return attributeForecast(hass.states?.[entity]?.attributes as Record<string, unknown> | undefined, attribute, unit);
  } catch {
    return [];
  }
}

/**
 * Předpověď pro mini grafy (Senzor, Termostat, Topení; návrhy 31–33): načte na pozadí a kartu překreslí.
 * Počasí nejvýš jednou za 30 minut, atributy senzoru jednou za 5 minut.
 */
export class ForecastLoader {
  private data = new Map<string, Point[]>();
  private at = new Map<string, number>();

  constructor(private redraw: () => void) {}

  points(hass: HomeAssistant | undefined, entity: string | undefined, attribute?: string, unit?: string): Point[] {
    if (!hass || !entity) return [];
    const key = `${entity}|${attribute ?? ""}|${unit ?? ""}`;
    const now = Date.now();
    if (now - (this.at.get(key) ?? 0) > (entity.startsWith("weather.") ? 30 : 5) * 60_000) {
      this.at.set(key, now);
      void loadForecast(hass, entity, attribute, unit).then((p) => {
        this.data.set(key, p);
        remember(`forecast|${key}`, p);
        this.redraw();
      });
    }
    return this.data.get(key) ?? recall<Point[]>(`forecast|${key}`) ?? [];
  }
}

/** Čárkovaná řada předpovědi: navazuje na poslední bod historie a končí za `futureMs` od teď. */
export function futurePoints(history: Point[], forecast: Point[], now: number, futureMs: number): Point[] {
  const fut = forecast.filter((p) => p.t > now && p.t <= now + futureMs);
  if (!fut.length) return [];
  const last = [...history].reverse().find((p) => Number.isFinite(p.v));
  return last ? [{ ...last, t: now }, ...fut] : fut;
}
