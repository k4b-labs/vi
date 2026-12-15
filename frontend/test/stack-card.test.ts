// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { ViHorizontalStackCard, ViVerticalStackCard } from "../src/cards/vi-stack-card";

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
