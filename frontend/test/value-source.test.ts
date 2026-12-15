import { describe, expect, it } from "vitest";
import { kindsFor, readValue, valueGradient, valueService } from "../src/core/value-source";
import type { HomeAssistant } from "../src/core/types";

const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes });
const hass = {
  states: {
    "light.bed": st("light.bed", "on", { brightness: 128, color_temp_kelvin: 3000, min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6500, hs_color: [200, 80], supported_color_modes: ["color_temp", "hs"] }),
    "light.dim": st("light.dim", "off", { supported_color_modes: ["brightness"] }),
    "fan.f": st("fan.f", "on", { percentage: 66, percentage_step: 33.33 }),
    "cover.c": st("cover.c", "open", { current_position: 40, current_tilt_position: 10 }),
    "climate.t": st("climate.t", "heat", { temperature: 21.5, min_temp: 7, max_temp: 30, target_temp_step: 0.5 }),
    "media_player.m": st("media_player.m", "playing", { volume_level: 0.35 }),
    "input_number.n": st("input_number.n", "12", { min: 0, max: 20, step: 2, unit_of_measurement: "x" }),
  },
} as unknown as HomeAssistant;

describe("hodnota pro ovladač a posuvník podle typu zařízení", () => {
  it("světlo nabízí jas, teplotu barvy a barvu podle toho, co umí", () => {
    expect(kindsFor(hass, "light.bed")).toEqual(["brightness", "color_temp", "hue"]);
    expect(kindsFor(hass, "light.dim")).toEqual(["brightness"]);
    expect(kindsFor(hass, "cover.c")).toEqual(["position", "tilt"]);
    expect(kindsFor(hass, "input_number.n")).toEqual(["value"]);
  });

  it("čte hodnoty a rozsahy", () => {
    expect(readValue(hass, "light.bed")).toMatchObject({ value: 50, min: 0, max: 100, unit: "%" });
    expect(readValue(hass, "light.dim")!.value).toBe(0);
    expect(readValue(hass, "light.bed", "color_temp")).toMatchObject({ value: 3000, min: 2200, max: 6500, unit: "K" });
    expect(readValue(hass, "light.bed", "hue")).toMatchObject({ value: 200, max: 360 });
    expect(readValue(hass, "cover.c", "tilt")!.value).toBe(10);
    expect(readValue(hass, "climate.t")).toMatchObject({ value: 21.5, step: 0.5, max: 30 });
    expect(readValue(hass, "media_player.m")!.value).toBe(35);
    expect(readValue(hass, "input_number.n")).toEqual({ min: 0, max: 20, step: 2, value: 12, unit: "x" });
    expect(readValue(hass, "light.chybi")).toBeUndefined();
  });

  it("nastavuje správnou službou", () => {
    expect(valueService(hass, "light.bed", undefined, 70)).toEqual(["light", "turn_on", { entity_id: "light.bed", brightness_pct: 70 }]);
    expect(valueService(hass, "light.bed", "brightness", 0)).toEqual(["light", "turn_off", { entity_id: "light.bed" }]);
    expect(valueService(hass, "light.bed", "hue", 120)).toEqual(["light", "turn_on", { entity_id: "light.bed", hs_color: [120, 80] }]);
    expect(valueService(hass, "light.bed", "color_temp", 4000)[2]).toMatchObject({ color_temp_kelvin: 4000 });
    expect(valueService(hass, "fan.f", undefined, 33)[1]).toBe("set_percentage");
    expect(valueService(hass, "cover.c", "tilt", 50)).toEqual(["cover", "set_cover_tilt_position", { entity_id: "cover.c", tilt_position: 50 }]);
    expect(valueService(hass, "media_player.m", undefined, 50)[2]).toMatchObject({ volume_level: 0.5 });
    expect(valueService(hass, "input_number.n", undefined, 4)).toEqual(["input_number", "set_value", { entity_id: "input_number.n", value: 4 }]);
  });

  it("barva a teplota barvy mají barevnou dráhu", () => {
    expect(valueGradient("hue")).toContain("linear-gradient");
    expect(valueGradient("color_temp")).toContain("linear-gradient");
    expect(valueGradient("brightness")).toBeUndefined();
  });
});
