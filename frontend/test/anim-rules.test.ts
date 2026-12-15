import { describe, expect, it } from "vitest";
import { pickRule, ruleMatches, ruleSpeed, ruleStyle } from "../src/core/anim-rules";

const hass = {
  states: {
    "switch.a": { entity_id: "switch.a", state: "on", attributes: {} },
    "sensor.t": { entity_id: "sensor.t", state: "22.5", attributes: {} },
  },
} as never;

describe("animace podle stavu", () => {
  it("podmínky: rovno, nerovno, čísla", () => {
    expect(ruleMatches({ op: "eq", value: "on" }, "on")).toBe(true);
    expect(ruleMatches({ op: "ne", value: "on" }, "off")).toBe(true);
    expect(ruleMatches({ op: "gt", value: "20" }, "22.5")).toBe(true);
    expect(ruleMatches({ op: "le", value: "22,5" }, "22.5")).toBe(true);
    expect(ruleMatches({ op: "lt", value: "20" }, "heat")).toBe(false);
    expect(ruleMatches({ op: "eq", value: "22.50" }, "22.5")).toBe(true);
    expect(ruleMatches({}, undefined)).toBe(false);
  });

  it("platí první splněné pravidlo; bez entity entita prvku", () => {
    const rules = [
      { entity: "sensor.t", op: "gt", value: "30", animation: "strobe" },
      { op: "eq", value: "on", animation: "pulse" },
      { entity: "sensor.t", op: "gt", value: "20", animation: "blink" },
    ];
    expect(pickRule(rules, hass, "switch.a")?.animation).toBe("pulse");
    expect(pickRule(rules, hass, "switch.x")?.animation).toBe("blink");
    expect(pickRule("nesmysl", hass)).toBeUndefined();
    expect(pickRule([null, 5], hass)).toBeUndefined();
  });

  it("rychlost 100 ms – 30 s a styl prvku", () => {
    expect(ruleSpeed("50ms")).toBe("100ms");
    expect(ruleSpeed("60s")).toBe("30000ms");
    expect(ruleSpeed("1.5s")).toBe("1500ms");
    expect(ruleSpeed("x")).toBe("2s");
    expect(ruleStyle(undefined).cls).toBe("");
    const st = ruleStyle({ animation: "static", color: "red" });
    expect(st.cls).toBe("ranim");
    expect(st.style).toContain("--_ra: none");
    expect(st.style).toContain("--_ra-color: red");
    expect(ruleStyle({ animation: "pulse", color: "red;}x{" }).style).not.toContain("--_ra-color");
  });
});

describe("šířka a intenzita záře pravidla", () => {
  it("omezí šířku a převede intenzitu na průhlednost", async () => {
    const { ruleSize, ruleOpacity } = await import("../src/core/anim-rules");
    expect(ruleSize("90")).toBe("60px");
    expect(ruleSize("12px")).toBe("12px");
    expect(ruleSize("x")).toBeUndefined();
    expect(ruleOpacity(50)).toBe(0.5);
    expect(ruleOpacity(150)).toBe(1);
    expect(ruleOpacity(undefined)).toBeUndefined();
    const st = ruleStyle({ animation: "pulse", size: "20", intensity: 40 });
    expect(st.style).toContain("--_ra-size: 20px");
    expect(st.style).toContain("--_ra-opacity: 0.4");
  });
});

describe("co porovnat: hodnota posuvníku předvolby (22. 11. 2026)", () => {
  const h = {
    states: {
      "light.bed": { entity_id: "light.bed", state: "on", attributes: { brightness: 128, color_temp_kelvin: 2899, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 } },
    },
  } as never;
  it("předvolba posuvníku s teplotou barvy porovná teplotu (s tolerancí půl kroku)", () => {
    expect(pickRule([{ op: "eq", value: "2900", animation: "pulse" }], h, "light.bed", "color_temp")?.animation).toBe("pulse");
    expect(pickRule([{ op: "eq", value: "4250", animation: "pulse" }], h, "light.bed", "color_temp")).toBeUndefined();
    expect(pickRule([{ op: "eq", value: "50", animation: "blink" }], h, "light.bed", "brightness")?.animation).toBe("blink");
  });
  it("vybraná volba „stav“ porovná stav, vlastní entita bez volby také stav", () => {
    expect(pickRule([{ attribute: "state", op: "eq", value: "on", animation: "x" }], h, "light.bed", "color_temp")?.animation).toBe("x");
    expect(pickRule([{ entity: "light.bed", op: "eq", value: "on", animation: "y" }], h, "light.bed", "color_temp")?.animation).toBe("y");
    expect(pickRule([{ entity: "light.bed", attribute: "color_temp", op: "gt", value: "2500", animation: "z" }], h)?.animation).toBe("z");
  });
});
