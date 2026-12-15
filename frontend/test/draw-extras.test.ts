import { describe, expect, it } from "vitest";
import { ICON_CHOICES, ICON_CHOICES_CAR, ICON_CHOICES_ENERGY, ICON_CHOICES_HEAT, ICON_CHOICES_PICTURE, ICON_CHOICES_POOL } from "../src/cards/vi-heating-card";
import { ROBOT_PLAN_EXTRA } from "../src/cards/vi-robot-card";
import { VENT_PICTURE_EXTRA } from "../src/cards/vi-ventilation-card";
import { iconDefs } from "../src/icons/catalog";
import cs from "../src/i18n/cs.json";
import en from "../src/i18n/en.json";

// Návrh 47: přichytávání, ikony a obrázky ve schématu u všech karet kromě Robota.
describe("kreslení schématu – volby hostitele", () => {
  it("Robot je vypíná, Rekuperace má rozpojení trubky a své ikony", () => {
    expect(ROBOT_PLAN_EXTRA).toEqual({ polar: false, icons: false });
    expect(VENT_PICTURE_EXTRA.pipe_split).toBe(true);
    expect(VENT_PICTURE_EXTRA.icon_choices).toBe(ICON_CHOICES);
  });

  it("každá ikona v nabídkách existuje a má název v cs i en", () => {
    const ids = new Set(iconDefs().map((d) => `vi:${d.id}`));
    for (const list of [ICON_CHOICES, ICON_CHOICES_HEAT, ICON_CHOICES_POOL, ICON_CHOICES_ENERGY, ICON_CHOICES_PICTURE, ICON_CHOICES_CAR]) {
      for (const ic of list) {
        expect(ids.has(ic), ic).toBe(true);
        const k = `icon_${ic.slice(3).replace(/-/g, "_")}`;
        expect((cs.heat as Record<string, string>)[k], k).toBeTruthy();
        expect((en.heat as Record<string, string>)[k], k).toBeTruthy();
      }
    }
  });
});

import { intervalDue } from "../src/parts/service";

// Návrh 46 bod 5: výměna filtru podle data.
describe("výměna podle intervalu", () => {
  const now = Date.parse("2026-12-13T12:00:00Z");
  it("bere nejnovější datum a přičte měsíce", () => {
    const d = intervalDue(["2026-06-20T10:00:00Z", "2026-07-01T10:00:00Z", undefined], 6, now)!;
    expect(d.days).toBe(Math.ceil((Date.parse("2027-01-01T10:00:00Z") - now) / 86400000));
  });
  it("bez intervalu nebo dat nic", () => {
    expect(intervalDue(["2026-06-20"], undefined, now)).toBeUndefined();
    expect(intervalDue(["unknown", ""], 6, now)).toBeUndefined();
  });
  it("po termínu záporné dny", () => {
    expect(intervalDue(["2026-01-01T00:00:00Z"], 6, now)!.days).toBeLessThan(0);
  });
});

import { boostCalls, boostLeftFromEntity } from "../src/cards/vi-ventilation-card";

// Návrh 46 bod 1: Boost na čas.
describe("Boost na čas", () => {
  it("návrat na předchozí předvolbu, procenta nebo vypnuto", () => {
    expect(boostCalls("preset", "boost", { state: "on", attributes: { preset_mode: "auto", percentage: 40 } })?.restore).toEqual({ service: "set_preset_mode", data: { preset_mode: "auto" } });
    expect(boostCalls("preset", "boost", { state: "on", attributes: { preset_mode: "boost", percentage: 40 } })?.restore).toEqual({ service: "set_percentage", data: { percentage: 40 } });
    expect(boostCalls("preset", "boost", { state: "off", attributes: {} })?.restore).toEqual({ service: "turn_off" });
    expect(boostCalls("switch", undefined, undefined)).toEqual({ start: { service: "turn_on" }, restore: { service: "turn_off" } });
    expect(boostCalls("preset", undefined, { state: "on" })).toBeUndefined();
  });
  it("zbývající čas z entity jednotky", () => {
    const now = Date.parse("2026-12-13T12:00:00Z");
    expect(boostLeftFromEntity({ state: "23", attributes: { unit_of_measurement: "min" } }, now)).toBe(1380);
    expect(boostLeftFromEntity({ state: "90", attributes: { unit_of_measurement: "s" } }, now)).toBe(90);
    expect(boostLeftFromEntity({ state: "2026-12-13T12:10:00Z" }, now)).toBe(600);
    expect(boostLeftFromEntity({ state: "0" }, now)).toBeUndefined();
    expect(boostLeftFromEntity({ state: "unavailable" }, now)).toBeUndefined();
  });
});

describe("resetCall s datem (koment 689)", () => {
  it("input_datetime nastaví dnešní datum, tlačítka beze změny", async () => {
    const { resetCall } = await import("../src/parts/device-info");
    const [d, s, data] = resetCall("input_datetime.x");
    expect([d, s]).toEqual(["input_datetime", "set_datetime"]);
    expect(String(data.datetime)).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d:00$/);
    expect(resetCall("input_button.b")).toEqual(["input_button", "press", { entity_id: "input_button.b" }]);
    expect(resetCall("script.s")).toEqual(["script", "turn_on", { entity_id: "script.s" }]);
  });
});
