// Sdílený díl: číselná hodnota entity pro kruhový ovladač a posuvník (22. 11. 2026).
// Ovladač a posuvník neberou jen pomocníky typu číslo, ale cokoli, co má hodnotu: jas, teplotu
// barvy a barvu světla, rychlost ventilátoru, polohu rolety, teplotu termostatu, hlasitost…
// „Co ovládat“ (kind) určuje, která hodnota entity to je; bez volby se vezme obvyklá pro typ.
import type { HassEntity, HomeAssistant } from "./types";

export type ValueKind =
  | "value"
  | "brightness"
  | "color_temp"
  | "hue"
  | "percentage"
  | "position"
  | "tilt"
  | "temperature"
  | "humidity"
  | "volume";

export interface ValueNum {
  min: number;
  max: number;
  step: number;
  value: number;
  unit: string;
}

/** Typy entit, které umí ovladač a posuvník. */
export const VALUE_DOMAINS = ["input_number", "number", "light", "fan", "cover", "valve", "climate", "water_heater", "humidifier", "media_player"];

const domainOf = (id: string | undefined) => (id ?? "").split(".")[0];
const COLOR_MODES = ["hs", "rgb", "rgbw", "rgbww", "xy"];

/** Co jde u entity ovládat (první = výchozí). */
export function kindsFor(hass: HomeAssistant | undefined, id: string | undefined): ValueKind[] {
  const st = id ? hass?.states?.[id] : undefined;
  switch (domainOf(id)) {
    case "light": {
      const modes = Array.isArray(st?.attributes?.supported_color_modes) ? (st!.attributes.supported_color_modes as string[]) : undefined;
      const out: ValueKind[] = ["brightness"];
      if (!modes || modes.includes("color_temp")) out.push("color_temp");
      if (!modes || modes.some((m) => COLOR_MODES.includes(m))) out.push("hue");
      return out;
    }
    case "fan":
      return ["percentage"];
    case "cover":
      return ["position", "tilt"];
    case "valve":
      return ["position"];
    case "climate":
    case "water_heater":
      return ["temperature"];
    case "humidifier":
      return ["humidity"];
    case "media_player":
      return ["volume"];
    default:
      return ["value"];
  }
}

const num = (a: Record<string, unknown>, k: string, d: number) => (typeof a[k] === "number" && isFinite(a[k] as number) ? (a[k] as number) : d);

/** Přečte hodnotu entity (rozsah, krok, jednotka). Undefined = entita chybí. */
export function readValue(hass: HomeAssistant | undefined, id: string | undefined, kind?: ValueKind): ValueNum | undefined {
  const st: HassEntity | undefined = id ? hass?.states?.[id] : undefined;
  if (!st) return undefined;
  const a = (st.attributes ?? {}) as Record<string, unknown>;
  const k = kind ?? kindsFor(hass, id)[0];
  const on = st.state === "on";
  const tempUnit = (hass as unknown as { config?: { unit_system?: { temperature?: string } } })?.config?.unit_system?.temperature ?? "°C";
  switch (k) {
    case "brightness":
      return { min: 0, max: 100, step: 1, value: on ? Math.round((num(a, "brightness", 255) / 255) * 100) : 0, unit: "%" };
    case "color_temp": {
      const min = num(a, "min_color_temp_kelvin", 2000);
      const max = num(a, "max_color_temp_kelvin", 6500);
      return { min, max, step: 50, value: num(a, "color_temp_kelvin", Math.round((min + max) / 2)), unit: "K" };
    }
    case "hue": {
      const hs = Array.isArray(a.hs_color) ? (a.hs_color as number[]) : undefined;
      return { min: 0, max: 360, step: 1, value: Math.round(hs?.[0] ?? 0), unit: "°" };
    }
    case "percentage":
      return { min: 0, max: 100, step: num(a, "percentage_step", 1), value: on ? num(a, "percentage", 0) : 0, unit: "%" };
    case "position":
      return { min: 0, max: 100, step: 1, value: num(a, "current_position", st.state === "open" ? 100 : 0), unit: "%" };
    case "tilt":
      return { min: 0, max: 100, step: 1, value: num(a, "current_tilt_position", 0), unit: "%" };
    case "temperature": {
      const min = num(a, "min_temp", 7);
      const max = num(a, "max_temp", 35);
      return { min, max, step: num(a, "target_temp_step", domainOf(id) === "water_heater" ? 1 : 0.5), value: num(a, "temperature", min), unit: tempUnit };
    }
    case "humidity":
      return { min: num(a, "min_humidity", 0), max: num(a, "max_humidity", 100), step: 1, value: num(a, "humidity", 0), unit: "%" };
    case "volume":
      return { min: 0, max: 100, step: 1, value: Math.round(num(a, "volume_level", 0) * 100), unit: "%" };
    default: {
      const min = a.min != null ? +(a.min as number) : 0;
      const max = a.max != null ? +(a.max as number) : 100;
      const step = a.step != null && +(a.step as number) > 0 ? +(a.step as number) : 1;
      let value = parseFloat(st.state);
      if (isNaN(value)) value = min;
      return { min, max, step, value, unit: typeof a.unit_of_measurement === "string" ? a.unit_of_measurement : "" };
    }
  }
}

/** Služba HA, která nastaví hodnotu: [doména, služba, data]. */
export function valueService(hass: HomeAssistant | undefined, id: string, kind: ValueKind | undefined, value: number): [string, string, Record<string, unknown>] {
  const k = kind ?? kindsFor(hass, id)[0];
  const base = { entity_id: id };
  const a = (hass?.states?.[id]?.attributes ?? {}) as Record<string, unknown>;
  switch (k) {
    case "brightness":
      return value <= 0 ? ["light", "turn_off", base] : ["light", "turn_on", { ...base, brightness_pct: value }];
    case "color_temp":
      return ["light", "turn_on", { ...base, color_temp_kelvin: value }];
    case "hue": {
      const sat = Array.isArray(a.hs_color) ? ((a.hs_color as number[])[1] ?? 100) : 100;
      return ["light", "turn_on", { ...base, hs_color: [value, sat > 0 ? sat : 100] }];
    }
    case "percentage":
      return ["fan", "set_percentage", { ...base, percentage: value }];
    case "position":
      return domainOf(id) === "valve" ? ["valve", "set_valve_position", { ...base, position: value }] : ["cover", "set_cover_position", { ...base, position: value }];
    case "tilt":
      return ["cover", "set_cover_tilt_position", { ...base, tilt_position: value }];
    case "temperature":
      return [domainOf(id), "set_temperature", { ...base, temperature: value }];
    case "humidity":
      return ["humidifier", "set_humidity", { ...base, humidity: value }];
    case "volume":
      return ["media_player", "volume_set", { ...base, volume_level: value / 100 }];
    default:
      return [domainOf(id), "set_value", { ...base, value }];
  }
}

/** Barevná dráha posuvníku pro barvu a teplotu barvy (jinak undefined). Barvy jsou data, ne motiv. */
export function valueGradient(kind: ValueKind | undefined): string | undefined {
  if (kind === "hue")
    return "var(--vi-gradient-hue, linear-gradient(90deg, #ff0000, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000))";
  if (kind === "color_temp") return "var(--vi-gradient-color-temp, linear-gradient(90deg, #ffa757, #fff1e0 50%, #cfe3ff))";
  return undefined;
}
