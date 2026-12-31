// @vitest-environment happy-dom
// Koment O367: víc entit výkonu (dvě topné spirály a čerpadlo) se sečte na dlaždici, v toku, v energii i v grafu.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViEnergyCard } from "../src/cards/vi-energy-card";
import { integrateWh, mergeSum, sumIds, sumWatts, type HeatPartConfig, type ViHeatingCard } from "../src/cards/vi-heating-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-energy-card") ?? customElements.define("vi-energy-card", ViEnergyCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const S = (id: string, state: string, unit: string) => ({ entity_id: id, state, attributes: { unit_of_measurement: unit } });
const hass = {
  language: "cs",
  states: Object.fromEntries(
    [S("sensor.a", "1000", "W"), S("sensor.b", "1.1", "kVA"), S("sensor.c", "250", "W"), S("sensor.x", "unavailable", "W"), S("sensor.e1", "2", "kWh"), S("sensor.e2", "500", "Wh")].map((s) => [s.entity_id, s]),
  ),
  callService: vi.fn(),
  callWS: vi.fn(async () => ({})),
} as unknown as HomeAssistant;

async function mount(part: Partial<HeatPartConfig>) {
  const el = document.createElement("vi-energy-card") as ViHeatingCard;
  el.hass = hass;
  const p = { id: "pool", type: "load", ...part } as HeatPartConfig;
  el.setConfig({ type: "custom:vi-energy-card", parts: [p] } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return { el, p, text: el.shadowRoot!.querySelector(".pval")?.textContent?.replace(/\s/g, " ") };
}

describe("součet výkonu", () => {
  it("W, kVA i nedostupná entita", () => {
    expect(sumIds("sensor.a", ["", "sensor.b", "sensor.a", 5])).toEqual(["sensor.a", "sensor.b"]);
    expect(sumWatts(hass, ["sensor.a", "sensor.b", "sensor.c", "sensor.x"])).toBeCloseTo(2350);
    expect(sumWatts(hass, ["sensor.x"])).toBeNaN();
  });
  it("dlaždice i tok mají součet, směr platí pro celek", async () => {
    const power = { entity: "sensor.a", add: ["sensor.b", "sensor.c"] };
    const a = await mount({ power });
    expect(a.el.partPower(a.p)).toBeCloseTo(2350);
    expect(a.text).toMatch(/^2,[34] kW$/);
    expect(a.el.partPower({ ...a.p, power: { ...power, invert: true } })).toBeCloseTo(-2350);
  });
  it("jedna entita a entita hodnoty beze změny", async () => {
    expect((await mount({ power: { entity: "sensor.c" } })).text).toBe("250 W");
    expect((await mount({ value: { entity: "sensor.c" }, power: { entity: "sensor.a", add: ["sensor.b"] } })).text).toBe("250 W");
  });
  it("energie dnes z víc měřičů", async () => {
    const { el, p } = await mount({ energy: { entity: "sensor.e1", add: ["sensor.e2"] } });
    expect(el.partEnergy(p)).toBe(2500);
  });
  it("špatné YAML nevyhodí výjimku", async () => {
    expect((await mount({ power: { entity: "sensor.a", add: "sensor.b" } as never })).text).toBe("1 kW");
  });
});

describe("součet v čase", () => {
  const h = 3.6e6;
  it("fáze sítě se odečtou, výpadek se nepočítá", () => {
    const m = mergeSum([[{ t: 0, v: 1000 }], [{ t: 0, v: -1000 }, { t: h, v: 500 }, { t: 2 * h, v: NaN }]]);
    expect(m).toEqual([{ t: 0, v: 0 }, { t: h, v: 1500 }, { t: 2 * h, v: 1000 }]);
    expect(integrateWh(m, 0, 2 * h)).toBeCloseTo(1500);
  });
});
