// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViModeCard, normalizeModeConfig, presetList, readNum } from "../src/cards/vi-mode-card";
import { confirmText } from "../src/parts/confirm";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-mode-card") ?? customElements.define("vi-mode-card", ViModeCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});

type States = Record<string, { state: string; attributes?: Record<string, unknown> }>;
const mkHass = (states: States, callService = vi.fn(async () => undefined)) =>
  ({
    language: "cs",
    states: Object.fromEntries(
      Object.entries(states).map(([id, s]) => [id, { entity_id: id, state: s.state, attributes: s.attributes ?? {} }]),
    ),
    callService,
  }) as unknown as HomeAssistant;

const base: States = {
  "input_boolean.party": { state: "on", attributes: { friendly_name: "Párty mód" } },
  "input_number.jas": { state: "70", attributes: { min: 0, max: 100, step: 1, unit_of_measurement: "%", friendly_name: "Max. jas" } },
  "input_number.rychlost": { state: "50", attributes: { min: 0, max: 100, step: 1, friendly_name: "Rychlost přechodu" } },
};

async function mount(config: Record<string, unknown>, h: HomeAssistant) {
  const el = document.createElement("vi-mode-card") as ViModeCard;
  el.hass = h;
  el.setConfig({ type: "custom:vi-mode-card", ...config });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const q = (el: ViModeCard, s: string) => el.shadowRoot!.querySelector(s);
const cfg = { entity: "input_boolean.party", dial_entity: "input_number.jas", slider_entity: "input_number.rychlost" };

afterEach(() => {
  document.body.innerHTML = "";
});

describe("pomocné výpočty karty Režim", () => {
  it("starší názvy voleb z party-glass-card fungují", () => {
    const c = normalizeModeConfig({ type: "x", brightness_entity: "input_number.a", speed_entity: "input_number.b" });
    expect(c.dial_entity).toBe("input_number.a");
    expect(c.slider_entity).toBe("input_number.b");
  });

  it("výchozí předvolby: tři (20, 50, 80), vlastní v libovolném počtu", () => {
    const list = presetList(undefined, { min: 0, max: 100, step: 1 }, (k) => k);
    expect(list.map((p) => p.value)).toEqual([20, 50, 80]);
    expect(presetList([{ name: "A", value: 33.3 }], { min: 0, max: 100, step: 5 }, (k) => k)).toEqual([{ name: "A", value: 35 }]);
  });

  it("číselná entita: rozsah z atributů, nečíselný stav = minimum", () => {
    const h = mkHass({ "input_number.x": { state: "unknown", attributes: { min: 10, max: 40, step: 0.5 } } });
    expect(readNum(h, "input_number.x")).toEqual({ min: 10, max: 40, step: 0.5, value: 10, unit: "" });
    expect(readNum(h, "input_number.chybi")).toBeUndefined();
  });

  it("potvrzení: vlastní text, výchozí text, bez potvrzení", () => {
    const d = { turn_on: "Opravdu zapnout {name}?", turn_off: "Opravdu vypnout {name}?" };
    expect(confirmText({ turn_on: "Opravdu si přejete ZAPNOUT {name}?" }, "turn_on", d, { name: "Párty" })).toBe(
      "Opravdu si přejete ZAPNOUT Párty?",
    );
    expect(confirmText({ turn_off: true }, "turn_off", d, { name: "Párty" })).toBe("Opravdu vypnout Párty?");
    expect(confirmText({ turn_off: true }, "turn_on", d, { name: "Párty" })).toBeUndefined();
  });
});

describe("karta Režim", () => {
  it("zapnuto: název, stav, hodnota v kruhu, aktivní předvolba Středně", async () => {
    const el = await mount(cfg, mkHass(base));
    expect(q(el, ".card")!.classList.contains("on")).toBe(true);
    expect(q(el, ".title")!.textContent).toBe("Párty mód");
    expect(q(el, ".state")!.textContent).toBe("Zapnuto");
    expect(q(el, ".n")!.textContent).toBe("70");
    expect(q(el, ".preset.active")!.textContent).toContain("Středně");
    expect(q(el, ".sval")!.textContent).toContain("Středně");
  });

  it("vypnuto: v kruhu Vyp. a posuvník odbarvený", async () => {
    const el = await mount(cfg, mkHass({ ...base, "input_boolean.party": { state: "off" } }));
    expect(q(el, ".n")!.textContent).toBe("Vyp.");
    expect(q(el, ".slider")!.classList.contains("off")).toBe(true);
  });

  it("nedostupné: ztlumená karta a zakázané ovládání", async () => {
    const el = await mount(cfg, mkHass({ ...base, "input_boolean.party": { state: "unavailable" } }));
    expect(q(el, ".card")!.classList.contains("unavailable")).toBe(true);
    expect((q(el, ".power") as HTMLButtonElement).disabled).toBe(true);
    expect(q(el, ".state")!.textContent).toBe("Nedostupné");
  });

  it("chybějící entita: hláška v kartě, bez výjimky", async () => {
    const el = await mount({ ...cfg, slider_entity: "input_number.neni" }, mkHass(base));
    expect(q(el, ".err")!.textContent).toContain("input_number.neni");
  });

  it("bez entity: výzva k výběru v editoru", async () => {
    const el = await mount({}, mkHass(base));
    expect(el.shadowRoot!.textContent).toContain("Vyber entitu");
  });

  it("předvolba odešle input_number.set_value se správnou hodnotou", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(cfg, mkHass(base, call));
    (el.shadowRoot!.querySelectorAll(".preset")[2] as HTMLButtonElement).click();
    await el.updateComplete;
    expect(call).toHaveBeenCalledWith("input_number", "set_value", { entity_id: "input_number.rychlost", value: 80 });
  });

  it("⏻ vypne přímo, když potvrzení není zapnuté", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount(cfg, mkHass(base, call));
    (q(el, ".power") as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("input_boolean", "turn_off", { entity_id: "input_boolean.party" });
  });

  it("⏻ s potvrzením: Zrušit nic neudělá, Potvrdit vypne", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ ...cfg, confirm: { turn_off: "Opravdu si přejete VYPNOUT {name}?" } }, mkHass(base, call));
    (q(el, ".power") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(q(el, "dialog.confirm p")!.textContent).toBe("Opravdu si přejete VYPNOUT Párty mód?");
    (q(el, "dialog .cancel") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(call).not.toHaveBeenCalled();
    (q(el, ".power") as HTMLButtonElement).click();
    await el.updateComplete;
    (q(el, "dialog .ok") as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("input_boolean", "turn_off", { entity_id: "input_boolean.party" });
  });

  it("předvolby s libovolnou entitou: ikona místo hodnoty, klepnutí spustí akci, hlavní ikona se světlem", async () => {
    const call = vi.fn(async () => undefined);
    const states = {
      ...base,
      "light.lampa": { state: "on", attributes: { friendly_name: "Lampa", icon: "mdi:floor-lamp" } },
      "scene.vecer": { state: "scening", attributes: { friendly_name: "Večer" } },
    };
    const el = await mount(
      {
        ...cfg,
        presets: [
          { name: "Pomalu", value: 20 },
          { entity: "light.lampa", main_icon: true },
          { entity: "scene.vecer", icon: "mdi:weather-night" },
        ],
      },
      mkHass(states, call),
    );
    const rows = el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".preset");
    expect(rows[1].querySelector(".pi")).not.toBeNull();
    expect(rows[1].classList.contains("on")).toBe(true);
    expect(rows[2].textContent).toContain("Večer");
    rows[2].click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("scene", "turn_on", { entity_id: "scene.vecer" });
    rows[0].click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("input_number", "set_value", { entity_id: "input_number.rychlost", value: 20 });
    const tile = q(el, ".tile")!;
    expect(tile.classList.contains("tile-on")).toBe(true);
    // Stojací lampa je kreslená ikona Vi: světlo má v sobě, dlaždice nepřidává vlastní kužel.
    expect(tile.classList.contains("drawn")).toBe(true);
    expect(q(el, ".spill")).toBeNull();
    expect((q(el, ".tile vi-icon") as HTMLElement & { on: boolean }).on).toBe(true);
  });

  it("ikona karty svítí podle jasu a barvy vlastní entity (světlo jako hlavní entita)", async () => {
    const lamp = { state: "on", attributes: { friendly_name: "Bed Light", icon: "mdi:lamp", brightness: 3, rgb_color: [30, 40, 255] } };
    const plain = await mount({ ...cfg, entity: "light.bed" }, mkHass({ ...base, "light.bed": lamp }));
    const icon = q(plain, ".tile vi-icon") as HTMLElement & { level: number; light: string; on: boolean };
    expect(icon.on).toBe(true);
    expect(icon.level).toBeCloseTo(0.03, 2);
    expect(icon.light).toBe("");
    const tinted = await mount({ ...cfg, entity: "light.bed", style: { "icon-tint": "on" } }, mkHass({ ...base, "light.bed": lamp }));
    expect((q(tinted, ".tile vi-icon") as HTMLElement & { light: string }).light).toBe("rgb(30, 40, 255)");
  });

  it("tloušťky jednotlivých prvků: oblouk a posuvník, hodnoty mimo rozsah na mez", async () => {
    const el = await mount({ ...cfg, sizes: { dial: 60, slider: "20px" } }, mkHass(base));
    expect(q(el, ".dialwrap")!.getAttribute("style")).toContain("--vi-size-dial-stroke: 44");
    expect(q(el, ".slider")!.getAttribute("style")).toContain("--vi-size-slider: 20px");
  });

  it("zjednodušená podoba: dva posuvníky, bez kruhového ovladače a předvoleb; jas se odešle", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ ...cfg, layout: "compact" }, mkHass(base, call));
    expect(q(el, ".dial")).toBeNull();
    expect(q(el, ".presets")).toBeNull();
    const sliders = el.shadowRoot!.querySelectorAll(".slider");
    expect(sliders.length).toBe(2);
    expect(sliders[0].querySelector(".slabel")!.textContent).toBe("Max. jas");
    expect(sliders[1].querySelector(".sval")!.textContent).toContain("Středně");
    expect(el.getCardSize()).toBe(3);
    const input = sliders[0].querySelector("input")!;
    input.value = "40";
    input.dispatchEvent(new Event("change"));
    expect(call).toHaveBeenCalledWith("input_number", "set_value", { entity_id: "input_number.jas", value: 40 });
  });

  it("elements: ⋯ je skryté ve výchozím stavu, jde ukázat; předvolby jdou skrýt", async () => {
    const def = await mount(cfg, mkHass(base));
    expect(q(def, ".more")).toBeNull();
    const shown = await mount({ ...cfg, elements: { more_button: true } }, mkHass(base));
    expect(q(shown, ".more")).not.toBeNull();
    const el = await mount({ ...cfg, elements: { presets: false } }, mkHass(base));
    expect(q(el, ".more")).toBeNull();
    expect(q(el, ".presets")).toBeNull();
  });
});

