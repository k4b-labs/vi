// @vitest-environment happy-dom
// Sjednocení editorů (24. 11. 2026): Tlačítko (texty, obrys podle ikony), animace ikony
// podle stavu, Světlo (volby jednotlivých světel seznamu). Starší YAML se čte dál stejně.
import { afterEach, describe, expect, it } from "vitest";
import { ViButtonCard, buttonShows } from "../src/cards/vi-button-card";
import { ViModeCard } from "../src/cards/vi-mode-card";
import { ViLightCard } from "../src/cards/vi-light-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-button-card") ?? customElements.define("vi-button-card", ViButtonCard);
customElements.get("vi-mode-card") ?? customElements.define("vi-mode-card", ViModeCard);
customElements.get("vi-light-card") ?? customElements.define("vi-light-card", ViLightCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});

const hass = {
  language: "cs",
  states: {
    "switch.z": { entity_id: "switch.z", state: "on", attributes: { friendly_name: "Zásuvka" } },
    "light.g": { entity_id: "light.g", state: "on", attributes: { friendly_name: "Kuchyň", entity_id: ["light.a", "light.b"], supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 200 } },
    "light.a": { entity_id: "light.a", state: "on", attributes: { friendly_name: "Lampa", supported_color_modes: ["brightness"], color_mode: "brightness", brightness: 128 } },
    "light.b": { entity_id: "light.b", state: "off", attributes: { friendly_name: "Pásek", supported_color_modes: ["brightness"] } },
  },
  callService: async () => undefined,
} as unknown as HomeAssistant;

