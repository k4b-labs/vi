// @vitest-environment happy-dom
// Komenty O163–O167: velikost pilulky do 600 %, tažení grafu do minulosti, pilulka s více řádky, prvky karty v Obsahu.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViEnergyCard } from "../src/cards/vi-energy-card";
import { ViEnergyCardEditor } from "../src/cards/vi-energy-card-editor";
import { ViGraphCard } from "../src/cards/vi-graph-card";
import { schemaEntities } from "../src/cards/vi-heating-card";
import type { HomeAssistant } from "../src/core/types";

const def = (n: string, c: CustomElementConstructor) => customElements.get(n) ?? customElements.define(n, c);
def("vi-energy-card", ViEnergyCard);
def("vi-energy-card-editor", ViEnergyCardEditor);
def("vi-graph-card", ViGraphCard);
def("vi-icon", class extends HTMLElement {});
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const st = (id: string, state: string, name: string) => ({ entity_id: id, state, attributes: { friendly_name: name, unit_of_measurement: "W" } });
const hass = { language: "cs", states: { "sensor.a": st("sensor.a", "100", "A"), "sensor.b": st("sensor.b", "200", "B") } } as unknown as HomeAssistant;
const parts = [{ id: "pv", type: "pv", name: "FVE", value: { entity: "sensor.a" }, x: 20, y: 40 }];

async function pill(mark: Record<string, unknown>) {
  const el = document.createElement("vi-energy-card") as ViEnergyCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-energy-card", parts, schema_marks: [{ id: "s1", x: 260, y: 90, own: true, entity: "sensor.a", ...mark }] } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  await el.updateComplete;
  return { el, mark: el.shadowRoot!.querySelector<HTMLElement>(".imark")! };
}

describe("pilulka", () => {
  it("O163: velikost jde do 600 %, víc se ořízne, 200 % zůstává stejné", async () => {
    expect((await pill({ size: 200 })).mark.getAttribute("style")).toContain("--_s:1;");
    expect((await pill({ size: 600 })).mark.getAttribute("style")).toContain("--_s:3;");
    expect((await pill({ size: 900 })).mark.getAttribute("style")).toContain("--_s:3;");
  });
  it("O167: každý řádek má svou hodnotu a svoje podrobnosti; bez řádků beze změny", async () => {
    const one = await pill({});
    expect(one.mark.querySelector(".mrow")).toBeNull();
    expect(one.mark.getAttribute("role")).toBe("button");
    const { el, mark } = await pill({ rows: [{ own: true, entity: "sensor.b", show: "value" }, null, {}] });
    const rows = [...mark.querySelectorAll<HTMLElement>(".mrow")];
    expect(rows.map((r) => r.querySelector("b")!.textContent!.trim().slice(0, 3))).toEqual(["100", "200", "—"]);
    expect(mark.hasAttribute("role")).toBe(false);
    const got: string[] = [];
    el.addEventListener("hass-more-info", (e) => got.push((e as CustomEvent).detail.entityId));
    rows[1].click();
    expect(got).toEqual(["sensor.b"]);
    expect((await pill({ rows: "x" })).mark.querySelector(".mrow")).toBeNull();
    expect(schemaEntities([], [{ id: "s", entity: "sensor.a", rows: [{ entity: "sensor.b" }] }])).toContain("sensor.b");
  });
});

describe("editor Energie", () => {
  it("O165, O166: Prvky karty jsou v Obsahu, ne v Rozložení", () => {
    const ed = document.createElement("vi-energy-card-editor") as ViEnergyCardEditor;
    ed.hass = hass;
    ed.setConfig({ type: "custom:vi-energy-card", parts } as never);
    const text = (id: string) => JSON.stringify((ed as unknown as { renderSection(i: string): unknown }).renderSection(id));
    expect(text("content")).toContain("Prvky karty");
    expect(text("content")).toContain("Graf pod schématem");
    expect(text("layout")).not.toContain("Graf pod schématem");
  });
});

describe("O164: tažení grafu", () => {
  type G = { baseWindow(n?: number): { from: number; to: number }; shift: number; panMs: number; zoomAB?: [number, number]; shiftBy(d: number): void; resetView(): void };
  async function graph(cfg: Record<string, unknown> = {}) {
    const el = document.createElement("vi-graph-card") as ViGraphCard;
    el.hass = hass;
    el.setConfig({ type: "custom:vi-graph-card", entities: ["sensor.a"], period: "24h", period_nav: true, ...cfg } as never);
    document.body.appendChild(el);
    await el.updateComplete;
    const plot = el.shadowRoot!.querySelector<HTMLElement>(".gplot")!;
    const box = () => ({ left: 0, width: 240, top: 0, height: 100, right: 240, bottom: 100, x: 0, y: 0 }) as DOMRect;
    plot.getBoundingClientRect = box;
    plot.querySelector<HTMLElement>(".gin")!.getBoundingClientRect = box;
    const ev = (type: string, x: number, buttons = 1) => plot.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 5, button: 0, buttons, pointerType: "mouse", isPrimary: true, bubbles: true }));
    const drag = (dx: number) => (ev("pointerdown", 100), ev("pointermove", 100 + dx / 2), ev("pointermove", 100 + dx), ev("pointerup", 100 + dx, 0));
    const now = Date.now();
    const back = () => Math.round((now - (el as unknown as G).baseWindow(now).to) / 3_600_000);
    return { el, g: el as unknown as G, drag, back };
  }
  it("doprava do minulosti, doleva zpět, dál než do teď to nejde", async () => {
    const { g, drag, back } = await graph();
    drag(100);
    expect(back()).toBe(10);
    drag(-40);
    expect(back()).toBe(6);
    drag(-200);
    expect(back()).toBe(0);
    expect(g.panMs).toBe(0);
  });
  it("spolu se šipkami a tlačítkem Teď", async () => {
    const { g, drag, back } = await graph();
    g.shiftBy(1);
    drag(100);
    expect(back()).toBe(34);
    drag(-200);
    expect(back()).toBe(14);
    g.shiftBy(-1);
    expect(back()).toBe(0);
    drag(100);
    g.resetView();
    expect(back()).toBe(0);
  });
  it("přiblížený graf nejdřív projede výřez, pak období", async () => {
    const { g, drag, back } = await graph({ zoom: true });
    g.zoomAB = [0.25, 0.75];
    drag(240);
    expect(g.zoomAB).toEqual([0, 0.5]);
    expect(back()).toBe(6);
  });
  it("bez Posunu do minulosti tažení nic neposune", async () => {
    const { drag, back } = await graph({ period_nav: undefined });
    drag(100);
    expect(back()).toBe(0);
  });
});
