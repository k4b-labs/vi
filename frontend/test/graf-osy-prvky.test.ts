// @vitest-environment happy-dom
// Graf: kulatá čísla osy, výplň k nule, rozsah pravé osy. Editory: Prvky karty v Obsahu u všech karet (23. 12. 2026).
import { render } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import "../src/index";
import { fieldFilter } from "../src/editor/editor-base";
import { chartRange, renderChart, type ChartOptions, type ChartSeries } from "../src/parts/chart";
import { niceTicks } from "../src/parts/graph";
import type { HomeAssistant } from "../src/core/types";

afterEach(() => document.body.replaceChildren());

describe("kulatá čísla osy", () => {
  const v = (lo: number, hi: number, n = 3) => niceTicks(lo, hi, n).values;
  it("násobky 1, 2, 5 uvnitř rozsahu", () => {
    expect(v(31.2, 5130)).toEqual([1000, 2000, 3000, 4000, 5000]);
    expect(v(-300, 5700)).toEqual([0, 2000, 4000]);
    expect(v(20, 105)).toEqual([20, 40, 60, 80, 100]);
    expect(v(-2900, 3100)).toEqual([-2000, 0, 2000]);
    expect(v(20.9, 21.9)).toEqual([21, 21.2, 21.4, 21.6, 21.8]);
  });
  it("vždy aspoň tolik popisků, kolik je potřeba, uvnitř rozsahu, bez záporné nuly a chyb zaokrouhlení", () => {
    for (const [lo, hi] of [[31.2, 5130], [0, 1], [-0.3, 0.3], [99.95, 100.05], [-7, -2], [0.001, 0.0042], [1e6, 3.7e9]])
      for (const n of [2, 3]) {
        const { values, digits } = niceTicks(lo, hi, n);
        expect(values.length).toBeGreaterThanOrEqual(n);
        expect(values.length).toBeLessThanOrEqual(8);
        expect(values.every((x) => x >= lo && x <= hi && !Object.is(x, -0) && x === Number(x.toFixed(digits)))).toBe(true);
      }
  });
  it("prázdný nebo neplatný rozsah nespadne", () => {
    expect(v(5, 5)).toEqual([]);
    expect(v(5, 1)).toEqual([]);
    expect(v(Number.NaN, 1)).toEqual([]);
  });
});

describe("výplň k nule", () => {
  const S = (vals: number[], axis: 0 | 1 = 0): ChartSeries => ({ points: vals.map((v, i) => ({ t: i, v, s: "" })), kind: "area", color: "red", axis, smooth: false }) as ChartSeries;
  const draw = (o: Partial<ChartOptions>) => {
    const d = document.createElement("div");
    render(renderChart({ id: "x", from: 0, to: 2, label: "", series: [], ranges: [[-100, 100]], ...o }), d);
    return d;
  };
  const floor = (d: Element) => /L[\d.]+ ([\d.]+) L[\d.]+ [\d.]+ Z$/.exec(d.querySelector(".carea")!.getAttribute("d")!)![1];
  it("nula v rozsahu: končí u nuly; mimo rozsah nebo bez volby u spodního okraje jako dřív", () => {
    expect(floor(draw({ series: [S([50, -50, 20])], zeroBase: true }))).toBe("50");
    expect(floor(draw({ series: [S([50, -50, 20])] }))).toBe("100");
    expect(floor(draw({ series: [S([50, 60, 70])], ranges: [[40, 80]], zeroBase: true }))).toBe("100");
    expect(draw({ series: [S([50, -50, 20])] }).querySelector("[id^='x-zero']")).toBeNull();
  });
  it("každá osa má svou nulu a masku; kladná i záporná strana mizí k nule", () => {
    const d = draw({ series: [S([50, -50, 20]), S([1, 2, 3], 1)], ranges: [[-100, 100], [0, 10]], zeroBase: true });
    expect([...d.querySelectorAll(".carea")].map((p) => p.getAttribute("mask"))).toEqual(["url(#x-zero0)", "url(#x-zero1)"]);
    const stops = [...d.querySelectorAll("#x-zg0 stop")].map((s) => Number(s.getAttribute("stop-opacity")));
    expect(stops).toEqual([1, 0, 1]);
  });
  it("mřížka na daných hodnotách", () => {
    expect(draw({ gridV: [0, 50] }).querySelectorAll(".ggrid")).toHaveLength(2);
    expect(draw({ grid: 3 }).querySelectorAll(".ggrid")).toHaveLength(4);
  });
});

