import { describe, expect, it } from "vitest";
import { serviceChips, serviceDue } from "../src/parts/service";
import type { HomeAssistant } from "../src/core/types";

const now = Date.parse("2026-12-08T12:00:00Z");
const hass = (state: string, unit?: string) => ({ states: { "sensor.x": { state, attributes: { unit_of_measurement: unit, friendly_name: "Revize" } } } }) as unknown as HomeAssistant;
const t = (k: string, v?: Record<string, string>) => `${k}:${v?.n}`;

describe("servis a termíny (návrh 45)", () => {
  it("datum i počet dní", () => {
    expect(serviceDue(hass("2026-12-20").states["sensor.x"], now).days).toBe(12);
    expect(serviceDue(hass("7", "d").states["sensor.x"], now).days).toBe(7);
    expect(serviceDue(hass("unavailable").states["sensor.x"], now)).toEqual({});
  });

  it("štítek jen pro blížící se termín, po termínu červený", () => {
    const c = { services: ["sensor.x"] };
    expect(serviceChips(hass("2027-06-01"), c, t, now)).toEqual([]);
    expect(serviceChips(hass("2026-12-20"), c, t, now)[0].name).toBe("service.many:12");
    expect(serviceChips(hass("2026-12-01"), c, t, now)[0].color).toContain("status-crit");
    expect(serviceChips(undefined, c, t, now)).toEqual([]);
  });
});
