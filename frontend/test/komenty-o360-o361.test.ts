// @vitest-environment happy-dom
// Komenty O360 (Zámek: obrácená záře) a O361 (ikona části svítidla podle žárovky).
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViLockCard } from "../src/cards/vi-lock-card";
import { ViLightCard } from "../src/cards/vi-light-card";
import { viIconFor } from "../src/icons/catalog";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-lock-card") ?? customElements.define("vi-lock-card", ViLockCard);
customElements.get("vi-light-card") ?? customElements.define("vi-light-card", ViLightCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const hassOf = (states: Record<string, [string, Record<string, unknown>?]>) =>
  ({
    language: "cs",
    states: Object.fromEntries(Object.entries(states).map(([id, [state, attributes]]) => [id, { entity_id: id, state, attributes: attributes ?? {} }])),
    callService: vi.fn(async () => undefined),
  }) as unknown as HomeAssistant;

async function mount(tag: string, cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement(tag) as ViLockCard;
  el.hass = hass;
  el.setConfig({ type: `custom:${tag}`, ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("O360: kdy karta Zámek svítí", () => {
  const gate = (state: string, extra = {}) => mount("vi-lock-card", { entity: "cover.g", ...extra }, hassOf({ "cover.g": [state, { device_class: "garage", supported_features: 3 }] }));
  it("výchozí stav beze změny", async () => {
    expect((await gate("closed")).hasAttribute("data-glow")).toBe(false);
  });
  it("obráceně svítí jen zavřeno; třída stavu zůstává podle skutečnosti", async () => {
    for (const [s, g] of [["closed", "on"], ["open", "off"], ["opening", "off"], ["closing", "off"], ["unavailable", "off"]]) {
      const el = await gate(s, { glow_when: "off" });
      expect(el.getAttribute("data-glow"), s).toBe(g);
      expect(el.renderRoot.querySelector(".card")!.classList.contains("on"), s).toBe(["open", "opening", "closing"].includes(s));
    }
  });
  it("stav z jiné entity a zámky v seznamu", async () => {
    const h = hassOf({ "cover.g": ["open"], "input_select.s": ["closed"], "lock.a": ["locked"], "lock.b": ["unlocked"] });
    expect((await mount("vi-lock-card", { entity: "cover.g", state_entity: "input_select.s", glow_when: "off" }, h)).getAttribute("data-glow")).toBe("on");
    expect((await mount("vi-lock-card", { entity: "lock.a", glow_when: "off" }, h)).getAttribute("data-glow")).toBe("on");
    expect((await mount("vi-lock-card", { entity: "lock.a", locks: ["lock.b"], glow_when: "off" }, h)).getAttribute("data-glow")).toBe("off");
  });
});

describe("O361: ikona části svítidla", () => {
  it("nástěnné a stropní ikony sady Hue mají kresbu Vi", () => {
    for (const [a, b] of [["wall-appear", "hue-appear"], ["wall-appear-off", "hue-appear"], ["wall-resonate", "hue-resonate"], ["wall-turaco", "hue-turaco"], ["ceiling-aurelle-circle", "hue-aurelle-round"]])
      expect(viIconFor(`hue:${a}`)?.id).toBe(b);
  });
  it("každá část, i třetí, má barvu své žárovky", async () => {
    const on = (rgb: number[]) => ["on", { rgb_color: rgb, brightness: 255, supported_color_modes: ["rgb"] }] as [string, Record<string, unknown>];
    const h = hassOf({ "light.a": on([255, 0, 0]), "light.b": on([0, 255, 0]), "light.c": on([0, 0, 255]) });
    const el = await mount("vi-light-card", { entity: "light.a", layout: "minimal", part_icons: true, parts: ["light.a", "light.b", "light.c"] }, h);
    const c = [...el.renderRoot.querySelectorAll(".mpicon")].map((x) => (x as unknown as { light: string }).light);
    expect(c).toEqual(["rgb(255, 0, 0)", "rgb(0, 255, 0)", "rgb(0, 0, 255)"]);
  });
});
