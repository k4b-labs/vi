// @vitest-environment happy-dom
// Seznam entit: řádek jen pro čtení se počítá do stavu v záhlaví, hlavní vypínač ho ale nepřepne.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViEntitiesCard } from "../src/cards/vi-entities-card";

if (!customElements.get("vi-entities-card")) customElements.define("vi-entities-card", ViEntitiesCard);
afterEach(() => void (document.body.innerHTML = ""));

async function mount(rows: unknown[], states: Record<string, string>) {
  const el = document.createElement("vi-entities-card") as any;
  el.hass = { language: "en", states: Object.fromEntries(Object.entries(states).map(([k, state]) => [k, { entity_id: k, state, attributes: {} }])), entities: {}, devices: {}, callService: vi.fn(async () => undefined), callWS: vi.fn(async () => ({})) };
  el.setConfig({ type: "custom:vi-entities-card", name: "X", rows });
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Seznam entit: hlavní vypínač a řádky jen pro čtení", () => {
  it("stav počítá i řádek Hodnota, vypínač přepne jen ovládaný řádek", async () => {
    const el = await mount([{ entity: "switch.a", control: "value" }, { entity: "switch.b" }], { "switch.a": "on", "switch.b": "off" });
    expect(el.shadowRoot.textContent).toContain("1");
    const power = el.shadowRoot.querySelector(".rbtn.power");
    expect(power.getAttribute("aria-pressed")).toBe("false");
    await el.togglePower();
    expect(el.hass.callService.mock.calls.map((c: unknown[]) => c.slice(0, 3))).toEqual([["switch", "turn_on", { entity_id: "switch.b" }]]);
  });
  it("jen řádky Hodnota: stav zůstane, vypínač není", async () => {
    const el = await mount([{ entity: "switch.a", control: "value" }], { "switch.a": "on" });
    expect(el.mainStatus()).toBe("on");
    expect(el.shadowRoot.querySelector(".rbtn.power")).toBeNull();
  });
});
