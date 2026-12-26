// Sdílený díl: Další hodnoty (24. 11. 2026, karta Přepínač; použijí ho i Senzor, Entity a Topení).
// Řádek malých hodnot pod záhlavím karty: entita nebo atribut, ikona, název, jednotka a desetinná místa.
// Seznam se nastavuje jako předvolby (Předvolby a hodnoty → Další hodnoty), písmo, ikony a animace
// podle stavu ve Vzhledu. Zápis v YAML:
//   values:
//     - { entity: sensor.pracka_energie, name: Dnes, decimals: 1 }
//     - { attribute: last_changed, name: Zapnuto }
import { changedAt, noteRelTime } from "./last-change";
import { fmtDecimals, noNegZero } from "./format-number";
import { localize } from "./localize";
import type { HaAction } from "./actions";
import type { AnimRule } from "./anim-rules";
import { stateText } from "./entity-actions";
import type { TextStyle } from "./text-styles";
import type { HassEntity, HomeAssistant } from "./types";

export interface ValueItem {
  /** Entita hodnoty; bez ní entita karty. */
  entity?: string;
  /** Atribut entity (např. current_power_w); „last_changed“ = kdy se změnil stav,
   *  „last_full“ = kdy byla baterie naposledy plná (Domácí baterie). */
  attribute?: string;
  name?: string;
  show_name?: boolean;
  icon?: string;
  hide_icon?: boolean;
  unit?: string;
  decimals?: number;
  tap_action?: HaAction;
  hold_action?: HaAction;
  fonts?: { name?: TextStyle; value?: TextStyle };
  animation_rules?: AnimRule[];
  animation_rules_off?: boolean;
}

export interface ResolvedValue {
  entity?: string;
  name: string;
  text: string;
  icon?: string;
}

const lang = (hass?: HomeAssistant) => hass?.locale?.language ?? hass?.language ?? "en";

/** Kolik času uplynulo („před 2 h“). Chybný čas = prázdný text. */
export function relTime(iso: string | undefined, hass?: HomeAssistant, now = Date.now(), style: "short" | "long" = "short"): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return "";
  noteRelTime();
  const s = Math.round((t - now) / 1000);
  const abs = Math.abs(s);
  const [v, unit]: [number, Intl.RelativeTimeFormatUnit] =
    abs < 60 ? [s, "second"] : abs < 3600 ? [Math.round(s / 60), "minute"] : abs < 86400 ? [Math.round(s / 3600), "hour"] : [Math.round(s / 86400), "day"];
  try {
    return new Intl.RelativeTimeFormat(lang(hass), { numeric: "auto", style }).format(v, unit);
  } catch {
    return "";
  }
}

function fmtNumber(n: number, hass: HomeAssistant | undefined, decimals?: number): string {
  return decimals === undefined ? noNegZero(n).toLocaleString(lang(hass)) : fmtDecimals(n, lang(hass), decimals);
}

/** Statistiky za období grafu (karta Senzor): minimum, maximum, průměr. */
export type StatsOf = (entity: string) => { min?: number; max?: number; mean?: number; full?: string } | undefined;
export const STAT_ATTRS = ["stat_min", "stat_max", "stat_mean"] as const;

/** Text hodnoty: stav entity, atribut, kdy se změnil stav, nebo statistika. Nikdy nevyhodí výjimku. */
export function valueOf(v: ValueItem, hass: HomeAssistant | undefined, fallbackEntity?: string, stats?: StatsOf): ResolvedValue {
  const id = v.entity || fallbackEntity;
  const st: HassEntity | undefined = id ? hass?.states?.[id] : undefined;
  const friendly = typeof st?.attributes?.friendly_name === "string" ? (st.attributes.friendly_name as string) : id ?? "";
  // Ikona entity jen u hodnoty s vlastní entitou (atributy karty by opakovaly ikonu karty).
  const icon = v.icon || (v.entity && !v.attribute && typeof st?.attributes?.icon === "string" ? (st.attributes.icon as string) : undefined);
  const name = v.name || (v.attribute === "last_full" ? localize(hass, "storage.last_full") : v.attribute && v.attribute !== "last_changed" && !v.attribute.startsWith("stat_") ? v.attribute : friendly);
  if (!st) return { entity: id, name, text: "—", icon };
  // Východ a západ slunce (návrh 43): čas místo dlouhého data, vlastní název a ikona.
  if (id === "sun.sun" && (v.attribute === "next_rising" || v.attribute === "next_setting")) {
    const rise = v.attribute === "next_rising";
    const at = Date.parse(String(st.attributes?.[v.attribute] ?? ""));
    return {
      entity: id,
      name: v.name || localize(hass, rise ? "weather.sunrise" : "weather.sunset"),
      text: Number.isFinite(at) ? new Date(at).toLocaleTimeString(lang(hass), { hour: "numeric", minute: "2-digit" }) : "—",
      icon: v.icon || (rise ? "mdi:weather-sunset-up" : "mdi:weather-sunset-down"),
    };
  }
  let text: string;
  const unitOf = () => v.unit ?? (typeof st.attributes?.unit_of_measurement === "string" ? (st.attributes.unit_of_measurement as string) : "");
  if ((STAT_ATTRS as readonly string[]).includes(v.attribute ?? "")) {
    const s = id ? stats?.(id) : undefined;
    const n = s?.[(v.attribute as string).slice(5) as "min" | "max" | "mean"] ?? NaN;
    const u = unitOf();
    return { entity: id, name, icon, text: Number.isFinite(n) ? `${fmtNumber(n, hass, v.decimals ?? 1)}${u ? ` ${u}` : ""}` : "—" };
  }
  if (v.attribute === "last_full") return { entity: id, name, icon: v.icon || "mdi:battery-check", text: relTime(id ? stats?.(id)?.full : undefined, hass) || "—" };
  if (v.attribute === "last_changed") text = relTime(changedAt(st, hass), hass);
  else if (v.attribute) {
    const a = st.attributes?.[v.attribute];
    const n = typeof a === "number" ? a : typeof a === "string" && a.trim() !== "" ? Number(a) : NaN;
    text = Number.isFinite(n) ? fmtNumber(n, hass, v.decimals) : a === undefined || a === null ? "—" : String(a);
    if (v.unit && text !== "—") text = `${text} ${v.unit}`;
  } else if (v.unit !== undefined && st.state !== "" && Number.isFinite(Number(st.state))) {
    text = fmtNumber(Number(st.state), hass, v.decimals) + (v.unit ? ` ${v.unit}` : "");
  } else text = stateText(st, hass, v.decimals) || "—";
  if (st.state === "unavailable" && v.attribute !== "last_changed") text = "—";
  return { entity: id, name, text, icon };
}
