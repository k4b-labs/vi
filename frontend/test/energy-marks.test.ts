// @vitest-environment happy-dom
// Karta Energie, schéma Vlastní – z porovnání karet (27. 11. 2026): barva podle prahu,
// jednotka a desetinná místa, ikona při nulovém výkonu, ťuknutí na hodnotu a graf pod schématem.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ViHeatingCard } from "../src/cards/vi-heating-card";
import { ViEnergyCard } from "../src/cards/vi-energy-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-energy-card") ?? customElements.define("vi-energy-card", ViEnergyCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const S = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const hass = (pv = "3140", call = vi.fn(async () => undefined)) =>
  ({
    language: "cs",
    states: Object.fromEntries(
      [S("sensor.pv", pv, { unit_of_measurement: "W" }), S("sensor.soc", "18", { unit_of_measurement: "%" }), S("sensor.home", "1.9", { unit_of_measurement: "kW" })].map((s) => [s.entity_id, s]),
    ),
    callService: call,
    callWS: vi.fn(async () => ({})),
  }) as unknown as HomeAssistant;

const PARTS = [
  { id: "pv", type: "pv", power: { entity: "sensor.pv" } },
  { id: "bat", type: "battery", value: { entity: "sensor.soc" } },
  { id: "home", type: "home", power: { entity: "sensor.home" } },
];

async function mount(cfg: Record<string, unknown>, h: HomeAssistant) {
  const el = document.createElement("vi-energy-card") as ViHeatingCard;
  el.hass = h;
  el.setConfig({ type: "custom:vi-heating-card", parts: PARTS, schema: "image", image: "/local/dum.jpg", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const marks = (el: ViHeatingCard) => [...el.shadowRoot!.querySelectorAll<HTMLElement>(".imark")];

describe("hodnoty na obrázku", () => {
  it("jednotka a desetinná místa výkonu", async () => {
    const el = await mount({ marks: [{ id: "m1", part: "pv" }, { id: "m2", part: "pv", unit: "W" }, { id: "m3", part: "pv", unit: "kW", decimals: 2 }] }, hass());
    const t = marks(el).map((m) => m.querySelector("b")!.textContent!.replace(/\s/g, " "));
    expect(t[0]).toBe("3,1 kW");
    expect(t[1]).toBe("3 140 W");
    expect(t[2]).toBe("3,14 kW");
  });

  it("čas baterie: nabíjí = v kolik bude plná, vybíjí = za jak dlouho na rezervu (O246)", async () => {
    const show = async (w: string, patch: Record<string, unknown> = {}, cfg: Record<string, unknown> = {}) => {
      const h = hass();
      (h.states as Record<string, unknown>)["sensor.bat_w"] = S("sensor.bat_w", w, { unit_of_measurement: "W" });
      (h.states as Record<string, unknown>)["number.rez"] = S("number.rez", "8", { unit_of_measurement: "%" });
      const el = await mount({ parts: [{ ...PARTS[1], power: { entity: "sensor.bat_w" }, capacity: 10, ...patch }], marks: [{ id: "m1", part: "bat", battery: "time" }], ...cfg }, h);
      const m = marks(el)[0];
      return [m.querySelector("b")!.textContent!.trim(), m.querySelector("small")!.textContent!.trim()];
    };
    // 82 % z 10 kWh výkonem 4,1 kW = 2 h.
    const [at, name] = await show("4100");
    expect(at).toMatch(/^\d{1,2}:\d{2}$/);
    expect(name).toBe("Nabito za 2 h");
    expect(await show("-900")).toEqual(["2 h", "Do vybití"]);
    expect(await show("-1000", {}, { battery_reserve: "number.rez" })).toEqual(["1 h", "Do rezervy 8 %"]);
    expect((await show("0"))[0]).toBe("Klid");
    expect((await show("-900", { capacity: undefined }))[0]).toBe("—");
  });

  it("barva podle prahu: baterie pod 20 % červeně", async () => {
    const el = await mount({ marks: [{ id: "m1", part: "bat", thresholds: [{ value: 0, color: "#ff5d5d" }, { value: 20, color: "#3fcf7a" }] }] }, hass());
    const m = marks(el)[0];
    expect(m.querySelector("b")!.getAttribute("style")).toContain("#ff5d5d");
    expect(m.getAttribute("style")).toContain("--_c:#ff5d5d");
  });

  it("práh výkonu v kW", async () => {
    const el = await mount({ marks: [{ id: "m1", part: "pv", thresholds: [{ value: 0, color: "#888888" }, { value: 2, color: "#ffb43a" }] }] }, hass());
    expect(marks(el)[0].getAttribute("style")).toContain("#ffb43a");
  });

  it("ikona při nulovém výkonu", async () => {
    const el = await mount({ marks: [{ id: "m1", part: "pv", icon_zero: "mdi:weather-night" }] }, hass("0"));
    expect((marks(el)[0].querySelector("vi-icon") as unknown as { icon: string }).icon).toBe("mdi:weather-night");
    const day = await mount({ marks: [{ id: "m1", part: "pv", icon_zero: "mdi:weather-night" }] }, hass("900"));
    expect((marks(day)[0].querySelector("vi-icon") as unknown as { icon: string }).icon).not.toBe("mdi:weather-night");
  });

  it("ťuknutí spustí vlastní akci hodnoty", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ marks: [{ id: "m1", entity: "sensor.soc", tap_action: { action: "perform-action", perform_action: "script.turn_on", target: { entity_id: "script.x" } } }] }, hass("0", call));
    marks(el)[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    expect(call).toHaveBeenCalled();
  });
});

describe("graf pod schématem", () => {
  it("ukáže se jen když je zapnutý, s legendou řad", async () => {
    const off = await mount({}, hass());
    expect(off.shadowRoot!.querySelector(".egraph")).toBeNull();
    const el = await mount({ energy_graph: { show: true, series: ["pv", "home"] } }, hass());
    const leg = [...el.shadowRoot!.querySelectorAll(".eg-leg span")].map((s) => s.textContent!.trim());
    expect(leg).toHaveLength(2);
    expect(el.shadowRoot!.querySelector(".egraph svg.graph")).not.toBeNull();
  });

  it("výška, osa Y min / max, časy a bez legendy (komentář 224)", async () => {
    const el = await mount({ energy_graph: { show: true, height: 120, y_axis: "minmax", x_axis: "time", legend: false } }, hass());
    const g = el.shadowRoot!.querySelector<HTMLElement>(".egraph")!;
    expect(g.getAttribute("style")).toContain("--vi-energy-graph-height:120px");
    expect(g.querySelectorAll(".eg-y")).toHaveLength(2);
    expect(g.querySelectorAll(".eg-x span")).toHaveLength(3);
    expect(g.querySelector(".eg-leg")).toBeNull();
  });
});