async function mount<T extends HTMLElement & { hass?: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<unknown> }>(tag: string, config: Record<string, unknown>) {
  const el = document.createElement(tag) as T;
  el.hass = hass;
  el.setConfig(config);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
afterEach(() => (document.body.innerHTML = ""));

describe("Tlačítko", () => {
  it("starší show / show_name i nové texts", () => {
    expect(buttonShows({ type: "", show: "both", show_name: true })).toEqual({ icon: true, state: true, name: true });
    expect(buttonShows({ type: "", show: "state" })).toEqual({ icon: false, state: true, name: false });
    expect(buttonShows({ type: "", texts: { icon: false, state: true } })).toEqual({ icon: false, state: true, name: false });
    // Vždy aspoň ikona nebo stav.
    expect(buttonShows({ type: "", texts: { icon: false } }).icon).toBe(true);
  });

  it("obrys podle ikony je výchozí, jde přepnout; vlastní text stavu", async () => {
    let el = await mount("vi-button-card", { type: "custom:vi-button-card", entity: "switch.z", texts: { state: true }, state_text: "Je {state}" });
    expect(el.getAttribute("data-outline")).toBe("icon");
    expect(el.shadowRoot!.querySelector(".card.btn.o-icon")).not.toBeNull();
    expect(el.shadowRoot!.querySelector(".bstate")!.textContent).toContain("Je ");
    document.body.innerHTML = "";
    el = await mount("vi-button-card", { type: "custom:vi-button-card", entity: "switch.z", style: { "radius-button-from": "card" } });
    expect(el.getAttribute("data-outline")).toBe("card");
  });
});

describe("Animace ikony podle stavu", () => {
  it("kroužek kolem dlaždice podle pravidla; vypnutá pravidla nic", async () => {
    let el = await mount("vi-mode-card", { type: "custom:vi-mode-card", entity: "switch.z", icon_rules: [{ value: "on", animation: "pulse" }] });
    expect(el.shadowRoot!.querySelector(".tile-ring.ranim .tile")).not.toBeNull();
    document.body.innerHTML = "";
    el = await mount("vi-mode-card", { type: "custom:vi-mode-card", entity: "switch.z", icon_rules: [{ value: "on", animation: "pulse" }], icon_rules_off: true });
    expect(el.shadowRoot!.querySelector(".tile-ring")).toBeNull();
  });
});

describe("Světlo: světla seznamu", () => {
  it("vlastní název, ikona, skrytý název, hodnota, písmo a animace", async () => {
    const el = await mount("vi-light-card", {
      type: "custom:vi-light-card",
      entity: "light.g",
      elements: { members: true },
      member_items: {
        "light.a": { name: "Stojací", icon: "mdi:floor-lamp", value: "state", fonts: { name: { size: 20 } }, animation_rules: [{ value: "on", animation: "blink" }] },
        "light.b": { show_name: false, hide_icon: true },
      },
    });
    const r = el.shadowRoot!;
    const a = r.querySelector('[data-m="light.a"]')!;
    expect(a.querySelector(".lt-mname")!.textContent).toBe("Stojací");
    expect(a.querySelector("vi-icon.lt-micon")).not.toBeNull();
    expect(a.className).toContain("ranim");
    expect(a.querySelector(".lt-mstate")!.textContent).toBe("Zapnuto");
    const b = r.querySelector('[data-m="light.b"]')!;
    expect(b.querySelector(".lt-mname")!.textContent).toBe("");
    expect(b.querySelector(".lt-dot, .lt-micon")).toBeNull();
    expect(r.querySelector("style")!.textContent).toContain('[data-m="light.a"] .lt-mname { font-size: 20px }');
  });
});

describe("Přepínač a Další hodnoty", () => {
  it("příkon místo stavu, další hodnoty, ikona při vypnutí", async () => {
    const { ViSwitchCard } = await import("../src/cards/vi-switch-card");
    customElements.get("vi-switch-card") ?? customElements.define("vi-switch-card", ViSwitchCard);
    const h = {
      ...hass,
      states: {
        ...hass.states,
        "switch.p": { entity_id: "switch.p", state: "on", attributes: { friendly_name: "Pračka", voltage: 231.4 }, last_changed: new Date(Date.now() - 7200_000).toISOString() },
        "sensor.w": { entity_id: "sensor.w", state: "1250", attributes: { unit_of_measurement: "W" } },
        "switch.off": { entity_id: "switch.off", state: "off", attributes: { friendly_name: "Ventilátor" } },
      },
    } as unknown as HomeAssistant;
    const el = document.createElement("vi-switch-card") as HTMLElement & { hass?: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<unknown> };
    el.hass = h;
    el.setConfig({ type: "custom:vi-switch-card", entity: "switch.p", power_entity: "sensor.w", texts: { changed: true }, values: [{ attribute: "voltage", name: "Napětí", unit: "V", decimals: 0 }, { attribute: "last_changed", name: "Zapnuto" }] });
    document.body.appendChild(el);
    await el.updateComplete;
    const r = el.shadowRoot!;
    expect(r.querySelector("[part=state]")!.textContent).toMatch(/1[\s ]?250 W · /);
    const vals = r.querySelectorAll(".val");
    expect(vals.length).toBe(2);
    expect(vals[0].textContent!.replace(/\s+/g, " ")).toContain("Napětí 231 V");
    expect(r.querySelector(".rbtn.power")).not.toBeNull();
    document.body.innerHTML = "";
    const off = document.createElement("vi-switch-card") as typeof el;
    off.hass = h;
    off.setConfig({ type: "custom:vi-switch-card", entity: "switch.off", icon: "mdi:fan", icon_off: "mdi:fan-off", layout: "minimal" });
    document.body.appendChild(off);
    await off.updateComplete;
    expect((off.shadowRoot!.querySelector("vi-icon[part=tile-icon]") as unknown as { icon: string }).icon).toBe("mdi:fan-off");
    expect(off.hasAttribute("data-minimal")).toBe(true);
  });
});

describe("Šířka Auto podle čitelnosti", () => {
  it("malý obsah užší, velký celá šířka", async () => {
    const { autoColumns } = await import("../src/core/card-base");
    expect(autoColumns(90)).toBe(3);
    expect(autoColumns(120)).toBe(4);
    expect(autoColumns(180)).toBe(6);
    expect(autoColumns(250)).toBe(8);
    expect(autoColumns(330)).toBe(12);
    expect(autoColumns(50, "third")).toBe(4);
  });
});

describe("Kruhový ovladač: druhý oblouk a − / + (Režim)", () => {
  it("pásma oblouků se nepřekrývají a střed se zmenší", async () => {
    const { dialBands, styleBand } = await import("../src/parts/dial");
    const STYLES = ["vi", "ruler", "radio", "gauge", "segments", "dots", "fine", "numbers", "duo", "bars", "neumorph", "metal"];
    for (const m of STYLES)
      for (const s2 of STYLES) {
        const b = dialBands(m, "circle", 30, { style: s2, knob: "none", stroke: 10 }, true);
        const mainInner = 78 - Math.max(15, styleBand(m, "circle")[0], 24);
        const [in2, out2] = styleBand(s2, "none");
        expect(b.r2 + Math.max(5, out2 * b.k2)).toBeLessThanOrEqual(mainInner);
        expect(b.disc).toBeLessThanOrEqual(b.r2 - Math.max(5, in2 * b.k2));
        expect(b.disc).toBeGreaterThanOrEqual(26);
      }
  });

  it("Režim: druhý oblouk z entity a tlačítka − / + mění hodnotu ovladače", async () => {
    const { vi } = await import("vitest");
    const call = vi.fn(async () => undefined);
    const h = {
      language: "cs",
      states: {
        "input_boolean.p": { entity_id: "input_boolean.p", state: "on", attributes: {} },
        "input_number.j": { entity_id: "input_number.j", state: "70", attributes: { min: 0, max: 100, step: 1 } },
        "input_number.r": { entity_id: "input_number.r", state: "40", attributes: { min: 0, max: 100, step: 1 } },
      },
      callService: call,
    } as unknown as HomeAssistant;
    const el = await mount<HTMLElement & { hass?: HomeAssistant; setConfig(c: unknown): void; updateComplete: Promise<unknown> }>("vi-mode-card", { type: "custom:vi-mode-card", entity: "input_boolean.p", dial_entity: "input_number.j", second_entity: "input_number.r", elements: { stepper: true }, presets: false });
    (el as unknown as { hass: HomeAssistant }).hass = h;
    await el.updateComplete;
    const r = el.shadowRoot!;
    expect(r.querySelector("svg.arc2 .val")).not.toBeNull();
    (r.querySelector(".stp[part=stepper-plus]") as HTMLButtonElement).click();
    expect(call).toHaveBeenCalledWith("input_number", "set_value", { entity_id: "input_number.j", value: 71 });
  });
});
