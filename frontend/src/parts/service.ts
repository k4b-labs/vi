// Servis a termíny (z karty Auto; návrh 45 bod 1: Topení a Bazén). Entita nese datum (i input_datetime),
// počet dní nebo kilometry do servisu.
import type { HomeAssistant, HassEntity } from "../core/types";
import type { StatusChip } from "./status-chips";

/** Za kolik dní / km je servis. */
export function serviceDue(st: HassEntity | undefined, now = Date.now()): { days?: number; km?: number } {
  if (!st || st.state === "unavailable" || st.state === "unknown" || st.state === "") return {};
  if (/^\d{4}-\d{2}-\d{2}/.test(st.state)) {
    const t = Date.parse(st.state);
    return Number.isFinite(t) ? { days: Math.ceil((t - now) / 86400000) } : {};
  }
  const v = Number(st.state);
  const u = String(st.attributes?.unit_of_measurement ?? "").toLowerCase();
  if (!Number.isFinite(v)) return {};
  if (u === "km" || u === "mi") return { km: Math.round(v) };
  return u === "d" || u === "days" || u === "dní" ? { days: Math.round(v) } : {};
}

export interface ServiceItem {
  entity: string;
  name?: string;
}

export interface ServiceConfig {
  services?: (ServiceItem | string)[];
  /** Kolik dní předem upozornit (výchozí 30). */
  service_warn?: number;
}

export function serviceList(c: ServiceConfig | undefined): ServiceItem[] {
  const raw = Array.isArray(c?.services) ? c.services : [];
  return raw.map((x) => (typeof x === "string" ? { entity: x } : x)).filter((x): x is ServiceItem => !!x?.entity);
}

/** Štítky blížících se termínů: oranžově před termínem, červeně po něm. */
export function serviceChips(hass: HomeAssistant | undefined, c: ServiceConfig | undefined, t: (k: string, v?: Record<string, string>) => string, now = Date.now()): StatusChip[] {
  const warn = Number(c?.service_warn ?? 30);
  return serviceList(c).flatMap((x) => {
    const st = hass?.states?.[x.entity];
    const { days } = serviceDue(st, now);
    if (days === undefined || days > warn) return [];
    const name = x.name || String(st?.attributes?.friendly_name ?? x.entity);
    const key = days < 0 ? "service.late" : days === 0 ? "service.today" : days === 1 ? "service.tomorrow" : days < 5 ? "service.few" : "service.many";
    return [
      {
        kind: "custom" as const,
        entity: x.entity,
        // Štítek je aktivní (barevný): stav = datum nebo počet, ne „zapnuto“.
        state: st!.state,
        name: t(key, { name, n: String(Math.abs(days)) }),
        icon: "mdi:wrench-clock",
        color: days < 0 ? "var(--vi-status-crit, #ff6b6b)" : "var(--vi-status-warn, #ffb43a)",
        show: "always" as const,
      },
    ];
  });
}

/**
 * Další výměna podle data (návrh 46 bod 5, Rekuperace: filtr): poslední výměna = nejnovější z dat
 * (stisk tlačítka Vynulovat, zápis v servisní knize), k ní interval v měsících. Vrátí dny do výměny.
 */
export function intervalDue(last: (string | undefined)[], months: number | undefined, now = Date.now()): { days: number; at: number } | undefined {
  if (!months || !(months > 0)) return undefined;
  const ts = last.map((x) => (x ? Date.parse(x) : NaN)).filter((x) => Number.isFinite(x) && x <= now + 86400000);
  if (!ts.length) return undefined;
  const d = new Date(Math.max(...ts));
  const whole = Math.floor(months);
  d.setMonth(d.getMonth() + whole);
  const at = d.getTime() + Math.round((months - whole) * 30 * 86400000);
  return { days: Math.ceil((at - now) / 86400000), at };
}
