// @vitest-environment happy-dom
// Karta Entity (24. 11. 2026): ovládání podle druhu, nadpisy, skrytí, přepínač všeho, čipy.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViEntitiesCard, rowControl } from "../src/cards/vi-entities-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-entities-card") ?? customElements.define("vi-entities-card", ViEntitiesCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
afterEach(() => (document.body.innerHTML = ""));

const states = {
  "light.a": { entity_id: "light.a", state: "on", attributes: { friendly_name: "Strop", supported_color_modes: ["brightness"], brightness: 204 } },
  "switch.b": { entity_id: "switch.b", state: "off", attributes: { friendly_name: "TV" } },
  "sensor.t": { entity_id: "sensor.t", state: "22.4", attributes: { friendly_name: "Teplota", unit_of_measurement: "°C" } },
  "scene.k": { entity_id: "scene.k", state: "x", attributes: { friendly_name: "Kino" } },
  "switch.x": { entity_id: "switch.x", state: "unavailable", attributes: { friendly_name: "Garáž" } },
};
const mk = (call = vi.fn(async () => undefined)) => ({ language: "cs", states, callService: call }) as unknown as HomeAssistant;

async function mount(cfg: Record<string, unknown>, hass: HomeAssistant) {
  const el = document.createElement("vi-entities-card") as ViEntitiesCard;
  el.hass = hass;
  el.setConfig({ type: "custom:vi-entities-card", ...cfg } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("Karta Entity", () => {
  it("ovládání podle druhu entity", () => {
    const h = mk();
    expect(rowControl({ entity: "light.a" }, h)).toBe("toggle");
    expect(rowControl({ entity: "sensor.t" }, h)).toBe("value");
    expect(rowControl({ entity: "scene.k" }, h)).toBe("run");
    expect(rowControl({ entity: "light.a", control: "slider" }, h)).toBe("slider");
  });

  it("řádky, nadpis, skrytí nedostupného, počet zapnutých", async () => {
    const el = await mount({ name: "Obývák", rows: [{ type: "section", title: "Světla" }, "light.a", "switch.b", "sensor.t", "scene.k", { entity: "switch.x", hide_if: "unavailable" }] }, mk());
    const r = el.shadowRoot!;
    expect(r.querySelector(".esec")!.textContent).toBe("Světla");
    expect(r.querySelectorAll(".erow").length).toBe(4);
    expect(r.querySelector("[part=state]")!.textContent).toContain("1 ze 2");
    expect(r.querySelector(".erun")).not.toBeNull();
    expect(r.querySelector(".ev")!.textContent).toContain("22,4");
  });

  it("přepínač všeho vypne vše, když něco svítí; čipy", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ name: "X", rows: ["light.a", "switch.b"] }, mk(call));
    (el.shadowRoot!.querySelector(".btns .rbtn.power") as HTMLButtonElement).click();
    await new Promise((res) => setTimeout(res, 0));
    expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls.every((c) => (c as unknown[])[1] === "turn_off")).toBe(true);
    document.body.innerHTML = "";
    const chips = await mount({ layout: "chips", rows: ["light.a", "sensor.t"] }, mk());
    expect(chips.shadowRoot!.querySelectorAll(".echip").length).toBe(2);
    expect(chips.shadowRoot!.querySelector(".head")).toBeNull();
  });
});
