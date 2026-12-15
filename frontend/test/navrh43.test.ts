// Návrh 43 (8. 12. 2026): déšť po minutách, vlastní ikony, štítek deště z předpovědi, slunce.
import { describe, expect, it } from "vitest";
import { attributeMinutes, iconFolder, minutePoints, nextHourRain } from "../src/core/weather";
import { RainWatch, isForecastChip, rainSoon } from "../src/parts/rain-chip";
import { valueOf } from "../src/core/value-items";
import type { HomeAssistant } from "../src/core/types";

const now = Date.parse("2026-12-08T10:00:00Z");
const at = (min: number) => new Date(now + min * 60_000).toISOString();

describe("déšť po minutách", () => {
  it("čte datetime i dt v sekundách a ignoruje nesmysly", () => {
    const list = minutePoints([{ datetime: at(2), precipitation: 1.2 }, { dt: now / 1000 + 60, precipitation: "0.5" }, null, { precipitation: 1 }]);
    expect(list.map((p) => p.mm)).toEqual([0.5, 1.2]);
  });

  it("ukáže jen příští hodinu se srážkami", () => {
    const dry = minutePoints([{ datetime: at(1), precipitation: 0 }, { datetime: at(2), precipitation: 0 }]);
    expect(nextHourRain(dry, now)).toBeUndefined();
    const wet = minutePoints([{ datetime: at(-30), precipitation: 3 }, { datetime: at(1), precipitation: 0 }, { datetime: at(2), precipitation: 1 }, { datetime: at(90), precipitation: 2 }]);
    expect(nextHourRain(wet, now)?.length).toBe(2);
  });

  it("senzor se seznamem v atributu", () => {
    expect(attributeMinutes({ friendly_name: "x", minutely: [{ datetime: at(1), precipitation: 1 }, { datetime: at(2), precipitation: 2 }] }).length).toBe(2);
    expect(attributeMinutes(undefined)).toEqual([]);
  });
});

describe("vlastní sada ikon", () => {
  it("složku ve www převede na /local", () => {
    expect(iconFolder("www/pocasi/")).toBe("/local/pocasi");
    expect(iconFolder("/config/www/ikony")).toBe("/local/ikony");
    expect(iconFolder("/local/pocasi")).toBe("/local/pocasi");
    expect(iconFolder("pocasi")).toBe("/local/pocasi");
    expect(iconFolder("  ")).toBeUndefined();
  });
});

describe("štítek deště z předpovědi", () => {
  const t = (k: string) => k;
  const hass = { states: { "weather.doma": { state: "cloudy", attributes: {} } } } as unknown as HomeAssistant;

  it("platí jen pro druh Déšť s entitou počasí", () => {
    expect(isForecastChip({ kind: "rain", entity: "weather.doma" })).toBe(true);
    expect(isForecastChip({ kind: "rain", entity: "binary_sensor.dest" })).toBe(false);
    expect(isForecastChip({ kind: "custom", entity: "weather.doma" })).toBe(false);
  });

  it("bez srážek v předpovědi nic neukáže, čidlo deště nechá být", () => {
    const watch = new RainWatch(() => undefined);
    const sensor = { kind: "rain" as const, entity: "binary_sensor.dest" };
    expect(watch.resolve([{ kind: "rain", entity: "weather.doma" }, sensor], { hass, locale: "cs", t })).toEqual([sensor]);
  });

  it("říká, od kdy bude pršet", () => {
    const soon = rainSoon({ hours: [{ t: now + 2 * 3_600_000, rain: 2 }], locale: "cs", t, now });
    expect(soon).toEqual({ text: "weather.rain_from", total: 2, snow: false });
  });
});

describe("slunce v Dalších hodnotách", () => {
  it("ukáže čas a název podle atributu", () => {
    const hass = { language: "cs", states: { "sun.sun": { state: "above_horizon", attributes: { next_setting: at(60) } } } } as unknown as HomeAssistant;
    const r = valueOf({ entity: "sun.sun", attribute: "next_setting" }, hass);
    expect(r.name).toBe("Západ");
    expect(r.text).toMatch(/^\d{1,2}:\d{2}$/);
    expect(valueOf({ entity: "sun.sun", attribute: "next_rising" }, hass).text).toBe("—");
  });
});
