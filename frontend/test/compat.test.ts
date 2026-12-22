// @vitest-environment happy-dom
// Pojistka (krok 1 sjednocení editorů, 23. 11. 2026): klíče YAML hotových karet se musí číst
// stejně i po přesunech voleb v editoru. Když test spadne, změna rozbila uložené karty uživatelů.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViModeCard } from "../src/cards/vi-mode-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-mode-card") ?? customElements.define("vi-mode-card", ViModeCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});

const states = (party: string) =>
  ({
    "input_boolean.party": { entity_id: "input_boolean.party", state: party, attributes: { friendly_name: "Párty mód" } },
    "input_number.jas": { entity_id: "input_number.jas", state: "70", attributes: { min: 0, max: 100, step: 1, unit_of_measurement: "%" } },
    "input_number.rychlost": { entity_id: "input_number.rychlost", state: "50", attributes: { min: 0, max: 100, step: 1 } },
  }) as HomeAssistant["states"];
const mkHass = (party = "on", callService = vi.fn(async () => undefined)) => ({ language: "cs", states: states(party), callService }) as unknown as HomeAssistant;

/** Uložená karta se vším, co editor dnes umí zapsat. */
const FULL = {
  type: "custom:vi-mode-card",
  entity: "input_boolean.party",
  dial_entity: "input_number.jas",
  slider_entity: "input_number.rychlost",
  name: "Zahrada",
  subtitle: "Pergola",
  dial_name: "Jas",
  slider_name: "Rychlost",
  dial_min_label: "Tma",
  dial_max_label: "Světlo",
  sizes: { dial: 24, slider: "30px" },
  confirm: { turn_off: true },
  actions: { name: { tap_action: { action: "more-info" } }, dial: { hold_action: { action: "none" } } },
  switch_rules: [{ value: "on", animation: "blink", speed: "1s" }],
  aura: { mode: "on", when: "on" },
  style: { "font-size-title": "20px", "radius-card": "12px" },
  elements: { more_button: true },
  presets: [{ name: "Noc", value: 10 }, { name: "Den", value: 90 }],
};

async function mount(config: Record<string, unknown>, h: HomeAssistant) {
  const el = document.createElement("vi-mode-card") as ViModeCard;
  el.hass = h;
  el.setConfig(config as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
afterEach(() => (document.body.innerHTML = ""));

describe("pojistka: uložené YAML karty Režim", () => {
  it("texty, popisky min a max, předvolby a ⋯ se čtou z dnešních klíčů", async () => {
    const el = await mount(FULL, mkHass());
    const t = el.shadowRoot!.textContent!.replace(/\s+/g, " ");
    for (const s of ["Zahrada", "Pergola", "Tma", "Světlo", "Noc", "Den", "Rychlost"]) expect(t).toContain(s);
    expect(el.shadowRoot!.querySelector(".rbtn.more:not([hidden])")).not.toBeNull();
  });

  it("tloušťky prvků, vlastní tokeny a záře kolem karty platí", async () => {
    const el = await mount(FULL, mkHass());
    const html = el.shadowRoot!.innerHTML;
    expect(html).toContain("--vi-size-slider: 30px");
    expect(el.style.getPropertyValue("--vi-font-size-title")).toBe("20px");
    expect(el.shadowRoot!.querySelector(".aura")).not.toBeNull();
  });

  it("pravidla přepínače reagují na stav", async () => {
    const el = await mount(FULL, mkHass("on"));
    expect(el.shadowRoot!.querySelector(".rbtn.power")!.className).toContain("ranim");
    el.hass = mkHass("off");
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".rbtn.power")!.className).not.toContain("ranim");
  });

  it("potvrzení vypnutí a ťuknutí na název podle actions", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(FULL, mkHass("on", call));
    (el.shadowRoot!.querySelector(".rbtn.power") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("dialog.confirm")).not.toBeNull();
    expect(call).not.toHaveBeenCalled();
    const info = vi.fn();
    el.addEventListener("hass-more-info", info);
    const name = el.shadowRoot!.querySelector(".title, [part=title]") as HTMLElement;
    name.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    name.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    name.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(info).toHaveBeenCalled();
  });

  it("Obsah: texty jdou skrýt, stav má vlastní text; bez voleb vše vidět", async () => {
    let el = await mount({ ...FULL, state_text: "Běží: {state}" }, mkHass());
    let r = el.shadowRoot!;
    expect(r.querySelector("[part=state]")!.textContent).toBe("Běží: Zapnuto");
    expect(r.querySelector("[part=title]")).not.toBeNull();
    document.body.innerHTML = "";
    el = await mount({ ...FULL, texts: { name: false, state: false, subtitle: false, dial_name: false, slider_name: false, slider_value: false, slider_preset: false } }, mkHass());
    r = el.shadowRoot!;
    expect(r.querySelector("[part=title]")).toBeNull();
    expect(r.querySelector("[part=state]")).toBeNull();
    expect(r.querySelector("[part=subtitle]")).toBeNull();
    expect(r.querySelector("[part=dial-caption]")).toBeNull();
    expect(r.querySelector(".slider .srow")).toBeNull();
  });

  it("písmo po textech, ikony a animace předvoleb, vypnutá pravidla", async () => {
    const el = await mount(
      {
        ...FULL,
        fonts: { name: { size: 30, color: "#ff0000", x: 4 }, dial_value: { weight: 800, family: "Georgia" }, bad: { size: "1;}x" } },
        switch_rules_off: true,
        presets: [
          { name: "Noc", value: 10, fonts: { name: { size: "18px" } }, show_icon: true, icon: "mdi:weather-night", icon_size: 30 },
          { name: "Den", value: 90, show_icon: true, hide_icon: true },
        ],
      },
      mkHass(),
    );
    const r = el.shadowRoot!;
    const css = r.querySelector("style")!.textContent!;
    expect(css).toContain(":host .card:is(.card, #vi-text) .title, :host .card:is(.card, #vi-text) .mname { font-size: 30px; color: #ff0000; transform: translate(4px, 0px) }\n:host .card .title, :host .card .mname { display: inline-block }");
    expect(css).toContain("font-weight: 800; font-family: Georgia");
    expect(css).toContain('.preset[data-i="0"] .pn { font-size: 18px }');
    expect(css).not.toContain("1;}x");
    const presets = r.querySelectorAll(".preset");
    expect(presets[0].getAttribute("style")).toContain("--_pi-size: 30px");
    expect(presets[0].querySelector(".pl")).not.toBeNull();
    expect(presets[1].querySelector(".pl")).toBeNull();
    expect(r.querySelector(".rbtn.power")!.className).not.toContain("ranim");
  });

  it("záře Podle stavu svítí jen se splněným pravidlem", async () => {
    const el = await mount({ ...FULL, aura: { mode: "on", when: "state", rules: [{ value: "off", animation: "pulse" }] } }, mkHass("on"));
    expect(el.shadowRoot!.querySelector(".aura")!.className).not.toContain("active");
    el.hass = mkHass("off");
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".aura")!.className).toContain("active");
  });
});

