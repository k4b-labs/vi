// @vitest-environment happy-dom
// Karta Hodiny a sdílený díl hodin: čas, 12/24 h z profilu, datum, pásmo, pozdrav; karta bez entity a s chybějícím počasím.
import { describe, expect, it } from "vitest";
import { clockDate, clockHour, clockParts, clockTime, greetingKey, hour12 } from "../src/core/clock";
import { ViClockCard } from "../src/cards/vi-clock-card";
import { ViClockCardEditor } from "../src/cards/vi-clock-card-editor";

if (!customElements.get("vi-clock-card")) customElements.define("vi-clock-card", ViClockCard);
if (!customElements.get("vi-clock-card-editor")) customElements.define("vi-clock-card-editor", ViClockCardEditor);

const d = new Date(2026, 11, 15, 7, 42, 9);

describe("sdílený díl hodin", () => {
  it("čas 24 h a 12 h, sekundy", () => {
    expect(clockTime(d, "cs", { h12: false })).toBe("7:42");
    expect(clockTime(d, "cs", { h12: false, seconds: true })).toBe("7:42:09");
    expect(clockParts(d, "en-US", { h12: true })).toEqual({ main: "7:42", suffix: "AM" });
  });
  it("12/24 h podle profilu HA", () => {
    expect(hour12({ locale: { language: "cs", time_format: "12" } } as never, "auto")).toBe(true);
    expect(hour12({ locale: { language: "en", time_format: "24" } } as never, "auto")).toBe(false);
    expect(hour12({ locale: { language: "en" } } as never, "auto")).toBeUndefined();
    expect(hour12(undefined, "12")).toBe(true);
  });
  it("datum a neplatné pásmo bez výjimky", () => {
    expect(clockDate(d, "cs")).toContain("prosince");
    expect(clockDate(d, "cs", "none")).toBe("");
    expect(() => clockTime(d, "cs", { timeZone: "Neexistuje/Mesto" })).not.toThrow();
    expect(clockHour(d, "Neexistuje/Mesto")).toBe(7);
  });
  it("pozdrav podle hodiny", () => {
    expect(greetingKey(6)).toBe("morning");
    expect(greetingKey(14)).toBe("day");
    expect(greetingKey(20)).toBe("evening");
    expect(greetingKey(23)).toBe("night");
    expect(greetingKey(3)).toBe("night");
  });
});

describe("karta Hodiny", () => {
  const hass = { language: "cs", states: { "weather.d": { entity_id: "weather.d", state: "sunny", attributes: { temperature: 3.4 } } }, entities: {}, devices: {}, user: { name: "Jana Nováková" } };
  const make = (cfg: Record<string, unknown>) => {
    const c = document.createElement("vi-clock-card") as HTMLElement & { hass?: unknown; setConfig(c: unknown): void; updateComplete: Promise<unknown> };
    c.setConfig({ type: "custom:vi-clock-card", ...cfg });
    c.hass = hass;
    document.body.appendChild(c);
    return c;
  };
  it("bez entity, s počasím i s chybějícím počasím nevyhodí výjimku", async () => {
    for (const cfg of [{}, { weather_entity: "weather.d" }, { weather_entity: "weather.nic" }, { layout: "compact" }, { layout: "minimal", seconds: true }, { time_zone: "x/y" }]) {
      const c = make(cfg);
      await c.updateComplete;
      expect(c.shadowRoot?.textContent ?? "").not.toBe("");
      c.remove();
    }
  });
  it("pozdrav s křestním jménem a teplota", async () => {
    const c = make({ weather_entity: "weather.d" });
    await c.updateComplete;
    const txt = c.shadowRoot?.textContent ?? "";
    expect(txt).toMatch(/Jana/);
    expect(txt).not.toMatch(/Nováková/);
    expect(txt).toMatch(/3°/);
    c.remove();
  });
  it("stub a editor", () => {
    const C = customElements.get("vi-clock-card") as unknown as { getStubConfig(h: unknown): Record<string, unknown>; getConfigElement(): HTMLElement };
    expect(C.getStubConfig(hass)).toEqual({ weather_entity: "weather.d" });
    expect(C.getConfigElement().tagName.toLowerCase()).toBe("vi-clock-card-editor");
  });
});
