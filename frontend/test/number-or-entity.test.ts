// @vitest-environment happy-dom
// Koment O250: pole „číslo nebo entita“ hledá entity a bere i napsané číslo.
import { describe, expect, it } from "vitest";
import { ViEntityPicker } from "../src/editor/vi-entity-picker";

customElements.get("vi-entity-picker") ?? customElements.define("vi-entity-picker", ViEntityPicker);

describe("číslo nebo entita", () => {
  it("číslo platí hned, entita se vybere z nalezených", async () => {
    const el = document.createElement("vi-entity-picker") as ViEntityPicker;
    const st = { entity_id: "number.min_soc", state: "40", attributes: { friendly_name: "Min SOC" } };
    el.hass = { language: "cs", states: { "number.min_soc": st } } as never;
    el.domains = ["number"];
    el.number = true;
    const got: string[] = [];
    el.addEventListener("value-changed", (e) => got.push((e as CustomEvent<{ value: string }>).detail.value));
    document.body.append(el);
    await el.updateComplete;
    const input = el.shadowRoot!.querySelector("input")!;
    const type = async (v: string) => {
      input.value = v;
      input.dispatchEvent(new Event("input"));
      await el.updateComplete;
    };
    await type("11,6");
    input.dispatchEvent(new Event("blur"));
    await el.updateComplete;
    expect(got).toEqual(["11.6"]);
    expect(input.value).toBe("11.6");
    expect(el.shadowRoot!.querySelector(".warn")).toBeNull();
    await type("min");
    el.shadowRoot!.querySelector<HTMLElement>("li")!.click();
    expect(got).toEqual(["11.6", "number.min_soc"]);
    // Bez `number` se číslo jen hledá.
    el.number = false;
    await type("5");
    expect(got).toHaveLength(2);
  });
});