it("rozsah pravé osy: pevné min a max, jinak podle hodnot", () => {
  const s = [{ points: [{ t: 0, v: 40, s: "" }, { t: 1, v: 90, s: "" }], kind: "line" }] as ChartSeries[];
  expect(chartRange(s, { min: 20, max: 105 })).toEqual([20, 105]);
  expect(chartRange(s, {})).toEqual([36, 94]);
});

type Ed = HTMLElement & { hass: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<unknown>; level: string };
const hass = { language: "cs", states: {}, user: { is_admin: true }, callWS: async () => ({}), locale: { language: "cs" } } as unknown as HomeAssistant;
const editor = async (type: string, cfg: object = {}) => {
  const el = document.createElement(`${type}-editor`) as Ed;
  el.hass = hass;
  el.level = "advanced";
  el.setConfig({ type: `custom:${type}`, ...cfg });
  document.body.append(el);
  await el.updateComplete;
  return el;
};
const parts = (el: Ed) => el.shadowRoot!.querySelectorAll("#sec-content > .card-parts > details > summary");
const labels = (el: Ed, visible = false) =>
  [...el.shadowRoot!.querySelectorAll(".card-parts .field > .label")].filter((l) => !visible || !l.closest("[data-lh]")).map((l) => l.textContent!.trim());

describe("Prvky karty v Obsahu", () => {
  const WITH = "alarm appliance battery calendar camera car charger clock cover energy entities fan irrigation light lock media mode photo pool printer robot room scenes sensor storage switch template thermostat timer ventilation weather".split(" ");
  const NONE = "button graph heating heating-curve notify person picture settings".split(" ");
  it.each(WITH)("%s: právě jeden blok a v Rozložení nic nezůstalo", async (k) => {
    const el = await editor(`vi-${k}-card`);
    expect(parts(el)).toHaveLength(1);
    expect([...el.shadowRoot!.querySelectorAll("#sec-layout .group-title")].map((x) => x.textContent)).not.toContain("Prvky karty");
  });
  it.each(NONE)("%s: karta bez prvků nezdědí prvky Režimu", async (k) => {
    expect(parts(await editor(`vi-${k}-card`))).toHaveLength(0);
  });
  it("pole, která se v podobě neuplatní, zůstanou skrytá i v Obsahu", async () => {
    const normal = await editor("vi-calendar-card");
    expect(labels(normal, true)).toEqual(expect.arrayContaining(["Týden", "Přidat událost"]));
    const compact = await editor("vi-calendar-card", { layout: "compact" });
    expect(labels(compact, true)).not.toContain("Týden");
  });
  it("vlastní pořadí nebo skrytý prvek přepne filtr úrovně na Pokročilé (nic nezmizí)", () => {
    expect(fieldFilter("basic", {})).toBe("basic");
    for (const c of [{ elements: { slider: false } }, { order: ["values"] }, { part_order: ["graph"] }]) expect(fieldFilter("basic", c)).toBe("advanced");
  });
  it("Graf: rozsah pravé osy se nabízí, jen když ji některá řada používá", async () => {
    const all = (el: Ed) => [...el.shadowRoot!.querySelectorAll(".label")].map((x) => x.textContent!.trim());
    expect(all(await editor("vi-graph-card", { entities: ["sensor.a", { entity: "sensor.b", axis: "right" }] }))).toEqual(expect.arrayContaining(["Pravá osa: minimum", "Pravá osa: maximum"]));
    expect(all(await editor("vi-graph-card", { entities: ["sensor.a"] }))).not.toContain("Pravá osa: minimum");
  });
});
