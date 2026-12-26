// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { stillAtZero } from "../src/core/zero-still";
import { ViGraphCard } from "../src/cards/vi-graph-card";
import type { HomeAssistant } from "../src/core/types";

describe("ikona při nule (koment O256)", () => {
  it("stojí při 0 W a při hodnotě, která se jako 0 ukazuje", () => {
    expect(stillAtZero(0, 0, "W")).toBe(true);
    expect(stillAtZero(-0.3, 0, "W")).toBe(true);
    expect(stillAtZero(0.4, 1, "W")).toBe(false);
    expect(stillAtZero(-250, 0, "W")).toBe(false);
  });
  it("teplota a chybějící hodnota ikonu nezastaví", () => {
    expect(stillAtZero(0, 0, "°C")).toBe(false);
    expect(stillAtZero(undefined, 0, "W")).toBe(false);
  });
});

if (!customElements.get("vi-graph-card")) customElements.define("vi-graph-card", ViGraphCard);
describe("karta Graf: ikona při nule ve všech podobách", () => {
  const still = async (chart: string, a: string, b?: string) => {
    const st = (id: string, state: string) => ({ entity_id: id, state, attributes: { unit_of_measurement: "W" } });
    const hass = { states: { "sensor.a": st("sensor.a", a), "sensor.b": st("sensor.b", b ?? "0") }, callWS: async () => ({}) } as unknown as HomeAssistant;
    const c = document.createElement("vi-graph-card") as ViGraphCard;
    c.setConfig({ type: "custom:vi-graph-card", icon: "vi:power-pylon", chart, entities: b === undefined ? ["sensor.a"] : ["sensor.a", "sensor.b"] } as never);
    c.hass = hass;
    document.body.append(c);
    await c.updateComplete;
    return (c.shadowRoot!.querySelector("vi-icon.tile-icon") as unknown as { still: boolean }).still;
  };
  it.each(["history", "ring", "progress"])("%s: 0 W stojí, 250 W se hýbe", async (chart) => {
    expect(await still(chart, "0")).toBe(true);
    expect(await still(chart, "250")).toBe(false);
  });
  it("kruh se dvěma položkami stojí, až když jsou na nule obě", async () => {
    expect(await still("ring", "0", "5")).toBe(false);
    expect(await still("ring", "0", "0")).toBe(true);
  });
});
