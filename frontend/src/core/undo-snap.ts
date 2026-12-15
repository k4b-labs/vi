// Snímek stavu entit pro ↶ Vrátit (scene.apply). Sdílí karta Scény (návrh 26) a karta Režim se Světlem
// (návrh 30, bod 5 a návrh 32, bod 9).
import type { HomeAssistant } from "./types";

/** Atributy, které se do snímku nepřenáší (popis entity, ne její stav). */
const SNAP_SKIP = ["friendly_name", "icon", "entity_picture", "supported_features", "supported_color_modes", "min_mireds", "max_mireds", "min_color_temp_kelvin", "max_color_temp_kelvin", "effect_list", "entity_id", "restored", "options", "min", "max", "step", "mode", "hvac_modes", "preset_modes", "fan_modes", "swing_modes", "unit_of_measurement", "device_class", "editable"];

/** Snímek stavu entit pro scene.apply. */
export function snapshotStates(hass: HomeAssistant | undefined, ids: string[]): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const id of ids) {
    const st = hass?.states?.[id];
    if (!st || st.state === "unavailable" || st.state === "unknown") continue;
    const attrs: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(st.attributes ?? {})) if (!SNAP_SKIP.includes(k) && v !== null && v !== undefined) attrs[k] = v;
    out[id] = { state: st.state, ...attrs };
  }
  return out;
}
