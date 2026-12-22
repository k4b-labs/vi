// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ViButtonCard } from "../src/cards/vi-button-card";
import type { HomeAssistant } from "../src/core/types";

customElements.get("vi-button-card") ?? customElements.define("vi-button-card", ViButtonCard);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});

const mkHass = (call = vi.fn(async () => undefined)) =>
  ({
    language: "cs",
    states: {
      "light.a": { entity_id: "light.a", state: "on", attributes: { friendly_name: "Obývák" } },
      "sensor.t": { entity_id: "sensor.t", state: "4.7", attributes: { friendly_name: "Venku", unit_of_measurement: "°C" } },
    },
    callService: call,
  }) as unknown as HomeAssistant;
async function mount(config: Record<string, unknown>, h: HomeAssistant) {
  const el = document.createElement("vi-button-card") as ViButtonCard;
  el.hass = h;
  el.setConfig({ type: "custom:vi-button-card", ...config } as never);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}
afterEach(() => (document.body.innerHTML = ""));

describe("karta One button", () => {
  it("ťuknutí na ikonu přepne entitu", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "light.a" }, mkHass(call));
    (el.shadowRoot!.querySelector(".tile") as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledWith("light", "turn_off", { entity_id: "light.a" });
    expect(el.getGridOptions().columns).toBe(3);
  });
  it("celá šířka: ikona vlevo, název a stav vedle, ťuknutí i na text (koment O126)", async () => {
    const call = vi.fn(async () => undefined);
    const el = await mount({ entity: "light.a", show: "both", width: "full" }, mkHass(call));
    const txt = el.shadowRoot!.querySelector<HTMLElement>(".bshape.wide .btxt")!;
    expect(txt.querySelector(".bname")!.textContent).toBe("Obývák");
    expect(txt.querySelector(".bstate")).not.toBeNull();
    txt.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(call).toHaveBeenCalledTimes(1);
    expect(el.getGridOptions().columns).toBe(12);
    const small = await mount({ entity: "light.a", show: "both" }, mkHass());
    expect(small.shadowRoot!.querySelector(".btxt, .bname, .wide")).toBeNull();
  });
  it("stav místo ikony a název", async () => {
    const el = await mount({ entity: "sensor.t", show: "state", show_name: true }, mkHass());
    expect(el.shadowRoot!.querySelector(".bvalue")!.textContent).toContain("°C");
    expect(el.shadowRoot!.querySelector(".bname")!.textContent).toContain("Venku");
    expect(el.shadowRoot!.querySelector(".tile")).toBeNull();
  });
});
