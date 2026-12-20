// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { ViChooserEditor, VI_CARDS } from "../src/cards/vi-chooser-card";

customElements.get("vi-card-editor") ?? customElements.define("vi-card-editor", ViChooserEditor);
customElements.get("vi-icon") ?? customElements.define("vi-icon", class extends HTMLElement {});
for (const c of VI_CARDS)
  customElements.get(c.type) ??
    customElements.define(c.type, class extends HTMLElement { static getStubConfig = () => ({ entity: `x.${c.key}` }); });

describe("jedna položka Vi ve výběru karet", () => {
  it("výběr karty změní typ a doplní výchozí nastavení", async () => {
    const ed = document.createElement("vi-card-editor") as ViChooserEditor;
    document.body.appendChild(ed);
    await ed.updateComplete;
    const spy = vi.fn();
    ed.addEventListener("config-changed", (e) => spy((e as CustomEvent).detail.config));
    const rows = ed.shadowRoot!.querySelectorAll(".row");
    expect(rows.length).toBe(VI_CARDS.length);
    (rows[VI_CARDS.findIndex((c) => c.key === "button")] as HTMLButtonElement).click();
    expect(spy).toHaveBeenCalledWith({ entity: "x.button", type: "custom:vi-button-card" });
  });
  it("hledání zúží seznam bez ohledu na diakritiku (koment O43)", async () => {
    const ed = document.createElement("vi-card-editor") as ViChooserEditor;
    ed.hass = { language: "cs", states: {} } as never;
    document.body.appendChild(ed);
    await ed.updateComplete;
    const s = ed.shadowRoot!.querySelector("input.search") as HTMLInputElement;
    const type = async (v: string) => { s.value = v; s.dispatchEvent(new Event("input")); await ed.updateComplete; return ed.shadowRoot!.querySelectorAll(".row").length; };
    const n = await type("svetlo");
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(VI_CARDS.length);
    expect(await type("qqqq")).toBe(0);
    expect(await type("")).toBe(VI_CARDS.length);
  });
});
