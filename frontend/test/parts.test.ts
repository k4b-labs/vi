// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { html, LitElement, render } from "lit";
import { A0, SWEEP, arcPath, snap, tFromPoint, tOf, valueOf } from "../src/parts/dial-math";
import { DialController, renderDial } from "../src/parts/dial";
import { renderPresets } from "../src/parts/presets";
import { renderSlider } from "../src/parts/slider";
import { renderHeader } from "../src/parts/header";
import { partsStyles } from "../src/parts/parts-styles";
import { cardTokens, sanitizeCss } from "../src/core/card-custom";

describe("geometrie kruhového ovladače", () => {
  it("zaokrouhlení na krok bez chyb desetinných čísel", () => {
    expect(snap(0.30000000000000004, 0, 1, 0.1)).toBe(0.3);
    expect(snap(57, 0, 100, 5)).toBe(55);
    expect(snap(130, 0, 100, 1)).toBe(100);
  });

  it("úhel → podíl: začátek, konec, mezera dole jde k bližšímu konci", () => {
    const at = (deg: number) => tFromPoint(Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180));
    expect(at(A0)).toBeCloseTo(0);
    expect(at(A0 + SWEEP)).toBeCloseTo(1);
    expect(at(A0 + SWEEP / 2)).toBeCloseTo(0.5);
    expect(at(95)).toBe(0); // vlevo dole → začátek
    expect(at(10 + SWEEP / 10)).toBeGreaterThan(0.9); // vpravo dole → konec
  });

  it("hodnota ↔ podíl", () => {
    const r = { min: 0, max: 100, step: 1 };
    expect(tOf(70, r)).toBe(0.7);
    expect(valueOf(0.704, r)).toBe(70);
    expect(arcPath(0)).toMatch(/^M/);
  });
});

describe("kruhový ovladač", () => {
  it("klávesnice: šipky po kroku, Home/End na kraje, odešle hned", () => {
    const commit = vi.fn();
    const host = { addController: () => undefined, requestUpdate: () => undefined } as unknown as LitElement;
    const c = new DialController(host, () => ({ min: 0, max: 100, step: 5, value: 50 }), commit);
    const key = (k: string) => c.onKeyDown(new KeyboardEvent("keydown", { key: k }));
    key("ArrowRight");
    key("ArrowDown");
    key("Home");
    key("End");
    key("PageUp");
    expect(commit.mock.calls.map((x) => x[0])).toEqual([55, 45, 0, 100, 60]);
  });

  it("vypnuto: v kruhu text Vyp. a přístupný popis", () => {
    const host = { addController: () => undefined, requestUpdate: () => undefined } as unknown as LitElement;
    const c = new DialController(host, () => undefined, () => undefined);
    const el = document.createElement("div");
    render(
      renderDial(
        {
          min: 0, max: 100, step: 1, value: 70, active: false, offText: "Vyp.", unit: "%", caption: "",
          label: "Jas", minLabel: "Min", maxLabel: "Max", minIcon: "mdi:a", maxIcon: "mdi:b",
        },
        c,
      ),
      el,
    );
    const svg = el.querySelector("svg")!;
    expect(svg.getAttribute("role")).toBe("slider");
    expect(svg.getAttribute("aria-valuetext")).toBe("Vyp.");
    expect(el.querySelector(".n")?.textContent).toBe("Vyp.");
    expect(svg.classList.contains("off")).toBe(true);
  });
});

