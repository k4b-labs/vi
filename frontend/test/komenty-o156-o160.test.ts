// @vitest-environment happy-dom
// Komenty O156, O157 (hodnoty ve sloupcích po změně šířky) a O158–O160 (barvy kruhu podle rozsahů).
import { render } from "lit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rangeColorAt, rangeModel, rangeStrip } from "../src/core/color-ranges";
import { colorRangesField } from "../src/editor/color-ranges-field";
import { ViGraphCard } from "../src/cards/vi-graph-card";
import type { ValueGradient } from "../src/parts/graph";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-graph-card") ?? customElements.define("vi-graph-card", ViGraphCard);
afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const R = [{ color: "#ff0000" }, { from: 11, color: "#ff9900" }, { from: 29, color: "#0000ff" }, { from: 73, color: "#00ff00" }];
const at = (g: ValueGradient, v: number) => rangeColorAt(rangeModel(g, 0, 100), 0, 100, v);

describe("O159, O160: rozsahy barev", () => {
  it("skokem: hranice patří dalšímu rozsahu, mimo meze platí krajní barva", () => {
    const g = { on: true, ranges: R };
    expect([-5, 0, 10.9, 11, 28, 29, 73, 150].map((v) => at(g, v))).toEqual(["#ff0000", "#ff0000", "#ff0000", "#ff9900", "#ff9900", "#0000ff", "#00ff00", "#00ff00"]);
  });
  it("prolínání: na hranici půl na půl u stejně širokých, ve středu čistá barva", () => {
    const g = { on: true, blend: true, ranges: [{ color: "#ff0000" }, { from: 50, color: "#00ff00" }] };
    expect(at(g, 25)).toBe("#ff0000");
    expect(at(g, 50)).toBe("color-mix(in srgb, #00ff00 50%, #ff0000)");
    expect(at(g, 75)).toBe("#00ff00");
  });
  it("nepořádek v zápisu: seřadí, vynechá neplatné, nikdy nespadne", () => {
    expect(rangeModel({ on: true, ranges: [R[0], R[2], R[1], { color: "#fff" }, null as never] }, 0, 100).bounds).toEqual([11, 29]);
    expect(at({ on: true, ranges: "x" as never }, 0)).toBeTruthy();
    expect(at({ on: true, ranges: [{ color: "url(x)" }] }, 5)).toBe("#35c6ff");
    expect(rangeStrip(rangeModel({ ranges: R }, 0, 100), 0, 100)).toContain("#ff9900 11% 29%");
  });
});

function field(value: ValueGradient | undefined) {
  const box = document.createElement("div");
  document.body.appendChild(box);
  const s = { value, box };
  const draw = () => render(colorRangesField({ t: (k) => k, title: "x", value: s.value, lo: 0, hi: 100, unit: "%", onChange: (v) => { s.value = v; draw(); } }), box);
  draw();
  return s;
}
const froms = (g?: ValueGradient) => g?.ranges?.slice(1).map((x) => x.from);
const colors = (g?: ValueGradient) => g?.ranges?.map((x) => x.color);

describe("O158–O160: editor", () => {
  it("zapnutí založí rozsahy bez prolínání", () => {
    const s = field(undefined);
    s.box.querySelector<HTMLElement>("[role=switch], input[type=checkbox]")!.click();
    expect(s.value?.on).toBe(true);
    expect(s.value?.blend).toBe(false);
    expect(s.value?.ranges?.length).toBe(3);
  });
  it("starší zápis od–do se převede", () => {
    const s = field({ on: true, from: 20 });
    s.box.querySelector<HTMLElement>("button.add")!.click();
    expect(s.value).toMatchObject({ on: true, blend: true });
    expect(froms(s.value)).toEqual([40, 80, 90]);
    expect("from" in s.value!).toBe(false);
  });
  it("tažení posune jen chycenou hranici a nepřejede sousední; ťuknutí mimo nic nemění", () => {
    const s = field({ on: true, ranges: R });
    const hit = s.box.querySelector<HTMLElement>(".crs-hit")!;
    hit.getBoundingClientRect = () => ({ left: 0, right: 500, width: 500, top: 0, bottom: 44, height: 44, x: 0, y: 0 }) as DOMRect;
    const ev = (type: string, x: number) => hit.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 20, pointerId: 1, pointerType: "mouse", button: 0, bubbles: true }));
    ev("pointerdown", 250);
    ev("pointerup", 250);
    expect(froms(s.value)).toEqual([11, 29, 73]);
    ev("pointerdown", 146);
    ev("pointermove", 200);
    expect(froms(s.value)).toEqual([11, 40, 73]);
    ev("pointermove", 480);
    ev("pointerup", 480);
    expect(froms(s.value)).toEqual([11, 72, 73]);
    ev("pointerdown", 360);
    ev("pointermove", 300);
    ev("pointercancel", 300);
    expect(froms(s.value)).toEqual([11, 72, 73]);
  });
  it("šipka na úchytu prohodí barvy, hranice zůstanou; odebrání; klávesnice na hranici", () => {
    const s = field({ on: true, ranges: R });
    s.box.querySelector<HTMLElement>(".drag-handle")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(colors(s.value)?.slice(0, 2)).toEqual(["#ff9900", "#ff0000"]);
    expect(froms(s.value)).toEqual([11, 29, 73]);
    s.box.querySelector<HTMLElement>(".crs-h")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(froms(s.value)).toEqual([12, 29, 73]);
    s.box.querySelectorAll<HTMLElement>(".part-del")[1].click();
    expect(froms(s.value)).toEqual([29, 73]);
    expect(colors(s.value)).toEqual(["#ff9900", "#0000ff", "#00ff00"]);
  });
});

describe("O157: šířka karty", () => {
  it("po změně šířky se graf překreslí, při stejné ne", async () => {
    let fire = () => {};
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { fire = cb; } observe() {} disconnect() {} });
    const el = document.createElement("vi-graph-card") as ViGraphCard;
    let w = 0;
    Object.defineProperty(el, "offsetWidth", { get: () => w });
    el.setConfig({ type: "custom:vi-graph-card", chart: "bars", period: "7d", entities: ["sensor.b"] } as never);
    el.hass = { language: "cs", locale: { language: "cs" }, states: { "sensor.b": { entity_id: "sensor.b", state: "4", attributes: {} } }, callWS: async () => ({}) } as unknown as HomeAssistant;
    document.body.appendChild(el);
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 20));
    await el.updateComplete;
    const spy = vi.spyOn(el, "requestUpdate");
    fire();
    expect(spy).not.toHaveBeenCalled();
    w = 470;
    fire();
    expect(spy).toHaveBeenCalledTimes(1);
    await el.updateComplete;
    fire();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe("O161: název pod kruhem", () => {
  it("jde vypnout, čtečka název zná dál", async () => {
    for (const [texts, n] of [[undefined, 1], [{ ring: false }, 0]] as const) {
      const el = document.createElement("vi-graph-card") as ViGraphCard;
      el.setConfig({ type: "custom:vi-graph-card", chart: "ring", entities: [{ entity: "sensor.b", name: "Baterie" }], texts } as never);
      el.hass = { language: "cs", locale: { language: "cs" }, states: { "sensor.b": { entity_id: "sensor.b", state: "4", attributes: {} } }, callWS: async () => ({}) } as unknown as HomeAssistant;
      document.body.appendChild(el);
      await el.updateComplete;
      expect(el.shadowRoot!.querySelectorAll(".rgn").length).toBe(n);
      expect(el.shadowRoot!.querySelector(".rg")!.getAttribute("aria-label")).toContain("Baterie");
    }
  });
});
