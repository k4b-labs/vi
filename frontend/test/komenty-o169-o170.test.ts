// @vitest-environment happy-dom
// Graf: název osy Y nad nebo pod čísly (O169), ořez hodnot mimo pevný rozsah osy (O170).
import { render } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import "../src/index";
import { chartMarks, renderChart, type ChartOptions, type ChartSeries } from "../src/parts/chart";
import { renderGraph } from "../src/parts/graph";
import type { HomeAssistant } from "../src/core/types";

afterEach(() => document.body.replaceChildren());

const S = (vals: number[], o: Partial<ChartSeries> = {}): ChartSeries => ({ points: vals.map((v, i) => ({ t: i, v, s: "" })), kind: "line", color: "red", axis: 0, smooth: false, ...o }) as ChartSeries;
const opts = (o: Partial<ChartOptions>): ChartOptions => ({ id: "x", from: 0, to: 3, label: "", series: [], ranges: [[0, 100]], ...o });
const draw = (tpl: unknown) => {
  const d = document.createElement("div");
  render(tpl as never, d);
  return d;
};

describe("O170: hodnoty mimo pevný rozsah osy", () => {
  it("ořízne jen řadu mimo rozsah, ostatní kreslí jako dřív", () => {
    const d = draw(renderChart(opts({ series: [S([10, 90, 20]), S([5, 60, 80], { axis: 1 })], ranges: [[0, 100], [20, 105]] })));
    expect(d.querySelectorAll("clipPath")).toHaveLength(1);
    const cut = d.querySelectorAll("g[clip-path]");
    expect(cut).toHaveLength(1);
    expect(cut[0].querySelectorAll(".cline")).toHaveLength(1);
    const all = draw(renderChart(opts({ series: [S([0, 100, 20])] })));
    expect(all.querySelector("clipPath, g[clip-path]")).toBeNull();
  });
  it("popisky: bod mimo rozsah nemá popisek, přesahující sloupec ho má uvnitř", () => {
    expect(chartMarks(opts({ series: [S([-50, 60, 20])] })).map((m) => m.v)).toEqual([60]);
    const bars = chartMarks(opts({ series: [S([50, 200, 20], { kind: "bars" })] }));
    expect(bars.map((m) => [m.v, !!m.cut])).toEqual([[50, false], [200, true], [20, false]]);
    expect(bars.every((m) => m.y >= 0 && m.y0 <= 100)).toBe(true);
  });
  it("stejně i sdílený malý graf (Senzor, Termostat)", () => {
    const g = (min?: number) => draw(renderGraph({ id: "s", label: "", hours: 1, now: 3, min, max: 50, series: [{ points: [{ t: 1, v: 10, s: "" }, { t: 2, v: 40, s: "" }] }] }));
    expect(g(20).querySelectorAll("g[clip-path] .gline")).toHaveLength(1);
    expect(g(0).querySelector("clipPath")).toBeNull();
  });
});

type El = HTMLElement & { hass: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<unknown>; level: string };
const st = (id: string, v: string, u: string) => ({ entity_id: id, state: v, attributes: { unit_of_measurement: u, friendly_name: id }, last_changed: "", last_updated: "" });
const hass = { language: "cs", states: { "sensor.a": st("sensor.a", "5", "W"), "sensor.b": st("sensor.b", "50", "%") }, user: { is_admin: true }, callWS: async () => ({}), locale: { language: "cs" } } as unknown as HomeAssistant;
const mount = async (tag: string, cfg: object) => {
  const el = document.createElement(tag) as El;
  el.hass = hass;
  el.level = "advanced";
  el.setConfig({ type: "custom:vi-graph-card", entities: ["sensor.a", { entity: "sensor.b", axis: "right" }], ...cfg });
  document.body.append(el);
  await el.updateComplete;
  return el;
};

describe("O169: název osy Y", () => {
  const titles = async (cfg: object) => {
    const el = await mount("vi-graph-card", cfg);
    return { cls: el.shadowRoot!.querySelector(".gplot")!.className, list: [...el.shadowRoot!.querySelectorAll(".ytitle")].map((x) => [x.textContent, x.className.trim().replace(/\s+/g, " ")]) };
  };
  it("svisle zůstává beze změny", async () => {
    const r = await titles({ axis_title: true });
    expect(r.list).toEqual([["W", "ytitle"], ["%", "ytitle r"]]);
    expect(r.cls).toContain("ytl");
    expect(r.cls).not.toContain("yth");
  });
  it("nahoře a dole vodorovně, bez místa pro svislý název", async () => {
    const top = await titles({ axis_title: "top" });
    expect(top.list).toEqual([["W", "ytitle h top"], ["%", "ytitle r h top"]]);
    expect(top.cls).toContain("yth-top");
    expect(top.cls).not.toMatch(/ytl|ytr/);
    expect((await titles({ axis_title: "bottom" })).cls).toContain("yth-bottom");
    // Krátká jednotka mezi osami se vejde do řádku osy X, dlouhý text dostane vlastní řádek.
    expect((await titles({ axis_title: "bottom", plot_area: "between" })).cls).not.toContain("yth-bottom");
    expect((await titles({ axis_title: "bottom", plot_area: "between", y_title: "Výkon ve wattech" })).cls).toContain("yth-bottom");
  });
  it("editor: svislé popisky a poloha nahoře / dole se navzájem nahradí", async () => {
    const el = await mount("vi-graph-card-editor", { axis_title: "top" });
    const text = [...el.shadowRoot!.querySelectorAll(".label")].map((x) => x.textContent!.trim());
    expect(text).toEqual(expect.arrayContaining(["Osa Y svislé popisky", "Osa Y popisky nad nebo pod čísly", "Název osy Y"]));
    const seg = el.shadowRoot!.querySelector('[aria-label="Osa Y popisky nad nebo pod čísly"]')!;
    expect(seg.querySelector('[aria-checked="true"]')!.textContent!.trim()).toBe("Nahoře");
    let out: { axis_title?: unknown } = {};
    el.addEventListener("config-changed", (e) => (out = (e as CustomEvent).detail.config));
    (seg.querySelectorAll("button")[2] as HTMLElement).click();
    expect(out.axis_title).toBe("bottom");
  });
  it("svislé popisky jsou výchozí, false je vypne a editor zapisuje jen odchylku", async () => {
    expect((await titles({})).list).toEqual([["W", "ytitle"], ["%", "ytitle r"]]);
    expect((await titles({ axis_title: false })).list).toEqual([]);
    const el = await mount("vi-graph-card-editor", {});
    const sw = () => [...el.shadowRoot!.querySelectorAll<HTMLElement>('[role="switch"], input[type="checkbox"]')].find((x) => /svislé popisky/.test(x.getAttribute("aria-label") ?? x.closest("label, .row, .field")?.textContent ?? ""))!;
    let out: { axis_title?: unknown } = {};
    el.addEventListener("config-changed", (e) => (out = (e as CustomEvent).detail.config));
    sw().click();
    expect(out.axis_title).toBe(false);
    el.setConfig(out);
    await el.updateComplete;
    sw().click();
    expect("axis_title" in out).toBe(false);
  });
});
