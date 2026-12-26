// Výběr atributu entity v editoru: čitelný název podle HA a jen to, co jde ukázat jako hodnota (koment O241).
import type { HomeAssistant, HassEntity } from "../core/types";

/** Popis a vzhled entity, nastavení a vnitřní údaje integrací: jako hodnota na kartě nedávají smysl. */
const HIDDEN = new Set([
  "friendly_name", "icon", "entity_picture", "supported_features", "unit_of_measurement", "device_class", "state_class", "attribution",
  "editable", "restored", "auto_update", "id", "display_precision", "supported_color_modes", "assumed_state",
]);
const internal = (k: string) => HIDDEN.has(k) || k.startsWith("_") || k.startsWith("ed_");

export function attributeOptions(hass: HomeAssistant | undefined, entity: string | undefined, current?: string): { value: string; label: string }[] {
  const st = entity ? hass?.states?.[entity] : undefined;
  if (!st) return [];
  const name = (hass as { formatEntityAttributeName?: (s: HassEntity, a: string) => string }).formatEntityAttributeName;
  const label = (k: string) => {
    try {
      return name?.(st, k) || k;
    } catch {
      return k;
    }
  };
  // Seznamy a složené údaje by se na kartu vypsaly nečitelně; už vybraný atribut zůstane v nabídce vždy.
  return Object.entries(st.attributes ?? {})
    .filter(([k, v]) => k === current || (!internal(k) && !(v !== null && typeof v === "object")))
    .map(([k]) => ({ value: k, label: label(k) }));
}
