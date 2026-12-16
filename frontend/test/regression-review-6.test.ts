// @vitest-environment happy-dom
// Regression tests for the bugs found in the 1.1.0 code review, part 6 (entities, graph, thermostat editor, undo).
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViEntitiesCard } from "../src/cards/vi-entities-card";
import { ViGraphCard } from "../src/cards/vi-graph-card";
import { UndoController } from "../src/parts/undo";

const defs: Record<string, CustomElementConstructor> = { "vi-entities-card": ViEntitiesCard, "vi-graph-card": ViGraphCard, "vi-icon": class extends HTMLElement {} };
for (const [n, c] of Object.entries(defs)) customElements.get(n) ?? customElements.define(n, c);
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });
const st = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes });
const mkHass = (list: ReturnType<typeof st>[]) => ({ language: "en", states: Object.fromEntries(list.map((s) => [s.entity_id, s])), entities: {}, devices: {}, callService: vi.fn(async () => undefined), callWS: vi.fn(async () => ({})) }) as any;
const make = async (tag: string, cfg: Record<string, unknown>, hass: any) => {
  const el = document.createElement(tag) as any;
  el.setConfig({ type: `custom:${tag}`, ...cfg });
  el.hass = hass;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
};
const tick = async (el: any) => { for (let i = 0; i < 5; i++) await Promise.resolve(); await el.updateComplete; };

describe("entities", () => {
  it("switching everything respects the confirmation of a row", async () => {
    const hass = mkHass([st("switch.a", "on"), st("switch.b", "on")]);
    const el = await make("vi-entities-card", { name: "X", rows: [{ entity: "switch.a", confirm: { turn_off: true } }, { entity: "switch.b" }] }, hass);
    void el.togglePower();
    await tick(el);
    expect(hass.callService).not.toHaveBeenCalled();
  });
  it("switching everything leaves read-only rows alone", async () => {
    const hass = mkHass([st("switch.a", "on"), st("switch.b", "on")]);
    const el = await make("vi-entities-card", { name: "X", rows: [{ entity: "switch.a", control: "value" }, { entity: "switch.b" }] }, hass);
    await el.togglePower();
    expect(hass.callService.mock.calls.map((c: any[]) => c[2].entity_id)).toEqual(["switch.b"]);
  });
  it("cover arrows ask when the row has a confirmation", async () => {
    const hass = mkHass([st("cover.g", "closed", { supported_features: 11 })]);
    const el = await make("vi-entities-card", { rows: [{ entity: "cover.g", cover_control: "arrows", confirm: { turn_on: true } }] }, hass);
    const b = el.shadowRoot.querySelector(".earr button") as HTMLElement;
    expect(b).toBeTruthy();
    b.click();
    await tick(el);
    expect(hass.callService).not.toHaveBeenCalled();
  });
});

describe("graph", () => {
  const hass = () => mkHass([st("sensor.t", "21.456", { state_class: "measurement", unit_of_measurement: "°C" })]);
  it("card decimals apply to a plain entity", async () => {
    const el = await make("vi-graph-card", { entity: "sensor.t", decimals: 2 }, hass());
    expect(el.fmt(21.456, { entity: "sensor.t" })).toBe("21.46");
  });
  it("zooming a long graph keeps the hourly statistics", async () => {
    const el = await make("vi-graph-card", { entity: "sensor.t" }, hass());
    const H = 3_600_000;
    const now = Math.floor(Date.now() / H) * H;
    const x = { entity: "sensor.t" };
    el.hist.clear();
    el.stats.set(el.statKey(x, "hour"), Array.from({ length: 48 }, (_, i) => ({ t: now - i * H, mean: 20 + i, state: undefined })).reverse());
    const r = el.seriesPoints(x, { from: now - 10 * H, to: now, calendar: false }, false, now);
    expect(r.points.filter((p: any) => Number.isFinite(p.v)).length).toBeGreaterThan(5);
  });
  it("the graph can be opened from the keyboard", async () => {
    const el = await make("vi-graph-card", { entity: "sensor.t" }, hass());
    expect(el.shadowRoot.querySelector(".gplot")?.getAttribute("tabindex")).toBe("0");
  });
});

it("two changes in the same millisecond keep their order", () => {
  vi.spyOn(Date, "now").mockReturnValue(1_000_000);
  const u = new UndoController({ addController() {}, requestUpdate() {} } as any, {} as any);
  u.push({ key: "a", label: "a", text: "a", states: { "light.a": { state: "on", brightness: 1 } } } as any, 30);
  u.push({ key: "b", label: "b", text: "b", states: { "light.a": { state: "on", brightness: 2 } } } as any, 30);
  expect(u.list[1].t).toBeGreaterThan(u.list[0].t);
});