describe("předvolby, když mají ovladač a posuvník stejnou entitu (22. 11. 2026)", () => {
  it("předvolba ovladače nastaví jas, předvolba posuvníku teplotu barvy", async () => {
    const call = vi.fn(async () => undefined);
    const light = {
      state: "on",
      attributes: { friendly_name: "Bed Light", brightness: 128, color_temp_kelvin: 3000, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500, supported_color_modes: ["color_temp"] },
    };
    const el = await mount(
      {
        entity: "light.bed",
        dial_entity: "light.bed",
        dial_attribute: "brightness",
        slider_entity: "light.bed",
        slider_attribute: "color_temp",
        presets: [
          { type: "dial", name: "Jas", value: 40 },
          { type: "slider", name: "Teplá", value: 2900 },
        ],
      },
      mkHass({ "light.bed": light }, call),
    );
    const btns = el.shadowRoot!.querySelectorAll(".preset");
    expect(btns[0].textContent).toContain("40");
    (btns[0] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    (btns[1] as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenNthCalledWith(1, "light", "turn_on", expect.objectContaining({ brightness_pct: 40 }));
    expect(call).toHaveBeenNthCalledWith(2, "light", "turn_on", expect.objectContaining({ color_temp_kelvin: 2900 }));
  });
});

describe("svislé posuvníky (22. 11. 2026)", () => {
  it("hlavní posuvník svisle vedle těla karty, v jednoduché podobě oba v řadě", async () => {
    const el = await mount({ ...cfg, vertical: { slider: true } }, mkHass(base));
    expect(q(el, ".vlayout .slider.vertical")).not.toBeNull();
    expect(q(el, ".vlayout .body")).not.toBeNull();
    const c = await mount({ ...cfg, layout: "compact", vertical: { slider: true, dial_slider: true } }, mkHass(base));
    expect(c.shadowRoot!.querySelectorAll(".vrow .slider.vertical").length).toBe(2);
    const h = await mount(cfg, mkHass(base));
    expect(q(h, ".slider.vertical")).toBeNull();
  });
});

describe("styl a úpravy zvlášť pro každý posuvník a úzká jednoduchá podoba", () => {
  it("posuvník ovladače a hlavní posuvník mohou mít jiný styl", async () => {
    const el = await mount({ ...cfg, layout: "compact", slider_tokens: { dial_slider: { "slider-style": "dots" }, slider: { "slider-style": "ruler", "size-slider": "20px" } } }, mkHass(base));
    const s = el.shadowRoot!.querySelectorAll(".slider");
    expect(s[0].classList.contains("st-dots")).toBe(true);
    expect(s[1].classList.contains("st-ruler")).toBe(true);
    expect(s[1].getAttribute("style")).toContain("--vi-size-slider: 20px");
    expect(s[0].getAttribute("style") ?? "").not.toContain("--vi-size-slider: 20px");
  });
  it("jednoduchá podoba se svislými posuvníky zabere v sekcích polovinu šířky", async () => {
    const el = await mount({ ...cfg, layout: "compact", vertical: { slider: true } }, mkHass(base));
    expect(el.getGridOptions().columns).toBe(6);
    const n = await mount(cfg, mkHass(base));
    expect(n.getGridOptions().columns).toBe(12);
  });
});

describe("kruhový ovladač jako klasický posuvník a oblouk 270° (22. 11. 2026)", () => {
  it("dial_type: slider ukáže posuvník místo kruhu a předvolby zůstanou", async () => {
    const el = await mount({ ...cfg, dial_type: "slider" }, mkHass(base));
    expect(q(el, ".dial")).toBeNull();
    expect(el.shadowRoot!.querySelectorAll(".slider").length).toBe(2);
    expect(el.shadowRoot!.querySelectorAll(".preset").length).toBeGreaterThan(0);
    const v = await mount({ ...cfg, dial_type: "slider", vertical: { dial_slider: true, slider: true } }, mkHass(base));
    expect(v.shadowRoot!.querySelectorAll(".vlayout .slider.vertical").length).toBe(2);
  });
  it("oblouk 270° má jiný tvar a vyšší plochu", async () => {
    const el = await mount({ ...cfg, style: { "dial-arc": "270" } }, mkHass(base));
    expect(q(el, ".dialwrap.arc-270")).not.toBeNull();
    expect(q(el, "svg.dial")!.getAttribute("viewBox")).toBe("0 0 200 186");
  });
});

describe("pořadí částí karty (22. 11. 2026)", () => {
  it("posuvník nahoře, pak ovladač s předvolbami", async () => {
    const el = await mount({ ...cfg, order: ["slider", "dial", "presets"] }, mkHass(base));
    const kids = [...el.shadowRoot!.querySelector(".card")!.children].map((k) => k.className);
    const iSlider = kids.findIndex((k) => k.includes("controls") && !k.includes("body"));
    const iBody = kids.findIndex((k) => k.includes("body"));
    expect(iSlider).toBeGreaterThan(-1);
    expect(iSlider).toBeLessThan(iBody);
  });
  it("neznámé části se zahodí a chybějící doplní", async () => {
    const { partOrder } = await import("../src/cards/vi-mode-card");
    expect(partOrder(["x", "slider", "slider"], ["dial", "presets", "slider"])).toEqual(["slider", "dial", "presets"]);
  });
});

describe("minimalistická podoba (22. 11. 2026)", () => {
  it("ikona a posuvník v řadě, název a hodnota nad nimi, ťuknutí na ikonu přepne", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ ...cfg, layout: "minimal" }, mkHass(base, call));
    const r = el.shadowRoot!;
    expect(r.querySelector(".card.min .mrow .tile")).not.toBeNull();
    expect(r.querySelector(".card.min .mrow .slider")).not.toBeNull();
    expect(r.querySelector(".mname")!.textContent).toContain("Párty mód");
    expect(r.querySelector(".mval")!.textContent).toContain("70");
    expect(r.querySelector(".dial")).toBeNull();
    (r.querySelector(".tile") as HTMLElement).click();
    await new Promise((x) => setTimeout(x, 0));
    expect(call).toHaveBeenCalledWith("input_boolean", "turn_off", { entity_id: "input_boolean.party" });
  });
  it("prohozené strany a skrytý název", async () => {
    const el = await mount({ ...cfg, layout: "minimal", minimal: { swap: true, name: false, control: "slider" } }, mkHass(base));
    const r = el.shadowRoot!;
    expect(r.querySelector(".card.min.swap")).not.toBeNull();
    expect(r.querySelector(".mname")).toBeNull();
    expect(r.querySelector(".mval")!.textContent).toContain("50");
  });
});
