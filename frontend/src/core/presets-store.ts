// Vlastní předvolby karet (ekvalizér Audia…) v úložišti integrace Vi (24. 11. 2026): společné pro
// všechny uživatele a zařízení. Websocket vi/presets/get a vi/presets/set; bez spojení (ukázka, testy)
// zůstanou v paměti stránky.
import type { HomeAssistant } from "./types";

export interface SavedPreset {
  name: string;
  values: Record<string, number>;
}

const memory = new Map<string, SavedPreset[]>();

const clean = (list: unknown): SavedPreset[] =>
  Array.isArray(list)
    ? list.filter((p): p is SavedPreset => !!p && typeof (p as SavedPreset).name === "string" && typeof (p as SavedPreset).values === "object")
    : [];

export async function loadPresets(hass: HomeAssistant | undefined, key: string): Promise<SavedPreset[]> {
  if (!hass?.callWS) return memory.get(key) ?? [];
  try {
    return clean(await hass.callWS<unknown>({ type: "vi/presets/get", key }));
  } catch {
    return memory.get(key) ?? [];
  }
}

export async function savePresets(hass: HomeAssistant | undefined, key: string, presets: SavedPreset[]): Promise<SavedPreset[]> {
  memory.set(key, presets);
  if (!hass?.callWS) return presets;
  try {
    return clean(await hass.callWS<unknown>({ type: "vi/presets/set", key, presets }));
  } catch {
    return presets;
  }
}
