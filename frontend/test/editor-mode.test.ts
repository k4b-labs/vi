// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { ViModeCardEditor } from "../src/cards/vi-mode-card-editor";
import { pruneConfig, setPath } from "../src/editor/editor-base";
import { groupHasCustom, withoutGroup } from "../src/editor/appearance";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-mode-card-editor") ?? customElements.define("vi-mode-card-editor", ViModeCardEditor);

const hass = {
  language: "cs",
  states: {
    "input_boolean.party": { entity_id: "input_boolean.party", state: "on", attributes: { friendly_name: "Párty mód" } },
    "input_number.rychlost": { entity_id: "input_number.rychlost", state: "50", attributes: { min: 0, max: 100, step: 1 } },
  },
} as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>) {
  const el = document.createElement("vi-mode-card-editor") as ViModeCardEditor;
  (el as unknown as { level: string }).level = "advanced"; // celý editor (výchozí úroveň je Základní)
  el.hass = hass;
  el.setConfig({ type: "custom:vi-mode-card", entity: "input_boolean.party", slider_entity: "input_number.rychlost", ...config });
  const changes: Record<string, unknown>[] = [];
  el.addEventListener("config-changed", (e) => changes.push((e as CustomEvent).detail.config));
  document.body.appendChild(el);
  await el.updateComplete;
  return { el, changes, root: el.shadowRoot! };
}
const openSection = async (el: ViModeCardEditor, label: string) => {
  const btn = [...el.shadowRoot!.querySelectorAll<HTMLButtonElement>(".sec-head")].find((b) => b.textContent?.includes(label))!;
  btn.click();
  await el.updateComplete;
};

afterEach(() => {
  document.body.innerHTML = "";
});

describe("pomocné funkce editoru", () => {
  it("čistý YAML: prázdné hodnoty a prázdné objekty se nezapíšou, neznámé klíče zůstanou", () => {
    expect(pruneConfig({ type: "x", name: "", style: {}, confirm: { turn_on: undefined }, vlastni_klic: 1 })).toEqual({ type: "x", vlastni_klic: 1 });
    expect(setPath({ a: { b: 1 } }, "a.c", 2)).toEqual({ a: { b: 1, c: 2 } });
  });

  it("Převzít výchozí vzhled po skupinách", () => {
    const style = { "color-accent-1": "#f00", "radius-card": "10px", "font-size-title": "20px" };
    expect(groupHasCustom(style, "colors")).toBe(true);
    expect(groupHasCustom(style, "effects")).toBe(false);
    expect(withoutGroup(style, "colors")).toEqual({ "radius-card": "10px", "font-size-title": "20px" });
  });
});

describe("editor karty Režim", () => {
  it("má sedm sekcí ve stálém pořadí", async () => {
    const { root } = await mount({});
    expect([...root.querySelectorAll(".sec-head span:first-child")].map((s) => s.textContent)).toEqual([
      "Entity", "Obsah", "Chování", "Předvolby a hodnoty", "Vzhled", "Rozložení", "Pokročilé",
    ]);
  });

  it("potvrzení: Při vypnutí → confirm.turn_off, vlastní text a živý náhled", async () => {
    const { el, changes, root } = await mount({});
    await openSection(el, "Chování");
    [...root.querySelectorAll<HTMLButtonElement>(".seg button")].find((b) => b.textContent?.includes("Při vypnutí"))!.click();
    await el.updateComplete;
    // Text je hned předvyplněný výchozím textem i s {name}.
    expect(changes.at(-1)).toMatchObject({ confirm: { turn_off: "Opravdu vypnout {name}?" } });
    expect(root.querySelector<HTMLInputElement>("#sec-behavior input[type=text]")!.value).toBe("Opravdu vypnout {name}?");
    expect(root.querySelector(".preview q")!.textContent).toBe("Opravdu vypnout Párty mód?");
    const input = root.querySelector<HTMLInputElement>("#sec-behavior input[type=text]")!;
    input.value = "Opravdu si přejete VYPNOUT {name}?";
    input.dispatchEvent(new Event("change"));
    await el.updateComplete;
    expect(changes.at(-1)).toMatchObject({ confirm: { turn_off: "Opravdu si přejete VYPNOUT {name}?" } });
    expect(root.querySelector(".preview q")!.textContent).toBe("Opravdu si přejete VYPNOUT Párty mód?");
  });

  it("předvolby: přidání převede výchozí tři na seznam a přidá čtvrtou", async () => {
    const { el, changes, root } = await mount({});
    await openSection(el, "Předvolby");
    root.querySelector<HTMLButtonElement>("#sec-values .add")!.click();
    await el.updateComplete;
    const presets = changes.at(-1)!.presets as { name: string; value: number }[];
    expect(presets.map((p) => p.name)).toEqual(["Pomalu", "Středně", "Rychle", "Nová"]);
  });

  it("zjednodušená podoba v Rozložení a skrytí posuvníku v Obsah › Prvky karty", async () => {
    const { el, changes, root } = await mount({});
    await openSection(el, "Rozložení");
    [...root.querySelectorAll<HTMLButtonElement>(".seg button")].find((b) => b.textContent?.includes("Zjednodušená"))!.click();
    await el.updateComplete;
    expect(changes.at(-1)).toMatchObject({ layout: "compact" });
    const sw = [...root.querySelectorAll("#sec-content .card-parts .field.row")].find((f) => f.textContent?.includes("Posuvník"))!.querySelector("button")!;
    sw.click();
    await el.updateComplete;
    expect(changes.at(-1)).toMatchObject({ elements: { slider: false } });
  });

  it("Vzhled: po výběru palety zůstanou v Barvách předvyplněné všechny její barvy, i detaily", async () => {
    const { el, root, changes } = await mount({});
    await openSection(el, "Vzhled");
    [...root.querySelectorAll<HTMLButtonElement>(".pal")].find((b) => b.getAttribute("aria-label") === "Mléčná pěna")!.click();
    await el.updateComplete;
    const style = changes.at(-1)!.style as Record<string, string>;
    expect(style["color-surface-1"]).toMatch(/^rgba\(\d+, \d+, \d+, 0\.34\)$/);
    const labels = [...root.querySelectorAll("#sec-appearance label")].map((l) => l.textContent);
    expect(labels).toContain("Povrch skla – světlejší část");
    const surface = [...root.querySelectorAll<HTMLInputElement>("#sec-appearance input[type=text]")].find((i) => i.value === style["color-surface-1"]);
    expect(surface).toBeDefined();
  });

  it("Vzhled: vypnutí Převzít výchozí vzhled ukáže pole, hodnota mimo rozsah má upozornění", async () => {
    const { el, root } = await mount({ style: { "size-slider": "1px" } });
    await openSection(el, "Vzhled");
    const labels = [...root.querySelectorAll("#sec-appearance label")].map((l) => l.textContent);
    expect(labels).toContain("Tloušťka posuvníku");
    expect(root.querySelector("#sec-appearance .hint.warn")!.textContent).toContain("Upraveno na 4px");
  });
});
