// @vitest-environment happy-dom
// Karta Senzor (24. 11. 2026): prahy, statistiky, rozsah grafu a vykreslení s historií.
import { afterEach, describe, expect, it } from "vitest";
import { cleanThresholds, thresholdFor } from "../src/core/thresholds";
import { statsOf, _clearHistory } from "../src/core/history";
import { graphRange } from "../src/parts/graph";
import { ViSensorCard } from "../src/cards/vi-sensor-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-sensor-card") ?? customElements.define("vi-sensor-card", ViSensorCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => {
  document.body.innerHTML = "";
  _clearHistory();
});

describe("Barvy podle hodnoty", () => {
  const th = cleanThresholds([{ value: 24, color: "red" }, { value: 19, color: "#35c6ff" }, { value: 21, color: "rgba(255, 180, 58, 0.8)" }, { value: 30, color: "url(x)" }]);
  it("seřadí prahy, zahodí neplatnou barvu", () => {
    expect(th.map((t) => t.value)).toEqual([19, 21, 24, 30]);
    expect(th[3].color).toBeUndefined();
  });
  it("vybere nejvyšší dosažený práh, pod prvním první; text u binárního", () => {
    expect(thresholdFor(th, 22)?.color).toBe("rgba(255, 180, 58, 0.8)");
    expect(thresholdFor(th, 10)?.color).toBe("#35c6ff");
    expect(thresholdFor(cleanThresholds([{ value: "on", color: "red" }]), "on")?.color).toBe("red");
  });
});

describe("Historie a graf", () => {
  it("statistiky vážené časem", () => {
    const s = statsOf([
      { t: 0, v: 10, s: "10" },
      { t: 1000, v: 20, s: "20" },
      { t: 4000, v: 30, s: "30" },
    ])!;
    expect([s.min, s.max, s.first, s.last]).toEqual([10, 30, 10, 30]);
    expect(s.mean).toBeCloseTo((10 * 1000 + 20 * 3000) / 4000);
    expect(statsOf([{ t: 0, v: NaN, s: "x" }])).toBeUndefined();
  });
  it("rozsah osy: rezerva, od nuly, pevný", () => {
    const series = [{ points: [{ t: 0, v: 10, s: "" }, { t: 1, v: 20, s: "" }] }];
    const [lo, hi] = graphRange(series, {});
    expect(lo).toBeLessThan(10);
    expect(hi).toBeGreaterThan(20);
    expect(graphRange(series, { fromZero: true })[0]).toBe(0);
    expect(graphRange(series, { min: 0, max: 50 })).toEqual([0, 50]);
  });
});

describe("Karta Senzor", () => {
  it("hodnota s jednotkou, prahová barva, graf z historie, trend a statistiky", async () => {
    const now = Date.now();
    const hass = {
      language: "cs",
      states: { "sensor.t": { entity_id: "sensor.t", state: "22.4", attributes: { friendly_name: "Obývák", unit_of_measurement: "°C" } } },
      callService: async () => undefined,
      callWS: async () => ({ "sensor.t": [{ s: "20", lu: (now - 3600_000) / 1000 }, { s: "21", lu: (now - 1800_000) / 1000 }] }),
    } as unknown as HomeAssistant;
    const el = document.createElement("vi-sensor-card") as ViSensorCard;
    el.hass = hass;
    el.setConfig({ type: "custom:vi-sensor-card", entity: "sensor.t", decimals: 1, thresholds: [{ value: 22, color: "#ff0000" }], values: [{ attribute: "stat_min", name: "Min" }] } as never);
    document.body.appendChild(el);
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    const r = el.shadowRoot!;
    expect(r.querySelector(".sv")!.textContent).toBe("22,4");
    expect(r.querySelector(".su")!.textContent).toBe("°C");
    expect((r.querySelector(".vline") as HTMLElement).getAttribute("style")).toContain("#ff0000");
    expect(r.querySelector(".card")!.getAttribute("style")).toContain("--vi-state-color: #ff0000");
    expect(r.querySelector("svg.graph .gline")).not.toBeNull();
    expect(r.querySelector(".trend")!.textContent).toContain("↑");
    expect(r.querySelector(".val")!.textContent!.replace(/\s+/g, " ")).toContain("20,0 °C");
  });

  it("binární senzor: stav slovy a pruhy; nedostupný bez výjimky", async () => {
    const hass = {
      language: "cs",
      states: {
        "binary_sensor.d": { entity_id: "binary_sensor.d", state: "on", attributes: { friendly_name: "Dveře" } },
        "sensor.x": { entity_id: "sensor.x", state: "unavailable", attributes: {} },
      },
      callService: async () => undefined,
    } as unknown as HomeAssistant;
    const el = document.createElement("vi-sensor-card") as ViSensorCard;
    el.hass = hass;
    el.setConfig({ type: "custom:vi-sensor-card", entity: "binary_sensor.d" } as never);
    document.body.appendChild(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".state")!.textContent).toContain("Zapnuto");
    expect(el.shadowRoot!.querySelector("svg.timeline")).not.toBeNull();
    expect(el.shadowRoot!.querySelector(".sv")).toBeNull();
    const un = document.createElement("vi-sensor-card") as ViSensorCard;
    un.hass = hass;
    un.setConfig({ type: "custom:vi-sensor-card", entity: "sensor.x" } as never);
    document.body.appendChild(un);
    await un.updateComplete;
    expect(un.shadowRoot!.querySelector(".sv")!.textContent).toBe("—");
  });

  it("Jen graf: bez názvu a hodnoty, jen graf", async () => {
    const hass = {
      language: "cs",
      states: { "sensor.t": { entity_id: "sensor.t", state: "22", attributes: { friendly_name: "T", unit_of_measurement: "°C" } } },
      callService: async () => undefined,
    } as unknown as HomeAssistant;
    const el = document.createElement("vi-sensor-card") as ViSensorCard;
    el.hass = hass;
    el.setConfig({ type: "custom:vi-sensor-card", entity: "sensor.t", layout: "graph" } as never);
    document.body.appendChild(el);
    await el.updateComplete;
    const r = el.shadowRoot!;
    expect(r.querySelector(".card.gonly svg.graph")).not.toBeNull();
    expect(r.querySelector(".title")).toBeNull();
    expect(r.querySelector(".sv")).toBeNull();
  });
});
