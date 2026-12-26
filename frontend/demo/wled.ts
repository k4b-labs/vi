// Ukázkový WLED pro kartu LED pásek: zařízení se třemi segmenty tak, jak ho zakládá integrace WLED v HA
// (klíče překladů main/segment, čísla rychlosti a intenzity 0–255, palety, předvolby), a obyčejné pásky bez WLED.
import { rgbHs } from "../src/core/strip";

type St = { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed: string; last_updated: string };

export const EFFECTS = ["Solid", "Android", "Aurora", "Blink", "Breathe", "Candle", "Chase", "Colorloop", "Fire 2012", "Fairytwinkle", "Meteor", "Noise 1", "Pacifica", "Rainbow", "Scan", "Sinelon", "Sparkle", "Theater Rainbow", "Twinklefox"];
export const PALETTES = ["Default", "Color 1", "Party", "Cloud", "Lava", "Ocean", "Forest", "Rainbow", "Sunset", "Aurora", "Fire", "Icefire", "Candy", "Tiamat"];

export function wled() {
  const states: Record<string, St> = {};
  const entities: Record<string, { entity_id: string; device_id?: string; translation_key?: string; platform?: string }> = {};
  const now = new Date().toISOString();
  const add = (id: string, state: string, attributes: Record<string, unknown> = {}, device?: string, key?: string) => {
    states[id] = { entity_id: id, state, attributes, last_changed: now, last_updated: now };
    entities[id] = { entity_id: id, ...(device ? { device_id: device, platform: "wled" } : {}), ...(key ? { translation_key: key } : {}) };
  };
  const light = (rgb: number[], brightness: number, effect: string) => ({ supported_color_modes: ["rgb"], color_mode: "rgb", rgb_color: rgb, hs_color: rgbHs(rgb), brightness, effect, effect_list: EFFECTS, supported_features: 36 });
  const num = (id: string, name: string, v: string, dev: string, key: string) => add(id, v, { friendly_name: name, min: 0, max: 255, step: 1 }, dev, key);
  const strip = (p: string, dev: string, name: string, segs: [number[], number, string, string, string, boolean][]) => {
    if (segs.length > 1) add(`light.${p}_main`, "on", { friendly_name: `${name} Main`, supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 204 }, dev, "main");
    segs.forEach(([rgb, b, fx, pal, speed, on], i) => {
      const s = i ? `_segment_${i}` : "";
      const n = i ? `${name} Segment ${i}` : name;
      const k = i ? "segment_" : "";
      add(`light.${p}${s}`, on ? "on" : "off", { friendly_name: n, ...light(rgb, b, fx), ...(on ? {} : { brightness: null, rgb_color: null, effect: null, color_mode: null }) }, dev, i ? "segment" : undefined);
      num(`number.${p}${s}_speed`, `${n} Speed`, speed, dev, `${k}speed`);
      num(`number.${p}${s}_intensity`, `${n} Intensity`, "128", dev, `${k}intensity`);
      add(`select.${p}${s}_color_palette`, pal, { friendly_name: `${n} Color palette`, options: PALETTES }, dev, i ? "segment_color_palette" : "color_palette");
      add(`switch.${p}${s}_reverse`, "off", { friendly_name: `${n} Reverse` }, dev, `${k}reverse`);
      add(`switch.${p}${s}_freeze`, "off", { friendly_name: `${n} Freeze` }, dev, `${k}freeze`);
    });
    add(`select.${p}_preset`, "unknown", { friendly_name: `${name} Preset`, options: ["Večer", "Film", "Vánoce"] }, dev, "preset");
    add(`select.${p}_playlist`, "unavailable", { friendly_name: `${name} Playlist` }, dev, "playlist");
    add(`switch.${p}_nightlight`, "off", { friendly_name: `${name} Nightlight` }, dev, "nightlight");
    add(`switch.${p}_audio_reactive`, "off", { friendly_name: `${name} Audio reactive` }, dev, "audio_reactive");
    add(`sensor.${p}_estimated_current`, "640", { friendly_name: `${name} Estimated current`, device_class: "current", unit_of_measurement: "mA" }, dev, "estimated_current");
  };
  strip("tv", "w1", "Za televizí", [
    [[255, 90, 40], 255, "Solid", "Default", "128", true],
    [[150, 60, 255], 200, "Aurora", "Aurora", "90", true],
    [[40, 140, 255], 160, "Chase", "Default", "190", true],
  ]);
  strip("police", "w2", "Police", [[[60, 210, 160], 180, "Rainbow", "Rainbow", "110", true]]);
  // Pásek bez WLED: tři světla (ESPHome, Hue), přechod barev přes ně.
  add("light.kuchyn_leva", "on", { friendly_name: "Linka vlevo", ...light([255, 120, 60], 220, "") });
  add("light.kuchyn_stred", "on", { friendly_name: "Linka střed", ...light([220, 80, 160], 220, "") });
  add("light.kuchyn_prava", "on", { friendly_name: "Linka vpravo", ...light([90, 80, 255], 220, "") });
  for (const id of ["leva", "stred", "prava"]) for (const k of ["effect", "effect_list"]) delete states[`light.kuchyn_${id}`].attributes[k];
  add("light.vypnuty", "off", { friendly_name: "Pergola", supported_color_modes: ["rgb"], color_mode: null, effect_list: EFFECTS, effect: null });
  add("light.nedostupny", "unavailable", { friendly_name: "Garáž" });
  const devices = { w1: { id: "w1", name: "Za televizí" }, w2: { id: "w2", name: "Police" } };
  const info: Record<string, { start: number; stop: number; colors: number[][] }> = {
    "light.tv": { start: 0, stop: 60, colors: [[255, 90, 40], [0, 0, 0], [0, 0, 0]] },
    "light.tv_segment_1": { start: 60, stop: 180, colors: [[150, 60, 255], [40, 220, 255], [0, 0, 0]] },
    "light.tv_segment_2": { start: 180, stop: 240, colors: [[40, 140, 255], [255, 60, 120], [0, 0, 0]] },
    "light.police": { start: 0, stop: 90, colors: [[60, 210, 160], [0, 0, 0], [0, 0, 0]] },
  };
  return { states, entities, devices, info };
}
