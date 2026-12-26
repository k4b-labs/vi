// @vitest-environment happy-dom
// Komenty O149 a O150: štítek schématu nesdílí třídu s popisky karty, barevný rámeček tlačítka jde vypnout.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViHeatingCard } from "../src/cards/vi-heating-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-heating-card") ?? customElements.define("vi-heating-card", ViHeatingCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});

const st = (entity_id: string, state: string) => ({ entity_id, state, attributes: { friendly_name: entity_id } });
async function mount(config: Record<string, unknown>) {
  const el = document.createElement("vi-heating-card") as ViHeatingCard;
  el.hass = { language: "cs", states: { "switch.a": st("switch.a", "on"), "binary_sensor.l": st("binary_sensor.l", "off") } } as unknown as HomeAssistant;
  el.setConfig({ type: "custom:vi-heating-card", ...config } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  await el.updateComplete;
  return el.shadowRoot!;
}
afterEach(() => document.body.replaceChildren());

describe("komenty O149 a O150", () => {
  it("O149: štítek schématu nemá třídu vlastních popisků", async () => {
    const r = await mount({ parts: [{ id: "l", type: "label", value: { entity: "binary_sensor.l" }, x: 20, y: 20 }] });
    expect(r.querySelector(".t-label .tlabel")).toBeTruthy();
    expect(r.querySelector(".t-label .plabel")).toBeNull();
  });
  it("O150: rámeček zapnutého tlačítka je výchozí a jde vypnout", async () => {
    const b = { place: "schema", entity: "switch.a", icon: "mdi:weather-night", show: "icon" };
    const r = await mount({ parts: [{ id: "hp", type: "source", x: 20, y: 140 }], buttons: [{ ...b, x: 20, y: 20 }, { ...b, x: 100, y: 20, ring: false }] });
    const list = [...r.querySelectorAll(".sbtn")];
    expect(list.map((x) => x.classList.contains("active"))).toEqual([true, true]);
    expect(list.map((x) => x.classList.contains("noring"))).toEqual([false, true]);
  });
});

describe("koment O151: historie po stranách schématu na celé obrazovce telefonu", () => {
  const size = (w: number, h: number) => {
    Object.assign(window, { innerWidth: w, innerHeight: h });
    window.matchMedia = ((q: string) => ({ matches: /landscape/.test(q), addEventListener() {}, removeEventListener() {} })) as never;
  };
  const parts = (x: number) => [{ id: "hp", type: "source", x: 20, y: 40 }, { id: "house", type: "house", x, y: 340 }];
  const cfg = { auto_fullscreen: true, replay: { show: true } };

  it("místo po stranách: sloupce, po otevření svislá osa", async () => {
    size(798, 384);
    const r = await mount({ ...cfg, parts: parts(500) });
    expect(r.querySelector(".rplay.side")).toBeTruthy();
    expect(r.querySelector(".rpbar")).toBeNull();
    // O152: ikona Historie je ve stejném sloupci jako Živě.
    expect(r.querySelectorAll(".rpcol").length).toBe(1);
    expect(r.querySelector(".rpcol .rpchips + button")).toBeTruthy();
    r.querySelector<HTMLElement>(".rplay.side button")!.click();
    await (r.host as ViHeatingCard).updateComplete;
    expect(r.querySelector(".rplay.side .slider.vertical")).toBeTruthy();
  });
  it("O153: o celou obrazovku žádá až ťuknutí, ne položení prstu ani posuvník", async () => {
    size(798, 384);
    const ask = vi.fn(() => Promise.resolve());
    (document.documentElement as unknown as { requestFullscreen: unknown }).requestFullscreen = ask;
    const r = await mount({ ...cfg, replay: { show: true, style: "dim" }, parts: parts(500) });
    const slider = r.querySelector(".rprng .slider")!;
    slider.dispatchEvent(new Event("pointerdown", { bubbles: true, composed: true }));
    slider.dispatchEvent(new Event("click", { bubbles: true, composed: true }));
    r.querySelector(".rpnow")!.dispatchEvent(new Event("pointerdown", { bubbles: true, composed: true }));
    expect(ask).not.toHaveBeenCalled();
    r.querySelector(".part")!.dispatchEvent(new Event("click", { bubbles: true, composed: true }));
    expect(ask).toHaveBeenCalledTimes(1);
  });
  it("široké schéma nechá lištu dole", async () => {
    size(798, 384);
    const r = await mount({ ...cfg, parts: [{ id: "hp", type: "source", x: 20, y: 40 }, { id: "house", type: "house", x: 1500, y: 40 }] });
    expect(r.querySelector(".rplay.side")).toBeNull();
    expect(r.querySelector(".rpbar")).toBeTruthy();
  });
});