describe("předvolby, posuvník, hlavička", () => {
  it("předvolby: aktivní řádek a výběr", () => {
    const onSelect = vi.fn();
    const el = document.createElement("div");
    const items = [
      { name: "Pomalu", valueText: "20", value: 20 },
      { name: "Středně", valueText: "50", value: 50 },
    ];
    render(renderPresets({ items, activeIndex: 1, label: "Předvolby", onSelect }), el);
    const buttons = el.querySelectorAll<HTMLButtonElement>(".preset");
    expect(buttons[1].getAttribute("aria-checked")).toBe("true");
    buttons[0].click();
    expect(onSelect).toHaveBeenCalledWith(items[0], 0);
    expect(el.querySelector(".presets")?.getAttribute("style")).toContain("--active: 1");
  });

  it("posuvník: tečky jen uvnitř rozsahu, odeslání po puštění", () => {
    const onCommit = vi.fn();
    const el = document.createElement("div");
    render(
      renderSlider({
        min: 0, max: 100, step: 1, value: 50, label: "Rychlost", valueName: "Středně", valueText: "50",
        ticks: [0, 20, 50, 100], active: true, onInput: () => undefined, onCommit,
      }),
      el,
    );
    expect(el.querySelectorAll(".tick").length).toBe(2);
    const input = el.querySelector("input")!;
    input.value = "80";
    input.dispatchEvent(new Event("change"));
    expect(onCommit).toHaveBeenCalledWith(80);
  });

  it("hlavička: stálé názvy částí a stav tlačítka ⏻", () => {
    const el = document.createElement("div");
    render(
      renderHeader({
        icon: "mdi:party-popper", title: "Párty mód", stateText: "Zapnuto", subtitle: "Zahrada",
        buttons: [
          { id: "more", icon: "mdi:dots-horizontal", label: "Podrobnosti", onClick: () => undefined },
          { id: "power", icon: "mdi:power", label: "Zapnout", pressed: true, onClick: () => undefined },
        ],
      }),
      el,
    );
    for (const part of ["head", "tile", "tile-glow", "title", "state", "subtitle", "button-more", "button-power"]) {
      expect(el.querySelector(`[part~="${part}"]`), part).not.toBeNull();
    }
    expect(el.querySelector(".power")?.getAttribute("aria-pressed")).toBe("true");
  });

  it("styly dílů nemají pevné barvy mimo var() a neanimují filter", () => {
    const text = partsStyles.cssText;
    const withoutVars = text.replace(/var\([^()]*(\([^()]*\)[^()]*)*\)/g, "");
    expect(withoutVars).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    expect(text).not.toMatch(/@keyframes[^}]*\{[^}]*filter/);
  });
});

describe("přizpůsobení z YAML", () => {
  it("style: jen známé tokeny a bezpečné hodnoty", () => {
    expect(cardTokens({ "color-accent-2": "#ff7a00", "font-size-title": "26px", neznamy: "1px", "radius-card": "1px;}" })).toEqual({
      "color-accent-2": "#ff7a00",
      "font-size-title": "26px",
    });
    expect(cardTokens(undefined)).toEqual({});
  });

  it("css: zahodí @import, vzdálené adresy a ukončení stylu", () => {
    const out = sanitizeCss(`@import url("https://x.cz/a.css");\n.title{font-size:28px;background:url(https://x.cz/i.png)}</style><script>`);
    expect(out).not.toMatch(/@import|https:|<\/style/i);
    expect(out).toContain(".title{font-size:28px;");
  });

  it("karta použije style: a css: z konfigurace", async () => {
    const { ViCardBase } = await import("../src/core/card-base");
    class C extends ViCardBase {
      protected watchedEntities() {
        return [];
      }
      protected renderCard() {
        return html`<div class="card"><div class="title">x</div></div>`;
      }
    }
    customElements.define("vi-custom-test", C);
    const el = document.createElement("vi-custom-test") as InstanceType<typeof C>;
    el.setConfig({ type: "x", style: { "color-accent-2": "#ff7a00" }, css: ".title{color:red}" });
    document.body.appendChild(el);
    await el.updateComplete;
    expect(el.style.getPropertyValue("--vi-color-accent-2")).toBe("#ff7a00");
    const sheets = (el.shadowRoot as ShadowRoot).adoptedStyleSheets;
    expect(sheets.length).toBeGreaterThan(0);
  });
});
