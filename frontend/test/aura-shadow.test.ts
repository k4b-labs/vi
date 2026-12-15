// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { composeShadow, keepAlpha, parseShadow } from "../src/editor/fields";
import { clampToken } from "../src/tokens/limits";
import { ViModeCard } from "../src/cards/vi-mode-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-mode-card") ?? customElements.define("vi-mode-card", ViModeCard);

const mkHass = (party: string, alert: string) =>
  ({
    language: "cs",
    states: {
      "input_boolean.party": { entity_id: "input_boolean.party", state: party, attributes: {} },
      "switch.nouzovy": { entity_id: "switch.nouzovy", state: alert, attributes: {} },
    },
  }) as unknown as HomeAssistant;

async function mount(config: Record<string, unknown>, h: HomeAssistant) {
  const el = document.createElement("vi-mode-card") as ViModeCard;
  el.hass = h;
  el.setConfig({ type: "custom:vi-mode-card", entity: "input_boolean.party", ...config });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
const aura = (el: ViModeCard) => el.shadowRoot!.querySelector(".aura")!;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("stín: kód i výběr", () => {
  it("rozloží a znovu složí stín z reference", () => {
    const p = parseShadow("0 12px 32px rgba(0, 0, 0, 0.35)")!;
    expect(p).toEqual({ x: 0, y: 12, blur: 32, spread: 0, color: "#000000", alpha: 0.35 });
    expect(composeShadow({ ...p, color: "#ff0000", alpha: 0.48 })).toBe("0px 12px 32px rgba(255, 0, 0, 0.48)");
  });

  it("výběr barvy zachová průhlednost původní barvy (povrch skla)", () => {
    expect(keepAlpha("#ff0000", "rgba(255, 253, 248, 0.86)")).toBe("rgba(255, 0, 0, 0.86)");
    expect(keepAlpha("#ff0000", "#35c6ff")).toBe("#ff0000");
    expect(keepAlpha("#ff0000", "rgb(1, 2, 3)")).toBe("#ff0000");
  });

  it("složitější stín (více vrstev) jen kódem", () => {
    expect(parseShadow("0 1px 2px red, 0 4px 8px blue")).toBeUndefined();
  });
});

describe("záře kolem karty", () => {
  it("animace jen none / pulse / breathe", () => {
    expect(clampToken("glow-aura-animation", "pulse")?.value).toBe("pulse");
    expect(clampToken("glow-aura-animation", "spin")).toBeUndefined();
    expect(clampToken("glow-aura-size", "200px")?.value).toBe("60px");
  });

  it("vždy: svítí; vypnuto u karty: nesvítí", async () => {
    expect(aura(await mount({ aura: { mode: "on" } }, mkHass("off", "off"))).classList.contains("active")).toBe(true);
    expect(aura(await mount({ aura: { mode: "off" } }, mkHass("on", "on"))).classList.contains("active")).toBe(false);
  });

  it("zapnuto u karty bez vlastní síly dostane 0,5", async () => {
    const el = await mount({ aura: { mode: "on" } }, mkHass("on", "off"));
    expect(aura(el).getAttribute("style")).toContain("--vi-glow-aura-opacity: 0.5");
  });

  it("jen když je zapnuto", async () => {
    expect(aura(await mount({ aura: { mode: "on", when: "on" } }, mkHass("off", "off"))).classList.contains("active")).toBe(false);
    expect(aura(await mount({ aura: { mode: "on", when: "on" } }, mkHass("on", "off"))).classList.contains("active")).toBe(true);
  });

  it("při výstraze z jiné entity (jako nouzový provoz v příkladu uživatele)", async () => {
    const cfg = { aura: { mode: "on", when: "alert", entity: "switch.nouzovy" } };
    const el = await mount(cfg, mkHass("on", "off"));
    expect(aura(el).classList.contains("active")).toBe(false);
    el.hass = mkHass("on", "on");
    await el.updateComplete;
    expect(aura(el).classList.contains("active")).toBe(true);
  });
});
