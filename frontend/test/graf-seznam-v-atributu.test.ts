// @vitest-environment happy-dom
// Graf: historie uložená v atributu senzoru jako seznam hodnot s časy.
import { afterEach, describe, expect, it, vi } from "vitest";
import "../src/index";
import { aggregateList, listAttributes, listPoints } from "../src/core/list-attribute";
import { attributeForecast } from "../src/core/forecast";
import type { HomeAssistant } from "../src/core/types";

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const day = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
const days = Array.from({ length: 20 }, (_, i) => day(i + 1));
const attrs = { pnddate: days, consumption: days.map((_, i) => String(i + 1)), production: days.map(() => "2"), note: "x", tags: ["a", "b"] };

describe("seznam hodnot s časy v atributu", () => {
  it("datum je místní půlnoc, pořadí podle času, texty jako čísla", () => {
    const p = listPoints({ d: ["2026-12-02", "2026-12-01"], v: ["1,5", 3] }, "v")!;
    expect(p.map((q) => q.v)).toEqual([3, 1.5]);
    expect(p[0].t).toBe(new Date(2026, 11, 1).getTime());
  });
  it("jiné atributy nejsou seznam; záznamy a slovník ano", () => {
    expect(listAttributes(attrs)).toEqual(["consumption", "production"]);
    expect(listPoints(attrs, "note")).toBeUndefined();
    expect(listPoints({ v: [1, 2, 3] }, "v")).toBeUndefined();
    expect(listPoints({ v: [1, 2], d: ["2026-12-01"] }, "v")).toBeUndefined();
    expect(listPoints({ raw: [{ start: "2026-12-01T00:00:00Z", value: 4 }] }, "raw")!.map((q) => q.v)).toEqual([4]);
    expect(listPoints(undefined, "v")).toBeUndefined();
  });
  it("úsek bez záznamu zůstane prázdný, nepřevezme předchozí hodnotu", () => {
    const p = listPoints(attrs, "consumption")!;
    const st = [20, 21].map((d) => new Date(2026, 11, d).getTime());
    expect(aggregateList(p, st, "day", "last").map((q) => q.v)).toEqual([20, NaN]);
    const w = [new Date(2026, 11, 7).getTime()];
    expect(aggregateList(p, w, "week", "sum")[0].v).toBe(7 + 8 + 9 + 10 + 11 + 12 + 13);
    expect(aggregateList(p, w, "week", "avg")[0].v).toBe(10);
  });
});

describe("předpověď Solcast (kW) v grafu ve W", () => {
  const a = { detailedForecast: [{ period_start: "2026-12-23T10:00:00Z", pv_estimate: 0.5 }, { period_start: "2026-12-23T10:30:00Z", pv_estimate: 0.7 }], watts: { "2026-12-23T10:00:00Z": 500, "2026-12-23T11:00:00Z": 900 } };
  it("převede se na jednotku řady", () => {
    expect(attributeForecast(a, undefined, "W").map((p) => p.v)).toEqual([500, 700]);
    expect(attributeForecast(a, undefined, "kW").map((p) => p.v)).toEqual([0.5, 0.7]);
    expect(attributeForecast(a, "watts", "kW").map((p) => p.v)).toEqual([0.5, 0.9]);
    expect(listPoints(a, "detailedForecast", "W")!.map((p) => p.v)).toEqual([500, 700]);
  });
});

describe("karta a editor", () => {
  const calls: string[] = [];
  const hass = {
    language: "cs",
    locale: { language: "cs" },
    user: { is_admin: true },
    states: { "sensor.pnd_data": { entity_id: "sensor.pnd_data", state: "2026-12-21 05:00:00", attributes: attrs, last_changed: "", last_updated: "" } },
    callWS: async (m: { type: string }) => (calls.push(m.type), {}),
  } as unknown as HomeAssistant;
  type El = HTMLElement & { hass: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<unknown>; level: string };
  const mount = async (tag: string, cfg: object) => {
    const el = document.createElement(tag) as El;
    el.hass = hass;
    el.level = "advanced";
    el.setConfig({ type: "custom:vi-graph-card", entities: [{ entity: "sensor.pnd_data", attribute: "consumption", unit: "kWh" }], ...cfg });
    document.body.append(el);
    await el.updateComplete;
    return el;
  };
  it("sloupce po měsících sečtou celý seznam a historii HA nečtou", async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 21, 12), toFake: ["Date"] });
    calls.length = 0;
    const el = await mount("vi-graph-card", { chart: "bars", period: "365d", group: "month", legend: true });
    expect(el.shadowRoot!.querySelector(".lg b")!.textContent).toContain("210");
    expect(calls.filter((c) => c.startsWith("history/"))).toEqual([]);
  });
  it("editor nabídne seznamy jako hodnotu", async () => {
    const el = await mount("vi-graph-card-editor", { chart: "bars" });
    expect(el.shadowRoot!.textContent).toContain("consumption (seznam)");
  });
});
