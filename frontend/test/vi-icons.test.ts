// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { viIconFor } from "../src/icons/catalog";
import { ViIcon } from "../src/core/vi-icon";
import { kelvinToRgb, lightLook } from "../src/core/light-look";

customElements.get("vi-icon") ?? customElements.define("vi-icon", ViIcon);

async function icon(props: Partial<ViIcon>) {
  const el = document.createElement("vi-icon") as ViIcon;
  Object.assign(el, props);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe("světlo ikon", () => {
  it("výchozí teplá bílá, jen jas; probarvení z RGB, odstínu i teploty", () => {
    const st = (attributes: Record<string, unknown>, state = "on") => ({ entity_id: "light.x", state, attributes });
    expect(lightLook(st({ brightness: 51, rgb_color: [255, 0, 0] }), false)).toEqual({ level: 0.2 });
    expect(lightLook(st({ rgb_color: [255, 0, 0] }), true)).toEqual({ level: 1, color: "rgb(255, 0, 0)" });
    expect(lightLook(st({ hs_color: [240, 100] }), true).color).toBe("hsl(240, 100%, 50%)");
    expect(lightLook(st({ color_temp_kelvin: 2700 }), true).color).toMatch(/^rgb\(255, \d+, \d+\)$/);
    expect(lightLook(st({ brightness: 1 }), false).level).toBe(0.03);
    expect(lightLook(st({}, "off"), true)).toEqual({ level: 1 });
    expect(kelvinToRgb(6600)).toEqual([255, 255, 255]);
  });
});

describe("ikony Vi", () => {
  it("klasická ikona se převede na kreslenou, neznámá zůstane klasická", () => {
    expect(viIconFor("mdi:lamp")?.id).toBe("lamp-table");
    expect(viIconFor("mdi:ceiling-light")?.id).toBe("ceiling-light");
    expect(viIconFor("vi:fan")?.id).toBe("fan");
    expect(viIconFor("vi:neexistuje")).toBeUndefined();
    expect(viIconFor("mdi:party-popper")).toBeUndefined();
    // Ikony z Hass Hue Icons: model i jeho varianta (-off) a obecná svítidla.
    expect(viIconFor("hue:go")?.id).toBe("hue-go");
    expect(viIconFor("hue:go-off")?.id).toBe("hue-go");
    expect(viIconFor("hue:bulb-group")?.id).toBe("hue-bulb-group");
    expect(viIconFor("hue:table-shade")?.id).toBe("lamp-table");
  });

  it("kreslená ikona se stavem zapnuto; klasický styl vrátí klasickou ikonu", async () => {
    const lamp = await icon({ icon: "mdi:lamp", on: true });
    expect(lamp.shadowRoot!.querySelector("svg.i-lamp-table .beam")).not.toBeNull();
    expect(lamp.hasAttribute("on")).toBe(true);
    const classic = await icon({ icon: "vi:fan", classic: true });
    expect(classic.shadowRoot!.querySelector("svg")).toBeNull();
    expect(classic.shadowRoot!.querySelector(".fallback")!.textContent).toBe("F");
  });
});
