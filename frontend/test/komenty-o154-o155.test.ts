// @vitest-environment happy-dom
// Komenty O154 (sloupce přes okraj grafu) a O155 (kruh: velikost, šířka čáry, konec, barva od–do).
import { afterEach, describe, expect, it } from "vitest";
import { alignWindow, bucketStarts, nextStart, periodWindow, shiftWindow, zoomWindow, type GroupUnit, type TimeWindow } from "../src/core/series";
import { chartMarks, CHART_W } from "../src/parts/chart";
import { ViGraphCard } from "../src/cards/vi-graph-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-graph-card") ?? customElements.define("vi-graph-card", ViGraphCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const now = new Date(2026, 11, 22, 16, 49).getTime();
const marks = (w: TimeWindow, unit: GroupUnit) =>
  chartMarks({
    id: "t", label: "", from: w.from, to: w.to, ranges: [[0, 10]],
    series: [{ kind: "bars", points: bucketStarts(w, unit).map((t) => ({ t, v: 5, s: "" })), bucket: (t) => nextStart(t, unit) - t }],
  });
const inside = (w: TimeWindow, unit: GroupUnit) => {
  const m = marks(w, unit);
  expect(m.length).toBeGreaterThan(0);
  for (const q of m) {
    expect(q.x - q.w / 2).toBeGreaterThanOrEqual(-0.001);
    expect(q.x + q.w / 2).toBeLessThanOrEqual(CHART_W + 0.001);
  }
  return m;
};

describe("O154: sloupce nepřesáhnou okraj grafu", () => {
  it("7 dní po dnech = 7 stejně širokých sloupců včetně dneška", () => {
    const w = alignWindow(periodWindow("7d", now), "day");
    expect(w.from).toBe(new Date(2026, 11, 16).getTime());
    expect(w.to).toBe(new Date(2026, 11, 23).getTime());
    const m = inside(w, "day");
    expect(m.length).toBe(7);
    expect(m[6].w).toBeCloseTo(m[0].w, 3);
  });
  it("těsně po půlnoci má dnešek plnou šířku", () => {
    const m = inside(alignWindow(periodWindow("7d", new Date(2026, 11, 22, 0, 5).getTime()), "day"), "day");
    expect(m[m.length - 1].w).toBeCloseTo(m[0].w, 3);
  });
  it("týdny, měsíce, posun do minulosti", () => {
    const wk = alignWindow(periodWindow("90d", now), "week");
    expect(new Date(wk.from).getDay()).toBe(1);
    inside(wk, "week");
    expect(inside(alignWindow(periodWindow("365d", now), "month"), "month").length).toBe(12);
    inside(alignWindow(shiftWindow(periodWindow("7d", now), "7d", -1), "day"), "day");
  });
  it("přiblížený výřez končí na okraji", () => {
    inside(zoomWindow(alignWindow(periodWindow("7d", now), "day"), 0.1, 0.55), "day");
  });
  it("od–do začíná celým prvním dnem; období kratší než úsek; opakované zarovnání nic nemění", () => {
    const w = { from: new Date(2026, 11, 5, 10).getTime(), to: new Date(2026, 11, 8).getTime(), calendar: false };
    expect(alignWindow(w, "day", true)).toMatchObject({ from: new Date(2026, 11, 5).getTime(), to: new Date(2026, 11, 8).getTime() });
    expect(inside(alignWindow(periodWindow("24h", now), "month"), "month").length).toBe(1);
    const a = alignWindow(periodWindow("7d", now), "day");
    expect(alignWindow(a, "day")).toEqual(a);
  });
});

async function mount(cfg: Record<string, unknown>, state = "41", attributes: Record<string, unknown> = { unit_of_measurement: "%" }) {
  const el = document.createElement("vi-graph-card") as ViGraphCard;
  el.setConfig({ type: "custom:vi-graph-card", chart: "ring", entities: ["sensor.b"], ...cfg } as never);
  el.hass = { language: "cs", locale: { language: "cs" }, states: { "sensor.b": { entity_id: "sensor.b", state, attributes } }, callWS: async () => ({}) } as unknown as HomeAssistant;
  document.body.appendChild(el);
  await el.updateComplete;
  return el.shadowRoot!;
}

describe("O155: kruh", () => {
  it("výchozí beze změny", async () => {
    const r = await mount({});
    expect(r.querySelector(".rings.sized")).toBeNull();
    expect(r.querySelector(".ring-end")).toBeNull();
    const fill = r.querySelector(".ring-fill")!;
    expect(fill.getAttribute("r")).toBe("42");
    expect(fill.getAttribute("style")).not.toContain("stroke-width");
  });
  it("velikost, šířka čáry a značka; silná čára se vejde", async () => {
    for (const end of ["dot", "ring", "line"]) {
      const r = await mount({ ring_size: 240, ring_width: 24, ring_end: end, ring_end_color: "#ff0000" });
      expect(r.querySelector(".rings.sized")!.getAttribute("style")).toContain("--_rs: 240px");
      const rad = Number(r.querySelector(".ring-fill")!.getAttribute("r"));
      expect(rad + 12).toBeLessThanOrEqual(50);
      expect(r.querySelector(".ring-fill")!.getAttribute("style")).toContain("stroke-width: 24");
      expect(r.querySelector(`.ring-end.re-${end}`)!.getAttribute("style")).toContain("rotate(245.7deg)");
      expect(r.querySelector(".ring-end")!.innerHTML).toContain("#ff0000");
      document.body.innerHTML = "";
    }
  });
  it("nedostupná entita bez značky, neplatné hodnoty nevadí", async () => {
    const r = await mount({ ring_end: "dot" }, "unavailable");
    expect(r.querySelector(".ring-end")).toBeNull();
    const q = await mount({ ring_end: "xx", ring_width: "x", ring_size: "x" });
    expect(q.querySelector(".ring-fill")!.getAttribute("r")).toBe("42");
  });
  it("barva od–do; prahy a vlastní barva mají přednost", async () => {
    const col = (r: ShadowRoot) => r.querySelector(".ring-fill")!.getAttribute("style")!;
    const g = { on: true, cold: "#ff0000", mid: "#ffff00", hot: "#00ff00" };
    expect(col(await mount({ gradient: g }, "100"))).toContain("#00ff00");
    expect(col(await mount({ gradient: { ...g, from: 50, to: 80 } }, "10"))).toContain("#ff0000");
    expect(col(await mount({ gradient: g, thresholds: [{ value: 0, color: "#123456" }] }))).toContain("#123456");
    expect(col(await mount({ gradient: g, entities: [{ entity: "sensor.b", color: "#abcdef" }] }))).toContain("#abcdef");
  });
});
