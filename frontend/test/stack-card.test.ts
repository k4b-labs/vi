// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { ViHorizontalStackCard, ViStackCardEditor, ViVerticalStackCard } from "../src/cards/vi-stack-card";

customElements.get("vi-vertical-stack-card") ?? customElements.define("vi-vertical-stack-card", ViVerticalStackCard);
customElements.get("vi-horizontal-stack-card") ?? customElements.define("vi-horizontal-stack-card", ViHorizontalStackCard);
customElements.get("x-inner-card") ?? customElements.define("x-inner-card", class extends HTMLElement { setConfig() {} });

describe("skupinové karty Pod sebou a Vedle sebe", () => {
  it("vloží karty bez vlastního rámečku a seřadí je podle směru", async () => {
    for (const [tag, cls] of [["vi-vertical-stack-card", "v"], ["vi-horizontal-stack-card", "h"]] as const) {
      const el = document.createElement(tag) as ViVerticalStackCard;
      el.setConfig({ type: `custom:${tag}`, cards: [{ type: "custom:x-inner-card" }, { type: "custom:x-inner-card" }] });
      document.body.appendChild(el);
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
      const inner = el.shadowRoot!.querySelectorAll("x-inner-card");
      expect(inner.length).toBe(2);
      expect(inner[0].hasAttribute("data-in-stack")).toBe(true);
      expect(el.shadowRoot!.querySelector(`.card.${cls}`)).not.toBeNull();
    }
  });
});

describe("boční okraj skupiny (side_padding)", () => {
  customElements.get("zk-stack-editor") ?? customElements.define("zk-stack-editor", ViStackCardEditor);
  it("výchozí beze změny, vypnutý jen na přání", () => {
    const el = document.createElement("vi-vertical-stack-card") as ViVerticalStackCard;
    el.setConfig({ type: "custom:vi-vertical-stack-card", cards: [] });
    return new Promise((r) => setTimeout(r, 0)).then(async () => {
      expect(el.hasAttribute("data-noside")).toBe(false);
      el.setConfig({ type: "custom:vi-vertical-stack-card", cards: [], side_padding: false });
      await new Promise((r) => setTimeout(r, 0));
      expect(el.hasAttribute("data-noside")).toBe(true);
    });
  });
  it("přepínač v editoru jen u spojených karet s rámečkem", async () => {
    const shown = async (c: object) => {
      const ed = document.createElement("zk-stack-editor") as ViStackCardEditor;
      ed.setConfig({ type: "custom:vi-vertical-stack-card", cards: [], ...c });
      (ed as unknown as { open: object }).open = { appearance: true };
      document.body.append(ed);
      await ed.updateComplete;
      return /Side padding|Boční okraj/.test(ed.shadowRoot!.innerHTML);
    };
    expect([await shown({}), await shown({ borders: true }), await shown({ frame: false })]).toEqual([true, false, false]);
  });
});
